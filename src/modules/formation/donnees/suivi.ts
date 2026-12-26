import "server-only";
import { cache } from "react";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { EN_POSTE } from "@/core/auth/session";
import type { AccesFormation } from "./droits";
import { lireParametresFormation } from "./parametres";
import { ANCIEN_SALARIE, type StatutProposition } from "./types";
import { libelleService } from "./services";
import {
  STATUTS_IMPUTES,
  type BesoinDetail,
  type BesoinResume,
  type Enveloppe,
  type EtatJauge,
  type Justificatif,
  type Realisation,
  type StatutBesoin,
  type StatutRealisation,
} from "./typesSuivi";

/*
 * Lecture du Lot 2 – Besoins et suivi : besoins (circuit manager puis RH), réalisations datées et budget par équipe.
 * Périmètres (RG-01, RG-08) :
 *   - « mes » : besoins et formations dont l'utilisateur est bénéficiaire ou demandeur, jamais de coût ;
 *   - « equipe » : bénéficiaires parmi ses N-1, ou besoins dont il est le premier valideur ; coûts selon le paramètre ;
 *   - « tous » : équipe formation (pilotage) ; la lecture budgétaire (comptabilité, paie) passe par les réalisations.
 */

export type Perimetre = "mes" | "equipe" | "tous";
const nomComplet = (p: string | null, n: string | null) => (p ? `${p} ${nomPropre(n ?? "")}` : ANCIEN_SALARIE);

// --- Besoins --------------------------------------------------------------------------------------------
const COLONNES_BESOIN = `b.id::int as id, b.reference, b.source, b.statut, coalesce(f.intitule, b.intitule_libre) as intitule,
  b.id_formation::int as "idFormation", b.id_session::int as "idSession", s.date_debut::text as "dateSession", b.competence,
  b.priorite, b.motif, d.prenom as "prenomDemandeur", d.nom as "nomDemandeur", b.id_demandeur as "idDemandeur",
  b.cout_estime::float8 as "coutEstime", b.soumis_le::text as "soumisLe", b.created_at::text as "creeLe",
  b.id_valideur_manager as "idValideurManager", b.periode, b.justification, b.complement_etape as "complementEtape",
  b.commentaire_manager as "commentaireManager", b.commentaire_rh as "commentaireRh", v.prenom as "prenomValideur",
  v.nom as "nomValideur", b.hors_enveloppe as "horsEnveloppe", b.id_charge as "idCharge", ch.prenom as "prenomCharge", ch.nom as "nomCharge",
  coalesce((select json_agg(json_build_object('id', c.id_collaborateur, 'prenom', c.prenom, 'nom', c.nom, 'service', c.code_service, 'manager', c.id_manager)
                            order by c.nom)
              from public.formation_besoins_beneficiaires x join public.collaborateurs c on c.id_collaborateur = x.id_collaborateur
             where x.id_besoin = b.id), '[]') as beneficiaires`;
const JOINTURES_BESOIN = `from public.formation_besoins b
  left join public.formation_formations f on f.id = b.id_formation
  left join public.formation_sessions s on s.id = b.id_session
  left join public.collaborateurs d on d.id_collaborateur = b.id_demandeur
  left join public.collaborateurs v on v.id_collaborateur = b.id_valideur_manager
  left join public.collaborateurs ch on ch.id_collaborateur = b.id_charge`;

type LigneBesoin = Omit<BesoinDetail, "demandeur" | "beneficiaires" | "valideurManager" | "charge"> & {
  prenomDemandeur: string | null;
  nomDemandeur: string | null;
  prenomValideur: string | null;
  nomValideur: string | null;
  prenomCharge: string | null;
  nomCharge: string | null;
  beneficiaires: { id: number; prenom: string; nom: string; service: string; manager: number | null }[];
};

function versBesoin(r: LigneBesoin, couts: boolean): BesoinDetail {
  const { prenomDemandeur, nomDemandeur, prenomValideur, nomValideur, prenomCharge, nomCharge, beneficiaires, ...b } = r;
  return {
    ...b,
    coutEstime: couts ? b.coutEstime : null,
    demandeur: nomComplet(prenomDemandeur, nomDemandeur),
    valideurManager: prenomValideur ? nomComplet(prenomValideur, nomValideur) : null,
    charge: prenomCharge ? nomComplet(prenomCharge, nomCharge) : null,
    beneficiaires: beneficiaires.map((x) => ({ id: x.id, nom: nomComplet(x.prenom, x.nom), service: x.service })),
  };
}

