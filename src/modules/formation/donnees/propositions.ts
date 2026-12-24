import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import type { AccesFormation } from "./droits";
import { lireParametresFormation } from "./parametres";
import { ANCIEN_SALARIE, STATUTS_PROPOSITION_EN_COURS, type PropositionDetail, type PropositionResume, type StatutProposition } from "./types";

/*
 * Lecture des propositions de modules e-learning (F1-20 à F1-32) et règles du circuit :
 *   SOUMISE ─(manager direct, sinon équipe formation)→ VALIDEE_MANAGER ─(équipe formation)→ EN_REALISATION
 *   ─(auteur : livraison)→ CONTENU_LIVRE ─(équipe formation : contrôle)→ PUBLIEE, ou CONTENU_A_CORRIGER.
 *   Complément (À compléter) et refus : commentaire obligatoire (RG-05). Jamais d'auto-validation (RG-04).
 */

/** Jours ouvrés (lundi à vendredi) écoulés depuis la dernière action, en SQL. */
const JOURS_OUVRES = `(select count(*) from generate_series(p.derniere_action_le::date + 1, (now() at time zone 'Europe/Paris')::date, interval '1 day') g
  where extract(isodow from g) < 6)`;

const COLONNES = `p.id::int as id, p.reference, p.titre, p.competence, p.niveau_atteste as "niveauAtteste", p.statut,
  a.prenom || ' ' || a.nom as auteur, p.id_auteur as "idAuteur", p.soumise_le::text as "soumiseLe",
  p.derniere_action_le::text as "derniereActionLe",
  (p.statut in ('SOUMISE', 'VALIDEE_MANAGER', 'CONTENU_LIVRE') and ${JOURS_OUVRES} >= $1) as "enRetard"`;

type Ligne = Omit<PropositionResume, "auteur"> & { auteur: string | null };
const propre = (r: Ligne): PropositionResume => {
  if (!r.auteur) return { ...r, auteur: ANCIEN_SALARIE };
  const [prenom, ...reste] = r.auteur.split(" ");
  return { ...r, auteur: `${prenom} ${nomPropre(reste.join(" "))}` };
};

/** Propositions de l'auteur (« Mes propositions », F1-25). */
export async function lireMesPropositions(id: number): Promise<PropositionResume[]> {
  const p = await lireParametresFormation();
  const { rows } = await db().query<Ligne>(
    `select ${COLONNES} from public.formation_propositions p join public.collaborateurs a on a.id_collaborateur = p.id_auteur
      where p.id_auteur = $2 order by p.updated_at desc`,
    [p.delaiValidationJours, id],
  );
  return rows.map(propre);
}

/**
 * File « À valider » de l'utilisateur :
 *   - manager : propositions soumises dont il est le premier valideur ;
 *   - équipe formation : soumises sans manager valideur (DG, manager absent), validées par le manager, contenus livrés.
 * L'auteur n'y voit jamais ses propres propositions.
 */
export const lirePropositionsAValider = cache(async (a: AccesFormation): Promise<PropositionResume[]> => {
  const p = await lireParametresFormation();
  const conditions = [`(p.statut = 'SOUMISE' and p.id_valideur_manager = $2)`];
  if (a.gestion) conditions.push(`(p.statut = 'SOUMISE' and p.id_valideur_manager is null)`, `p.statut in ('VALIDEE_MANAGER', 'CONTENU_LIVRE')`);
  const { rows } = await db().query<Ligne>(
    `select ${COLONNES} from public.formation_propositions p join public.collaborateurs a on a.id_collaborateur = p.id_auteur
      where p.id_auteur <> $2 and (${conditions.join(" or ")}) order by p.derniere_action_le`,
    [p.delaiValidationJours, a.utilisateur.id],
  );
  return rows.map(propre);
});

/** Toutes les propositions (suivi de l'équipe formation), filtrables par statut. */
export async function lireToutesPropositions(statut: StatutProposition | null): Promise<PropositionResume[]> {
  const p = await lireParametresFormation();
  const { rows } = await db().query<Ligne>(
    `select ${COLONNES} from public.formation_propositions p left join public.collaborateurs a on a.id_collaborateur = p.id_auteur
      where p.statut <> 'BROUILLON' and ($2::text is null or p.statut = $2) order by p.updated_at desc limit 300`,
    [p.delaiValidationJours, statut],
  );
  return rows.map(propre);
}

/**
 * Détail d'une proposition, si l'utilisateur y a droit : auteur, premier valideur désigné, ou équipe formation
 * (hors brouillon d'un autre salarié).
 */
