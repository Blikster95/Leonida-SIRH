import "server-only";
import { db, enTransaction } from "@/core/db";
import { logSecurityEvent } from "./journal";
import type { MotifEffacement, ResultatEffacement } from "./motifsEffacement";

/*
 * Droit à l'effacement (RGPD, art. 17). Les règles sont dans la base (migration 0048), au plus près des données : elles valent
 * quel que soit l'appelant. Les droits (RH_ADMIN, hors proxy, identité confirmée) sont contrôlés par l'appelant :
 * `src/modules/parametrage/donnees/actionsRgpd.ts`.
 */

export type CibleEffacement = { type: "CANDIDAT"; email: string } | { type: "SALARIE"; matricule: number };

/** Aperçu avant effacement ; `refus` : raison pour laquelle la base refuserait. */
export type ApercuEffacement = { refus: CodeRefus } | { refus: null; candidatures: number; cooptations: number; fichiers: number; salarie: string | null };
type CodeRefus = Exclude<ResultatEffacement, "EFFACE">;
const REFUS: CodeRefus[] = ["RGPD_INTROUVABLE", "RGPD_RECRUTE", "RGPD_PRESENT", "RGPD_CONSERVATION"];

export async function examinerEffacement(cible: CibleEffacement): Promise<ApercuEffacement> {
  if (cible.type === "SALARIE") {
    const { rows } = await db().query<{ nom: string; echeance: string | null; echu: boolean; fichiers: number }>(
      `select prenom || ' ' || nom as nom, public.rgpd_echeance_salarie(date_fin_contrat)::text as echeance,
              public.rgpd_echeance_salarie(date_fin_contrat) < (now() at time zone 'Europe/Paris')::date as echu,
              ((select count(*) from public.adp_documents d where d.matricule = c.id_collaborateur)
                + (select count(*) from public.formation_justificatifs j join public.formation_realisations r on r.id = j.id_realisation
                    where r.id_collaborateur = c.id_collaborateur))::int as fichiers
         from public.collaborateurs c where id_collaborateur = $1`,
      [cible.matricule],
    );
    const s = rows[0];
    if (!s) return { refus: "RGPD_INTROUVABLE" };
    if (!s.echeance) return { refus: "RGPD_PRESENT" };
    if (!s.echu) return { refus: "RGPD_CONSERVATION" };
    return { refus: null, candidatures: 0, cooptations: 0, fichiers: s.fichiers, salarie: s.nom };
  }
  const { rows } = await db().query<{ candidatures: number; cooptations: number; fichiers: number; recrute: boolean }>(
    `select cardinality(d.candidatures) as candidatures, cardinality(d.cooptations) as cooptations,
            ((select count(*) from public.recrutement_documents where id_candidature = any (d.candidatures))
              + (select count(*) from public.recrutement_cv where id_cooptation = any (d.cooptations)))::int as fichiers,
            exists (select 1 from public.recrutement_candidatures where id = any (d.candidatures) and statut = 'FINALISEE')
              or exists (select 1 from public.recrutement_cooptations where id = any (d.cooptations) and statut = 'RETENUE') as recrute
       from public.rgpd_dossiers_candidat($1) d`,
    [cible.email],
  );
  const r = rows[0];
  if (!r.candidatures && !r.cooptations) return { refus: "RGPD_INTROUVABLE" };
  return r.recrute ? { refus: "RGPD_RECRUTE" } : { refus: null, candidatures: r.candidatures, cooptations: r.cooptations, fichiers: r.fichiers, salarie: null };
}

/** Trace un refus, sans l'e-mail saisi. `cause` : `droits`, `identite` ou un code de la base. */
export const tracerRefusEffacement = (acteur: number, effectif: number, cause: string, matricule?: number) =>
  logSecurityEvent({
    action: "RGPD_ERASURE",
    acteur,
    utilisateurEffectif: effectif,
    ressource: { type: matricule ? "compte" : "candidat", id: matricule },
    metadata: { resultat: "refuse", cause },
    severite: "warning",
  });

/**
 * Efface la base et les fichiers (stockés en base), et inscrit `RGPD_ERASURE` dans la même transaction : tout, ou rien.
 * La trace garde les numéros de dossiers, jamais l'identité : ils servent à rejouer l'effacement après une restauration.
 */
export async function effacer(cible: CibleEffacement, motif: MotifEffacement, acteur: number): Promise<ResultatEffacement> {
  try {
    await enTransaction(async (client) => {
      if (cible.type === "SALARIE") {
        await client.query("select public.rgpd_effacer_salarie($1)", [cible.matricule]);
        await logSecurityEvent({ action: "RGPD_ERASURE", acteur, ressource: { type: "compte", id: cible.matricule }, metadata: { resultat: "efface", motif } }, client);
        return;
      }
      const { rows } = await client.query<{ r: { candidatures: number[]; cooptations: number[]; fichiers: number } }>("select public.rgpd_effacer_candidat($1) as r", [cible.email]);
      await logSecurityEvent({ action: "RGPD_ERASURE", acteur, ressource: { type: "candidat" }, metadata: { resultat: "efface", motif, ...rows[0].r } }, client);
    });
    return "EFFACE";
  } catch (e) {
    const code = REFUS.find((c) => e instanceof Error && e.message === c);
    if (!code) throw e;
    await tracerRefusEffacement(acteur, acteur, code, cible.type === "SALARIE" ? cible.matricule : undefined);
    return code;
  }
}
