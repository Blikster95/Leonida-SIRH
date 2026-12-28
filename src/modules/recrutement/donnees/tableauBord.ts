import "server-only";
import { db } from "@/core/db";
import type { AccesRecrutement } from "./droits";
import { STATUTS_CANDIDATURE, STATUTS_OFFRE, TYPES_CONTRAT, type StatutCandidature, type StatutOffre, type TypeContrat } from "./types";
import { SOURCES_CANDIDATURE, type FiltresTableau, type Indicateurs, type SourceCandidature } from "./typesPilotage";
import { DATE_ISO, idPositif } from "@/core/outils";

/*
 * Tableau de bord RH (L2-T01, L2-T02). Vision consolidée (responsable RH) ou portefeuille (chargé, quand
 * `perimetre_charge` vaut PORTEFEUILLE : le filtre « chargé » est alors forcé sur lui). Les filtres :
 * période (date de création de la demande / de l'offre / de la candidature), service, chargé, statut d'offre.
 * Définitions :
 *   - postes ouverts : somme des postes des offres non clôturées et des demandes validées sans offre ;
 *   - recrutements finalisés : candidatures « Recrutement finalisé » ; abandonnés : offres clôturées sans recrutement ;
 *   - délai moyen : jours entre l'envoi de la demande (sinon la création de l'offre) et la finalisation.
 */

export const lireFiltresTableau = (p: { du?: string; au?: string; service?: string; charge?: string; statut?: string }, a: AccesRecrutement): FiltresTableau => ({
  du: DATE_ISO.test(p.du ?? "") ? p.du! : null,
  au: DATE_ISO.test(p.au ?? "") ? p.au! : null,
  service: p.service && /^[A-Z]{2,10}$/.test(p.service) ? p.service : null,
  charge: a.idPortefeuille ?? idPositif(p.charge),
  statut: (STATUTS_OFFRE as readonly string[]).includes(p.statut ?? "") ? (p.statut as StatutOffre) : null,
});

const parametres = (f: FiltresTableau) => [f.du, f.au, f.service, f.charge, f.statut];
const PERIODE = (col: string) => `($1::date is null or ${col} >= $1::date) and ($2::date is null or ${col} < $2::date + 1)`;
const OFFRE = `($3::text is null or o.code_service = $3) and ($4::int is null or o.id_charge_recrutement = $4) and ($5::text is null or o.statut = $5)`;
// Les candidatures spontanées ne comptent que sans filtre d'offre.
const CANDIDATURE = `k.fusionnee_dans is null and ${PERIODE("k.created_at")} and (case when o.id is null then $3::text is null and $4::int is null and $5::text is null else ${OFFRE} end)`;

/** Compteurs et délai moyen. Sans contrôle des droits, comme toutes les lectures de ce fichier : l'appelant les vérifie. */
export async function lireChiffresPilotage(f: FiltresTableau) {
  const { rows } = await db().query<{
    demandes: number;
    attente: number;
    postes: number;
    publiees: number;
    abandonnes: number;
    cooptations: number;
    delai: number | null;
  }>(
    `select
       (select count(*)::int from public.recrutement_demandes d where d.statut <> 'BROUILLON' and ${PERIODE("d.created_at")}
           and ($3::text is null or d.code_service = $3) and ($4::int is null or d.id_charge = $4)) as demandes,
       (select count(*)::int from public.recrutement_demandes d where d.statut in ('SOUMISE', 'EN_ATTENTE_VALIDATION', 'ANALYSE_RH')
           and ${PERIODE("d.created_at")} and ($3::text is null or d.code_service = $3) and ($4::int is null or d.id_charge = $4)) as attente,
       (select coalesce(sum(coalesce(d.nb_postes, 1)), 0)::int from public.recrutement_offres o left join public.recrutement_demandes d on d.id = o.id_demande
         where o.statut <> 'CLOTUREE' and ${OFFRE} and ${PERIODE("o.created_at")})
       + (select coalesce(sum(d.nb_postes), 0)::int from public.recrutement_demandes d
           where d.statut = 'VALIDEE' and not exists (select 1 from public.recrutement_offres o where o.id_demande = d.id)
             and $5::text is null and ($3::text is null or d.code_service = $3) and ($4::int is null or d.id_charge = $4) and ${PERIODE("d.created_at")}) as postes,
       (select count(*)::int from public.recrutement_offres o where o.statut = 'PUBLIEE' and ${OFFRE} and ${PERIODE("o.created_at")}) as publiees,
       (select count(*)::int from public.recrutement_offres o where o.statut = 'CLOTUREE' and ${OFFRE} and ${PERIODE("o.created_at")}
           and not exists (select 1 from public.recrutement_candidatures k where k.id_offre = o.id and k.statut = 'FINALISEE')) as abandonnes,
       (select count(*)::int from public.recrutement_cooptations c join public.recrutement_offres o on o.id = c.id_offre
         where ${OFFRE} and ${PERIODE("c.depose_le")}) as cooptations,
       (select round(avg(extract(epoch from (k.etape_changee_le - coalesce(d.soumise_le, o.created_at))) / 86400))::int
          from public.recrutement_candidatures k join public.recrutement_offres o on o.id = k.id_offre
          left join public.recrutement_demandes d on d.id = o.id_demande
         where k.statut = 'FINALISEE' and ${CANDIDATURE}) as delai`,
    parametres(f),
  );
  return rows[0];
}

