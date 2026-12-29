"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import type { PoolClient } from "pg";
import { nomPropre } from "@/core/auth/identite";
import { db, enTransaction } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { chiffrementConfigure, encryptSensitive } from "@/core/securite";
import { CHAMPS_IMPORT, type ChampModifiable } from "./configImportMasse";
import { exigerAccesContrats, lireSortieHorsContrat, synchroniserSalarie } from "./contrats";
import { formaterDateCourte, formaterEuros, normaliser } from "./formats";
import { lireSalaries, type Requeteur, type Salarie, type Valeur } from "./lectureChamps";
import { lireReferentiels, referentielsMigres } from "./referentiels";
import { lireReport } from "./finEssai";
import { finEssaiPrevue, lireSalaire, type Categorie, type Report, type TypeContrat } from "./reglesContrat";
import { controlerFinsContrat } from "./sortie";
import { CHAMPS_DOSSIER, MASQUE_SENSIBLE, erreursDossier, normaliserDossier, type ValeursDossier } from "./reglesDossier";
import { libelleDe } from "./reglesReferentiels";
import {
  CELLULE_MAX,
  CLE_MATRICULE,
  LIGNES_MAX,
  champsModifiables,
  estVide,
  lireDate,
  type Analyse,
  type Changement,
  type CleImport,
  type LigneAnalysee,
  type LigneFichier,
  type ResultatAnalyse,
  type ResultatEnregistrement,
} from "./reglesImportMasse";

/*
 * Import en masse (service RH et RH_ADMIN, comme la gestion des contrats). Colonnes, contrôles et destinations viennent de
 * `configImportMasse.ts` ; ce moteur ne traite que les colonnes présentes dans le fichier.
 * 1. analyserImport : contrôle à blanc (aucune écriture), comparaison cellule par cellule avec la base.
 * 2. enregistrerImport : refait toute l'analyse dans une transaction (import partiel) : seules les lignes vertes
 *    sont écrites, et seulement leurs colonnes renseignées ET différentes de la base ; les lignes en erreur sont
 *    rejetées et listées dans le bilan, les lignes inchangées ne sont pas réécrites.
 * Les valeurs contractuelles portent sur la période en vigueur, recopiée ensuite dans la table centrale (synchroniserSalarie).
 * Colonne « Sortie » : écrite par le module Parcours (`enregistrerSortieDans`), motif Licenciement ; jamais une sortie déjà enregistrée.
 * NIR et IBAN : chiffrés à l'écriture ; ni leur valeur en base ni celle du fichier ne figurent dans les résultats.
 */

const PAR_ID = new Map(champsModifiables.map((c) => [c.id, c]));
type Personne = { id: number; nom: string; prenom: string; email: string; code_service: string; present: boolean };
type Colonnes = Record<string, Valeur>;
type Ecriture = {
  idc: number;
  idPeriode: number | null;
  periode: Colonnes;
  salarie: Colonnes;
  dossier: Colonnes;
  /** Date d'embauche corrigée : le premier contrat, qui commençait ce jour-là, suit (s'il n'est pas celui en vigueur). */
  premiere: { id: number; debut: string; essai: string | null } | null;
  /** Date de sortie à enregistrer. */
  sortie: string | null;
};

