import "server-only";
import { db } from "@/core/db";
import { candidatureConservee } from "@/core/securite";
import { nomPropre } from "@/core/auth/identite";
import type { AccesRecrutement } from "./droits";
import { lireParametresPilotage } from "./parametresPilotage";
import { lirePerimetre } from "./perimetre";
import { STATUTS_CANDIDATURE, type StatutCandidature } from "./types";
import {
  SOURCES_CANDIDATURE,
  type CandidatureFiche,
  type CandidatureListe,
  type CandidatureManager,
  type DocumentCandidature,
  type Entretien,
  type NoteCandidature,
  type SourceCandidature,
} from "./typesPilotage";
import { idPositif } from "@/core/outils";

/*
 * Lectures des candidatures (L2-C, L2-M06). Deux vues distinctes, jamais mélangées :
 *   - profil recrutement : espace unique, fiche complète (commentaires internes, évaluations, motifs) ;
 *     en mode portefeuille, les candidatures des offres du chargé, des offres non affectées et les spontanées ;
 *   - manager : candidatures des postes de son périmètre hiérarchique (manager du poste ou de l'équipe de la
 *     demande) et entretiens où il intervient, en vue limitée (identité, CV, lettre), selon le paramètre
 *     `acces_manager_candidatures`. Jamais de commentaire interne, d'évaluation d'autrui ni de motif de refus.
 */

const nom = (prenom: string | null, n: string | null) => (prenom && n ? `${prenom} ${nomPropre(n)}` : null);
const JOURS = (col: string) => `greatest(0, floor(extract(epoch from (now() - ${col})) / 86400))::int`;

/** Candidature visible du profil recrutement (alias `k` candidature, `o` offre). */
const VISIBLE_RH = `(${candidatureConservee("k")} and k.fusionnee_dans is null and ($1::int is null or o.id is null or o.id_charge_recrutement = $1 or o.id_charge_recrutement is null))`;

const DOUBLON = `exists (select 1 from public.recrutement_candidatures x
   where x.id <> k.id and x.fusionnee_dans is null and x.anonymisee_le is null and k.anonymisee_le is null
     and ${candidatureConservee("x")} and (lower(x.email) = lower(k.email) or x.cle_nom = k.cle_nom))`;

const COLONNES = `k.id::int as id, k.id_offre::int as "idOffre", o.reference as "referenceOffre", o.intitule as "intituleOffre",
  o.code_service as "codeService", k.prenom, k.nom, k.email, k.source, k.plateforme, cp.prenom as "prenomCoopteur", cp.nom as "nomCoopteur",
  k.statut, k.created_at::text as "creeLe", k.etape_changee_le::text as "etapeChangeeLe", ${JOURS("k.etape_changee_le")} as "joursSansAction",
  ${DOUBLON} as doublon,
  (select min(e.debut)::text from public.recrutement_entretiens e where e.id_candidature = k.id and e.statut = 'PROGRAMME' and e.debut >= now()) as "prochainEntretien"`;

const JOINTURES = `left join public.recrutement_offres o on o.id = k.id_offre
  left join public.collaborateurs cp on cp.id_collaborateur = k.id_coopteur`;

type Ligne = Omit<CandidatureListe, "candidat" | "coopteur" | "enAttente"> & {
  prenom: string;
  nom: string;
  prenomCoopteur: string | null;
  nomCoopteur: string | null;
};

const versListe = ({ prenom, nom: n, prenomCoopteur, nomCoopteur, ...l }: Ligne, seuil: number): CandidatureListe => ({
  ...l,
  candidat: `${prenom} ${n}`,
  coopteur: nom(prenomCoopteur, nomCoopteur),
  // Repérage des recrutements en attente d'une action (L2-C06) : étape en cours figée depuis le seuil.
  enAttente: l.statut !== "FINALISEE" && l.statut !== "REFUSEE" && l.joursSansAction >= seuil,
});

export type FiltresCandidatures = {
  offre: number | null;
  spontanees: boolean;
  etape: StatutCandidature | null;
  source: SourceCandidature | null;
  q: string | null;
  filtre: "attente" | "doublons" | "cloturees" | null;
};

export const lireFiltresCandidatures = (p: { offre?: string; etape?: string; source?: string; q?: string; filtre?: string }): FiltresCandidatures => ({
  offre: idPositif(p.offre),
  spontanees: p.offre === "spontanees",
  etape: (STATUTS_CANDIDATURE as readonly string[]).includes(p.etape ?? "") ? (p.etape as StatutCandidature) : null,
  source: (SOURCES_CANDIDATURE as readonly string[]).includes(p.source ?? "") ? (p.source as SourceCandidature) : null,
  q: p.q && p.q.trim().length >= 2 && p.q.length <= 80 ? p.q.trim() : null,
  filtre: p.filtre === "attente" || p.filtre === "doublons" || p.filtre === "cloturees" ? p.filtre : null,
});

