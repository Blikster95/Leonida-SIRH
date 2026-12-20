import "server-only";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { PRESENT } from "@/core/auth/session";
import type { AccesFormation } from "./droits";
import { lireParametresFormation } from "./parametres";
import { libelleService } from "./services";
import type { CompetenceRef, DemandeNote, EtatCouverture, FamilleRef, LigneNote, PointHistorique, StatutNote } from "./typesSuivi";

/*
 * Lecture du Lot 3 – Référentiel de compétences.
 * Périmètre des notes : soi-même ; ses N-1 (manager) ; toute l'entreprise (équipe formation / RH).
 * Seules les notes validées alimentent les analyses (RG-04) ; une analyse agrégée sur moins de `seuil_effectif_min`
 * personnes est masquée (RG-05).
 */

export type PerimetreNotes = "moi" | "equipe" | "tous";
export const perimetreNotes = (a: AccesFormation): PerimetreNotes => (a.parametrage || a.gestion ? "tous" : a.manager ? "equipe" : "moi");

/** Toutes les lignes salarié × compétence (notes validées et propositions en cours) du périmètre. */
export async function lireNotes(a: AccesFormation, perimetre: PerimetreNotes = perimetreNotes(a)): Promise<LigneNote[]> {
  const filtre = perimetre === "tous" ? "true" : perimetre === "equipe" ? "(c.id_manager = $1 or c.id_collaborateur = $1)" : "c.id_collaborateur = $1";
  const { rows } = await db().query<{
    id: number; prenom: string; nom: string; service: string; manager: number | null; mPrenom: string | null; mNom: string | null; contrat: string;
    competence: string; famille: string; note: number | null; dateNote: string | null; source: string | null;
    dId: number | null; dNouvelle: number | null; dStatut: StatutNote | null;
  }>(
    `with lignes as (
       select n.id_collaborateur, n.competence from public.formation_niveaux n where n.valide
       union select d.id_collaborateur, d.competence from public.formation_notes_demandes d where d.statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH', 'A_COMPLETER'))
     select c.id_collaborateur as id, c.prenom, c.nom, c.code_service as service, c.id_manager as manager, m.prenom as "mPrenom", m.nom as "mNom",
            c.type_contrat as contrat, l.competence, k.famille, n.niveau as note, n.valide_le::text as "dateNote", n.source,
            d.id::int as "dId", d.nouvelle as "dNouvelle", d.statut as "dStatut"
       from lignes l
       join public.collaborateurs c on c.id_collaborateur = l.id_collaborateur
       join public.formation_competences k on k.competence = l.competence and k.actif
       left join public.collaborateurs m on m.id_collaborateur = c.id_manager
       left join public.formation_niveaux n on n.id_collaborateur = l.id_collaborateur and n.competence = l.competence and n.valide
       left join public.formation_notes_demandes d on d.id_collaborateur = l.id_collaborateur and d.competence = l.competence
              and d.statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH', 'A_COMPLETER')
      where ${PRESENT} and ${filtre}
      order by c.nom, c.prenom, l.competence`,
    perimetre === "tous" ? [] : [a.utilisateur.id],
  );
  return rows.map((r) => ({
    idCollaborateur: r.id,
    salarie: `${r.prenom} ${nomPropre(r.nom)}`,
    codeService: r.service,
    service: libelleService(r.service),
    idManager: r.manager,
    manager: r.mPrenom ? `${r.mPrenom} ${nomPropre(r.mNom ?? "")}` : null,
    contrat: r.contrat,
    competence: r.competence,
    famille: r.famille,
    note: r.note,
    dateNote: r.dateNote,
    source: r.source,
    enAttente: r.dId ? { id: r.dId, nouvelle: r.dNouvelle!, statut: r.dStatut! } : null,
  }));
}

/** Salariés du périmètre (pour ajouter une note à quelqu'un qui n'en a encore aucune). */
export async function lireSalariesPerimetre(a: AccesFormation, perimetre: PerimetreNotes = perimetreNotes(a)) {
  const filtre = perimetre === "tous" ? "true" : perimetre === "equipe" ? "c.id_manager = $1" : "false";
  const { rows } = await db().query<{ id: number; prenom: string; nom: string; service: string }>(
    `select c.id_collaborateur as id, c.prenom, c.nom, c.code_service as service from public.collaborateurs c
      where ${PRESENT} and ${filtre} and c.id_collaborateur <> ${perimetre === "tous" ? "0" : "$1"} order by c.nom, c.prenom`,
    perimetre === "tous" ? [] : [a.utilisateur.id],
  );
  return rows.map((r) => ({ id: r.id, nom: `${r.prenom} ${nomPropre(r.nom)}`, service: libelleService(r.service) }));
}