/** Condition SQL de visibilité d'un besoin ($1 = utilisateur). */
function visibilite(perimetre: Perimetre, a: AccesFormation) {
  if (perimetre === "tous" && a.gestion) return "true";
  if (perimetre === "equipe")
    return `(b.id_valideur_manager = $1 or b.id_demandeur = $1 or exists (select 1 from public.formation_besoins_beneficiaires x
              join public.collaborateurs c on c.id_collaborateur = x.id_collaborateur where x.id_besoin = b.id and c.id_manager = $1))`;
  return `(b.id_demandeur = $1 or exists (select 1 from public.formation_besoins_beneficiaires x where x.id_besoin = b.id and x.id_collaborateur = $1))`;
}

export type FiltresBesoins = { statut?: StatutBesoin | null; service?: string | null; manager?: number | null; priorite?: string | null; source?: string | null; competence?: string | null; annee?: number | null; du?: string | null; au?: string | null };

export async function lireBesoins(a: AccesFormation, perimetre: Perimetre, filtres: FiltresBesoins = {}): Promise<BesoinResume[]> {
  const conditions = [visibilite(perimetre, a), "(b.statut <> 'BROUILLON' or b.id_demandeur = $1)"];
  const valeurs: unknown[] = [a.utilisateur.id];
  const ajouter = (sql: string, v: unknown) => {
    valeurs.push(v);
    conditions.push(sql.replace("?", `$${valeurs.length}`));
  };
  if (filtres.statut) ajouter("b.statut = ?", filtres.statut);
  if (filtres.priorite) ajouter("b.priorite = ?", filtres.priorite);
  if (filtres.source) ajouter("b.source = ?", filtres.source);
  if (filtres.competence) ajouter("b.competence = ?", filtres.competence);
  if (filtres.annee) ajouter("extract(year from b.created_at) = ?", filtres.annee);
  if (filtres.du) ajouter("coalesce(b.soumis_le, b.created_at)::date >= ?::date", filtres.du);
  if (filtres.au) ajouter("coalesce(b.soumis_le, b.created_at)::date <= ?::date", filtres.au);
  if (filtres.service)
    ajouter("exists (select 1 from public.formation_besoins_beneficiaires x join public.collaborateurs c on c.id_collaborateur = x.id_collaborateur where x.id_besoin = b.id and c.code_service = ?)", filtres.service);
  if (filtres.manager)
    ajouter("exists (select 1 from public.formation_besoins_beneficiaires x join public.collaborateurs c on c.id_collaborateur = x.id_collaborateur where x.id_besoin = b.id and c.id_manager = ?)", filtres.manager);
  const { rows } = await db().query<LigneBesoin>(
    `select ${COLONNES_BESOIN} ${JOINTURES_BESOIN} where ${conditions.join(" and ")} order by b.updated_at desc limit 500`,
    valeurs,
  );
  const couts = perimetre !== "mes" && a.voirCouts;
  return rows.map((r) => versBesoin(r, couts));
}

/** Besoin en détail, si visible dans l'un des périmètres de l'utilisateur. */
export async function lireBesoin(id: number, a: AccesFormation): Promise<BesoinDetail | null> {
  const perimetre: Perimetre = a.gestion ? "tous" : a.manager ? "equipe" : "mes";
  const { rows } = await db().query<LigneBesoin>(
    `select ${COLONNES_BESOIN} ${JOINTURES_BESOIN} where b.id = $2 and (${visibilite(perimetre, a)} or ${visibilite("mes", a)})
        and (b.statut <> 'BROUILLON' or b.id_demandeur = $1)`,
    [a.utilisateur.id, id],
  );
  if (!rows[0]) return null;
  const moiBeneficiaireSeul = rows[0].beneficiaires.every((x) => x.id === a.utilisateur.id) && !a.gestion && rows[0].idValideurManager !== a.utilisateur.id;
  return versBesoin(rows[0], a.voirCouts && !moiBeneficiaireSeul);
}