/** Espace unique des candidatures (L2-C01), toutes origines, filtrées. */
export async function lireCandidaturesRh(f: FiltresCandidatures, a: AccesRecrutement): Promise<CandidatureListe[]> {
  const { seuilProcessusJours } = await lireParametresPilotage();
  const { rows } = await db().query<Ligne>(
    `select ${COLONNES} from public.recrutement_candidatures k ${JOINTURES}
      where ${VISIBLE_RH}
        and ($2::bigint is null or k.id_offre = $2)
        and (not $3::boolean or k.id_offre is null)
        and ($4::text is null or k.statut = $4)
        and ($5::text is null or k.source = $5)
        and ($6::text is null or lower(k.prenom || ' ' || k.nom || ' ' || k.email) like '%' || lower($6) || '%')
        and (case $7::text
               when 'attente' then k.statut not in ('FINALISEE', 'REFUSEE') and k.etape_changee_le < now() - make_interval(days => $8)
               when 'doublons' then ${DOUBLON}
               when 'cloturees' then k.statut in ('FINALISEE', 'REFUSEE')
               else $4::text is not null or k.statut not in ('FINALISEE', 'REFUSEE') end)
      order by k.etape_changee_le
      limit 500`,
    [a.idPortefeuille, f.offre, f.spontanees, f.etape, f.source, f.q, f.filtre, seuilProcessusJours],
  );
  return rows.map((l) => versListe(l, seuilProcessusJours));
}

/** Compteurs par étape (en-têtes des colonnes du parcours), sur le même périmètre. */
export async function compterParEtape(a: AccesRecrutement, idOffre: number | null): Promise<Record<StatutCandidature, number>> {
  const { rows } = await db().query<{ statut: StatutCandidature; n: number }>(
    `select k.statut, count(*)::int as n from public.recrutement_candidatures k ${JOINTURES}
      where ${VISIBLE_RH} and ($2::bigint is null or k.id_offre = $2) group by k.statut`,
    [a.idPortefeuille, idOffre],
  );
  const r = Object.fromEntries(STATUTS_CANDIDATURE.map((s) => [s, 0])) as Record<StatutCandidature, number>;
  for (const l of rows) r[l.statut] = l.n;
  return r;
}

async function lireDocuments(id: number): Promise<DocumentCandidature[]> {
  const { rows } = await db().query<DocumentCandidature & { prenom: string | null; nomA: string | null }>(
    `select d.id::int as id, d.type, d.nom_fichier as nom, d.ajoute_le::text as "ajouteLe", c.prenom, c.nom as "nomA"
       from public.recrutement_documents d left join public.collaborateurs c on c.id_collaborateur = d.id_auteur
      where d.id_candidature = $1 order by d.ajoute_le`,
    [id],
  );
  return rows.map(({ prenom, nomA, ...d }) => ({ ...d, auteur: nom(prenom, nomA) }));
}

async function lireEntretiens(id: number): Promise<Entretien[]> {
  const { rows } = await db().query<Omit<Entretien, "intervenants"> & { intervenants: { id: number; prenom: string; nom: string; avis: Entretien["intervenants"][number]["avis"]; evaluation: string | null; saisiLe: string | null }[] }>(
    `select e.id::int as id, e.id_candidature::int as "idCandidature", e.type, e.debut::text as debut, e.duree_minutes as "dureeMinutes",
            e.modalite, e.lieu, e.statut, e.compte_rendu as "compteRendu",
            coalesce((select json_agg(json_build_object('id', c.id_collaborateur, 'prenom', c.prenom, 'nom', c.nom, 'avis', i.avis,
                                                        'evaluation', i.evaluation, 'saisiLe', i.saisi_le) order by c.nom)
                        from public.recrutement_entretien_intervenants i join public.collaborateurs c on c.id_collaborateur = i.id_collaborateur
                       where i.id_entretien = e.id), '[]') as intervenants
       from public.recrutement_entretiens e where e.id_candidature = $1 order by e.debut`,
    [id],
  );
  return rows.map((e) => ({ ...e, intervenants: e.intervenants.map((i) => ({ id: i.id, nom: nom(i.prenom, i.nom)!, avis: i.avis, evaluation: i.evaluation, saisiLe: i.saisiLe })) }));
}

/** Même valeur par défaut que la purge (`recrutement_anonymiser_candidatures`). */
const RETENTION_MOIS = "coalesce((select (valeur #>> '{}')::int from public.recrutement_parametres where cle = 'retention_candidatures_mois'), 24)";