/** Comparaison des libellés d'énumérations : sans casse, accents, espaces, tirets ni soulignés. */
const cle = (s: string) => normaliser(s).replace(/[\s_\-’'.]+/g, "");
const fr2 = (n: number) => n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Lit et nettoie les lignes envoyées par le navigateur (jamais de confiance a priori). */
function lireLignes(brut: unknown): LigneFichier[] | string {
  if (!Array.isArray(brut)) return "Fichier illisible.";
  if (brut.length === 0) return "Le fichier ne contient aucune ligne de données sous les en-têtes.";
  if (brut.length > LIGNES_MAX) return `Le fichier dépasse ${LIGNES_MAX} lignes : découpez-le en plusieurs imports.`;
  const lignes: LigneFichier[] = [];
  for (const l of brut) {
    const numero = (l as LigneFichier)?.numero;
    const cellules = (l as LigneFichier)?.cellules;
    if (!Number.isSafeInteger(numero) || numero < 2 || !cellules || typeof cellules !== "object") return "Fichier illisible.";
    const propres: LigneFichier["cellules"] = {};
    for (const { id, columnKey } of CHAMPS_IMPORT) {
      const v = (cellules as Record<string, unknown>)[id];
      if (v === undefined || v === null) continue;
      if (typeof v !== "string" || v.length > CELLULE_MAX) return `Ligne ${numero} : cellule « ${columnKey} » trop longue ou invalide.`;
      propres[id] = v;
    }
    lignes.push({ numero, cellules: propres });
  }
  return lignes;
}

/** Salariés cités (e-mail ou matricule de rattachement, rattachements actuels pour l'affichage « Avant »). */
async function lirePersonnes(q: Requeteur, ids: number[], emails: string[]) {
  const { rows } = await q.query<Personne>(
    `select id_collaborateur as id, nom, prenom, lower(email) as email, code_service,
            (date_fin_contrat is null or date_fin_contrat >= (now() at time zone 'Europe/Paris')::date) as present
       from public.collaborateurs
      where id_collaborateur = any($1::int[]) or lower(email) = any($2::text[])`,
    [ids, emails],
  );
  return { parId: new Map(rows.map((r) => [r.id, r])), parEmail: new Map(rows.map((r) => [r.email, r])) };
}

type Contexte = {
  personnes: Awaited<ReturnType<typeof lirePersonnes>>;
  refs: Awaited<ReturnType<typeof lireReferentiels>>;
  migre: boolean;
  postes: { code_service: string; intitule: string; actif: boolean }[];
  cycles: { code: string; actif: boolean }[];
  chiffrement: boolean;
  aujourdhui: string;
  /** Report d'une fin de période d'essai au jour ouvré suivant. */
  reporter: Report;
};

const matriculeValide = (t: string) => (/^[1-9]\d{0,8}$/.test(t) ? Number(t) : null);
const estPersonne = (c: ChampModifiable) => c.controle.type === "personne";

/** Contrôle d'un champ avec les règles de l'écran Dossier personnel, sans exiger les autres champs du dossier. */
function controlerDossier(champ: keyof ValeursDossier, texte: string, aujourdhui: string): { valeur: string } | { erreur: string } {
  const vierge = Object.fromEntries(["nom", "prenom", "date_naissance", ...CHAMPS_DOSSIER].map((k) => [k, ""])) as ValeursDossier;
  // Numéro saisi comme un nombre dans Excel : le zéro initial est perdu.
  const v = champ === "telephone_perso" && /^[1-9]\d{8}$/.test(texte) ? `0${texte}` : texte;
  // RIB et PACS : contexte dans lequel IBAN, BIC, banque et conjoint sont conservés par la normalisation.
  const n = normaliserDossier({ ...vierge, methode_remuneration: "RIB", situation_familiale: "PACSE", [champ]: v });
  const erreur = n[champ] === MASQUE_SENSIBLE ? "Valeur masquée : saisissez le numéro complet." : erreursDossier(n, aujourdhui)[champ];
  return erreur ? { erreur } : { valeur: n[champ] };
}

/** Contrôle et conversion d'une cellule renseignée, selon le `controle` de la configuration. */
function controler(c: ChampModifiable, v: string, salarie: Salarie | undefined, idc: number | null, ctx: Contexte): { valeur: Valeur } | { erreur: string } {
  const k = c.controle;
  switch (k.type) {
    case "dossier":
      return controlerDossier(k.champ, v, ctx.aujourdhui);
    case "texte":
      return v.length > k.max ? { erreur: `${k.max} caractères au maximum.` } : { valeur: v };
    case "liste": {
      const code = Object.entries(k.choix).find(([code, libelles]) => [code, ...libelles].some((l) => cle(l) === cle(v)))?.[0];
      return code ? { valeur: code } : { erreur: `Valeur invalide « ${v} » : ${Object.keys(k.choix).join(", ")}.` };
    }
    case "nombre": {
      const pourcent = Boolean(k.pourcentage) && v.endsWith("%");
      const texte = (pourcent ? v.slice(0, -1) : v).replace(/\s/g, "").replace(",", ".");
      const n = Number(texte) / (pourcent ? 100 : 1);
      const arrondi = Number(n.toFixed(k.decimales));
      return !texte || !Number.isFinite(n) || n < k.min || n > k.max || Math.abs(arrondi - n) > 1e-9
        ? { erreur: `Nombre attendu entre ${k.min.toLocaleString("fr-FR")} et ${k.max.toLocaleString("fr-FR")}, ${k.decimales} décimale(s) au plus.` }
        : { valeur: arrondi };
    }
    case "montant": {
      const s = lireSalaire(v.replace(/€/g, ""));
      return s === null ? { erreur: "Montant non numérique ou négatif (ex. 2850 ou 2 850,50)." } : { valeur: s };
    }
    case "date": {
      const d = lireDate(v);
      return d ? { valeur: d } : { erreur: `Date invalide « ${v} » : JJ/MM/AAAA attendu.` };
    }
    case "referentiel": {
      // Un élément désactivé n'est accepté que s'il est déjà celui du salarié.
      const actuel = salarie?.actuelles.get(c.id) ?? null;
      switch (k.source) {
        case "postes":
          return { valeur: v }; // Contrôlé avec le service final (`controlerPoste`).
        case "services": {
          const s = ctx.refs.services.find((x) => cle(x.code) === cle(v)) ?? ctx.refs.services.find((x) => cle(x.libelle) === cle(v));
          if (!s) return { erreur: `Service inconnu « ${v} » : codes attendus ${ctx.refs.services.filter((x) => x.actif).map((x) => x.code).join(", ")}.` };
          return s.actif || s.code === actuel ? { valeur: s.code } : { erreur: `Le service ${s.code} est désactivé dans le Paramétrage.` };
        }
        case "cycles": {
          const cy = ctx.cycles.find((x) => cle(x.code) === cle(v));
          if (!cy) return { erreur: `Cycle de travail inconnu de la GTA « ${v} » : ${ctx.cycles.map((x) => x.code).join(", ")}.` };
          return cy.actif || cy.code === actuel ? { valeur: cy.code } : { erreur: `Le cycle ${cy.code} est inactif dans la GTA.` };
        }
        case "sites": {
          // Depuis la migration 0035 : un site actif du Paramétrage (ou le lieu actuel du salarié).
          const site = ctx.refs.sites.find((x) => cle(x.libelle) === cle(v) && (x.actif || x.libelle === actuel));
          if (v.length > 120) return { erreur: "120 caractères au maximum." };
          if (ctx.migre && !site && v !== actuel) {
            return { erreur: `Site inconnu ou désactivé « ${v} » : sites actifs ${ctx.refs.sites.filter((x) => x.actif).map((x) => x.libelle).join(", ") || "aucun"}.` };
          }
          return { valeur: site?.libelle ?? v };
        }
      }
    }
    case "personne": {
      const id = matriculeValide(v);
      const p = id !== null ? ctx.personnes.parId.get(id) : ctx.personnes.parEmail.get(v.toLowerCase());
      if (id === null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { erreur: `${c.label} : e-mail invalide « ${v} ».` };
      if (!p) return { erreur: `${c.label} introuvable : « ${v} » ne correspond à aucun salarié.` };
      if (idc !== null && p.id === idc) return { erreur: `Le salarié ne peut pas être son propre ${c.label}.` };
      if (!p.present) return { erreur: `${c.label} : ${p.prenom} ${nomPropre(p.nom)} a quitté l'entreprise.` };
      if (k.serviceRh && p.code_service !== "RH") return { erreur: `${c.label} : ${p.prenom} ${nomPropre(p.nom)} n'appartient pas au service RH.` };
      return { valeur: p.id };
    }
  }
}

/** Valeur lisible dans l'écran de contrôle. */
function afficher(c: ChampModifiable, v: Valeur, ctx: Contexte): string {
  if (v === null) return "—";
  const k = c.controle;
  switch (k.type) {
    case "liste":
      return k.choix[String(v)]?.[0] ?? String(v);
    case "nombre":
      return fr2(Number(v));
    case "montant":
      return formaterEuros(Number(v));
    case "date":
      return formaterDateCourte(String(v));
    case "referentiel":
      return k.source === "services" ? `${libelleDe(ctx.refs.services, String(v))} (${v})` : String(v);
    case "personne": {
      const p = ctx.personnes.parId.get(Number(v));
      return p ? `${p.prenom} ${nomPropre(p.nom)} (${p.id})` : `Matricule ${v}`;
    }
    default:
      return String(v);
  }
}

type Nouvelles = Map<CleImport, Valeur>;
type Signaler = (id: CleImport, message: string) => void;

/** Poste et service doivent former un couple du référentiel (ou celui déjà en place) ; l'intitulé est repris tel qu'au référentiel. */
function controlerPoste(s: Salarie, nouvelles: Nouvelles, enErreur: (id: CleImport) => boolean, dansFichier: (id: CleImport) => boolean, signaler: Signaler, ctx: Contexte) {
  if (!nouvelles.has("poste") && !nouvelles.has("service")) return;
  if (enErreur("service")) return; // Le poste se juge dans un service valide.
  const service = String(nouvelles.get("service") ?? s.code_service);
  const voulu = String(nouvelles.get("poste") ?? s.intitule_poste);
  const poste = ctx.postes.find(
    (p) => p.code_service === service && cle(p.intitule) === cle(voulu) && (p.actif || (p.code_service === s.code_service && p.intitule === s.intitule_poste)),
  );
  if (poste) {
    if (nouvelles.has("poste")) nouvelles.set("poste", poste.intitule);
  } else if (dansFichier("poste")) {
    signaler("poste", `Poste « ${voulu} » absent ou désactivé dans le référentiel du service ${libelleDe(ctx.refs.services, service)} (${service}).`);
  } else {
    signaler("service", `Le poste actuel « ${voulu} » n'existe pas dans le service ${service} : renseignez aussi la colonne poste.`);
  }
}

/** Cohérence des dates et du type de contrat. Renvoie le premier contrat à déplacer avec la date d'embauche, s'il y a lieu. */
function controlerDates(s: Salarie, nouvelles: Nouvelles, signaler: Signaler, ctx: Contexte): Ecriture["premiere"] {
  const type = nouvelles.get("type_contrat") ?? s.type_contrat;
  const finVoulue = nouvelles.get("date_fin") as string | undefined;
  const embauche = nouvelles.get("date_embauche") as string | undefined;
  const date = formaterDateCourte;

  if (nouvelles.get("type_contrat") === "CDI" && s.date_fin && s.type_contrat !== "CDI") {
    signaler("type_contrat", `Un CDI n'a pas de date de fin (contrat actuel jusqu'au ${date(s.date_fin)}) : utilisez « Embauche CDI » dans l'écran Contrats.`);
  }

  let premiere: Ecriture["premiere"] = null;
  if (embauche && embauche !== s.date_embauche && s.premiere) {
    const p = s.premiere;
    if (p.debut !== s.date_embauche) {
      if (embauche > p.debut) signaler("date_embauche", `Postérieure au début du premier contrat (${date(p.debut)}) : corrigez d'abord ce contrat dans l'écran Contrats.`);
    } else {
      const fin = p.id === s.id_periode && finVoulue ? finVoulue : p.fin;
      if (fin && embauche > fin) signaler("date_embauche", `Postérieure à la fin du premier contrat (${date(fin)}).`);
      else if (p.deuxieme && embauche >= p.deuxieme) signaler("date_embauche", `Postérieure au début du deuxième contrat (${date(p.deuxieme)}).`);
      else {
        const categorie = ((p.id === s.id_periode && nouvelles.get("categorie")) || p.categorie) as Categorie;
        const essai = p.essai && finEssaiPrevue({ type_contrat: ((p.id === s.id_periode && nouvelles.get("type_contrat")) || p.type) as TypeContrat, date_debut: embauche, date_fin: fin ?? "", categorie, essai_conserve: p.conserve, essai_fin_prevue: p.essai }, ctx.reporter);
        premiere = { id: p.id, debut: embauche, essai };
      }
    }
  }

  if (finVoulue) {
    const debut = premiere?.id === s.id_periode && premiere ? premiere.debut : s.date_debut!;
    // Sortie d'un CDI : saisie dans l'écran Contrat seulement. Un fichier exporté, qui la contient, reste réimportable tel quel.
    if (type === "CDI") {
      if (finVoulue !== (s.actuelles.get("date_fin") ?? s.copies.get("date_fin"))) signaler("date_fin", "Contrat en CDI : la date de sortie se saisit dans l'écran Contrat.");
    }
    else if (finVoulue < debut) signaler("date_fin", `Antérieure au début du contrat en vigueur (${date(debut)}).`);
    else if (s.suivante && finVoulue >= s.suivante) signaler("date_fin", `Chevauche le contrat suivant, qui commence le ${date(s.suivante)}.`);
  }
  return premiere;
}

/** Colonnes du contrat qui changeraient la situation contrôlée pour la sortie : à importer à part. */
const INCOMPATIBLES_SORTIE: readonly CleImport[] = ["type_contrat", "date_embauche", "date_fin"];

/** Règles d'une sortie, relues en base : motif du refus, ou null. Une sortie déjà enregistrée ou effective n'est jamais écrasée. */
async function lireControleSortie(q: Requeteur, ids: number[]): Promise<(s: Salarie, date: string, aujourdhui: string) => string | null> {
  const { sortiesEnCours, sortiesMigrees } = await import("@/workflows/sortie-masse");
  if (!(await sortiesMigrees())) return () => "La base de données n'est pas encore à jour : les sorties ne peuvent pas être importées.";
  const enCours = await sortiesEnCours(q);
  const controler = await controlerFinsContrat(q, ids);
  return (s, date, aujourdhui) => {
    const fin = s.actuelles.get("sortie") as string | null;
    const le = fin ? ` (${formaterDateCourte(fin)})` : "";
    if (fin && fin < aujourdhui) return `Sortie déjà effectuée${le} : ce salarié a quitté l'entreprise.`;
    // Terme d'un CDD ou d'une alternance : connu dès l'embauche, ce n'est pas une sortie enregistrée.
    if (enCours.has(s.id) || (fin && s.type_contrat !== "CDD" && s.type_contrat !== "Alternance")) return `Une sortie est déjà enregistrée pour ce salarié${le} : elle n'est pas modifiée.`;
    return controler(s.id, date);
  };
}

/** Analyse complète, sans écriture. Renvoie aussi, côté serveur uniquement, les mises à jour à appliquer. */
async function analyser(q: Requeteur, lignes: LigneFichier[]): Promise<{ analyse: Analyse; ecritures: Ecriture[] }> {
  const t = (l: LigneFichier, id: CleImport) => String(l.cellules[id] ?? "").trim();
  const presents = champsModifiables.filter((c) => lignes.some((l) => !estVide(l.cellules[c.id])));

  // Matricules du fichier, doublons compris.
  const occurrences = new Map<number, number[]>();
  for (const l of lignes) {
    const id = matriculeValide(t(l, CLE_MATRICULE));
    if (id !== null) occurrences.set(id, [...(occurrences.get(id) ?? []), l.numero]);
  }
  const salaries = await lireSalaries(q, [...occurrences.keys()], presents);
  const refusSortie = presents.some((c) => c.sortie) ? await lireControleSortie(q, [...occurrences.keys()]) : null;

  // Rattachements cités dans le fichier et rattachements actuels (libellés « Avant »).
  const idsCites = new Set<number>();
  const emailsCites = new Set<string>();
  for (const c of presents.filter(estPersonne)) {
    for (const l of lignes) {
      const v = t(l, c.id);
      if (!v) continue;
      const id = matriculeValide(v);
      if (id !== null) idsCites.add(id);
      else emailsCites.add(v.toLowerCase());
    }
    for (const s of salaries.values()) {
      const id = s.actuelles.get(c.id);
      if (typeof id === "number") idsCites.add(id);
    }
  }

  const migre = await referentielsMigres();
  const ctx: Contexte = {
    personnes: await lirePersonnes(q, [...idsCites], [...emailsCites]),
    refs: await lireReferentiels(),
    migre,
    postes: (await q.query<Contexte["postes"][number]>(`select code_service, intitule, ${migre ? "actif" : "true as actif"} from public.adp_postes`)).rows,
    cycles: (await q.query<Contexte["cycles"][number]>("select code, actif from public.gta_cycles_travail")).rows,
    chiffrement: chiffrementConfigure(),
    aujourdhui: aujourdhuiParis(),
    reporter: await lireReport(),
  };

  const resultat: LigneAnalysee[] = [];
  const ecritures: Ecriture[] = [];

  for (const l of lignes) {
    const cellules: LigneAnalysee["cellules"] = {};
    const montrer = (id: CleImport) => (PAR_ID.get(id)?.sensible ? MASQUE_SENSIBLE : t(l, id));
    for (const { id } of CHAMPS_IMPORT) if (!estVide(l.cellules[id])) cellules[id] = { valeur: montrer(id) };
    const erreur: Signaler = (id, message) => {
      cellules[id] = { valeur: montrer(id), erreur: message };
    };
    const enErreur = (id: CleImport) => Boolean(cellules[id]?.erreur);

    // 1. Matricule : obligatoire, unique dans le fichier, connu en base.
    const brutMatricule = t(l, CLE_MATRICULE);
    const idc = matriculeValide(brutMatricule);
    const salarie = idc === null ? undefined : salaries.get(idc);
    const renseignees = presents.filter((c) => !estVide(l.cellules[c.id]));
    if (!brutMatricule) erreur(CLE_MATRICULE, "Matricule obligatoire : c'est la clé de recherche du salarié.");
    else if (idc === null) erreur(CLE_MATRICULE, "Matricule invalide : nombre entier attendu.");
    else if ((occurrences.get(idc) ?? []).length > 1)
      erreur(CLE_MATRICULE, `Matricule présent plusieurs fois dans le fichier (lignes ${occurrences.get(idc)!.join(", ")}).`);
    else if (!salarie) erreur(CLE_MATRICULE, "Matricule introuvable en base.");
    else if (renseignees.length === 0) erreur(CLE_MATRICULE, "Aucune donnée à modifier sur cette ligne : seul le matricule est renseigné.");

    // 2. Format de chaque cellule renseignée.
    const nouvelles: Nouvelles = new Map();
    for (const c of renseignees) {
      if (c.sensible && !ctx.chiffrement) {
        erreur(c.id, "Chiffrement non configuré sur ce serveur (ENCRYPTION_KEY) : cette donnée ne peut pas être enregistrée.");
        continue;
      }
      if (c.destination.table === "periode" && salarie && salarie.id_periode === null) {
        erreur(c.id, "Ce salarié n'a aucune période de contrat (Freelance) : créez d'abord son contrat dans l'écran Contrats.");
        continue;
      }
      const r = controler(c, t(l, c.id), salarie, idc, ctx);
      if ("erreur" in r) erreur(c.id, r.erreur);
      else nouvelles.set(c.id, r.valeur);
    }

    // 3. Cohérence avec la situation du salarié, puis comparaison avec la base.
    const changements: Changement[] = [];
    const e: Ecriture = { idc: idc ?? 0, idPeriode: salarie?.id_periode ?? null, periode: {}, salarie: {}, dossier: {}, premiere: null, sortie: null };
    if (salarie && !enErreur(CLE_MATRICULE)) {
      controlerPoste(salarie, nouvelles, enErreur, (id) => !estVide(l.cellules[id]), erreur, ctx);
      const premiere = controlerDates(salarie, nouvelles, erreur, ctx);
      const dateSortie = nouvelles.get("sortie") as string | undefined;
      const refus = dateSortie && refusSortie ? refusSortie(salarie, dateSortie, ctx.aujourdhui) : null;
      if (refus) erreur("sortie", refus);
      if (nouvelles.has("iban")) {
        // Coordonnées bancaires réservées au paiement par RIB (contrainte de la base).
        const methode = salarie.methode_remuneration;
        if (methode === null) e.dossier.methode_remuneration = "RIB";
        else if (methode !== "RIB") erreur("iban", "Le mode de rémunération du salarié n'est pas RIB : modifiez-le d'abord dans son dossier personnel.");
      }

      for (const c of renseignees) {
        if (enErreur(c.id) || !nouvelles.has(c.id)) continue;
        const apres = nouvelles.get(c.id)!;
        const enBase = salarie.actuelles.get(c.id) ?? null;
        if (c.sortie) {
          e.sortie = String(apres);
          changements.push({ cle: c.id, libelle: c.label, avant: afficher(c, enBase, ctx), apres: `${afficher(c, apres, ctx)} (Licenciement)` });
          cellules[c.id] = { valeur: montrer(c.id), modifiee: true };
          continue;
        }
        // Un écart avec la copie de la fiche centrale est aussi une modification. La date de fin n'y est tenue que par le dernier contrat.
        const copie = c.id === "date_fin" && salarie.suivante ? undefined : c.destination.copie;
        const avant = enBase ?? (copie ? salarie.copies.get(c.id) ?? null : null);
        if (apres === enBase && (!copie || apres === salarie.copies.get(c.id))) continue;
        const { table, colonne } = c.destination;
        e[table][colonne] = c.sensible ? encryptSensitive(String(apres)) : apres;
        if (copie) e.salarie[copie] = apres;
        if (c.id === "date_embauche" && premiere) {
          // Même contrat que celui en vigueur : une seule écriture, pour que ses deux dates changent ensemble.
          if (premiere.id === salarie.id_periode) Object.assign(e.periode, { date_debut: premiere.debut, essai_fin_prevue: premiere.essai });
          else e.premiere = premiere;
        }
        changements.push({
          cle: c.id,
          libelle: c.label,
          avant: c.sensible ? (enBase === null ? "—" : "Valeur enregistrée") : afficher(c, avant, ctx),
          apres: c.sensible ? "Nouvelle valeur (masquée)" : afficher(c, apres, ctx),
        });
        cellules[c.id] = { valeur: montrer(c.id), modifiee: true };
      }
      if (e.sortie) {
        const contrat = changements.filter((x) => INCOMPATIBLES_SORTIE.includes(x.cle)).map((x) => x.libelle);
        if (contrat.length) erreur("sortie", `À importer séparément de : ${contrat.join(", ")}. Ces données changent le contrat auquel la sortie met fin.`);
      }
      // Dates lues comme numéros de série Excel : affichées en clair.
      for (const c of renseignees) if (c.controle.type === "date" && nouvelles.has(c.id)) cellules[c.id] = { ...cellules[c.id]!, valeur: afficher(c, nouvelles.get(c.id)!, ctx) };
    }

    const etat = Object.values(cellules).some((c) => c?.erreur) ? "ERREUR" : changements.length ? "MODIFIEE" : "IDENTIQUE";
    if (etat === "MODIFIEE") ecritures.push(e);
    resultat.push({ numero: l.numero, salarie: salarie ? `${salarie.prenom} ${nomPropre(salarie.nom)}` : null, etat, cellules, changements });
  }

  return {
    analyse: {
      ok: true,
      lignes: resultat,
      erreurs: resultat.reduce((n, l) => n + Object.values(l.cellules).filter((c) => c?.erreur).length, 0),
      modifiees: resultat.filter((l) => l.etat === "MODIFIEE").length,
      identiques: resultat.filter((l) => l.etat === "IDENTIQUE").length,
    },
    ecritures,
  };
}

/** Écrit les seules colonnes modifiées d'un salarié. Les noms de colonnes viennent de la configuration. */
async function ecrire(client: PoolClient, e: Ecriture, idAuteur: number) {
  const affectations = (colonnes: Colonnes, decalage: number) => Object.keys(colonnes).map((c, i) => `${c} = $${i + decalage}`).join(", ");
  const sortieHorsContrat = await lireSortieHorsContrat(client, e.idc);
  if (Object.keys(e.salarie).length) {
    await client.query(`update public.collaborateurs set ${affectations(e.salarie, 2)}, updated_at = now() where id_collaborateur = $1`, [e.idc, ...Object.values(e.salarie)]);
  }
  if (Object.keys(e.periode).length) {
    await client.query(
      `update public.adp_periodes_contrat set ${affectations(e.periode, 3)}, modifie_le = now() where id = $1 and id_collaborateur = $2`,
      [e.idPeriode, e.idc, ...Object.values(e.periode)],
    );
  }
  if (e.premiere) {
    await client.query(
      `update public.adp_periodes_contrat set date_debut = $3::date, essai_fin_prevue = $4::date, modifie_le = now() where id = $1 and id_collaborateur = $2`,
      [e.premiere.id, e.idc, e.premiere.debut, e.premiere.essai],
    );
  }
  const dossier = Object.keys(e.dossier);
  if (dossier.length) {
    await client.query(
      `insert into public.adp_dossiers_personnels (id_collaborateur, id_auteur, modifie_le, ${dossier.join(", ")})
       values ($1, $2, now(), ${dossier.map((_, i) => `$${i + 3}`).join(", ")})
       on conflict (id_collaborateur) do update set
         ${dossier.map((c) => `${c} = excluded.${c}`).join(", ")}, id_auteur = excluded.id_auteur, modifie_le = now()`,
      [e.idc, idAuteur, ...Object.values(e.dossier)],
    );
  }
  // Poste, service, type de contrat, manager, ancienneté… de la fiche centrale : recopiés de la période en vigueur ; date de fin, de la dernière.
  if (Object.keys(e.periode).length || "date_embauche" in e.salarie) await synchroniserSalarie(client, e.idc, sortieHorsContrat);
  // En dernier : la sortie clôt le contrat tel que cette ligne l'a laissé.
  if (e.sortie) {
    const { enregistrerSortieDans } = await import("@/workflows/sortie-masse");
    await enregistrerSortieDans(client, idAuteur, { salarie: e.idc, motif: "LICENCIEMENT", fin: e.sortie });
  }
}

/** Étape 2 : contrôle à blanc. Aucune écriture en base. */
export async function analyserImport(brut: unknown): Promise<ResultatAnalyse> {
  await exigerAccesContrats();
  const lignes = lireLignes(brut);
  if (typeof lignes === "string") return { ok: false, erreur: lignes };
  return (await analyser(db(), lignes)).analyse;
}

/**
 * Étape 3 : réanalyse le fichier dans une transaction (la base a pu changer depuis le contrôle) et applique
 * les mises à jour des seules lignes vertes, même si d'autres lignes sont en erreur (import partiel).
 */
export async function enregistrerImport(brut: unknown): Promise<ResultatEnregistrement> {
  const u = await exigerAccesContrats();
  const lignes = lireLignes(brut);
  if (typeof lignes === "string") return { ok: false, erreur: lignes };

  // Aucune écriture si aucune ligne valide : la transaction est alors validée à vide.
  const r = await enTransaction(async (client) => {
    // Sorties : fiches tenues avant l'analyse, pour qu'un double envoi trouve la première sortie et rejette sa ligne.
    const sortants = lignes.filter((l) => !estVide(l.cellules.sortie)).flatMap((l) => matriculeValide(String(l.cellules[CLE_MATRICULE] ?? "").trim()) ?? []);
    if (sortants.length) await client.query("select 1 from public.collaborateurs where id_collaborateur = any($1::int[]) order by id_collaborateur for update", [sortants]);
    const { analyse, ecritures } = await analyser(client, lignes);
    if (ecritures.length === 0) {
      return { ok: false as const, erreur: "Aucune ligne valide à enregistrer : corrigez les lignes en erreur ou les données sont déjà à jour.", analyse };
    }
    for (const e of ecritures) await ecrire(client, e, u.id);
    return { ok: true as const, analyse, misAJour: ecritures.length, sorties: ecritures.filter((e) => e.sortie).map((e) => e.idc) };
  }).catch((e: unknown) => {
    // Le code seul : le détail d'une erreur SQL peut contenir la ligne refusée.
    console.error("enregistrerImport", (e as { code?: string })?.code ?? (e as Error)?.name);
    return { ok: false as const, erreur: "Enregistrement impossible : erreur technique, aucune ligne n'a été modifiée." };
  });
  if (!r.ok) return r;
  // Une sortie change aussi les effectifs, les accès et les plannings des autres modules.
  revalidatePath(r.sorties.length ? "/" : "/administration", "layout");
  // Certificats de travail : un PDF par sortie, sans faire attendre la réponse. Interrompu, le reste est repris par la tâche quotidienne.
  const { sorties } = r;
  if (sorties.length) after(async () => (await import("@/workflows/sortie-masse")).certifierSalaries(sorties));
  const { analyse, misAJour } = r;
  const rejetees = analyse.lignes.filter((l) => l.etat === "ERREUR");
  return {
    ok: true,
    misAJour,
    inchanges: analyse.identiques,
    lignesRejetees: rejetees.map((l) => l.numero),
    rejets: rejetees.flatMap((l) =>
      CHAMPS_IMPORT.flatMap(({ id, columnKey }) => {
        const cellule = l.cellules[id];
        return cellule?.erreur ? [{ numero: l.numero, matricule: l.cellules[CLE_MATRICULE]?.valeur ?? "", colonne: columnKey, motif: cellule.erreur }] : [];
      }),
    ),
  };
}