/**
 * File « À valider » (F2-04) : premier valideur désigné sur les besoins soumis ; équipe formation sur les besoins
 * validés par le manager ou soumis sans premier valideur (directeur général). Jamais ses propres besoins.
 */
export const lireBesoinsAValider = cache(async (a: AccesFormation): Promise<BesoinResume[]> => {
  const conditions = ["(b.statut = 'SOUMIS' and b.id_valideur_manager = $1)"];
  if (a.gestion) conditions.push("(b.statut = 'SOUMIS' and b.id_valideur_manager is null)", "b.statut = 'VALIDE_MANAGER'");
  const { rows } = await db().query<LigneBesoin>(
    `select ${COLONNES_BESOIN} ${JOINTURES_BESOIN}
      where (${conditions.join(" or ")})
        and not exists (select 1 from public.formation_besoins_beneficiaires x where x.id_besoin = b.id and x.id_collaborateur = $1)
      order by case b.priorite when 'CRITIQUE' then 0 when 'HAUTE' then 1 when 'NORMALE' then 2 else 3 end, b.soumis_le`,
    [a.utilisateur.id],
  );
  return rows.map((r) => versBesoin(r, a.voirCouts));
});

// --- Réalisations ---------------------------------------------------------------------------------------
const COLONNES_REALISATION = `r.id::int as id, r.id_besoin::int as "idBesoin", b.reference as "referenceBesoin", r.id_collaborateur as "idCollaborateur",
  c.prenom, c.nom, r.code_service as "codeService", r.id_formation::int as "idFormation", r.intitule, f.modalite,
  coalesce(f.module_interne, false) as "moduleInterne", r.id_session::int as "idSession", r.statut, r.liste_attente as "listeAttente",
  r.date_debut::text as "dateDebut", r.date_fin_prevue::text as "dateFinPrevue", r.planifie_le::text as "planifieLe",
  r.debut_le::text as "debutLe", r.termine_le::text as "termineLe", r.annule_le::text as "annuleLe", r.motif_arret as "motifArret",
  r.presence, r.resultat, r.certification_obtenue as "certificationObtenue", r.cout_prevu::float8 as "coutPrevu",
  r.cout_reel::float8 as "coutReel", r.hors_enveloppe as "horsEnveloppe", r.annee_budget as "anneeBudget", f.duree_heures::float8 as "dureeHeures"`;
const JOINTURES_REALISATION = `from public.formation_realisations r
  left join public.collaborateurs c on c.id_collaborateur = r.id_collaborateur
  left join public.formation_formations f on f.id = r.id_formation
  left join public.formation_besoins b on b.id = r.id_besoin`;

type LigneRealisation = Omit<Realisation, "salarie"> & { prenom: string | null; nom: string | null };
const versRealisation = (r: LigneRealisation, couts: boolean): Realisation => {
  const { prenom, nom, ...x } = r;
  return { ...x, salarie: nomComplet(prenom, nom), coutPrevu: couts ? x.coutPrevu : null, coutReel: couts ? x.coutReel : null };
};

export type FiltresRealisations = { statut?: StatutRealisation | null; collaborateur?: number | null; service?: string | null; annee?: number | null; session?: number | null; attente?: boolean; du?: string | null; au?: string | null; theme?: number | null; source?: string | null };