/** Fiche complète (profil recrutement) ; `null` si la durée de conservation est dépassée, avant même l'anonymisation. */
export async function lireCandidatureRh(id: number, a: AccesRecrutement): Promise<CandidatureFiche | null> {
  const { seuilProcessusJours } = await lireParametresPilotage();
  const { rows } = await db().query<
    Ligne &
      Pick<CandidatureFiche, "telephone" | "linkedin" | "idCooptation" | "idCharge" | "idManagerPoste" | "motifRefusCode" | "motifRefus" | "datePrisePoste" | "informationAttestee" | "origineDonnees" | "informationLe" | "informationMoyen" | "informationLimite" | "conserverJusquau" | "decisionValideeLe" | "fusionneeDans" | "anonymisee"> & {
        prenomDecideur: string | null;
        nomDecideur: string | null;
      }
  >(
    `select ${COLONNES}, k.telephone, k.linkedin, k.id_cooptation::int as "idCooptation", o.id_charge_recrutement as "idCharge",
            coalesce(o.id_manager, (select d.id_manager_equipe from public.recrutement_demandes d where d.id = o.id_demande)) as "idManagerPoste",
            k.motif_refus_code as "motifRefusCode", k.motif_refus as "motifRefus", k.date_prise_poste::text as "datePrisePoste",
            k.information_attestee as "informationAttestee", k.origine_donnees as "origineDonnees", k.information_le::text as "informationLe",
            k.information_moyen as "informationMoyen", ((k.created_at at time zone 'Europe/Paris')::date + interval '1 month')::date::text as "informationLimite",
            ((k.dernier_contact_le at time zone 'Europe/Paris')::date + make_interval(months => ${RETENTION_MOIS}))::date::text as "conserverJusquau",
            k.decision_validee_le::text as "decisionValideeLe", dv.prenom as "prenomDecideur", dv.nom as "nomDecideur", k.fusionnee_dans::int as "fusionneeDans", k.anonymisee_le is not null as anonymisee
       from public.recrutement_candidatures k ${JOINTURES}
       left join public.collaborateurs dv on dv.id_collaborateur = k.decision_validee_par
      where k.id = $2 and ${candidatureConservee("k")} and ($1::int is null or o.id is null or o.id_charge_recrutement = $1 or o.id_charge_recrutement is null)`,
    [a.idPortefeuille, id],
  );
  const l = rows[0];
  if (!l) return null;
  const [doublons, documents, notes, entretiens] = await Promise.all([
    db().query<{ id: number; prenom: string; nom: string; intituleOffre: string | null; statut: StatutCandidature }>(
      `select x.id::int as id, x.prenom, x.nom, o.intitule as "intituleOffre", x.statut
         from public.recrutement_candidatures k
         join public.recrutement_candidatures x on x.id <> k.id and x.fusionnee_dans is null and x.anonymisee_le is null
              and ${candidatureConservee("x")} and (lower(x.email) = lower(k.email) or x.cle_nom = k.cle_nom)
         left join public.recrutement_offres o on o.id = x.id_offre
        where k.id = $1 and k.anonymisee_le is null order by x.created_at`,
      [id],
    ),
    lireDocuments(id),
    db().query<NoteCandidature & { prenom: string | null; nomA: string | null }>(
      `select n.id::int as id, n.type, n.contenu, n.cree_le::text as "creeLe", c.prenom, c.nom as "nomA"
         from public.recrutement_candidature_notes n left join public.collaborateurs c on c.id_collaborateur = n.id_auteur
        where n.id_candidature = $1 order by n.cree_le desc`,
      [id],
    ),
    lireEntretiens(id),
  ]);
  return {
    ...versListe(l, seuilProcessusJours),
    nom: l.nom,
    prenom: l.prenom,
    telephone: l.telephone,
    linkedin: l.linkedin,
    idCooptation: l.idCooptation,
    idCharge: l.idCharge,
    idManagerPoste: l.idManagerPoste,
    motifRefusCode: l.motifRefusCode,
    motifRefus: l.motifRefus,
    datePrisePoste: l.datePrisePoste,
    informationAttestee: l.informationAttestee,
    origineDonnees: l.origineDonnees,
    informationLe: l.informationLe,
    informationMoyen: l.informationMoyen,
    informationLimite: l.informationLimite,
    conserverJusquau: l.conserverJusquau,
    decisionValideeLe: l.decisionValideeLe,
    decisionValideePar: nom(l.prenomDecideur, l.nomDecideur),
    fusionneeDans: l.fusionneeDans,
    anonymisee: l.anonymisee,
    doublons: doublons.rows.map((d) => ({ id: d.id, candidat: `${d.prenom} ${d.nom}`, intituleOffre: d.intituleOffre, statut: d.statut })),
    documents,
    notes: notes.rows.map(({ prenom, nomA, ...n }) => ({ ...n, auteur: nom(prenom, nomA) ?? "—" })),
    entretiens,
  };
}

