import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { nomPropre } from "@/core/auth/identite";
import { lireActivations, type Activation } from "@/core/auth/activation";
import { debutEmploi, exigerUtilisateur, PRESENT, type Role, type Utilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import { lireCandidatsRetenus, lireCandidaturesRevenues, type CandidatRetenu, type CandidatureRevenue } from "@/workflows/embauche";

/** Module réservé au service RH et aux RH_ADMIN : tout autre profil revient à l'accueil. À appeler dans chaque lecture et écriture. */
export async function exigerParcours(): Promise<Utilisateur> {
  const u = await exigerUtilisateur();
  return u.role === "RH_ADMIN" || u.code_service === "RH" ? u : redirect("/accueil");
}

/** Les migrations 0060 et 0061 sont appliquées ; sinon l'onglet Embauche le dit et n'écrit rien. */
export const embauchesMigrees = cache(async (): Promise<boolean> => {
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.parcours_embauches') is not null and to_regclass('public.comptes_activations') is not null as ok");
  return Boolean(rows[0]?.ok);
});

export type Embauche = {
  id: number;
  nom: string;
  poste: string;
  service: string;
  contrat: string;
  /** Début de l'emploi le plus récent : l'embauche, ou le retour d'un ancien salarié. */
  arrivee: string;
  /** Fin du contrat (CDD, alternance, stage), null sinon. */
  fin: string | null;
  email: string;
  /** Date prévue à la création, si l'arrivée a été déplacée depuis. */
  initiale: string | null;
  /** Arrivée postérieure à aujourd'hui (Paris). */
  aVenir: boolean;
  /** Arrivée à reporter ou à annuler ici : première embauche, encore à venir. Un retour se modifie dans les contrats. */
  modifiable: boolean;
  role: Role;
  activation: Activation;
  /** Candidature rattachée après coup, qui peut donc être détachée. */
  rattachee: number | null;
  /** Candidature d'origine refusée ou rouverte depuis la création de la fiche, à vérifier. */
  revenue: CandidatureRevenue | null;
};

/** Embauches suivies dans Parcours : à venir, puis arrivées ou rattachements des 30 derniers jours et salariés présents encore sans compte. */
export async function lireEmbauches(): Promise<Embauche[]> {
  await exigerParcours();
  const { rows } = await db().query<Omit<Embauche, "revenue" | "activation"> & { prenom: string; candidature: number | null }>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.intitule_poste as poste, c.code_service as service, c.type_contrat as contrat,
            a.arrivee::text as arrivee, c.date_fin_contrat::text as fin, c.email, c.profil_acces as role, e.id_candidature::int as candidature,
            case when e.rattache_le is not null then e.id_candidature::int end as rattachee,
            nullif(e.date_initiale, a.arrivee)::text as initiale, a.arrivee > j.jour as "aVenir", c.date_embauche > j.jour as modifiable
       from public.parcours_embauches e
       join public.collaborateurs c using (id_collaborateur), (select (now() at time zone 'Europe/Paris')::date as jour) j,
            lateral (select ${debutEmploi("c")} as arrivee) a
      where ${salarieConserve("c")}
        and (a.arrivee >= j.jour - 30 or e.rattache_le >= now() - interval '30 days'
             or (${PRESENT} and not exists (select 1 from public.comptes_acces x where x.id_collaborateur = c.id_collaborateur)))
      order by a.arrivee > j.jour desc, case when a.arrivee > j.jour then a.arrivee end, a.arrivee desc, c.nom, c.prenom`,
  );
  const [revenues, activations] = await Promise.all([lireCandidaturesRevenues(rows.flatMap((r) => r.candidature ?? [])), lireActivations(rows.map((r) => r.id))]);
  return rows.map(({ prenom, candidature, ...r }) => ({
    ...r,
    nom: `${prenom} ${nomPropre(r.nom)}`,
    activation: activations.get(r.id)!,
    revenue: revenues.find((k) => k.id === candidature) ?? null,
  }));
}

/** Candidats « Recrutement finalisé » sans fiche salarié. Une embauche annulée supprime la fiche : son candidat revient dans la liste. */
export async function lireCandidatsAEmbaucher(): Promise<CandidatRetenu[]> {
  await exigerParcours();
  const { rows } = await db().query<{ id: number }>("select id_candidature::int as id from public.parcours_embauches where id_candidature is not null");
  return lireCandidatsRetenus(rows.map((r) => r.id));
}
