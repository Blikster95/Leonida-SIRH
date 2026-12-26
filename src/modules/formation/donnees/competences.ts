import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { EN_POSTE } from "@/core/auth/session";
import type { AccesFormation } from "./droits";
import { lireParametresFormation } from "./parametres";
import { libelleService } from "./services";
import { ANCIEN_SALARIE } from "./types";
import type { CompetenceRef, DemandeNote, EtatCouverture, FamilleRef, LigneNote, NiveauAttendu, PointHistorique, StatutNote } from "./typesSuivi";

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
    dId: number | null; dNouvelle: number | null; dStatut: StatutNote | null; attendu: number | null; auto: number | null;
  }>(
    `with lignes as (
       select n.id_collaborateur, n.competence from public.formation_niveaux n where n.valide
       union select d.id_collaborateur, d.competence from public.formation_notes_demandes d where d.statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH', 'A_COMPLETER')
       union select ae.id_collaborateur, ae.competence from public.formation_auto_evaluations ae)
     select c.id_collaborateur as id, c.prenom, c.nom, c.code_service as service, c.id_manager as manager, m.prenom as "mPrenom", m.nom as "mNom",
            c.type_contrat as contrat, l.competence, k.famille, n.niveau as note, n.valide_le::text as "dateNote", n.source,
            d.id::int as "dId", d.nouvelle as "dNouvelle", d.statut as "dStatut", na.niveau as attendu, ae.niveau as auto
       from lignes l
       join public.collaborateurs c on c.id_collaborateur = l.id_collaborateur
       join public.formation_competences k on k.competence = l.competence and k.actif
       left join public.collaborateurs m on m.id_collaborateur = c.id_manager
       left join public.formation_niveaux n on n.id_collaborateur = l.id_collaborateur and n.competence = l.competence and n.valide
       left join public.formation_notes_demandes d on d.id_collaborateur = l.id_collaborateur and d.competence = l.competence
              and d.statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH', 'A_COMPLETER')
       left join public.formation_niveaux_attendus na on na.code_service = c.code_service and na.competence = l.competence
       left join public.formation_auto_evaluations ae on ae.id_collaborateur = l.id_collaborateur and ae.competence = l.competence
      where ${EN_POSTE} and ${filtre}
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
    attendu: r.attendu,
    ecart: r.attendu !== null && r.note !== null ? r.note - r.attendu : null,
    autoEvaluation: r.auto,
  }));
}

/** Niveaux attendus par service et compétence (F3-42) : indicatifs, sans obligation ni blocage pour les salariés. */
export async function lireNiveauxAttendus(): Promise<NiveauAttendu[]> {
  const { rows } = await db().query<Omit<NiveauAttendu, "service">>(
    `select na.code_service as "codeService", na.competence, k.famille, na.niveau, na.modifie_le::text as "modifieLe"
       from public.formation_niveaux_attendus na join public.formation_competences k using (competence)
      order by na.code_service, k.famille, na.competence`,
  );
  return rows.map((r) => ({ ...r, service: libelleService(r.codeService) }));
}

/** Salariés du périmètre (pour ajouter une note à quelqu'un qui n'en a encore aucune). */
export async function lireSalariesPerimetre(a: AccesFormation, perimetre: PerimetreNotes = perimetreNotes(a)) {
  const filtre = perimetre === "tous" ? "true" : perimetre === "equipe" ? "c.id_manager = $1" : "false";
  const { rows } = await db().query<{ id: number; prenom: string; nom: string; service: string }>(
    `select c.id_collaborateur as id, c.prenom, c.nom, c.code_service as service from public.collaborateurs c
      where ${EN_POSTE} and ${filtre} and c.id_collaborateur <> ${perimetre === "tous" ? "0" : "$1"} order by c.nom, c.prenom`,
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

/** Historiques de toutes les compétences d'un salarié (50 derniers points chacune), en une seule requête. */
export async function lireHistoriquesNotes(idCollaborateur: number): Promise<Map<string, (PointHistorique & { id: number })[]>> {
  const { rows } = await db().query<PointHistorique & { id: number; competence: string; prenom: string | null; nom: string | null }>(
    `select h.id::int as id, h.competence, h.date_effet::text as date, h.ancienne, h.nouvelle, h.source, h.motif, c.prenom, c.nom, h.valideurs
       from (select x.*, row_number() over (partition by x.competence order by x.date_effet desc, x.id desc) as rang
               from public.formation_notes_historique x where x.id_collaborateur = $1) h
       left join public.collaborateurs c on c.id_collaborateur = h.id_auteur
      where h.rang <= 50 order by h.competence, h.rang`,
    [idCollaborateur],
  );
  const parCompetence = new Map<string, (PointHistorique & { id: number })[]>();
  for (const { prenom, nom, competence, ...r } of rows) {
    const points = parCompetence.get(competence) ?? [];
    points.push({ ...r, auteur: prenom ? `${prenom} ${nomPropre(nom ?? "")}` : null });
    parCompetence.set(competence, points);
  }
  return parCompetence;
}

/** Propositions de notes : à valider par moi (manager désigné ou RH), et celles que j'ai émises. */
export const lireDemandesNotes = cache(async (a: AccesFormation): Promise<{ aValider: DemandeNote[]; emises: DemandeNote[] }> => {
  const rh = a.parametrage || a.gestion;
  const { rows } = await db().query<DemandeNote & { prenom: string; nom: string; aPrenom: string | null; aNom: string | null }>(
    `select d.id::int as id, d.id_collaborateur as "idCollaborateur", c.prenom, c.nom, d.competence, d.ancienne, d.nouvelle, d.source, d.motif,
            d.commentaire, d.statut, au.prenom as "aPrenom", au.nom as "aNom", d.id_auteur as "idAuteur", d.id_valideur_manager as "idValideurManager",
            d.commentaire_validation as "commentaireValidation", d.created_at::text as "creeLe"
       from public.formation_notes_demandes d join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
       left join public.collaborateurs au on au.id_collaborateur = d.id_auteur
      where (d.statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH', 'A_COMPLETER') or d.updated_at > now() - interval '30 days')
        and (d.id_auteur = $1 or (d.statut = 'EN_ATTENTE_MANAGER' and d.id_valideur_manager = $1) or ($2 and d.statut = 'EN_ATTENTE_RH'))
      order by d.updated_at desc limit 300`,
    [a.utilisateur.id, rh],
  );
  const toutes = rows.map(({ prenom, nom, aPrenom, aNom, ...d }) => ({ ...d, salarie: `${prenom} ${nomPropre(nom)}`, auteur: aPrenom ? `${aPrenom} ${nomPropre(aNom ?? "")}` : ANCIEN_SALARIE }));
  return {
    aValider: toutes.filter((d) => d.idCollaborateur !== a.utilisateur.id && ((d.statut === "EN_ATTENTE_MANAGER" && d.idValideurManager === a.utilisateur.id) || (rh && d.statut === "EN_ATTENTE_RH"))),
    emises: toutes.filter((d) => d.idAuteur === a.utilisateur.id),
  };
});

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
export type MesureCarte = "moyenne" | "experts" | "ecart";
export const MESURES_CARTE: Record<MesureCarte, string> = { moyenne: "Note moyenne", experts: "Nombre d’experts", ecart: "Écart moyen au niveau attendu" };
export type CelluleCarte = { service: string; codeService: string; famille: string; valeur: number | null; personnes: number; masque: boolean };
export type Couverture = {
  competence: string; famille: string; personnes: number; experts: number; confirmes: number; moyenne: number; etat: EtatCouverture;
  expertsNoms: string[]; expertsIds: number[];
  /** Écarts aux niveaux attendus (F3-42) : nombre de salariés évalués au regard d'un attendu, sous l'attendu, écart moyen. */
  avecAttendu: number; sousAttendu: number; ecartMoyen: number | null;
};

/**
 * Carte de chaleur services × familles (ou services × compétences d'une famille, F3-31) ; mesure au choix (F3-30) :
 * moyenne des notes validées, nombre d'experts ou écart moyen au niveau attendu. Masquée sous l'effectif minimal (RG-05).
 */
export function carteChaleur(lignes: LigneNote[], seuil: number, mesure: MesureCarte = "moyenne", palierExpert = 9, famille?: string): CelluleCarte[] {
  const groupes = new Map<string, { service: string; codeService: string; famille: string; somme: number; n: number; experts: Set<number>; ecarts: number[]; personnes: Set<number> }>();
  for (const l of lignes) {
    if (l.note === null || (famille && l.famille !== famille)) continue;
    const colonne = famille ? l.competence : l.famille;
    const cle = `${l.codeService}|${colonne}`;
    const g = groupes.get(cle) ?? { service: l.service, codeService: l.codeService, famille: colonne, somme: 0, n: 0, experts: new Set<number>(), ecarts: [], personnes: new Set<number>() };
    g.somme += l.note;
    g.n++;
    if (l.note >= palierExpert) g.experts.add(l.idCollaborateur);
    if (l.ecart !== null) g.ecarts.push(l.ecart);
    g.personnes.add(l.idCollaborateur);
    groupes.set(cle, g);
  }
  const arrondi = (v: number) => Math.round(v * 10) / 10;
  return [...groupes.values()].map((g) => {
    const masque = g.personnes.size < seuil;
    const valeur = mesure === "experts" ? g.experts.size : mesure === "ecart" ? (g.ecarts.length ? arrondi(g.ecarts.reduce((x, y) => x + y, 0) / g.ecarts.length) : null) : arrondi(g.somme / g.n);
    return { service: g.service, codeService: g.codeService, famille: g.famille, valeur: masque ? null : valeur, personnes: g.personnes.size, masque };
  });
}

/** Couverture par compétence (F3-40, F3-41) : Normal, Vigilance (aucun expert ou peu de salariés ≥ 6), Dépendance (expertise portée par moins de `seuilDependance` personnes, au moins une). */
export function couverture(lignes: LigneNote[], palier: number, seuilDependance: number, seuilVigilance: number): Couverture[] {
  const m = new Map<string, { famille: string; notes: number[]; experts: string[]; expertsIds: number[]; ecarts: number[] }>();
  for (const l of lignes) {
    if (l.note === null) continue;
    const x = m.get(l.competence) ?? { famille: l.famille, notes: [], experts: [], expertsIds: [], ecarts: [] };
    x.notes.push(l.note);
    if (l.note >= palier) {
      x.experts.push(l.salarie);
      x.expertsIds.push(l.idCollaborateur);
    }
    if (l.ecart !== null) x.ecarts.push(l.ecart);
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
        expertsIds: x.expertsIds,
        avecAttendu: x.ecarts.length,
        sousAttendu: x.ecarts.filter((e) => e < 0).length,
        ecartMoyen: x.ecarts.length ? Math.round((x.ecarts.reduce((s, e) => s + e, 0) / x.ecarts.length) * 10) / 10 : null,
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

/** Profil moyen par compétence d'une famille (radar « par famille », 6 à 8 axes, F3-33). */
export function profilCompetences(lignes: LigneNote[], famille: string): Map<string, number> {
  const m = new Map<string, { s: number; n: number }>();
  for (const l of lignes) {
    if (l.note === null || l.famille !== famille) continue;
    const x = m.get(l.competence) ?? { s: 0, n: 0 };
    x.s += l.note;
    x.n++;
    m.set(l.competence, x);
  }
  return new Map([...m.entries()].map(([k, v]) => [k, Math.round((v.s / v.n) * 10) / 10]));
}

/** Profil « niveau attendu » (F3-33, comparaison actuel / attendu) : moyenne des attendus, par famille ou par compétence. */
export function profilAttendu(lignes: LigneNote[], famille?: string): Map<string, number> {
  const m = new Map<string, { s: number; n: number }>();
  for (const l of lignes) {
    if (l.attendu === null || l.note === null || (famille && l.famille !== famille)) continue;
    const cle = famille ? l.competence : l.famille;
    const x = m.get(cle) ?? { s: 0, n: 0 };
    x.s += l.attendu;
    x.n++;
    m.set(cle, x);
  }
  return new Map([...m.entries()].map(([k, v]) => [k, Math.round((v.s / v.n) * 10) / 10]));
}

/** Services ayant au moins un salarié présent (niveaux attendus par service, F3-42). */
export async function lireServicesPresents(): Promise<{ code: string; libelle: string }[]> {
  const { rows } = await db().query<{ code: string }>(`select distinct c.code_service as code from public.collaborateurs c where c.code_service is not null and ${EN_POSTE}`);
  return rows.map((r) => ({ code: r.code, libelle: libelleService(r.code) })).sort((a, b) => a.libelle.localeCompare(b.libelle, "fr"));
}
