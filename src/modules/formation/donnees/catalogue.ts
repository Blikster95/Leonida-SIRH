import "server-only";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { aujourdhuiParis } from "@/core/outils";
import type { AccesFormation } from "./droits";
import type { ParamsFormation } from "./liens";
import {
  DUREES,
  MODALITES,
  ORIGINES,
  STATUTS_FORMATION,
  TRIS,
  type DemandeInscription,
  type Duree,
  type ElementListe,
  type EtatSession,
  type FiltresCatalogue,
  type FormationCarte,
  type FormationFiche,
  type Modalite,
  type Origine,
  type Session,
  type StatutFormation,
  type StatutInscription,
  type Support,
  type Tri,
  type TypeListe,
} from "./types";

/** Statuts de demande qui réservent une place sur une session (À VALIDER n° 4, en attendant le Lot 2). */
export const STATUTS_RESERVANT = ["TRANSMISE", "VALIDEE_MANAGER", "ACCEPTEE"];

/** Comparaison sans casse ni accents (recherche texte, F1-03). */
export const normaliser = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

const nom = (prenom: string | null, n: string | null) => (prenom ? `${prenom} ${nomPropre(n ?? "")}` : null);

// --- Filtres (lus dans l'adresse, F1-04 / F1-05) ----------------------------------------------------
const dans = <T extends string>(liste: readonly T[], v: string | undefined): T | null => ((liste as readonly string[]).includes(v ?? "") ? (v as T) : null);

export function lireFiltres(p: ParamsFormation): FiltresCatalogue {
  const theme = Number(p.theme);
  return {
    q: (p.q ?? "").slice(0, 80).trim(),
    theme: Number.isSafeInteger(theme) && theme > 0 ? theme : null,
    certifiante: p.certifiante === "oui" || p.certifiante === "non" ? p.certifiante : null,
    origine: dans<Origine>(ORIGINES, p.origine),
    modalite: dans<Modalite>(MODALITES, p.modalite),
    duree: dans<Duree>(Object.keys(DUREES) as Duree[], p.duree),
    competence: p.competence?.slice(0, 80) || null,
    famille: p.famille?.slice(0, 80) || null,
    ouverte: p.ouverte === "1",
    tri: dans<Tri>(Object.keys(TRIS) as Tri[], p.tri) ?? "nom",
  };
}
export const filtresActifs = (f: FiltresCatalogue) =>
  [f.q, f.theme, f.certifiante, f.origine, f.modalite, f.duree, f.competence, f.famille, f.ouverte || null].filter((x) => x !== null && x !== "").length;

// --- Sessions -----------------------------------------------------------------------------------------
type LigneSession = {
  id: number;
  idFormation: number;
  dateDebut: string;
  dateFin: string;
  lieu: string | null;
  lien: string | null;
  places: number;
  reservees: number;
  cloture: string | null;
  annulee: boolean;
  motif: string | null;
};

/** État calculé d'une session (RG-02) : seule l'annulation est enregistrée. */
export function etatSession(s: { annulee: boolean; dateFin: string; placesRestantes: number }, aujourdhui = aujourdhuiParis()): EtatSession {
  if (s.annulee) return "ANNULEE";
  if (s.dateFin < aujourdhui) return "TERMINEE";
  return s.placesRestantes <= 0 ? "COMPLETE" : "OUVERTE";
}

