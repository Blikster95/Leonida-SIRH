import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import type { Utilisateur } from "@/core/auth/session";
import { accesContrats } from "./contrats";
import { TAILLE_PAGE } from "./pagination";
import type { DocumentAdministratif, LigneFileDocuments, OngletFile, StatutDocument } from "./reglesDocuments";

/** Signature réelle du fichier (premiers octets) : PDF, JPEG ou PNG, cohérente avec l'extension. */
export function signatureValide(debut: Buffer, type: string) {
  if (type === "application/pdf") return debut.subarray(0, 5).toString("latin1") === "%PDF-";
  if (type === "image/jpeg") return debut[0] === 0xff && debut[1] === 0xd8 && debut[2] === 0xff;
  if (type === "image/png") return debut.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return false;
}

/** Le salarié pour ses propres documents ; le service RH et RH_ADMIN pour tous. */
export const accesDocuments = (u: Utilisateur, matricule: number) => u.id === matricule || accesContrats(u);

/**
 * Période de contrat en vigueur du salarié `alias.id_collaborateur` (à défaut, la prochaine à venir) :
 * jointure latérale exposant `p.rh_referent_id` et `p.rrh_referent_id`.
 */
export const PERIODE_EN_VIGUEUR = (alias: string) => `left join lateral (
    select x.rh_referent_id, x.rrh_referent_id from public.adp_periodes_contrat x, (select (now() at time zone 'Europe/Paris')::date as jour) j
     where x.id_collaborateur = ${alias}.id_collaborateur
     order by (x.date_debut <= j.jour) desc, case when x.date_debut <= j.jour then x.date_debut end desc nulls last, x.date_debut, x.id desc
     limit 1) p on true`;

const CHAMPS = `d.id::int, d.categorie, d.libelle_autre, d.nom_fichier, d.type_mime, d.taille_octets, d.message_salarie,
            d.statut, d.motif_refus, d.date_depot, d.date_validation, d.date_refus,
            (d.depose_par is distinct from d.matricule) as depose_par_rh,
            (select count(*)::int from public.adp_documents_morceaux m where m.id_document = d.id) as morceaux`;

// Horodatages transmis au navigateur en ISO (pg renvoie des Date).
const iso = <T extends DocumentAdministratif>(r: T): T => ({
  ...r,
  date_depot: new Date(r.date_depot).toISOString(),
  date_validation: r.date_validation ? new Date(r.date_validation).toISOString() : null,
  date_refus: r.date_refus ? new Date(r.date_refus).toISOString() : null,
});

/** Documents d'un salarié (envois terminés uniquement), du plus récent au plus ancien. Contrôle d'accès à la charge de l'appelant. */
export async function lireDocuments(matricule: number, client?: PoolClient): Promise<DocumentAdministratif[]> {
  const { rows } = await (client ?? db()).query<DocumentAdministratif>(
    `select ${CHAMPS}
       from public.adp_documents d
      where d.matricule = $1 and d.statut <> 'TELEVERSEMENT'
      order by d.date_depot desc, d.id desc`,
    [matricule],
  );
  return rows.map(iso);
}

/** RH référent et RRH référent (distincts, renseignés, jamais le salarié lui-même) de la période en vigueur. */
export async function lireReferents(matricule: number): Promise<number[]> {
  const { rows } = await db().query<{ rh: number | null; rrh: number | null }>(
    `select p.rh_referent_id as rh, p.rrh_referent_id as rrh from public.collaborateurs c ${PERIODE_EN_VIGUEUR("c")} where c.id_collaborateur = $1`,
    [matricule],
  );
  const r = rows[0];
  return [...new Set([r?.rh, r?.rrh].filter((x): x is number => x != null && x !== matricule))];
}

export type FileDocuments = {
  lignes: LigneFileDocuments[];
  total: number;
  page: number;
  /** Nombre de documents par onglet, dans le périmètre affiché. */
  compteurs: Record<OngletFile, number>;
};

/**
 * File de validation : documents « En attente » (les plus anciens d'abord) ou « Terminé » (validés et refusés, les plus
 * récemment traités d'abord) des salariés dont l'utilisateur est RH référent ou RRH référent sur la période en vigueur ;
 * `tous` (RH_ADMIN uniquement) lève ce filtre. Pagination côté serveur, 10 lignes par page.
 */
export async function lireFileDocuments(u: Utilisateur, onglet: OngletFile, pageVoulue: number, tous: boolean): Promise<FileDocuments> {
  const global = tous && u.role === "RH_ADMIN";
  const perimetre = `from public.adp_documents d
       join public.collaborateurs c on c.id_collaborateur = d.matricule
       ${PERIODE_EN_VIGUEUR("c")}
      where ($1::boolean or p.rh_referent_id = $2::int or p.rrh_referent_id = $2::int)`;
  const { rows: n } = await db().query<{ statut: StatutDocument; n: number }>(
    `select d.statut, count(*)::int n ${perimetre} and d.statut in ('EN_ATTENTE', 'VALIDE', 'REFUSE') group by d.statut`,
    [global, u.id],
  );
  const compteurs = { EN_ATTENTE: 0, TERMINE: 0 };
  for (const r of n) compteurs[r.statut === "EN_ATTENTE" ? "EN_ATTENTE" : "TERMINE"] += r.n;
  const total = compteurs[onglet];
  const page = Math.min(Math.max(1, pageVoulue), Math.max(1, Math.ceil(total / TAILLE_PAGE)));
  const { rows } = await db().query<LigneFileDocuments>(
    `select ${CHAMPS}, c.id_collaborateur as matricule, c.nom, c.prenom, c.code_service
       ${perimetre} and d.statut = any ($3::text[])
      order by ${onglet === "EN_ATTENTE" ? "d.date_depot asc" : "coalesce(d.date_validation, d.date_refus) desc"}, d.id
      limit ${TAILLE_PAGE} offset $4`,
    [global, u.id, onglet === "EN_ATTENTE" ? ["EN_ATTENTE"] : ["VALIDE", "REFUSE"], (page - 1) * TAILLE_PAGE],
  );
  return { lignes: rows.map(iso), total, page, compteurs };
}