/** Réalisations selon le périmètre ; la liste d'attente n'est visible que de l'équipe formation (point 8). */
export async function lireRealisations(a: AccesFormation, perimetre: Perimetre | "budget", filtres: FiltresRealisations = {}): Promise<Realisation[]> {
  const conditions: string[] = [];
  const valeurs: unknown[] = [];
  const ajouter = (sql: string, v: unknown) => {
    valeurs.push(v);
    conditions.push(sql.replaceAll("?", `$${valeurs.length}`));
  };
  if (perimetre === "mes") ajouter("r.id_collaborateur = ?", a.utilisateur.id);
  else if (perimetre === "equipe") ajouter(`c.id_manager = ? and ${EN_POSTE}`, a.utilisateur.id);
  else if (perimetre === "tous" && !a.gestion) return [];
  else if (perimetre === "budget" && !a.budget) return [];
  if (!a.gestion) conditions.push("not r.liste_attente");
  if (filtres.statut) ajouter("r.statut = ?", filtres.statut);
  if (filtres.collaborateur) ajouter("r.id_collaborateur = ?", filtres.collaborateur);
  if (filtres.service) ajouter("r.code_service = ?", filtres.service);
  if (filtres.annee) ajouter("coalesce(r.annee_budget, extract(year from r.created_at)::int) = ?", filtres.annee);
  if (filtres.session) ajouter("r.id_session = ?", filtres.session);
  if (filtres.du) ajouter("coalesce(r.date_debut, r.created_at::date) >= ?::date", filtres.du);
  if (filtres.au) ajouter("coalesce(r.date_debut, r.created_at::date) <= ?::date", filtres.au);
  if (filtres.theme) ajouter("f.id_theme = ?", filtres.theme);
  if (filtres.source) ajouter("coalesce(b.source, 'RH') = ?", filtres.source);
  if (filtres.attente !== undefined) conditions.push(filtres.attente ? "r.liste_attente" : "not r.liste_attente");
  const { rows } = await db().query<LigneRealisation>(
    `select ${COLONNES_REALISATION} ${JOINTURES_REALISATION} ${conditions.length ? `where ${conditions.join(" and ")}` : ""}
      order by coalesce(r.date_debut, r.created_at::date) desc, r.id desc limit 1000`,
    valeurs,
  );
  const couts = perimetre !== "mes" && a.voirCouts;
  return rows.map((r) => versRealisation(r, couts));
}

/** Justificatifs des réalisations données (métadonnées seulement ; le contenu passe par lireJustificatif). */
export async function lireJustificatifs(ids: number[]): Promise<Map<number, Justificatif[]>> {
  const m = new Map<number, Justificatif[]>();
  if (!ids.length) return m;
  const { rows } = await db().query<Justificatif>(
    `select id::int as id, id_realisation::int as "idRealisation", nature, nom_fichier as nom, taille, ajoute_le::text as "ajouteLe"
       from public.formation_justificatifs where id_realisation = any($1) order by ajoute_le, id`,
    [ids],
  );
  for (const j of rows) m.set(j.idRealisation, [...(m.get(j.idRealisation) ?? []), j]);
  return m;
}

// --- Budget (F2-20 à F2-27) -----------------------------------------------------------------------------
export const etatJauge = (pourcentage: number, seuil: number): EtatJauge => (pourcentage > 100 ? "DEPASSE" : pourcentage >= seuil ? "ATTENTION" : "NORMAL");

/** Montants imputés par service pour une année (RG-06) : planifié, en cours, réalisé ; hors enveloppe à part. */
async function consommation(annee: number): Promise<Map<string, { prevu: number; enCours: number; realise: number; hors: number }>> {
  const { rows } = await db().query<{ service: string; statut: StatutRealisation; hors: boolean; montant: number }>(
    `select code_service as service, statut, hors_enveloppe as hors,
            sum(case when statut = 'TERMINE' then coalesce(cout_reel, cout_prevu, 0) else coalesce(cout_prevu, 0) end)::float8 as montant
       from public.formation_realisations where annee_budget = $1 and statut = any($2) and not liste_attente group by 1, 2, 3`,
    [annee, STATUTS_IMPUTES],
  );
  const m = new Map<string, { prevu: number; enCours: number; realise: number; hors: number }>();
  for (const r of rows) {
    const x = m.get(r.service) ?? { prevu: 0, enCours: 0, realise: 0, hors: 0 };
    if (r.hors) x.hors += r.montant;
    else if (r.statut === "PLANIFIE") x.prevu += r.montant;
    else if (r.statut === "EN_COURS") x.enCours += r.montant;
    else x.realise += r.montant;
    m.set(r.service, x);
  }
  return m;
}

/**
 * Enveloppes de l'année (une par équipe = service) avec report du solde positif de l'année précédente (point 3)
 * et jauge Normal / Attention / Dépassé (RG-07). `services` restreint le résultat (manager).
 */
