import "server-only";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import type { Utilisateur } from "@/core/auth/session";
import { demandesDisponibles } from "./disponibiliteDemandes";
import { PERIODE_EN_VIGUEUR } from "./documents";
import { TAILLE_PAGE } from "./pagination";
import { FILTRES_DEMANDES, type DemandeDocument, type FiltreDemandes, type LigneDemande, type SuiviDemandes } from "./reglesDemandes";

const CHAMPS = `q.id::int, q.salarie_id, q.demandeur_id,
       (select x.prenom || ' ' || x.nom from public.collaborateurs x where x.id_collaborateur = q.demandeur_id) as demandeur,
       q.type_document_code, q.libelle_autre, q.instructions, q.reponse_salarie, q.id_document::int,
       q.fichier_nom, q.fichier_taille, d.type_mime,
       (select count(*)::int from public.adp_documents_morceaux m where m.id_document = q.id_document) as morceaux,
       q.statut, q.motif_refus, q.created_at, q.date_depot, q.date_traitement`;

const iso = <T extends DemandeDocument>(r: T): T => ({
  ...r,
  created_at: new Date(r.created_at).toISOString(),
  date_depot: r.date_depot ? new Date(r.date_depot).toISOString() : null,
  date_traitement: r.date_traitement ? new Date(r.date_traitement).toISOString() : null,
});

/** Demandes reçues par un salarié : à traiter d'abord (en attente, refusées), puis les plus récentes. Contrôle d'accès à la charge de l'appelant. */
export async function lireDemandesSalarie(matricule: number): Promise<DemandeDocument[]> {
  if (!(await demandesDisponibles())) return [];
  const { rows } = await db().query<DemandeDocument>(
    `select ${CHAMPS} from public.adp_demandes_documents q left join public.adp_documents d on d.id = q.id_document
      where q.salarie_id = $1
      order by (q.statut in ('EN_ATTENTE', 'REFUSE')) desc, q.updated_at desc, q.id desc`,
    [matricule],
  );
  return rows.map(iso);
}

/** Périmètre RH : demandes dont l'utilisateur est le demandeur, ou RH / RRH référent du salarié ; `global` (RH_ADMIN, « Tous ») lève ce filtre. */
const PERIMETRE = `from public.adp_demandes_documents q
       join public.collaborateurs c on c.id_collaborateur = q.salarie_id and ${salarieConserve("c")}
       left join public.adp_documents d on d.id = q.id_document
       ${PERIODE_EN_VIGUEUR("c")}
      where ($1::boolean or q.demandeur_id = $2::int or p.rh_referent_id = $2::int or p.rrh_referent_id = $2::int)`;

/** Suivi RH paginé (10 lignes) : déposées (les plus anciennes d'abord), en attente, ou terminées (les plus récentes d'abord). */
export async function lireSuiviDemandes(u: Utilisateur, filtre: FiltreDemandes, pageVoulue: number, tous: boolean): Promise<SuiviDemandes> {
  const compteurs = { deposees: 0, attente: 0, terminees: 0 };
  if (!(await demandesDisponibles())) return { disponible: false, lignes: [], total: 0, page: 1, compteurs };
  const global = tous && u.role === "RH_ADMIN";
  const { rows: n } = await db().query<{ statut: string; n: number }>(`select q.statut, count(*)::int n ${PERIMETRE} group by q.statut`, [global, u.id]);
  for (const r of n) {
    const f = FILTRES_DEMANDES.find((x) => (x.statuts as readonly string[]).includes(r.statut));
    if (f) compteurs[f.cle] += r.n;
  }
  const total = compteurs[filtre];
  const page = Math.min(Math.max(1, pageVoulue), Math.max(1, Math.ceil(total / TAILLE_PAGE)));
  const statuts = FILTRES_DEMANDES.find((f) => f.cle === filtre)!.statuts;
  const { rows } = await db().query<LigneDemande>(
    `select ${CHAMPS}, c.nom, c.prenom, c.code_service
       ${PERIMETRE} and q.statut = any ($3::text[])
      order by ${filtre === "deposees" ? "q.date_depot asc" : filtre === "attente" ? "q.created_at asc" : "q.date_traitement desc"}, q.id
      limit ${TAILLE_PAGE} offset $4`,
    [global, u.id, statuts, (page - 1) * TAILLE_PAGE],
  );
  return { disponible: true, lignes: rows.map(iso), total, page, compteurs };
}