export async function lireProposition(id: number, a: AccesFormation): Promise<PropositionDetail | null> {
  const p = await lireParametresFormation();
  const { rows } = await db().query<Ligne & Omit<PropositionDetail, keyof Ligne> & { prenomValideur: string | null; nomValideur: string | null }>(
    `select ${COLONNES}, p.objectifs, p.public_cible as "publicCible", p.prerequis, p.duree_minutes as "dureeMinutes", p.format, p.plan,
            p.temps_prepa_estime::float8 as "tempsPrepaEstime", p.temps_prepa_consomme::float8 as "tempsPrepaConsomme", p.evaluation,
            p.date_cible::text as "dateCible", p.complement_etape as "complementEtape", p.id_valideur_manager as "idValideurManager",
            v.prenom as "prenomValideur", v.nom as "nomValideur", p.commentaire_manager as "commentaireManager",
            p.commentaire_rh as "commentaireRh", p.id_formation::int as "idFormation"
       from public.formation_propositions p left join public.collaborateurs a on a.id_collaborateur = p.id_auteur
       left join public.collaborateurs v on v.id_collaborateur = p.id_valideur_manager
      where p.id = $2 and (p.id_auteur = $3 or (p.statut <> 'BROUILLON' and (p.id_valideur_manager = $3 or $4)))`,
    [p.delaiValidationJours, id, a.utilisateur.id, a.gestion],
  );
  const r = rows[0];
  if (!r) return null;
  const { prenomValideur, nomValideur, ...d } = r;
  return { ...d, ...propre(d), valideurManager: prenomValideur ? `${prenomValideur} ${nomPropre(nomValideur ?? "")}` : null };
}

/** Nombre de propositions en cours de l'auteur (RG-08), hors `sauf`. */
export async function compterPropositionsEnCours(idAuteur: number, sauf: number | null): Promise<number> {
  const { rows } = await db().query<{ n: number }>(
    "select count(*)::int as n from public.formation_propositions where id_auteur = $1 and statut = any($2) and id <> coalesce($3, 0)",
    [idAuteur, STATUTS_PROPOSITION_EN_COURS, sauf],
  );
  return rows[0].n;
}

/**
 * Doublons possibles (F1-24, alerte non bloquante) : formation du catalogue ou autre proposition active dont
 * l'intitulé partage au moins deux mots significatifs, ou sur la même compétence.
 */
export async function chercherDoublons(titre: string, competence: string, sauf: number | null): Promise<string[]> {
  const mots = [...new Set(titre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter((m) => m.length >= 4))];
  const { rows } = await db().query<{ libelle: string; texte: string; meme: boolean }>(
    `select 'la formation « ' || intitule || ' »' as libelle, intitule as texte, $1 = any(competences) and module_interne as meme
       from public.formation_formations where statut in ('PUBLIEE', 'BROUILLON', 'SUSPENDUE')
     union all
     select 'la proposition ' || reference || ' « ' || titre || ' »', titre, competence = $1
       from public.formation_propositions where id <> coalesce($2, 0) and statut not in ('BROUILLON', 'REFUSEE', 'RETIREE')`,
    [competence, sauf],
  );
  return rows
    .filter((r) => {
      if (r.meme) return true;
      const t = r.texte.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      return mots.filter((m) => t.includes(m)).length >= Math.min(2, mots.length) && mots.length > 0;
    })
    .slice(0, 3)
    .map((r) => r.libelle);
}

/** Propositions en retard à relancer (F1-26) : une relance par délai écoulé, au valideur et au responsable formation. */
export async function lirePropositionsARelancer(): Promise<{ id: number; reference: string; titre: string; statut: StatutProposition; idValideur: number | null }[]> {
  const p = await lireParametresFormation();
  const { rows } = await db().query<{ id: number; reference: string; titre: string; statut: StatutProposition; idValideur: number | null }>(
    `select p.id::int as id, p.reference, p.titre, p.statut, case when p.statut = 'SOUMISE' then p.id_valideur_manager end as "idValideur"
       from public.formation_propositions p
      where p.statut in ('SOUMISE', 'VALIDEE_MANAGER', 'CONTENU_LIVRE') and ${JOURS_OUVRES} >= $1
        and (p.relance_le is null or p.relance_le < p.derniere_action_le or p.relance_le < now() - make_interval(days => $1::int))`,
    [p.delaiValidationJours],
  );
  return rows;
}