export async function lireEnveloppes(annee: number, services?: string[]): Promise<Enveloppe[]> {
  const p = await lireParametresFormation();
  const [{ rows: liste }, { rows: montants }, conso, consoPrec] = await Promise.all([
    db().query<{ code: string }>(`select distinct c.code_service as code from public.collaborateurs c where c.code_service is not null and ${EN_POSTE} order by 1`),
    db().query<{ service: string; annee: number; montant: number }>(
      "select code_service as service, annee, montant::float8 as montant from public.formation_budgets where annee in ($1, $1 - 1)",
      [annee],
    ),
    consommation(annee),
    consommation(annee - 1),
  ]);
  const montant = (s: string, an: number) => montants.find((m) => m.service === s && m.annee === an)?.montant;
  return liste
    .map((l) => l.code)
    .filter((s) => !services || services.includes(s))
    .map((s) => {
      const base = montant(s, annee) ?? p.budgetDefaut;
      const prec = montant(s, annee - 1);
      const cp = consoPrec.get(s);
      const report = p.budgetReportSolde && prec !== undefined ? Math.max(0, prec - ((cp?.prevu ?? 0) + (cp?.enCours ?? 0) + (cp?.realise ?? 0))) : 0;
      const c = conso.get(s) ?? { prevu: 0, enCours: 0, realise: 0, hors: 0 };
      const disponible = base + report;
      const consomme = c.prevu + c.enCours + c.realise;
      const pourcentage = disponible > 0 ? Math.round((consomme / disponible) * 1000) / 10 : consomme > 0 ? 999 : 0;
      return {
        codeService: s,
        service: libelleService(s),
        annee,
        montant: base,
        report,
        disponible,
        prevu: c.prevu,
        enCours: c.enCours,
        realise: c.realise,
        horsEnveloppe: c.hors,
        consomme,
        solde: disponible - consomme,
        pourcentage,
        etat: etatJauge(pourcentage, p.budgetSeuilAlerte),
      };
    });
}

/** Services des collaborateurs directs d'un manager (équipes dont il pilote le budget, F2-24). */
export async function lireServicesEquipe(idManager: number): Promise<string[]> {
  const { rows } = await db().query<{ s: string }>(`select distinct c.code_service as s from public.collaborateurs c where c.id_manager = $1 and ${EN_POSTE}`, [idManager]);
  return rows.map((r) => r.s);
}

/** Consolidation globale (F2-25) : par service, thème, origine et mois, sur les montants imputés. */
export type FiltresBudget = { service?: string | null; theme?: number | null; du?: string | null; au?: string | null };
export async function lireConsolidation(annee: number, fb: FiltresBudget = {}): Promise<{ parTheme: { cle: string; montant: number }[]; parOrigine: { cle: string; montant: number }[]; parMois: { cle: string; montant: number }[]; parService: { cle: string; montant: number }[] }> {
  const requete = (axe: string) =>
    db().query<{ cle: string; montant: number }>(
      `select ${axe} as cle, sum(case when r.statut = 'TERMINE' then coalesce(r.cout_reel, r.cout_prevu, 0) else coalesce(r.cout_prevu, 0) end)::float8 as montant
         from public.formation_realisations r left join public.formation_formations f on f.id = r.id_formation
         left join public.formation_listes t on t.id = f.id_theme
        where r.annee_budget = $1 and r.statut = any($2) and not r.liste_attente
          and ($3::text is null or r.code_service = $3) and ($4::bigint is null or f.id_theme = $4)
          and ($5::date is null or coalesce(r.date_debut, r.planifie_le::date) >= $5) and ($6::date is null or coalesce(r.date_debut, r.planifie_le::date) <= $6)
        group by 1 order by 1`,
      [annee, STATUTS_IMPUTES, fb.service ?? null, fb.theme ?? null, fb.du ?? null, fb.au ?? null],
    );
  const [t, o, m, s] = await Promise.all([
    requete("coalesce(t.libelle, 'Hors catalogue')"),
    requete("case when f.origine = 'INTERNE' then 'Interne' when f.origine = 'EXTERNE' then 'Externe' else 'Hors catalogue' end"),
    requete("to_char(coalesce(r.date_debut, r.planifie_le::date), 'YYYY-MM')"),
    requete("r.code_service"),
  ]);
  return { parTheme: t.rows, parOrigine: o.rows, parMois: m.rows, parService: s.rows.map((x) => ({ cle: libelleService(x.cle), montant: x.montant })) };
}