async function lireSessions(ids: number[]): Promise<Map<number, Session[]>> {
  const parFormation = new Map<number, Session[]>();
  if (!ids.length) return parFormation;
  const { rows } = await db().query<LigneSession>(
    `select s.id::int as id, s.id_formation::int as "idFormation", s.date_debut::text as "dateDebut", s.date_fin::text as "dateFin",
            s.lieu, s.lien, s.places, s.cloture_inscriptions::text as cloture, s.annulee,
            nullif(concat_ws(' – ', m.libelle, s.motif_annulation), '') as motif,
            (select count(*)::int from public.formation_demandes_inscription d where d.id_session = s.id and d.statut = any($2)) as reservees
       from public.formation_sessions s left join public.formation_listes m on m.id = s.id_motif_annulation
      where s.id_formation = any($1) order by s.date_debut, s.id`,
    [ids, STATUTS_RESERVANT],
  );
  const jour = aujourdhuiParis();
  for (const r of rows) {
    const placesRestantes = Math.max(0, r.places - r.reservees);
    const s: Session = {
      id: r.id,
      dateDebut: r.dateDebut,
      dateFin: r.dateFin,
      lieu: r.lieu,
      lien: r.lien,
      places: r.places,
      placesRestantes,
      clotureInscriptions: r.cloture,
      etat: etatSession({ annulee: r.annulee, dateFin: r.dateFin, placesRestantes }, jour),
      inscriptionsCloses: !!r.cloture && r.cloture < jour,
      motifAnnulation: r.motif,
    };
    parFormation.set(r.idFormation, [...(parFormation.get(r.idFormation) ?? []), s]);
  }
  return parFormation;
}

// --- Formations ---------------------------------------------------------------------------------------
const COLONNES = `f.id::int as id, f.reference, f.intitule, f.id_theme::int as "idTheme", th.libelle as theme, f.certifiante,
  f.certif_intitule as "certifIntitule", f.certif_organisme as "certifOrganisme", f.certif_validite_mois as "certifValiditeMois",
  f.origine, f.modalite, f.id_modalite_detail::int as "idModaliteDetail", md.libelle as "modaliteDetail", f.id_langue::int as "idLangue", la.libelle as langue, f.duree_heures::float8 as "dureeHeures",
  f.description, f.public_cible as "publicCible", f.prerequis, f.competences, f.niveau_cible as "niveauCible",
  f.id_organisme::int as "idOrganisme", og.libelle as organisme, f.formateur, f.module_interne as "moduleInterne",
  f.id_auteur as "idAuteur", au.prenom as "prenomAuteur", au.nom as "nomAuteur", f.cout_participant::float8 as "cout",
  f.services_cibles as "servicesCibles", f.contrats_cibles as "contratsCibles", f.statut, f.version, f.updated_at::text as "misAJourLe",
  exists (select 1 from public.formation_souhaits w where w.id_formation = f.id and w.id_collaborateur = $1) as souhait`;
const JOINTURES = `from public.formation_formations f
  left join public.formation_listes th on th.id = f.id_theme
  left join public.formation_listes la on la.id = f.id_langue
  left join public.formation_listes md on md.id = f.id_modalite_detail
  left join public.formation_listes og on og.id = f.id_organisme
  left join public.collaborateurs au on au.id_collaborateur = f.id_auteur`;

type LigneFormation = Omit<FormationFiche, "auteur" | "prochaineSession" | "sessionOuverte" | "sessions" | "coutParticipant" | "supports" | "mesDemandes"> & {
  prenomAuteur: string | null;
  nomAuteur: string | null;
  cout: number | null;
};

/**
 * Publics visés (F1-13, À VALIDER n° 7) : listes vides = toute l'entreprise. Le service et le contrat du salarié
 * sont relus dans la table centrale.
 */
const CIBLAGE = `(cardinality(f.services_cibles) = 0 or (select code_service from public.collaborateurs where id_collaborateur = $1) = any(f.services_cibles))
  and (cardinality(f.contrats_cibles) = 0 or (select type_contrat from public.collaborateurs where id_collaborateur = $1) = any(f.contrats_cibles))`;

