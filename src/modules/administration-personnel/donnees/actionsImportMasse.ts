"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { nomPropre } from "@/core/auth/identite";
import { db, enTransaction } from "@/core/db";
import { exigerAccesContrats, synchroniserSalarie } from "./contrats";
import { formaterEuros, normaliser } from "./formats";
import { lireReferentiels, referentielsMigres } from "./referentiels";
import { libelleDe } from "./reglesReferentiels";
import { CATEGORIES, STATUTS, TYPES_CONTRAT, lireSalaire } from "./reglesContrat";
import {
  CELLULE_MAX,
  CLES_IMPORT,
  COLONNES_IMPORT,
  LIGNES_MAX,
  estVide,
  type Analyse,
  type CelluleAnalysee,
  type Changement,
  type CleImport,
  type CleModifiable,
  type LigneAnalysee,
  type LigneFichier,
  type ResultatAnalyse,
  type ResultatEnregistrement,
} from "./reglesImportMasse";

/*
 * Import en masse (service RH et RH_ADMIN, comme la gestion des contrats).
 * 1. analyserImport : contrôle à blanc (aucune écriture), comparaison cellule par cellule avec la base.
 * 2. enregistrerImport : refait toute l'analyse dans une transaction (import partiel) : seules les lignes vertes
 *    sont écrites, et seulement leurs colonnes renseignées ET différentes de la base ; les lignes en erreur sont
 *    rejetées et listées dans le bilan, les lignes inchangées ne sont pas réécrites.
 * Les valeurs portent sur la période de contrat en vigueur, recopiée ensuite dans la table centrale
 * (synchroniserSalarie) ; salaire et ETP sont aussi écrits dans la table centrale, qui les expose (dossier, GTA).
 */

type Requeteur = Pick<PoolClient, "query">;

/** Colonne SQL de adp_periodes_contrat écrite pour chaque colonne de la matrice. */
const COLONNE_SQL: Record<CleModifiable, string> = {
  poste: "intitule_poste",
  service: "code_service",
  type_contrat: "type_contrat",
  categorie: "categorie",
  statut_cadre: "statut_cadre",
  cycle_travail: "cycle_travail",
  etp: "etp",
  salaire_brut: "salaire_brut",
  lieu_travail: "lieu_travail",
  manager_email: "manager_id",
  rh_referent_email: "rh_referent_id",
  rrh_referent_email: "rrh_referent_id",
};
const LIBELLES = Object.fromEntries(COLONNES_IMPORT.map((c) => [c.cle, c.libelle])) as Record<CleImport, string>;

type Salarie = {
  id: number;
  nom: string;
  prenom: string;
  taux: number;
  salaire_central: number;
  id_periode: number | null;
  type_contrat: string | null;
  date_fin: string | null;
  code_service: string | null;
  intitule_poste: string | null;
  categorie: string | null;
  statut_cadre: string | null;
  cycle_travail: string | null;
  etp: number | null;
  salaire_brut: number | null;
  lieu_travail: string | null;
  manager_id: number | null;
  rh_referent_id: number | null;
  rrh_referent_id: number | null;
};
type Personne = { id: number; nom: string; prenom: string; email: string; code_service: string; present: boolean };
type Valeur = string | number | null;
type Ecriture = { idc: number; idPeriode: number; colonnes: Partial<Record<CleModifiable, Valeur>> };

/** Comparaison des libellés d'énumérations : sans casse, accents, espaces, tirets ni soulignés. */
const cle = (s: string) => normaliser(s).replace(/[\s_\-’'.]+/g, "");
const trouver = (texte: string, choix: [code: string, ...libelles: string[]][]) =>
  choix.find(([code, ...libelles]) => [code, ...libelles].some((l) => cle(l) === cle(texte)))?.[0] ?? null;

const fr2 = (n: number) => n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nomPersonne = (p: Pick<Personne, "prenom" | "nom" | "id"> | undefined, id: number | null) =>
  id === null ? "—" : p ? `${p.prenom} ${nomPropre(p.nom)} (${p.id})` : `Matricule ${id}`;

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
    for (const c of CLES_IMPORT) {
      const v = (cellules as Record<string, unknown>)[c];
      if (v === undefined || v === null) continue;
      if (typeof v !== "string" || v.length > CELLULE_MAX) return `Ligne ${numero} : cellule « ${c} » trop longue ou invalide.`;
      propres[c] = v;
    }
    lignes.push({ numero, cellules: propres });
  }
  return lignes;
}