/** Indicateurs du tableau de bord (F2-30, F2-31) sur un ensemble de salariés (null = toute l'entreprise). */
export async function lireIndicateurs(annee: number, salaries: number[] | null, service: string | null = null, fi: { theme?: number | null; source?: string | null } = {}) {
  const v: unknown[] = [annee];
  const conditions: string[] = [];
  if (salaries) { v.push(salaries); conditions.push(`c.id_collaborateur = any($${v.length})`); }
  else if (service) { v.push(service); conditions.push(`c.code_service = $${v.length}`); }
  const filtre = conditions.length ? `and ${conditions.join(" and ")}` : "";
  // Formation d'un ancien salarié effacé (RGPD) : seul reste le service figé à sa création.
  const filtreService = filtre.replace("c.code_service", "coalesce(c.code_service, r.code_service)");
  const vb = [...v];
  const fB: string[] = [];
  const fR: string[] = [];
  if (fi.theme) { vb.push(fi.theme); fB.push(`(select id_theme from public.formation_formations where id = b.id_formation) = $${vb.length}`); }
  if (fi.source) { vb.push(fi.source); fB.push(`b.source = $${vb.length}`); }
  const vr = [...v];
  if (fi.theme) { vr.push(fi.theme); fR.push(`f.id_theme = $${vr.length}`); }
  if (fi.source) { vr.push(fi.source); fR.push(`coalesce((select source from public.formation_besoins where id = r.id_besoin), 'RH') = $${vr.length}`); }
  const filtreB = fB.length ? `and ${fB.join(" and ")}` : "";
  const filtreR = fR.length ? `and ${fR.join(" and ")}` : "";
  const [{ rows: besoins }, { rows: realisations }] = await Promise.all([
    db().query<{ statut: StatutBesoin; n: number }>(
      `select b.statut, count(distinct b.id)::int as n from public.formation_besoins b
         join public.formation_besoins_beneficiaires x on x.id_besoin = b.id join public.collaborateurs c on c.id_collaborateur = x.id_collaborateur
        where b.statut <> 'BROUILLON' and extract(year from b.created_at) = $1 ${filtre} ${filtreB} group by 1`,
      vb,
    ),
    db().query<{ statut: StatutRealisation; n: number; heures: number }>(
      `select r.statut, count(*)::int as n, coalesce(sum(f.duree_heures) filter (where r.statut = 'TERMINE'), 0)::float8 as heures
         from public.formation_realisations r left join public.collaborateurs c on c.id_collaborateur = r.id_collaborateur
         left join public.formation_formations f on f.id = r.id_formation
        where coalesce(r.annee_budget, extract(year from r.created_at)::int) = $1 and not r.liste_attente ${filtreService} ${filtreR} group by 1`,
      vr,
    ),
  ]);
  const n = (s: StatutRealisation) => realisations.find((r) => r.statut === s)?.n ?? 0;
  const engagees = n("PLANIFIE") + n("EN_COURS") + n("TERMINE");
  return {
    besoins,
    realisations,
    tauxRealisation: engagees ? Math.round((n("TERMINE") / engagees) * 100) : 0,
    heures: realisations.reduce((s, r) => s + r.heures, 0),
  };
}

/** Bénéficiaire déjà inscrit ou ayant suivi la formation (alerte de cohérence F2-08). */
export async function lireDejaSuivis(ids: number[], idFormation: number): Promise<{ id: number; nom: string; statut: StatutRealisation }[]> {
  const { rows } = await db().query<{ id: number; prenom: string; nom: string; statut: StatutRealisation }>(
    `select r.id_collaborateur as id, c.prenom, c.nom, r.statut from public.formation_realisations r
       join public.collaborateurs c on c.id_collaborateur = r.id_collaborateur
      where r.id_collaborateur = any($1) and r.id_formation = $2 and r.statut in ('A_PLANIFIER', 'PLANIFIE', 'EN_COURS', 'TERMINE')`,
    [ids, idFormation],
  );
  return rows.map((r) => ({ id: r.id, nom: nomComplet(r.prenom, r.nom), statut: r.statut }));
}