/** Historique d'une note (courbe d'évolution, retour arrière F3-17). */
export async function lireHistoriqueNote(idCollaborateur: number, competence: string): Promise<(PointHistorique & { id: number })[]> {
  const { rows } = await db().query<PointHistorique & { id: number; prenom: string | null; nom: string | null }>(
    `select h.id::int as id, h.date_effet::text as date, h.ancienne, h.nouvelle, h.source, h.motif, c.prenom, c.nom, h.valideurs
       from public.formation_notes_historique h left join public.collaborateurs c on c.id_collaborateur = h.id_auteur
      where h.id_collaborateur = $1 and h.competence = $2 order by h.date_effet desc, h.id desc limit 50`,
    [idCollaborateur, competence],
  );
  return rows.map(({ prenom, nom, ...r }) => ({ ...r, auteur: prenom ? `${prenom} ${nomPropre(nom ?? "")}` : null }));
}

/** Propositions de notes : à valider par moi (manager désigné ou RH), et celles que j'ai émises. */
export async function lireDemandesNotes(a: AccesFormation): Promise<{ aValider: DemandeNote[]; emises: DemandeNote[] }> {
  const rh = a.parametrage || a.gestion;
  const { rows } = await db().query<DemandeNote & { prenom: string; nom: string; aPrenom: string; aNom: string }>(
    `select d.id::int as id, d.id_collaborateur as "idCollaborateur", c.prenom, c.nom, d.competence, d.ancienne, d.nouvelle, d.source, d.motif,
            d.commentaire, d.statut, au.prenom as "aPrenom", au.nom as "aNom", d.id_auteur as "idAuteur", d.id_valideur_manager as "idValideurManager",
            d.commentaire_validation as "commentaireValidation", d.created_at::text as "creeLe"
       from public.formation_notes_demandes d join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
       join public.collaborateurs au on au.id_collaborateur = d.id_auteur
      where (d.statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH', 'A_COMPLETER') or d.updated_at > now() - interval '30 days')
        and (d.id_auteur = $1 or (d.statut = 'EN_ATTENTE_MANAGER' and d.id_valideur_manager = $1) or ($2 and d.statut = 'EN_ATTENTE_RH'))
      order by d.updated_at desc limit 300`,
    [a.utilisateur.id, rh],
  );
  const toutes = rows.map(({ prenom, nom, aPrenom, aNom, ...d }) => ({ ...d, salarie: `${prenom} ${nomPropre(nom)}`, auteur: `${aPrenom} ${nomPropre(aNom)}` }));
  return {
    aValider: toutes.filter((d) => d.idCollaborateur !== a.utilisateur.id && ((d.statut === "EN_ATTENTE_MANAGER" && d.idValideurManager === a.utilisateur.id) || (rh && d.statut === "EN_ATTENTE_RH"))),
    emises: toutes.filter((d) => d.idAuteur === a.utilisateur.id),
  };
}

/** Référentiel : compétences avec usage (notes validées, experts, moyenne) et familles. */
export async function lireReferentiel(): Promise<{ competences: CompetenceRef[]; familles: FamilleRef[] }> {
  const p = await lireParametresFormation();
  const [{ rows: competences }, { rows: familles }] = await Promise.all([
    db().query<CompetenceRef>(
      `select k.competence, k.famille, k.definition, k.actif, k.fusionnee_dans as "fusionneeDans",
              count(n.niveau)::int as notes, count(n.niveau) filter (where n.niveau >= $1)::int as experts, round(avg(n.niveau), 1)::float8 as moyenne
         from public.formation_competences k left join public.formation_niveaux n on n.competence = k.competence and n.valide
        group by k.competence order by k.famille, k.competence`,
      [p.palierExpert],
    ),
    db().query<FamilleRef>(
      `select f.libelle, f.actif, f.ordre, (select count(*)::int from public.formation_competences k where k.famille = f.libelle and k.actif) as competences
         from public.formation_familles f order by f.ordre, f.libelle`,
    ),
  ]);
  return { competences, familles };
}