/** Candidatures reçues et finalisées, par source. */
export async function lireSourcesPilotage(f: FiltresTableau): Promise<{ source: SourceCandidature; n: number; finalises: number }[]> {
  const { rows } = await db().query<{ source: SourceCandidature; n: number; finalises: number }>(
    `select k.source, count(*)::int as n, count(*) filter (where k.statut = 'FINALISEE')::int as finalises
       from public.recrutement_candidatures k left join public.recrutement_offres o on o.id = k.id_offre where ${CANDIDATURE} group by k.source`,
    parametres(f),
  );
  return rows;
}

export async function lireIndicateursPilotage(f: FiltresTableau): Promise<Indicateurs> {
  const v = parametres(f);
  const [r, sources, etapes, services, contrats] = await Promise.all([
    lireChiffresPilotage(f),
    lireSourcesPilotage(f),
    db().query<{ statut: StatutCandidature; n: number }>(
      `select k.statut, count(*)::int as n from public.recrutement_candidatures k left join public.recrutement_offres o on o.id = k.id_offre
        where ${CANDIDATURE} group by k.statut`,
      v,
    ),
    db().query<{ code: string; offres: number; candidatures: number; finalises: number }>(
      `select o.code_service as code, count(distinct o.id)::int as offres, count(k.id)::int as candidatures,
              count(k.id) filter (where k.statut = 'FINALISEE')::int as finalises
         from public.recrutement_offres o
         left join public.recrutement_candidatures k on k.id_offre = o.id and k.fusionnee_dans is null and ${PERIODE("k.created_at")}
        where ${OFFRE} group by o.code_service order by offres desc, code`,
      v,
    ),
    db().query<{ contrat: TypeContrat; offres: number; candidatures: number }>(
      `select o.type_contrat as contrat, count(distinct o.id)::int as offres, count(k.id)::int as candidatures
         from public.recrutement_offres o
         left join public.recrutement_candidatures k on k.id_offre = o.id and k.fusionnee_dans is null and ${PERIODE("k.created_at")}
        where ${OFFRE} group by o.type_contrat`,
      v,
    ),
  ]);
  const parSource = Object.fromEntries(SOURCES_CANDIDATURE.map((s) => [s, 0])) as Record<SourceCandidature, number>;
  for (const s of sources) parSource[s.source] = s.n;
  const parEtape = Object.fromEntries(STATUTS_CANDIDATURE.map((s) => [s, 0])) as Record<StatutCandidature, number>;
  for (const e of etapes.rows) parEtape[e.statut] = e.n;
  return {
    demandes: r.demandes,
    demandesEnAttente: r.attente,
    postesOuverts: r.postes,
    offresPubliees: r.publiees,
    candidatures: Object.values(parSource).reduce((x, y) => x + y, 0),
    parSource,
    finalises: parEtape.FINALISEE,
    abandonnes: r.abandonnes,
    cooptations: r.cooptations,
    recrutementsCooptation: sources.find((s) => s.source === "COOPTATION")?.finalises ?? 0,
    delaiMoyenJours: r.delai,
    parService: services.rows,
    parContrat: TYPES_CONTRAT.map((c) => contrats.rows.find((x) => x.contrat === c) ?? { contrat: c, offres: 0, candidatures: 0 }),
    parEtape,
  };
}