/** Places libres d'une session (réalisations engagées hors liste d'attente). Verrouille la session. */
export async function placesLibres(c: PoolClient, idSession: number): Promise<number> {
  const { rows } = await c.query<{ libres: number }>(
    `select s.places - (select count(*)::int from public.formation_realisations r where r.id_session = s.id and not r.liste_attente
                          and r.statut in ('PLANIFIE', 'EN_COURS', 'TERMINE')) as libres
       from public.formation_sessions s where s.id = $1 for update`,
    [idSession],
  );
  return rows[0]?.libres ?? 0;
}


/** Formations publiées et leurs sessions à venir (formulaires de besoin et de planification). */
export async function lireOptionsFormations(): Promise<{ id: number; intitule: string; cout: number | null; interne: boolean; sessions: { id: number; libelle: string; libres: number }[] }[]> {
  const { rows } = await db().query<{ id: number; intitule: string; cout: number | null; interne: boolean; sessions: { id: number; debut: string; lieu: string | null; libres: number }[] }>(
    `select f.id::int as id, f.intitule, f.cout_participant::float8 as cout, f.module_interne as interne,
            coalesce((select json_agg(json_build_object('id', s.id, 'debut', s.date_debut, 'lieu', s.lieu,
                        'libres', s.places - (select count(*) from public.formation_realisations r where r.id_session = s.id and not r.liste_attente
                                               and r.statut in ('PLANIFIE', 'EN_COURS', 'TERMINE'))) order by s.date_debut)
                        from public.formation_sessions s where s.id_formation = f.id and not s.annulee and s.date_debut >= current_date), '[]') as sessions
       from public.formation_formations f where f.statut = 'PUBLIEE' order by f.intitule`,
  );
  return rows.map((r) => ({
    ...r,
    sessions: r.sessions.map((s) => ({ id: s.id, libres: s.libres, libelle: `${s.debut}${s.lieu ? ` – ${s.lieu}` : ""} (${s.libres > 0 ? `${s.libres} place(s)` : "complète"})` })),
  }));
}

/** Compétences actives du référentiel, triées. */
export async function lireCompetencesActives(): Promise<string[]> {
  const { rows } = await db().query<{ c: string }>("select competence as c from public.formation_competences where actif order by competence");
  return rows.map((r) => r.c);
}

/** Propositions e-learning d'experts, pour information : celles des N-1 d'un manager, ou toutes (null) hors brouillons. */
export async function lirePropositionsEquipe(idManager: number | null): Promise<{ id: number; titre: string; auteur: string; competence: string; statut: StatutProposition }[]> {
  const { rows } = await db().query<{ id: number; titre: string; prenom: string | null; nom: string | null; competence: string; statut: StatutProposition }>(
    `select p.id::int as id, p.titre, c.prenom, c.nom, p.competence, p.statut
       from public.formation_propositions p left join public.collaborateurs c on c.id_collaborateur = p.id_auteur
      where p.statut not in ('BROUILLON', 'RETIREE', 'REFUSEE') ${idManager ? "and c.id_manager = $1" : ""}
      order by p.updated_at desc limit 20`,
    idManager ? [idManager] : [],
  );
  return rows.map((r) => ({ id: r.id, titre: r.titre, auteur: nomComplet(r.prenom, r.nom), competence: r.competence, statut: r.statut }));
}

/** Managers présents (au moins un subordonné direct présent), pour les filtres RH. */
export async function lireManagersPresents(): Promise<{ id: number; nom: string }[]> {
  const { rows } = await db().query<{ id: number; prenom: string; nom: string }>(
    `select distinct m.id_collaborateur as id, m.prenom, m.nom from public.collaborateurs c join public.collaborateurs m on m.id_collaborateur = c.id_manager
      where ${EN_POSTE} order by m.nom, m.prenom`,
  );
  return rows.map((r) => ({ id: r.id, nom: nomComplet(r.prenom, r.nom) }));
}