/** Impact d'une fusion ou d'un archivage (F3-06) : notes, propositions, formations et besoins rattachés. */
export async function lireImpactCompetence(competence: string) {
  const { rows } = await db().query<{ notes: number; demandes: number; formations: number; besoins: number; propositions: number }>(
    `select (select count(*)::int from public.formation_niveaux where competence = $1) as notes,
            (select count(*)::int from public.formation_notes_demandes where competence = $1 and statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH', 'A_COMPLETER')) as demandes,
            (select count(*)::int from public.formation_formations where $1 = any(competences)) as formations,
            (select count(*)::int from public.formation_besoins where competence = $1) as besoins,
            (select count(*)::int from public.formation_propositions where competence = $1) as propositions`,
    [competence],
  );
  return rows[0];
}

// --- Analyses (F3-30 à F3-44) --------------------------------------------------------------------------
export type CelluleCarte = { service: string; codeService: string; famille: string; moyenne: number | null; personnes: number; masque: boolean };
export type Couverture = { competence: string; famille: string; personnes: number; experts: number; confirmes: number; moyenne: number; etat: EtatCouverture; expertsNoms: string[] };

/** Carte de chaleur services × familles (moyenne des notes validées, masquée sous l'effectif minimal). */
export function carteChaleur(lignes: LigneNote[], seuil: number): CelluleCarte[] {
  const groupes = new Map<string, { service: string; codeService: string; famille: string; somme: number; n: number; personnes: Set<number> }>();
  for (const l of lignes) {
    if (l.note === null) continue;
    const cle = `${l.codeService}|${l.famille}`;
    const g = groupes.get(cle) ?? { service: l.service, codeService: l.codeService, famille: l.famille, somme: 0, n: 0, personnes: new Set<number>() };
    g.somme += l.note;
    g.n++;
    g.personnes.add(l.idCollaborateur);
    groupes.set(cle, g);
  }
  return [...groupes.values()].map((g) => {
    const masque = g.personnes.size < seuil;
    return { service: g.service, codeService: g.codeService, famille: g.famille, moyenne: masque ? null : Math.round((g.somme / g.n) * 10) / 10, personnes: g.personnes.size, masque };
  });
}

/** Couverture par compétence (F3-40, F3-41) : Normal, Vigilance (aucun expert ou peu de salariés ≥ 6), Dépendance (expertise portée par moins de `seuilDependance` personnes, au moins une). */
export function couverture(lignes: LigneNote[], palier: number, seuilDependance: number, seuilVigilance: number): Couverture[] {
  const m = new Map<string, { famille: string; notes: number[]; experts: string[] }>();
  for (const l of lignes) {
    if (l.note === null) continue;
    const x = m.get(l.competence) ?? { famille: l.famille, notes: [], experts: [] };
    x.notes.push(l.note);
    if (l.note >= palier) x.experts.push(l.salarie);
    m.set(l.competence, x);
  }
  return [...m.entries()]
    .map(([competence, x]) => {
      const confirmes = x.notes.filter((n) => n >= 6).length;
      // Dépendance : l’expertise repose sur trop peu de personnes (1 seul expert par défaut) ; Vigilance : aucun expert ou peu de salariés ≥ 6.
      const n = x.experts.length;
      const etat: EtatCouverture = n >= 1 && n < seuilDependance ? "DEPENDANCE" : n === 0 || confirmes < seuilVigilance ? "VIGILANCE" : "NORMAL";
      return {
        competence,
        famille: x.famille,
        personnes: x.notes.length,
        experts: x.experts.length,
        confirmes,
        moyenne: Math.round((x.notes.reduce((s, n) => s + n, 0) / x.notes.length) * 10) / 10,
        etat,
        expertsNoms: x.experts,
      };
    })
    .sort((a, b) => a.competence.localeCompare(b.competence, "fr"));
}

/** Profil moyen par famille (radar) d'un ensemble de lignes. */
export function profilFamilles(lignes: LigneNote[]): Map<string, number> {
  const m = new Map<string, { s: number; n: number }>();
  for (const l of lignes) {
    if (l.note === null) continue;
    const x = m.get(l.famille) ?? { s: 0, n: 0 };
    x.s += l.note;
    x.n++;
    m.set(l.famille, x);
  }
  return new Map([...m.entries()].map(([k, v]) => [k, Math.round((v.s / v.n) * 10) / 10]));
}
