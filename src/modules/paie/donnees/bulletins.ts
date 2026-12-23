import "server-only";
import { cache } from "react";
import { exigerUtilisateur, type Utilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import { exigerRhAdmin } from "./droits";
import { COLONNES_MONTANTS, pointsAVerifier, type DetailBulletin, type Montants } from "./moteur";
import type { LigneRecapitulatif, PeriodePaie } from "./types";

/*
 * Lecture des bulletins. Deux règles tenues dans le SQL de chaque requête : seules les périodes VALIDEE sortent, et un
 * compte qui n'est pas RH / Admin ne lit que ses propres lignes. L'identité vient toujours de la session.
 */

/** Montants d'un bulletin (alias b), sous le nom utilisé par le moteur ; colonnes tirées d'une liste fermée. */
const MONTANTS = Object.entries(COLONNES_MONTANTS)
  .map(([cle, colonne]) => `b.${colonne}::float8 as "${cle}"`)
  .join(", ");
const extraireMontants = (l: Montants): Montants =>
  Object.fromEntries((Object.keys(COLONNES_MONTANTS) as (keyof Montants)[]).map((c) => [c, l[c]])) as Montants;

export type BulletinListe = {
  id: number;
  annee: number;
  mois: number;
  matricule: number;
  prenom: string;
  nom: string;
  brutTotal: number;
  netAPayer: number;
};
export const MAX_BULLETINS = 300;

/** Filtres RH / Admin : `matricule` null = tous les salariés. Sans effet pour les autres profils, limités à eux-mêmes. */
export async function lireBulletins(filtres: { matricule: number | null; periode: { annee: number; mois: number } | null }) {
  const u = await exigerUtilisateur();
  const matricule = u.role === "RH_ADMIN" ? filtres.matricule : u.id;
  const { rows } = await db().query<BulletinListe>(
    `select b.id, p.annee, p.mois, c.id_collaborateur as matricule, c.prenom, c.nom,
            b.brut_total::float8 as "brutTotal", b.net_a_payer::float8 as "netAPayer"
       from public.paie_bulletins b
       join public.paie_periodes p on p.id = b.id_periode and p.statut = 'VALIDEE'
       join public.collaborateurs c on c.id_collaborateur = b.id_collaborateur
      where ($1::int is null or b.id_collaborateur = $1::int)
        and ($2::int is null or (p.annee = $2::int and p.mois = $3::int))
      order by p.annee desc, p.mois desc, c.nom, c.prenom, b.id
      limit ${MAX_BULLETINS + 1}`,
    [matricule, filtres.periode?.annee ?? null, filtres.periode?.mois ?? null],
  );
  return { bulletins: rows.slice(0, MAX_BULLETINS), tronque: rows.length > MAX_BULLETINS };
}

/** Choix des filtres : salariés qui ont un bulletin et périodes validées. Réservé aux RH / Admin. */
export async function lireChoixFiltres() {
  await exigerRhAdmin();
  const [salaries, periodes] = await Promise.all([
    db().query<{ matricule: number; prenom: string; nom: string }>(
      `select c.id_collaborateur as matricule, c.prenom, c.nom from public.collaborateurs c
        where exists (select 1 from public.paie_bulletins b join public.paie_periodes p on p.id = b.id_periode
                       where b.id_collaborateur = c.id_collaborateur and p.statut = 'VALIDEE')
        order by c.nom, c.prenom, c.id_collaborateur`,
    ),
    db().query<{ annee: number; mois: number }>("select annee, mois from public.paie_periodes where statut = 'VALIDEE' order by annee desc, mois desc"),
  ]);
  return { salaries: salaries.rows, periodes: periodes.rows };
}

export type Bulletin = {
  id: number;
  annee: number;
  mois: number;
  valideeLe: string | null;
  matricule: number;
  prenom: string;
  nom: string;
  codeService: string;
  poste: string;
  montants: Montants;
  detail: DetailBulletin;
};

/**
 * Un bulletin d'une période validée, ou null s'il n'existe pas OU n'est pas accessible à `u` : l'appelant répond 404 dans
 * les deux cas, sans révéler l'existence du bulletin d'un autre salarié.
 */
export const lireBulletin = cache(async (u: Utilisateur, id: number): Promise<Bulletin | null> => {
  const { rows } = await db().query<Omit<Bulletin, "montants"> & Montants>(
    `select b.id, p.annee, p.mois, to_char(p.date_validation at time zone 'Europe/Paris', 'DD/MM/YYYY') as "valideeLe",
            c.id_collaborateur as matricule, c.prenom, c.nom,
            coalesce(k.code_service, c.code_service) as "codeService", coalesce(k.intitule_poste, c.intitule_poste) as poste,
            b.detail_json as detail, ${MONTANTS}
       from public.paie_bulletins b
       join public.paie_periodes p on p.id = b.id_periode and p.statut = 'VALIDEE'
       join public.collaborateurs c on c.id_collaborateur = b.id_collaborateur
       left join lateral (
         select x.code_service, x.intitule_poste from public.adp_periodes_contrat x
          where x.id_collaborateur = c.id_collaborateur and x.date_debut < make_date(p.annee, p.mois, 1) + interval '1 month'
            and (x.date_fin is null or x.date_fin >= make_date(p.annee, p.mois, 1))
          order by x.date_debut desc, x.id desc limit 1
       ) k on true
      where b.id = $1 and (b.id_collaborateur = $2 or $3::boolean)`,
    [id, u.id, u.role === "RH_ADMIN"],
  );
  if (!rows[0]) return null;
  const { id: idBulletin, annee, mois, valideeLe, matricule, prenom, nom, codeService, poste, detail, ...montants } = rows[0];
  return { id: idBulletin, annee, mois, valideeLe, matricule, prenom, nom, codeService, poste, detail, montants: extraireMontants(montants) };
});

/** Récapitulatif d'une période validée, relu depuis les bulletins enregistrés. Réservé aux RH / Admin. */
export async function lireRecapitulatif(periode: PeriodePaie): Promise<LigneRecapitulatif[]> {
  await exigerRhAdmin();
  const { rows } = await db().query<Montants & { id: number; matricule: number; prenom: string; nom: string; detail: DetailBulletin }>(
    `select b.id, c.id_collaborateur as matricule, c.prenom, c.nom, b.detail_json as detail, ${MONTANTS}
       from public.paie_bulletins b
       join public.paie_periodes p on p.id = b.id_periode and p.statut = 'VALIDEE'
       join public.collaborateurs c on c.id_collaborateur = b.id_collaborateur
      where b.id_periode = $1
      order by c.nom, c.prenom, c.id_collaborateur`,
    [periode.id],
  );
  return rows.map((l) => versRecapitulatif(l, { montants: extraireMontants(l), detail: l.detail }, l.id));
}

/** Ligne du récapitulatif, sans le détail du calcul : seul le nécessaire part au navigateur. */
export const versRecapitulatif = (
  s: { matricule: number; prenom: string; nom: string },
  b: { montants: Montants; detail: DetailBulletin },
  idBulletin: number | null = null,
): LigneRecapitulatif => ({
  matricule: s.matricule,
  prenom: s.prenom,
  nom: s.nom,
  idBulletin,
  brutTotal: b.montants.brutTotal,
  cotisationsSalariales: b.montants.cotisationsSalariales,
  cotisationsPatronales: b.montants.cotisationsPatronales,
  netAPayer: b.montants.netAPayer,
  coutEmployeur: b.montants.coutEmployeur,
  points: pointsAVerifier(b),
});
