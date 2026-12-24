import "server-only";
import { db } from "@/core/db";
import { candidatureConservee } from "@/core/securite";
import type { AccesRecrutement } from "./droits";
import { lienProduction, lienSalarie } from "./liens";
import { lireParametresPilotage } from "./parametresPilotage";
import { lirePerimetre } from "./perimetre";
import { VISIBLE } from "./offres";
import { LIBELLES_STATUT_CANDIDATURE, LIBELLES_STATUT_OFFRE, type StatutCandidature, type StatutOffre } from "./types";
import { LIBELLES_STATUT_DEMANDE, type ResultatRecherche, type StatutDemande } from "./typesPilotage";

/*
 * Recherche du module (L2-N05) : demandes, offres et candidatures, toujours filtrées selon les droits.
 * Le SIRH n'a pas encore de recherche globale dans le socle : cette fonction est exportée par `index.ts`
 * pour y être branchée (via `src/workflows/`) sans réécriture ; en attendant, le module l'utilise lui-même.
 *   - profil recrutement : tout (portefeuille éventuel) ;
 *   - manager : demandes et candidatures de son périmètre (selon `acces_manager_candidatures`), offres ouvertes ;
 *   - collaborateur : offres ouvertes à la cooptation.
 */

const MAX = 8;

export async function rechercherRecrutement(texte: string, a: AccesRecrutement): Promise<ResultatRecherche[]> {
  const q = texte.trim().slice(0, 80);
  if (q.length < 2) return [];
  const motif = `%${q.toLowerCase()}%`;
  const rh = a.production;
  const perimetre = a.manager ? await lirePerimetre(a.utilisateur.id) : [a.utilisateur.id];
  const { accesManagerCandidatures } = await lireParametresPilotage();

  const [demandes, offres, candidatures] = await Promise.all([
    rh || a.manager
      ? db().query<{ id: number; reference: string; intitule: string; statut: StatutDemande }>(
          `select d.id::int as id, d.reference, d.intitule, d.statut from public.recrutement_demandes d
            where (lower(d.reference) like $1 or lower(d.intitule) like $1)
              and (case when $2::boolean then d.statut <> 'BROUILLON' and ($4::int is null or d.id_charge = $4 or d.id_charge is null)
                        else (d.id_demandeur = $5 or d.id_manager_equipe = any($3::int[])) and (d.statut <> 'BROUILLON' or d.id_demandeur = $5) end)
            order by d.id desc limit ${MAX}`,
          [motif, rh, perimetre, a.idPortefeuille, a.utilisateur.id],
        )
      : { rows: [] },
    db().query<{ id: number; reference: string; intitule: string; statut: StatutOffre }>(
      `select o.id::int as id, o.reference, o.intitule, o.statut from public.recrutement_offres o
        where (lower(o.reference) like $1 or lower(o.intitule) like $1)
          and (case when $2::boolean then ($3::int is null or o.id_charge_recrutement = $3 or o.id_charge_recrutement is null) else ${VISIBLE} end)
        order by o.id desc limit ${MAX}`,
      [motif, rh, a.idPortefeuille],
    ),
    rh || (a.manager && accesManagerCandidatures === "LIMITE")
      ? db().query<{ id: number; prenom: string; nom: string; statut: StatutCandidature; intitule: string | null }>(
          `select k.id::int as id, k.prenom, k.nom, k.statut, o.intitule from public.recrutement_candidatures k
             left join public.recrutement_offres o on o.id = k.id_offre
            where k.fusionnee_dans is null and k.anonymisee_le is null and ${candidatureConservee("k")}
              and (lower(k.prenom || ' ' || k.nom) like $1 or lower(k.nom || ' ' || k.prenom) like $1 or ($2::boolean and lower(k.email) like $1))
              and (case when $2::boolean then ($3::int is null or o.id is null or o.id_charge_recrutement = $3 or o.id_charge_recrutement is null)
                        else o.id_manager = any($4::int[])
                             or exists (select 1 from public.recrutement_demandes d where d.id = o.id_demande and d.id_manager_equipe = any($4::int[])) end)
            order by k.id desc limit ${MAX}`,
          [motif, rh, a.idPortefeuille, perimetre],
        )
      : { rows: [] },
  ]);

  return [
    ...demandes.rows.map((d) => ({
      type: "DEMANDE" as const,
      id: d.id,
      libelle: `${d.reference} · ${d.intitule}`,
      detail: `Demande · ${LIBELLES_STATUT_DEMANDE[d.statut]}`,
      href: rh ? lienProduction({ onglet: "demandes", demande: d.id }) : lienSalarie({ onglet: "besoin", demande: d.id }),
    })),
    ...offres.rows.map((o) => ({
      type: "OFFRE" as const,
      id: o.id,
      libelle: `${o.reference} · ${o.intitule}`,
      detail: `Offre · ${LIBELLES_STATUT_OFFRE[o.statut]}`,
      href: rh ? lienProduction({ onglet: "offres", offre: o.id }) : lienSalarie({ offre: o.id }),
    })),
    ...candidatures.rows.map((k) => ({
      type: "CANDIDATURE" as const,
      id: k.id,
      libelle: `${k.prenom} ${k.nom}`,
      detail: `Candidature · ${k.intitule ?? "spontanée"} · ${LIBELLES_STATUT_CANDIDATURE[k.statut]}`,
      href: rh ? lienProduction({ onglet: "candidatures", candidature: k.id }) : lienSalarie({ onglet: "mon-equipe", candidature: k.id }),
    })),
  ];
}
