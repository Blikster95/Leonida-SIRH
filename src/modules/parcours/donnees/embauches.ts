import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { nomPropre } from "@/core/auth/identite";
import { exigerUtilisateur, type Utilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import { lireCandidatsRetenus, lireCandidaturesRevenues, type CandidatRetenu, type CandidatureRevenue } from "@/workflows/embauche";

/** Module réservé au service RH et aux RH_ADMIN : tout autre profil revient à l'accueil. À appeler dans chaque lecture et écriture. */
export async function exigerParcours(): Promise<Utilisateur> {
  const u = await exigerUtilisateur();
  return u.role === "RH_ADMIN" || u.code_service === "RH" ? u : redirect("/accueil");
}

/** La migration 0060 est appliquée ; sinon l'onglet Embauche le dit et n'écrit rien. */
export const embauchesMigrees = cache(async (): Promise<boolean> => {
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.parcours_embauches') is not null as ok");
  return Boolean(rows[0]?.ok);
});

export type Embauche = {
  id: number;
  nom: string;
  poste: string;
  service: string;
  contrat: string;
  arrivee: string;
  /** Fin du contrat (CDD, alternance, stage), null sinon. */
  fin: string | null;
  email: string;
  /** Date prévue à la création, si l'arrivée a été déplacée depuis. */
  initiale: string | null;
  /** Encore modifiable : arrivée postérieure à aujourd'hui (Paris). */
  aVenir: boolean;
  /** Candidature d'origine refusée ou rouverte depuis la création de la fiche, à vérifier. */
  revenue: CandidatureRevenue | null;
};

/** Embauches préparées dans Parcours : à venir, puis arrivées des 30 derniers jours. */
export async function lireEmbauches(): Promise<Embauche[]> {
  await exigerParcours();
  const { rows } = await db().query<Omit<Embauche, "revenue"> & { prenom: string; candidature: number | null }>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.intitule_poste as poste, c.code_service as service, c.type_contrat as contrat,
            c.date_embauche::text as arrivee, c.date_fin_contrat::text as fin, c.email, e.id_candidature::int as candidature,
            nullif(e.date_initiale, c.date_embauche)::text as initiale, c.date_embauche > j.jour as "aVenir"
       from public.parcours_embauches e
       join public.collaborateurs c using (id_collaborateur), (select (now() at time zone 'Europe/Paris')::date as jour) j
      where c.date_embauche >= j.jour - 30 and ${salarieConserve("c")}
      order by c.date_embauche > j.jour desc, case when c.date_embauche > j.jour then c.date_embauche end, c.date_embauche desc, c.nom, c.prenom`,
  );
  const revenues = await lireCandidaturesRevenues(rows.flatMap((r) => r.candidature ?? []));
  return rows.map(({ prenom, candidature, ...r }) => ({ ...r, nom: `${prenom} ${nomPropre(r.nom)}`, revenue: revenues.find((k) => k.id === candidature) ?? null }));
}

/** Candidats « Recrutement finalisé » sans fiche salarié. Une embauche annulée supprime la fiche : son candidat revient dans la liste. */
export async function lireCandidatsAEmbaucher(): Promise<CandidatRetenu[]> {
  await exigerParcours();
  const { rows } = await db().query<{ id: number }>("select id_candidature::int as id from public.parcours_embauches where id_candidature is not null");
  return lireCandidatsRetenus(rows.map((r) => r.id));
}
