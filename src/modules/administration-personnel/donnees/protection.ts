import "server-only";
import { cache } from "react";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { salarieConserve } from "@/core/securite";
import { CONJOINT, type PeriodeProtection } from "./reglesProtection";

export type SalarieProtection = { id_collaborateur: number; nom: string; prenom: string; date_embauche: string; date_sortie: string | null };

/** En-tête de l'écran : identité, embauche (borne de la première date d'effet) et sortie éventuelle. */
export const lireSalarieProtection = cache(async (id: number): Promise<SalarieProtection | null> => {
  const { rows } = await db().query<SalarieProtection>(
    `select id_collaborateur, nom, prenom, date_embauche::text,
            case when date_fin_contrat < (now() at time zone 'Europe/Paris')::date then date_fin_contrat::text end as date_sortie
       from public.collaborateurs c where c.id_collaborateur = $1 and ${salarieConserve("c")}`,
    [id],
  );
  return rows[0] ?? null;
});

type Ligne =Omit<PeriodeProtection, "ayants_droit"> & Record<string, unknown> & { ayants: { type: string; id_personne: number | null }[] };

/** Périodes d'adhésion du salarié (ordre chronologique), avec leurs ayants droit. */
export async function lirePeriodesProtection(id: number, client?: PoolClient): Promise<PeriodeProtection[]> {
  const { rows } = await (client ?? db()).query<Ligne>(
    `select p.id::int, p.date_debut::text, coalesce(p.date_fin::text, '') as date_fin, p.mutuelle,
            coalesce(p.motif_dispense, '') as motif_dispense, coalesce(p.contrat_mutuelle, '') as contrat_mutuelle,
            coalesce(p.option_mutuelle, '') as option_mutuelle, p.prevoyance, coalesce(p.formule_prevoyance, '') as formule_prevoyance,
            coalesce((select json_agg(json_build_object('type', a.type, 'id_personne', a.id_personne) order by a.type, a.id_personne)
                        from public.adp_protection_ayants_droit a where a.id_periode = p.id), '[]') as ayants
       from public.adp_protection_periodes p
      where p.id_collaborateur = $1
      order by p.date_debut, p.id`,
    [id],
  );
  return rows.map(({ ayants, ...p }) => ({
    id: p.id,
    date_debut: p.date_debut,
    date_fin: p.date_fin,
    mutuelle: p.mutuelle,
    motif_dispense: p.motif_dispense,
    contrat_mutuelle: p.contrat_mutuelle,
    option_mutuelle: p.option_mutuelle,
    prevoyance: p.prevoyance,
    formule_prevoyance: p.formule_prevoyance,
    ayants_droit: ayants.map((a) => (a.type === "CONJOINT" ? CONJOINT : `P${a.id_personne}`)),
  }));
}

/** Famille connue du dossier personnel : conjoint (si marié(e) ou pacsé(e)) et personnes à charge. */
export type Famille = { conjoint: string | null; personnes: { cle: string; libelle: string }[] };

export async function lireFamille(id: number): Promise<Famille> {
  const [{ rows: d }, { rows: p }] = await Promise.all([
    db().query<{ conjoint_nom: string | null }>(
      `select conjoint_nom from public.adp_dossiers_personnels where id_collaborateur = $1 and situation_familiale in ('MARIE', 'PACSE')`,
      [id],
    ),
    db().query<{ id: number; nom: string; prenom: string; date_naissance: string }>(
      `select id::int, nom, prenom, date_naissance::text from public.adp_personnes_a_charge where id_collaborateur = $1 order by date_naissance, id`,
      [id],
    ),
  ]);
  return {
    conjoint: d[0]?.conjoint_nom ?? null,
    personnes: p.map((x) => ({ cle: `P${x.id}`, libelle: `${x.prenom} ${x.nom} (né(e) le ${x.date_naissance.split("-").reverse().join("/")})` })),
  };
}

/**
 * Couverture en vigueur à la date du jour (vue « Mon dossier ») : période commencée la plus récente, non close ;
 * null si aucune adhésion n'est en cours.
 */
export async function lireCouvertureActive(id: number): Promise<PeriodeProtection | null> {
  const jour = aujourdhuiParis();
  const periodes = await lirePeriodesProtection(id);
  return periodes.filter((p) => p.date_debut <= jour && (!p.date_fin || p.date_fin >= jour)).at(-1) ?? null;
}