// ------------------------------------------------------------------------------------------------
// Vue manager (L2-M06).
// ------------------------------------------------------------------------------------------------

/** Condition SQL : candidature d'un poste du périmetre ($1 = ids du périmètre) ou entretien où $2 intervient. */
const VISIBLE_MANAGER = `k.fusionnee_dans is null and k.anonymisee_le is null and ${candidatureConservee("k")} and (
     o.id_manager = any($1::int[])
  or exists (select 1 from public.recrutement_demandes d where d.id = o.id_demande and d.id_manager_equipe = any($1::int[]))
  or exists (select 1 from public.recrutement_entretiens e join public.recrutement_entretien_intervenants i on i.id_entretien = e.id
              where e.id_candidature = k.id and i.id_collaborateur = $2))`;

/** Candidatures des postes du périmètre du manager, pour une offre (ou toutes). Vide si l'accès est « AUCUN ». */
export async function lireCandidaturesManager(a: AccesRecrutement, idOffre: number | null): Promise<CandidatureListe[]> {
  const { accesManagerCandidatures, seuilProcessusJours } = await lireParametresPilotage();
  if (accesManagerCandidatures === "AUCUN") return [];
  const perimetre = await lirePerimetre(a.utilisateur.id);
  const { rows } = await db().query<Ligne>(
    `select ${COLONNES} from public.recrutement_candidatures k ${JOINTURES}
      where ${VISIBLE_MANAGER} and ($3::bigint is null or k.id_offre = $3)
      order by array_position($4::text[], k.statut), k.etape_changee_le desc
      limit 300`,
    [perimetre, a.utilisateur.id, idOffre, STATUTS_CANDIDATURE as readonly string[]],
  );
  // Aucune donnée réservée aux RH dans la liste manager (doublon, coopteur).
  return rows.map((l) => ({ ...versListe(l, seuilProcessusJours), doublon: false, coopteur: null, email: "" }));
}

/** Fiche limitée du manager ; `null` hors périmètre ou si l'accès est « AUCUN ». */
export async function lireCandidatureManager(id: number, a: AccesRecrutement): Promise<CandidatureManager | null> {
  const { accesManagerCandidatures } = await lireParametresPilotage();
  if (accesManagerCandidatures === "AUCUN") return null;
  const perimetre = await lirePerimetre(a.utilisateur.id);
  const { rows } = await db().query<Ligne & { telephone: string | null; linkedin: string | null }>(
    `select ${COLONNES}, k.telephone, k.linkedin from public.recrutement_candidatures k ${JOINTURES}
      where k.id = $3 and ${VISIBLE_MANAGER}`,
    [perimetre, a.utilisateur.id, id],
  );
  const l = rows[0];
  if (!l) return null;
  const [documents, entretiens] = await Promise.all([lireDocuments(id), lireEntretiens(id)]);
  return {
    id: l.id,
    idOffre: l.idOffre,
    intituleOffre: l.intituleOffre,
    candidat: `${l.prenom} ${l.nom}`,
    source: l.source,
    statut: l.statut,
    creeLe: l.creeLe,
    prochainEntretien: l.prochainEntretien,
    email: l.email,
    telephone: l.telephone,
    linkedin: l.linkedin,
    // CV et lettre seulement : les autres documents peuvent être internes.
    documents: documents.filter((d) => d.type !== "AUTRE"),
    entretiens: entretiens.map(({ intervenants, ...complet }) => {
      // Le compte rendu est réservé au profil recrutement.
      const { compteRendu, ...e } = complet;
      void compteRendu;
      const moi = intervenants.find((i) => i.id === a.utilisateur.id);
      return { ...e, jeSuisIntervenant: !!moi, monAvis: moi?.avis ?? null, monEvaluation: moi?.evaluation ?? null };
    }),
  };
}

/** Un document est-il lisible par cet utilisateur ? (profil recrutement, ou manager du périmètre pour CV / lettre) */
export async function documentAutorise(idDocument: number, a: AccesRecrutement): Promise<{ idCandidature: number } | null> {
  const { rows } = await db().query<{ idCandidature: number; type: string }>(
    "select id_candidature::int as \"idCandidature\", type from public.recrutement_documents where id = $1",
    [idDocument],
  );
  const d = rows[0];
  if (!d) return null;
  if (a.production && (await lireCandidatureRh(d.idCandidature, a))) return d;
  if (d.type !== "AUTRE" && (await lireCandidatureManager(d.idCandidature, a))) return d;
  return null;
}