function versCarte(r: LigneFormation, sessions: Session[]): FormationCarte {
  const avenir = sessions.filter((s) => s.etat === "OUVERTE" || s.etat === "COMPLETE");
  return {
    id: r.id,
    reference: r.reference,
    intitule: r.intitule,
    theme: r.theme,
    certifiante: r.certifiante,
    certifIntitule: r.certifIntitule,
    origine: r.origine,
    modalite: r.modalite,
    dureeHeures: r.dureeHeures,
    competences: r.competences,
    organisme: r.organisme,
    formateur: r.formateur,
    moduleInterne: r.moduleInterne,
    auteur: nom(r.prenomAuteur, r.nomAuteur),
    prochaineSession: avenir[0]?.dateDebut ?? null,
    sessionOuverte: sessions.some((s) => s.etat === "OUVERTE" && !s.inscriptionsCloses),
    souhait: r.souhait,
    statut: r.statut,
  };
}

/** Correspondance compétence → famille (Lot 3, fondations). */
export async function lireCompetences(): Promise<{ competence: string; famille: string }[]> {
  const { rows } = await db().query<{ competence: string; famille: string }>("select competence, famille from public.formation_competences order by famille, competence");
  return rows;
}

/**
 * Catalogue (F1-01 à F1-05). Salarié : formations publiées qui le visent (RG-01). Équipe formation avec
 * `tous` : tous les statuts. Le filtrage texte se fait sans casse ni accents sur l'intitulé, le thème, les
 * compétences, l'organisme, le formateur et la certification.
 */
export async function lireCatalogue(a: AccesFormation, f: FiltresCatalogue, o: { tous?: boolean; statut?: StatutFormation | null } = {}): Promise<FormationCarte[]> {
  const conditions = o.tous && a.gestion ? (o.statut ? ["f.statut = $2"] : ["true"]) : ["f.statut = 'PUBLIEE'", CIBLAGE];
  const valeurs: unknown[] = [a.utilisateur.id];
  if (o.tous && a.gestion && o.statut) valeurs.push(o.statut);
  const [{ rows }, competences] = await Promise.all([
    db().query<LigneFormation>(`select ${COLONNES} ${JOINTURES} where ${conditions.join(" and ")}`, valeurs),
    f.famille ? lireCompetences() : Promise.resolve([]),
  ]);
  const sessions = await lireSessions(rows.map((r) => r.id));
  const famille = new Set(competences.filter((c) => c.famille === f.famille).map((c) => normaliser(c.competence)));
  const q = normaliser(f.q);

  const cartes = rows
    .filter((r) => {
      if (f.theme && r.idTheme !== f.theme) return false;
      if (f.certifiante && r.certifiante !== (f.certifiante === "oui")) return false;
      if (f.origine && r.origine !== f.origine) return false;
      if (f.modalite && r.modalite !== f.modalite) return false;
      if (f.duree) {
        const d = r.dureeHeures ?? 0;
        if (f.duree === "court" ? d > 7 : f.duree === "moyen" ? d <= 7 || d > 21 : d <= 21) return false;
      }
      if (f.competence && !r.competences.some((c) => normaliser(c) === normaliser(f.competence!))) return false;
      if (f.famille && !r.competences.some((c) => famille.has(normaliser(c)))) return false;
      if (q) {
        const champs = [r.intitule, r.reference, r.theme, r.organisme, r.formateur, r.certifIntitule, r.certifOrganisme, nom(r.prenomAuteur, r.nomAuteur), ...r.competences];
        if (!champs.some((c) => c && normaliser(c).includes(q))) return false;
      }
      return true;
    })
    .map((r) => versCarte(r, sessions.get(r.id) ?? []))
    .filter((c) => !f.ouverte || c.sessionOuverte);

  const parNom = (x: FormationCarte, y: FormationCarte) => x.intitule.localeCompare(y.intitule, "fr");
  return cartes.sort((x, y) => {
    if (f.tri === "duree") return (x.dureeHeures ?? 9999) - (y.dureeHeures ?? 9999) || parNom(x, y);
    if (f.tri === "session") return (x.prochaineSession ?? "9999").localeCompare(y.prochaineSession ?? "9999") || parNom(x, y);
    return parNom(x, y);
  });
}

