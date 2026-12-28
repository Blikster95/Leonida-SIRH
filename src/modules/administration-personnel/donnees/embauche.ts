import "server-only";
import type { PoolClient } from "pg";
import { nomPropre } from "@/core/auth/identite";
import { EN_POSTE, PRESENT, type Role, type Utilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import { DATE_ISO, aujourdhuiParis } from "@/core/outils";
import { salarieConserve } from "@/core/securite";
import { lireCyclesContrat, lireLieux, lirePostes, lireRattachables, synchroniserSalarie } from "./contrats";
import { insererPeriode, validerPeriode } from "./ecriturePeriode";
import { lireReport } from "./finEssai";
import { lireReferentiels } from "./referentiels";
import { TELEPHONE } from "./reglesDossier";
import { ADHESIONS, OPTIONS_MUTUELLE, erreursProtection, normaliserProtection, parDefaut, type ParametresProtection } from "./reglesProtection";
import { proposes } from "./reglesReferentiels";
import {
  CATEGORIES,
  STATUTS,
  TYPES_CONTRAT,
  ajouterMois,
  estDate,
  finEssaiPrevue,
  valeursVierges,
  type Categorie,
  type Rattachable,
  type ValeursPeriode,
} from "./reglesContrat";

/*
 * Fiche d'un futur salarié : création (fiche, première période de contrat, protection sociale), report et date d'arrivée.
 * Appelé par le module Parcours (`src/workflows/embauche.ts`), dans SA transaction : un refus lève `RefusEmbauche`, qui l'annule en
 * entier. L'appelant vérifie d'abord les droits (service RH ou RH_ADMIN).
 */

export class RefusEmbauche extends Error {}

export const DOMAINE_EMAIL = "@leonida.fr";

/** Classifications proposées par catégorie (`collaborateurs.niveau_classification` ; le tableau de bord lit le premier mot). */
const CLASSIFICATIONS: Record<Categorie, string[]> = {
  EMPLOYE: ["Employé Junior", "Employé Confirmé", "Employé Senior", "Employé Expert"],
  TAM: ["TAM Junior", "TAM Confirmé", "TAM Senior", "TAM Expert"],
  CADRE: ["Cadre Confirmé", "Cadre Senior", "Cadre Expert", "Cadre Dirigeant"],
};

/** Saisie du formulaire (texte, comme les champs). `email` vide : adresse proposée. */
export type SaisieEmbauche = Pick<
  ValeursPeriode,
  | "type_contrat"
  | "date_debut"
  | "date_fin"
  | "code_service"
  | "intitule_poste"
  | "categorie"
  | "statut_cadre"
  | "cycle_travail"
  | "etp"
  | "salaire_brut"
  | "lieu_travail"
  | "manager_id"
  | "rh_referent_id"
  | "rrh_referent_id"
  /** Égale à la date d'arrivée par défaut ; écrite dans la date d'ancienneté manuelle du contrat. */
  | "anciennete_manuelle"
> & {
  nom: string;
  prenom: string;
  date_naissance: string;
  email: string;
  /** Coordonnées personnelles, facultatives : écrites dans le dossier personnel. */
  email_perso: string;
  telephone_perso: string;
  profil_acces: Role;
  niveau_classification: string;
  solde_cp: string;
  /** Couverture de départ (mutuelle et prévoyance) ; les ayants droit s'ajoutent ensuite dans l'onglet Protection sociale. */
  protection: ProtectionEmbauche;
};
export type ProtectionEmbauche = Omit<ParametresProtection, "ayants_droit">;

/** Fiche existante au même nom et à la même date de naissance. */
export type Homonyme = { id: number; nom: string; prenom: string; poste: string; embauche: string; fin: string | null; sorti: boolean };

const propre = (v: unknown) => String(v ?? "").normalize("NFC").trim().replace(/\s+/g, " ");
const sansAccent = (s: string) =>
  s.toLowerCase().replaceAll("œ", "oe").replaceAll("æ", "ae").replaceAll("ß", "ss").normalize("NFD").replace(/\p{M}/gu, "");
/** Comparaison de noms : ni casse, ni accent, ni tiret, ni espace. */
const cleNom = (s: string) => sansAccent(s).replace(/[^a-z]/g, "");
const NOM = /^\p{L}[\p{L} '’-]*$/u;
const EMAIL = /^[a-z0-9]+(?:[._-][a-z0-9]+)*@leonida\.fr$/;

/** « Élodie », « Le Goff » → « elodie.legoff » ; vide si une des deux parties n'a aucune lettre latine. */
function racineEmail(prenom: string, nom: string) {
  const partie = (s: string) => sansAccent(s).replace(/[^a-z-]/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "");
  const [p, n] = [partie(prenom), partie(nom)];
  return p && n ? `${p}.${n}` : "";
}

/** Première adresse libre : prenom.nom, puis prenom.nom2, prenom.nom3… ; vide si le nom ne permet pas d'en proposer. */
export async function proposerEmail(client: Pick<PoolClient, "query">, prenom: string, nom: string): Promise<string> {
  const racine = racineEmail(propre(prenom), propre(nom));
  if (!racine) return "";
  const { rows } = await client.query<{ email: string }>("select lower(email) as email from public.collaborateurs where starts_with(lower(email), $1)", [racine]);
  const pris = new Set(rows.map((r) => r.email));
  let n = 1;
  while (pris.has(`${racine}${n > 1 ? n : ""}${DOMAINE_EMAIL}`)) n++;
  return `${racine}${n > 1 ? n : ""}${DOMAINE_EMAIL}`;
}

/** Listes du formulaire « Nouvelle embauche » ; droits vérifiés par `lireRattachables`. */
export async function lireListesEmbauche() {
  const [rattachables, enPoste, refs, postes, cycles, lieux] = await Promise.all([
    lireRattachables(),
    db().query<{ id: number }>(`select c.id_collaborateur as id from public.collaborateurs c where ${EN_POSTE}`),
    lireReferentiels(),
    lirePostes(),
    lireCyclesContrat(),
    lireLieux(),
  ]);
  const { services } = refs;
  const { mutuelle, motif_dispense, contrat_mutuelle, option_mutuelle, prevoyance, formule_prevoyance } = parDefaut(refs);
  // Un futur salarié n'est proposé ni comme manager, ni comme référent, avant son arrivée.
  const ids = new Set(enPoste.rows.map((r) => r.id));
  const presents = (liste: Rattachable[]) => liste.filter((r) => ids.has(r.id));
  return {
    // Un service sans poste actif ne permet pas d'embaucher.
    services: services.filter((s) => s.actif && postes[s.code]?.length).map(({ code, libelle }) => ({ code, libelle })),
    postes,
    cycles: cycles.map(({ code, libelle }) => ({ code, libelle })),
    lieux,
    managers: presents(rattachables.managers),
    rh: presents(rattachables.rh),
    rrh: presents(rattachables.rrh),
    typesContrat: [...TYPES_CONTRAT],
    categories: CATEGORIES,
    statuts: STATUTS,
    classifications: CLASSIFICATIONS,
    protection: {
      mutuelle: proposes(refs.mutuelle),
      prevoyance: proposes(refs.prevoyance),
      motifsDispense: proposes(refs.motifsDispense),
      adhesions: ADHESIONS,
      options: OPTIONS_MUTUELLE,
      parDefaut: { mutuelle, motif_dispense, contrat_mutuelle, option_mutuelle, prevoyance, formule_prevoyance } satisfies ProtectionEmbauche,
    },
    domaine: DOMAINE_EMAIL,
  };
}
export type ListesEmbauche = Awaited<ReturnType<typeof lireListesEmbauche>>;

/** Bornes de saisie de l'arrivée : une année mal tapée créerait une fiche introuvable, ou déjà échue. */
function controlerArrivee(date: string) {
  const jour = aujourdhuiParis();
  if (!estDate(date)) throw new RefusEmbauche("La date d'arrivée est obligatoire.");
  if (date < ajouterMois(jour, -12) || date > ajouterMois(jour, 24)) {
    throw new RefusEmbauche("La date d'arrivée doit être comprise entre un an avant et deux ans après aujourd'hui : vérifiez l'année.");
  }
}

async function chercherHomonymes(client: PoolClient, nom: string, naissance: string): Promise<Homonyme[]> {
  const { rows } = await client.query<Homonyme>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.intitule_poste as poste, c.date_embauche::text as embauche, c.date_fin_contrat::text as fin,
            not ${PRESENT} as sorti
       from public.collaborateurs c where c.date_naissance = $1::date and ${salarieConserve("c")} order by c.id_collaborateur`,
    [naissance],
  );
  return rows.filter((r) => cleNom(r.nom) === cleNom(nom)).map((r) => ({ ...r, nom: nomPropre(r.nom) }));
}

/** Couverture saisie, mêmes contrôles que l'onglet Protection sociale. */
async function controlerProtection(s: SaisieEmbauche) {
  const refs = await lireReferentiels();
  const t = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const p = s.protection ?? parDefaut(refs);
  const v = normaliserProtection(
    {
      date_debut: s.date_debut, date_fin: "", mutuelle: t(p.mutuelle), motif_dispense: t(p.motif_dispense), contrat_mutuelle: t(p.contrat_mutuelle),
      option_mutuelle: t(p.option_mutuelle), prevoyance: t(p.prevoyance), formule_prevoyance: t(p.formule_prevoyance), ayants_droit: [],
    },
    refs,
  );
  const [erreur] = Object.values(erreursProtection(v, refs));
  if (erreur) throw new RefusEmbauche(`Protection sociale : ${erreur}`);
  return v;
}

/**
 * Crée la fiche, sa première période de contrat, sa protection sociale (déclencheur de la migration 0022) et ses coordonnées personnelles. `homonymes` : rien n'est
 * écrit, l'utilisateur doit confirmer (`confirme`) ou reprendre l'ancienne fiche.
 */
export async function creerFicheSalarie(
  client: PoolClient,
  auteur: Pick<Utilisateur, "id" | "role">,
  s: SaisieEmbauche,
  confirme: boolean,
): Promise<{ homonymes: Homonyme[] } | { id: number; email: string }> {
  if (!s || typeof s !== "object") throw new RefusEmbauche("Formulaire invalide.");
  const nom = propre(s.nom);
  const prenom = propre(s.prenom);
  for (const [v, libelle] of [[nom, "nom"], [prenom, "prénom"]]) {
    if (!v) throw new RefusEmbauche(`Le ${libelle} est obligatoire.`);
    if (v.length > 80 || !NOM.test(v)) throw new RefusEmbauche(`Le ${libelle} ne peut contenir que des lettres, espaces, tirets et apostrophes (80 caractères au plus).`);
  }
  controlerArrivee(s.date_debut);
  const naissance = s.date_naissance;
  if (!estDate(naissance)) throw new RefusEmbauche("La date de naissance est obligatoire.");
  const ageMin = s.type_contrat === "Alternance" || s.type_contrat === "Stage" ? 15 : 16;
  if (ajouterMois(naissance, ageMin * 12) > s.date_debut || ajouterMois(naissance, 90 * 12) < s.date_debut) {
    throw new RefusEmbauche(`Vérifiez la date de naissance : la personne doit avoir au moins ${ageMin} ans à son arrivée.`);
  }
  if (!["COLLABORATEUR", "MANAGER", "RH_ADMIN"].includes(s.profil_acces)) throw new RefusEmbauche("Profil d'accès invalide.");
  if (s.profil_acces !== "COLLABORATEUR" && auteur.role !== "RH_ADMIN") {
    throw new RefusEmbauche("Seul un administrateur RH peut attribuer le profil Manager ou Administrateur RH.");
  }
  if (!propre(s.salaire_brut)) throw new RefusEmbauche("Le salaire brut mensuel est obligatoire.");
  if (!propre(s.etp)) throw new RefusEmbauche("Le temps de travail (ETP) est obligatoire.");
  if (s.anciennete_manuelle && (!estDate(s.anciennete_manuelle) || s.anciennete_manuelle < "1950-01-01" || s.anciennete_manuelle > s.date_debut)) {
    throw new RefusEmbauche("La date d'ancienneté doit être valide et ne pas suivre la date d'arrivée.");
  }
  if (s.type_contrat === "CDI" && s.date_fin) throw new RefusEmbauche("Un CDI n'a pas de date de fin à l'embauche.");
  if (!Object.hasOwn(CLASSIFICATIONS, s.categorie) || !CLASSIFICATIONS[s.categorie].includes(s.niveau_classification)) {
    throw new RefusEmbauche("Choisissez une classification de la catégorie sélectionnée.");
  }
  const emailPerso = propre(s.email_perso).toLowerCase();
  if (emailPerso && (emailPerso.length > 120 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailPerso))) throw new RefusEmbauche("L'e-mail personnel est invalide.");
  const telephone = propre(s.telephone_perso);
  if (telephone && !TELEPHONE.test(telephone)) throw new RefusEmbauche("Le téléphone personnel est invalide.");
  const cpTexte = propre(s.solde_cp).replace(",", ".") || "0";
  const soldeCp = Number(cpTexte);
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(cpTexte)) throw new RefusEmbauche("Le solde de congés payés doit être compris entre 0 et 999,99 jours.");

  // Avant le verrou : ce contrôle peut lire les référentiels sur une autre connexion.
  const r = await validerPeriode(client, 0, { ...valeursVierges({ code_service: "", intitule_poste: "", cycle_travail: "" }), ...s, anciennete_manuelle: s.anciennete_manuelle || s.date_debut });
  if ("erreur" in r) throw new RefusEmbauche(r.erreur);
  const protection = await controlerProtection(s);
  const rattaches = [...new Set([s.manager_id, s.rh_referent_id, s.rrh_referent_id].filter(Boolean).map(Number))];
  const { rows: presents } = await client.query(`select 1 from public.collaborateurs c where c.id_collaborateur = any($1::int[]) and ${EN_POSTE}`, [rattaches]);
  if (presents.length !== rattaches.length) throw new RefusEmbauche("Le manager et les référents RH doivent être en poste.");

  // Une création à la fois : homonymes, e-mail et matricule sont lus sans qu'une autre création puisse s'intercaler.
  await client.query("select pg_advisory_xact_lock(hashtext('collaborateurs_matricule'))");
  if (!confirme) {
    const homonymes = await chercherHomonymes(client, nom, naissance);
    if (homonymes.length) return { homonymes };
  }

  let email = propre(s.email).toLowerCase();
  if (!email) {
    email = await proposerEmail(client, prenom, nom);
    if (!email) throw new RefusEmbauche("Aucun e-mail ne peut être proposé pour ce nom : saisissez-le.");
  } else {
    if (email.length > 120 || !EMAIL.test(email)) throw new RefusEmbauche(`L'e-mail professionnel doit être de la forme prenom.nom${DOMAINE_EMAIL}, sans accent.`);
    const { rowCount } = await client.query("select 1 from public.collaborateurs where lower(email) = $1", [email]);
    if (rowCount) throw new RefusEmbauche(`L'adresse ${email} est déjà utilisée : ${await proposerEmail(client, prenom, nom)} est libre.`);
  }

  const { rows } = await client.query<{ id: number }>("select public.parcours_prochain_matricule() as id");
  const id = rows[0].id;
  const [type, debut, fin, service, poste, , statut, cycle, etp, salaire] = r.valeurs;
  await client.query(
    `insert into public.collaborateurs (id_collaborateur, nom, prenom, email, date_naissance, date_embauche, date_fin_contrat, type_contrat, code_service,
                                        intitule_poste, niveau_classification, statut_cadre, cycle_travail, taux_temps_travail, salaire_brut_mensuel,
                                        solde_cp, solde_rtt, profil_acces)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 0, $17)`,
    [id, nom.toLocaleUpperCase("fr"), nomPropre(prenom), email, naissance, debut, fin, type, service, poste, s.niveau_classification, statut, cycle, etp, salaire, soldeCp, s.profil_acces],
  );
  if (!(await insererPeriode(client, id, r.valeurs))) throw new Error("Première période non créée.");
  // Le déclencheur de la migration 0022 a créé la période Standard : elle reçoit la couverture choisie.
  await client.query(
    `update public.adp_protection_periodes
        set mutuelle = $2, motif_dispense = nullif($3, ''), contrat_mutuelle = nullif($4, ''), option_mutuelle = nullif($5, ''), prevoyance = $6,
            formule_prevoyance = nullif($7, ''), id_auteur = $8, modifie_le = now()
      where id_collaborateur = $1`,
    [id, protection.mutuelle, protection.motif_dispense, protection.contrat_mutuelle, protection.option_mutuelle, protection.prevoyance, protection.formule_prevoyance, auteur.id],
  );
  if (emailPerso || telephone) {
    await client.query(
      "insert into public.adp_dossiers_personnels (id_collaborateur, email_perso, telephone_perso, id_auteur) values ($1, nullif($2, ''), nullif($3, ''), $4)",
      [id, emailPerso, telephone, auteur.id],
    );
  }
  // Manager, lieu et date d'ancienneté : mêmes règles que l'écran Contrats.
  await synchroniserSalarie(client, id, null);
  return { id, email };
}

/**
 * Déplace ensemble l'arrivée de la fiche, le début du premier contrat (fin d'essai recalculée) et celui de la protection sociale.
 * `fin` : date de fin du premier contrat (vide pour un CDI ou un contrat sans terme).
 */
export async function deplacerArrivee(client: PoolClient, id: number, date: string, fin: string): Promise<{ ancienne: string }> {
  controlerArrivee(date);
  const jour = aujourdhuiParis();
  if (date < jour) throw new RefusEmbauche("La nouvelle date d'arrivée ne peut pas être passée.");
  if (fin && !DATE_ISO.test(fin)) throw new RefusEmbauche("Date de fin de contrat invalide.");
  const { rows } = await client.query<{ embauche: string }>(
    "select date_embauche::text as embauche from public.collaborateurs where id_collaborateur = $1 for update",
    [id],
  );
  const ancienne = rows[0]?.embauche;
  if (!ancienne) throw new RefusEmbauche("Salarié introuvable.");
  if (ancienne <= jour) throw new RefusEmbauche("Ce salarié est déjà arrivé : modifiez son contrat dans l'Administration du personnel.");

  const { rows: periodes } = await client.query<Pick<ValeursPeriode, "type_contrat" | "categorie" | "essai_conserve"> & {
    id: number; anciennete: string | null; debut: string; fin: string | null; essai: string | null; essai_manuelle: string | null;
  }>(
    `select id::int, type_contrat, date_debut::text as debut, date_fin::text as fin, categorie, essai_conserve, essai_fin_prevue::text as essai,
            essai_fin_manuelle::text as essai_manuelle, anciennete_manuelle::text as anciennete
       from public.adp_periodes_contrat where id_collaborateur = $1 order by date_debut, id for update`,
    [id],
  );
  const p = periodes[0];
  if (!p) throw new RefusEmbauche("Ce salarié n'a plus de contrat : créez-le dans l'Administration du personnel.");
  if (periodes.length > 1) throw new RefusEmbauche("Plusieurs contrats sont déjà enregistrés : modifiez leurs dates dans l'Administration du personnel.");
  const nouvelleFin = fin || null;
  if (date === ancienne && p.debut === date && nouvelleFin === p.fin) throw new RefusEmbauche("Les dates sont inchangées.");
  if (p.type_contrat === "CDI" && nouvelleFin !== p.fin) throw new RefusEmbauche("Un CDI n'a pas de date de fin à l'embauche.");
  if (nouvelleFin && (!estDate(nouvelleFin) || nouvelleFin < date)) throw new RefusEmbauche("La fin du contrat doit suivre la nouvelle date d'arrivée.");
  if (p.essai_manuelle && p.essai_manuelle < date) {
    throw new RefusEmbauche("La fin d'essai saisie à la main précède la nouvelle arrivée : corrigez-la d'abord dans le contrat.");
  }

  const { rows: protections } = await client.query<{ id: number; fin: string | null }>(
    "select id::int, date_fin::text as fin from public.adp_protection_periodes where id_collaborateur = $1 order by date_debut, id for update",
    [id],
  );
  if (protections.length > 1 || (protections[0]?.fin && protections[0].fin < date)) {
    throw new RefusEmbauche("La protection sociale a été modifiée : ajustez d'abord ses périodes dans l'Administration du personnel.");
  }

  await client.query("update public.collaborateurs set date_embauche = $2::date, updated_at = now() where id_collaborateur = $1", [id, date]);
  await client.query(
    `update public.adp_periodes_contrat set date_debut = $2::date, date_fin = $3::date, essai_fin_prevue = $4::date,
            anciennete_manuelle = $5::date, modifie_le = now() where id = $1`,
    [
      p.id,
      date,
      nouvelleFin,
      finEssaiPrevue({ type_contrat: p.type_contrat, date_debut: date, date_fin: nouvelleFin ?? "", categorie: p.categorie, essai_conserve: p.essai_conserve, essai_fin_prevue: p.essai ?? "" }, await lireReport(client)),
      // Une ancienneté égale à l'arrivée la suit ; une ancienneté reprise, plus ancienne, ne bouge pas.
      p.anciennete === ancienne || (p.anciennete !== null && p.anciennete > date) ? date : p.anciennete,
    ],
  );
  if (protections[0]) await client.query("update public.adp_protection_periodes set date_debut = $2::date, modifie_le = now() where id = $1", [protections[0].id, date]);
  await synchroniserSalarie(client, id, null);
  return { ancienne };
}