/** Données actuelles des matricules du fichier, avec la période en vigueur (même choix que synchroniserSalarie). */
async function lireSalaries(q: Requeteur, ids: number[]): Promise<Map<number, Salarie>> {
  const { rows } = await q.query<Salarie>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.taux_temps_travail::float8 as taux,
            c.salaire_brut_mensuel::float8 as salaire_central,
            p.id::int as id_periode, p.type_contrat, p.date_fin::text, p.code_service, p.intitule_poste, p.categorie,
            p.statut_cadre, p.cycle_travail, p.etp::float8, p.salaire_brut::float8, p.lieu_travail,
            p.manager_id, p.rh_referent_id, p.rrh_referent_id
       from public.collaborateurs c
       left join lateral (
         select pc.* from public.adp_periodes_contrat pc, (select (now() at time zone 'Europe/Paris')::date as jour) j
          where pc.id_collaborateur = c.id_collaborateur
          order by (pc.date_debut <= j.jour) desc, case when pc.date_debut <= j.jour then pc.date_debut end desc nulls last,
                   pc.date_debut, pc.id desc
          limit 1) p on true
      where c.id_collaborateur = any($1::int[])`,
    [ids],
  );
  return new Map(rows.map((r) => [r.id, r]));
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

const matriculeValide = (t: string) => (/^[1-9]\d{0,8}$/.test(t) ? Number(t) : null);

/** Analyse complète, sans écriture. Renvoie aussi, côté serveur uniquement, les mises à jour à appliquer. */
async function analyser(q: Requeteur, lignes: LigneFichier[]): Promise<{ analyse: Analyse; ecritures: Ecriture[] }> {
  const t = (l: LigneFichier, c: CleImport) => String(l.cellules[c] ?? "").trim();

  // Matricules du fichier, doublons compris.
  const occurrences = new Map<number, number[]>();
  for (const l of lignes) {
    const id = matriculeValide(t(l, "matricule"));
    if (id !== null) occurrences.set(id, [...(occurrences.get(id) ?? []), l.numero]);
  }
  const salaries = await lireSalaries(q, [...occurrences.keys()]);

  // Rattachements cités dans le fichier et rattachements actuels (libellés « Avant »).
  const cles = ["manager_email", "rh_referent_email", "rrh_referent_email"] as const;
  const idsCites = new Set<number>();
  const emailsCites = new Set<string>();
  for (const l of lignes) {
    for (const c of cles) {
      const v = t(l, c);
      if (!v) continue;
      const id = matriculeValide(v);
      if (id !== null) idsCites.add(id);
      else emailsCites.add(v.toLowerCase());
    }
  }
  for (const s of salaries.values()) for (const id of [s.manager_id, s.rh_referent_id, s.rrh_referent_id]) if (id) idsCites.add(id);
  const personnes = await lirePersonnes(q, [...idsCites], [...emailsCites]);

  // Référentiels du Paramétrage : un élément désactivé n'est accepté que s'il est déjà celui du salarié.
  const migre = await referentielsMigres();
  const refs = await lireReferentiels();
  const { rows: postes } = await q.query<{ code_service: string; intitule: string; actif: boolean }>(
    `select code_service, intitule, ${migre ? "actif" : "true as actif"} from public.adp_postes`,
  );
  const sites = refs.sites;
  const { rows: cycles } = await q.query<{ code: string; actif: boolean }>("select code, actif from public.gta_cycles_travail");

  const services = refs.services.map((s) => [s.code, s.libelle] as [string, string]);
  const libelleService = (code: string) => libelleDe(refs.services, code);
  const types = TYPES_CONTRAT.map((tc) => [tc] as [string]);
  const categories = Object.entries(CATEGORIES).map(([code, l]) => [code, l, l.split(" (")[0]] as [string, ...string[]]);
  const statuts = Object.entries(STATUTS).map(([code, l]) => [code, l] as [string, string]);

  const resultat: LigneAnalysee[] = [];
  const ecritures: Ecriture[] = [];

  for (const l of lignes) {
    const cellules: LigneAnalysee["cellules"] = {};
    for (const c of CLES_IMPORT) if (!estVide(l.cellules[c])) cellules[c] = { valeur: t(l, c) };
    const erreur = (c: CleImport, message: string) => {
      cellules[c] = { valeur: t(l, c), erreur: message };
    };

    // 1. Matricule : obligatoire, unique dans le fichier, connu en base, avec une période de contrat.
    const brutMatricule = t(l, "matricule");
    const idc = matriculeValide(brutMatricule);
    const salarie = idc === null ? undefined : salaries.get(idc);
    if (!brutMatricule) erreur("matricule", "Matricule obligatoire : c'est la clé de recherche du salarié.");
    else if (idc === null) erreur("matricule", "Matricule invalide : nombre entier attendu.");
    else if ((occurrences.get(idc) ?? []).length > 1)
      erreur("matricule", `Matricule présent plusieurs fois dans le fichier (lignes ${occurrences.get(idc)!.join(", ")}).`);
    else if (!salarie) erreur("matricule", "Matricule introuvable en base.");
    else if (salarie.id_periode === null)
      erreur("matricule", "Ce salarié n'a aucune période de contrat (Freelance) : créez d'abord son contrat dans l'écran Contrats.");

    const renseignees = CLES_IMPORT.filter((c) => c !== "matricule" && !estVide(l.cellules[c])) as CleModifiable[];
    if (brutMatricule && renseignees.length === 0 && !cellules.matricule?.erreur) {
      erreur("matricule", "Aucune donnée à modifier sur cette ligne : seul le matricule est renseigné.");
    }

    // 2. Formats, indépendamment du salarié.
    const nouvelles: Partial<Record<CleModifiable, Valeur>> = {};
    for (const c of renseignees) {
      const v = t(l, c);
      switch (c) {
        case "service": {
          const code = trouver(v, services);
          if (!code) erreur(c, `Service inconnu « ${v} » : codes attendus ${refs.services.filter((x) => x.actif).map((x) => x.code).join(", ")}.`);
          else if (!refs.services.find((x) => x.code === code)?.actif && code !== salarie?.code_service)
            erreur(c, `Le service ${code} est désactivé dans le Paramétrage.`);
          else nouvelles.service = code;
          break;
        }
        case "type_contrat": {
          const code = trouver(v, types);
          if (code) nouvelles.type_contrat = code;
          else erreur(c, `Type de contrat invalide « ${v} » : CDI, CDD, Alternance ou Stage.`);
          break;
        }
        case "categorie": {
          const code = trouver(v, categories);
          if (code) nouvelles.categorie = code;
          else erreur(c, `Catégorie invalide « ${v} » : EMPLOYE, TAM ou CADRE.`);
          break;
        }
        case "statut_cadre": {
          const code = trouver(v, statuts);
          if (code) nouvelles.statut_cadre = code;
          else erreur(c, `Statut invalide « ${v} » : CADRE ou NON_CADRE.`);
          break;
        }
        case "cycle_travail": {
          const cycle = cycles.find((cy) => cle(cy.code) === cle(v));
          if (!cycle) erreur(c, `Cycle de travail inconnu de la GTA « ${v} » : ${cycles.map((cy) => cy.code).join(", ")}.`);
          else if (!cycle.actif && cycle.code !== salarie?.cycle_travail) erreur(c, `Le cycle ${cycle.code} est inactif dans la GTA.`);
          else nouvelles.cycle_travail = cycle.code;
          break;
        }
        case "etp": {
          const pourcent = v.endsWith("%");
          const n = Number(v.replace("%", "").replace(/\s/g, "").replace(",", "."));
          const etp = pourcent ? n / 100 : n;
          const arrondi = Math.round(etp * 100) / 100;
          if (!v.replace("%", "").trim() || !Number.isFinite(etp) || etp <= 0 || etp > 1 || Math.abs(arrondi - etp) > 1e-9) {
            erreur(c, "ETP non numérique ou hors bornes : nombre entre 0,01 et 1 (deux décimales au plus), ou pourcentage.");
          } else nouvelles.etp = arrondi;
          break;
        }
        case "salaire_brut": {
          const s = lireSalaire(v.replace(/€/g, ""));
          if (s === null) erreur(c, "Salaire brut non numérique ou négatif (ex. 2850 ou 2 850,50).");
          else nouvelles.salaire_brut = s;
          break;
        }
        case "lieu_travail": {
          // Depuis la migration 0035 : un site actif du Paramétrage (ou le lieu actuel du salarié).
          const site = sites.find((x) => cle(x.libelle) === cle(v) && (x.actif || x.libelle === salarie?.lieu_travail));
          if (v.length > 120) erreur(c, "Lieu de travail trop long (120 caractères au plus).");
          else if (migre && !site && v !== salarie?.lieu_travail)
            erreur(c, `Site inconnu ou désactivé « ${v} » : sites actifs ${sites.filter((x) => x.actif).map((x) => x.libelle).join(", ") || "aucun"}.`);
          else nouvelles.lieu_travail = site?.libelle ?? v;
          break;
        }
          break;
        case "poste":
          nouvelles.poste = v; // Contrôlé avec le service final ci-dessous.
          break;
        case "manager_email":
        case "rh_referent_email":
        case "rrh_referent_email": {
          const id = matriculeValide(v);
          const p = id !== null ? personnes.parId.get(id) : personnes.parEmail.get(v.toLowerCase());
          const rh = c !== "manager_email";
          const qui = LIBELLES[c];
          if (id === null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) erreur(c, `${qui} : e-mail invalide « ${v} ».`);
          else if (!p) erreur(c, `${qui} introuvable : « ${v} » ne correspond à aucun salarié.`);
          else if (idc !== null && p.id === idc) erreur(c, `Le salarié ne peut pas être son propre ${qui.toLowerCase()}.`);
          else if (!p.present) erreur(c, `${qui} : ${p.prenom} ${nomPropre(p.nom)} a quitté l'entreprise.`);
          else if (rh && p.code_service !== "RH") erreur(c, `${qui} : ${p.prenom} ${nomPropre(p.nom)} n'appartient pas au service RH.`);
          else nouvelles[c] = p.id;
          break;
        }
      }
    }

    // 3. Cohérence avec la période en vigueur, puis comparaison avec la base.
    const changements: Changement[] = [];
    const ecriture: Ecriture["colonnes"] = {};
    if (salarie && salarie.id_periode !== null && !cellules.matricule?.erreur) {
      const serviceFinal = (nouvelles.service as string | undefined) ?? salarie.code_service!;
      if ("poste" in nouvelles || "service" in nouvelles) {
        const voulu = (nouvelles.poste as string | undefined) ?? salarie.intitule_poste!;
        const poste = postes.find(
          (p) =>
            p.code_service === serviceFinal &&
            cle(p.intitule) === cle(voulu) &&
            (p.actif || (p.code_service === salarie.code_service && p.intitule === salarie.intitule_poste)),
        );
        if (poste) nouvelles.poste = poste.intitule;
        else if (cellules.poste)
          erreur("poste", `Poste « ${voulu} » absent ou désactivé dans le référentiel du service ${libelleService(serviceFinal)} (${serviceFinal}).`);
        else if (!cellules.service?.erreur)
          erreur("service", `Le poste actuel « ${voulu} » n'existe pas dans le service ${serviceFinal} : renseignez aussi la colonne poste.`);
      }
      if (nouvelles.type_contrat === "CDI" && salarie.date_fin && salarie.type_contrat !== "CDI") {
        erreur("type_contrat", `Un CDI n'a pas de date de fin (contrat actuel jusqu'au ${salarie.date_fin.split("-").reverse().join("/")}) : utilisez « Embauche CDI » dans l'écran Contrats.`);
      }

      const personne = (id: number | null) => nomPersonne(id === null ? undefined : personnes.parId.get(id), id);
      const affichage: Record<CleModifiable, (v: Valeur) => string> = {
        poste: (v) => String(v ?? "—"),
        service: (v) => (v ? `${libelleService(String(v))} (${v})` : "—"),
        type_contrat: (v) => String(v ?? "—"),
        categorie: (v) => (v ? CATEGORIES[v as keyof typeof CATEGORIES] ?? String(v) : "—"),
        statut_cadre: (v) => (v ? STATUTS[v as keyof typeof STATUTS] ?? String(v) : "—"),
        cycle_travail: (v) => String(v ?? "—"),
        etp: (v) => (v === null ? "—" : fr2(Number(v))),
        salaire_brut: (v) => (v === null ? "—" : formaterEuros(Number(v))),
        lieu_travail: (v) => String(v ?? "—"),
        manager_email: (v) => personne(v as number | null),
        rh_referent_email: (v) => personne(v as number | null),
        rrh_referent_email: (v) => personne(v as number | null),
      };
      const actuelles: Record<CleModifiable, Valeur> = {
        poste: salarie.intitule_poste,
        service: salarie.code_service,
        type_contrat: salarie.type_contrat,
        categorie: salarie.categorie,
        statut_cadre: salarie.statut_cadre,
        cycle_travail: salarie.cycle_travail,
        // ETP et salaire : la période peut être vide, la table centrale fait alors foi.
        etp: salarie.etp ?? salarie.taux,
        salaire_brut: salarie.salaire_brut ?? salarie.salaire_central,
        lieu_travail: salarie.lieu_travail,
        manager_email: salarie.manager_id,
        rh_referent_email: salarie.rh_referent_id,
        rrh_referent_email: salarie.rrh_referent_id,
      };
      for (const c of renseignees) {
        if (cellules[c]?.erreur || !(c in nouvelles)) continue;
        const apres = nouvelles[c]!;
        let change = apres !== actuelles[c];
        // Salaire et ETP sont aussi lus dans la table centrale : un écart avec elle est une modification.
        if (c === "etp") change = apres !== salarie.etp || apres !== salarie.taux;
        if (c === "salaire_brut") change = apres !== salarie.salaire_brut || apres !== salarie.salaire_central;
        if (!change) continue;
        ecriture[c] = apres;
        changements.push({ cle: c, libelle: LIBELLES[c], avant: affichage[c](actuelles[c]), apres: affichage[c](apres) });
        cellules[c] = { ...(cellules[c] as CelluleAnalysee), modifiee: true };
      }
    }

    const enErreur = Object.values(cellules).some((c) => c?.erreur);
    const etat = enErreur ? "ERREUR" : changements.length ? "MODIFIEE" : "IDENTIQUE";
    if (etat === "MODIFIEE") ecritures.push({ idc: idc!, idPeriode: salarie!.id_periode!, colonnes: ecriture });
    resultat.push({
      numero: l.numero,
      salarie: salarie ? `${salarie.prenom} ${nomPropre(salarie.nom)}` : null,
      etat,
      cellules,
      changements,
    });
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
  await exigerAccesContrats();
  const lignes = lireLignes(brut);
  if (typeof lignes === "string") return { ok: false, erreur: lignes };

  // Aucune écriture si aucune ligne valide : la transaction est alors validée à vide.
  const r = await enTransaction(async (client) => {
    const { analyse, ecritures } = await analyser(client, lignes);
    if (ecritures.length === 0) {
      return { ok: false as const, erreur: "Aucune ligne valide à enregistrer : corrigez les lignes en erreur ou les données sont déjà à jour.", analyse };
    }
    for (const e of ecritures) {
      const cles = Object.keys(e.colonnes) as CleModifiable[];
      const valeurs = cles.map((c) => e.colonnes[c]);
      await client.query(
        `update public.adp_periodes_contrat
            set ${cles.map((c, i) => `${COLONNE_SQL[c]} = $${i + 3}`).join(", ")}, modifie_le = now()
          where id = $1 and id_collaborateur = $2`,
        [e.idPeriode, e.idc, ...valeurs],
      );
      if ("salaire_brut" in e.colonnes || "etp" in e.colonnes) {
        await client.query(
          `update public.collaborateurs
              set salaire_brut_mensuel = coalesce($2::numeric, salaire_brut_mensuel),
                  taux_temps_travail = coalesce($3::numeric, taux_temps_travail), updated_at = now()
            where id_collaborateur = $1`,
          [e.idc, e.colonnes.salaire_brut ?? null, e.colonnes.etp ?? null],
        );
      }
      await synchroniserSalarie(client, e.idc);
    }
    return { ok: true as const, analyse, misAJour: ecritures.length };
  });
  if (!r.ok) return r;
  revalidatePath("/administration", "layout");
  const { analyse, misAJour } = r;
  const enErreur = analyse.lignes.filter((l) => l.etat === "ERREUR");
  return {
    ok: true,
    misAJour,
    inchanges: analyse.identiques,
    lignesRejetees: enErreur.map((l) => l.numero),
    rejets: enErreur.flatMap((l) =>
      CLES_IMPORT.flatMap((c) => {
        const cellule = l.cellules[c];
        return cellule?.erreur
          ? [{ numero: l.numero, matricule: l.cellules.matricule?.valeur ?? "", colonne: c, motif: cellule.erreur }]
          : [];
      }),
    ),
  };
}