/**
 * Fiche détaillée (F1-06). Salarié : formation publiée qui le vise, ou formation qu'il a déjà demandée, suivie
 * ou dont il est l'auteur (une formation archivée reste dans son historique). Équipe formation : toutes.
 */
export async function lireFiche(id: number, a: AccesFormation): Promise<FormationFiche | null> {
  const acces = a.gestion
    ? "true"
    : `((f.statut = 'PUBLIEE' and ${CIBLAGE}) or f.id_auteur = $1
        or exists (select 1 from public.formation_demandes_inscription d where d.id_formation = f.id and d.id_collaborateur = $1))`;
  const { rows } = await db().query<LigneFormation>(`select ${COLONNES} ${JOINTURES} where f.id = $2 and ${acces}`, [a.utilisateur.id, id]);
  const r = rows[0];
  if (!r) return null;
  const [sessions, supports, demandes] = await Promise.all([
    lireSessions([r.id]),
    lireSupports("FORMATION", r.id),
    db().query<{ idSession: number; statut: StatutInscription }>(
      `select coalesce(id_session, 0)::int as "idSession", statut from public.formation_demandes_inscription
        where id_formation = $1 and id_collaborateur = $2 and statut not in ('ANNULEE', 'REFUSEE')`,
      [r.id, a.utilisateur.id],
    ),
  ]);
  const s = sessions.get(r.id) ?? [];
  return {
    ...versCarte(r, s),
    idTheme: r.idTheme,
    idLangue: r.idLangue,
    idModaliteDetail: r.idModaliteDetail,
    modaliteDetail: r.modaliteDetail,
    idOrganisme: r.idOrganisme,
    langue: r.langue,
    certifOrganisme: r.certifOrganisme,
    certifValiditeMois: r.certifValiditeMois,
    description: r.description,
    publicCible: r.publicCible,
    prerequis: r.prerequis,
    niveauCible: r.niveauCible,
    coutParticipant: a.voirCouts ? r.cout : null,
    servicesCibles: r.servicesCibles,
    contratsCibles: r.contratsCibles,
    idAuteur: r.idAuteur,
    version: r.version,
    misAJourLe: r.misAJourLe,
    sessions: s,
    supports,
    mesDemandes: demandes.rows,
  };
}

/** Statut actuel d'une formation (contrôles des actions). */
export async function lireStatutFormation(id: number): Promise<StatutFormation | null> {
  const { rows } = await db().query<{ statut: StatutFormation }>("select statut from public.formation_formations where id = $1", [id]);
  return rows[0]?.statut ?? null;
}
export const estStatutFormation = (v: string): v is StatutFormation => (STATUTS_FORMATION as readonly string[]).includes(v);

// --- Supports -----------------------------------------------------------------------------------------
export async function lireSupports(objet: "FORMATION" | "PROPOSITION", id: number): Promise<Support[]> {
  const { rows } = await db().query<Support & { prenom: string | null; nomBrut: string | null }>(
    `select s.id::int as id, s.nom_fichier as nom, s.type_mime as type, s.taille, s.id_auteur as "idAuteur", s.ajoute_le::text as "ajouteLe",
            c.prenom, c.nom as "nomBrut"
       from public.formation_supports s left join public.collaborateurs c on c.id_collaborateur = s.id_auteur
      where ${objet === "FORMATION" ? "s.id_formation" : "s.id_proposition"} = $1 order by s.ajoute_le, s.id`,
    [id],
  );
  return rows.map(({ prenom, nomBrut, ...s }) => ({ ...s, auteur: nom(prenom, nomBrut) }));
}

// --- Listes paramétrables -----------------------------------------------------------------------------
export async function lireListes(actifsSeulement = true): Promise<Record<TypeListe, ElementListe[]>> {
  const { rows } = await db().query<ElementListe>(
    `select id::int as id, type, libelle, actif, ordre from public.formation_listes ${actifsSeulement ? "where actif" : ""} order by type, ordre, libelle`,
  );
  const r: Record<TypeListe, ElementListe[]> = { THEME: [], MODALITE: [], ORGANISME: [], LANGUE: [], MOTIF_ANNULATION: [] };
  for (const e of rows) r[e.type].push(e);
  return r;
}

// --- Demandes d'inscription et souhaits ---------------------------------------------------------------
type LigneDemande = Omit<DemandeInscription, "salarie"> & { prenom: string; nomBrut: string };
const COLONNES_DEMANDE = `d.id::int as id, d.id_formation::int as "idFormation", f.intitule as formation, d.id_session::int as "idSession",
  s.date_debut::text as "dateSession", d.statut, d.commentaire, d.created_at::text as "creeLe", c.prenom, c.nom as "nomBrut"`;
const JOINTURES_DEMANDE = `from public.formation_demandes_inscription d
  join public.formation_formations f on f.id = d.id_formation
  join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
  left join public.formation_sessions s on s.id = d.id_session`;

export async function lireMesDemandes(id: number): Promise<DemandeInscription[]> {
  const { rows } = await db().query<LigneDemande>(`select ${COLONNES_DEMANDE} ${JOINTURES_DEMANDE} where d.id_collaborateur = $1 order by d.created_at desc`, [id]);
  return rows.map((r) => ({ id: r.id, idFormation: r.idFormation, formation: r.formation, idSession: r.idSession, dateSession: r.dateSession, statut: r.statut, commentaire: r.commentaire, creeLe: r.creeLe }));
}

/** Demandes des collaborateurs directs présents du manager (périmètre N-1). */
export async function lireDemandesEquipe(idManager: number): Promise<DemandeInscription[]> {
  const { rows } = await db().query<LigneDemande>(
    `select ${COLONNES_DEMANDE} ${JOINTURES_DEMANDE}
      where c.id_manager = $1 and (c.date_fin_contrat is null or c.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)
      order by d.created_at desc limit 200`,
    [idManager],
  );
  return rows.map(({ prenom, nomBrut, ...d }) => ({ ...d, salarie: `${prenom} ${nomPropre(nomBrut)}` }));
}

/** Toutes les demandes transmises (équipe formation), en attendant le traitement du Lot 2. */
export async function lireDemandesTransmises(): Promise<DemandeInscription[]> {
  const { rows } = await db().query<LigneDemande>(`select ${COLONNES_DEMANDE} ${JOINTURES_DEMANDE} where d.statut = 'TRANSMISE' order by d.created_at desc limit 300`);
  return rows.map(({ prenom, nomBrut, ...d }) => ({ ...d, salarie: `${prenom} ${nomPropre(nomBrut)}` }));
}

export async function lireSouhaits(a: AccesFormation): Promise<FormationCarte[]> {
  const { rows } = await db().query<LigneFormation>(
    `select ${COLONNES} ${JOINTURES} where exists (select 1 from public.formation_souhaits w where w.id_formation = f.id and w.id_collaborateur = $1)
      order by f.intitule`,
    [a.utilisateur.id],
  );
  const sessions = await lireSessions(rows.map((r) => r.id));
  return rows.map((r) => versCarte(r, sessions.get(r.id) ?? []));
}

// --- Recherche (point d'entrée du module pour une future recherche globale) ---------------------------
export type ResultatFormation = { id: number; libelle: string; detail: string; href: string };
export async function rechercherDansCatalogue(q: string, a: AccesFormation): Promise<ResultatFormation[]> {
  if (normaliser(q).length < 2) return [];
  const cartes = await lireCatalogue(a, { ...lireFiltres({}), q });
  return cartes.slice(0, 20).map((c) => ({
    id: c.id,
    libelle: c.intitule,
    detail: [c.theme, c.organisme ?? c.auteur, c.reference].filter(Boolean).join(" · "),
    href: `/formation?formation=${c.id}`,
  }));
}
