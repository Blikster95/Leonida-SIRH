import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { ANCIEN_SALARIE, LIBELLES_STATUT_INSCRIPTION, LIBELLES_TYPE_LISTE, type EvenementHistorique, type TypeListe } from "./types";
import { LIBELLES_STATUT_BESOIN, LIBELLES_STATUT_NOTE, LIBELLES_STATUT_REALISATION } from "./typesSuivi";

export type ObjetHistorique = "FORMATION" | "SESSION" | "PROPOSITION" | "LISTE" | "INSCRIPTION" | "EXPORT" | "BESOIN" | "REALISATION" | "BUDGET" | "NOTE" | "COMPETENCE" | "FAMILLE" | "CONSULTATION" | "PARAMETRE" | "ATTENDU";
export type Trace = {
  objet: ObjetHistorique;
  idObjet: number;
  action: string;
  auteur: number;
  ancienne?: string | null;
  nouvelle?: string | null;
  commentaire?: string | null;
};

/** Codes de statut ou de type traduits en libellés, selon l'objet tracé (historique lisible, CF-22 et CF-59). */
const LIBELLES_PAR_OBJET: Partial<Record<ObjetHistorique, Record<string, string>>> = {
  BESOIN: LIBELLES_STATUT_BESOIN,
  REALISATION: LIBELLES_STATUT_REALISATION,
  INSCRIPTION: LIBELLES_STATUT_INSCRIPTION,
  NOTE: LIBELLES_STATUT_NOTE,
};

/** Valeur lisible : un code de statut devient son libellé ; « TYPE : valeur » d'une liste devient « Type : valeur ». */
export function valeurLisible(objet: ObjetHistorique, v: string | null | undefined): string | null {
  if (v === null || v === undefined) return null;
  const statut = LIBELLES_PAR_OBJET[objet]?.[v];
  if (statut) return statut;
  if (objet === "LISTE") {
    const m = /^([A-Z_]+) : ([\s\S]*)$/.exec(v);
    if (m && m[1] in LIBELLES_TYPE_LISTE) return `${LIBELLES_TYPE_LISTE[m[1] as TypeListe]} : ${m[2]}`;
  }
  return v;
}

/** Trace une action clé (auteur, date, ancienne et nouvelle valeur, commentaire). */
export async function tracer(t: Trace, client?: PoolClient) {
  await (client ?? db()).query(
    `insert into public.formation_historique (objet, id_objet, action, id_auteur, ancienne, nouvelle, commentaire)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [t.objet, t.idObjet, t.action, t.auteur, valeurLisible(t.objet, t.ancienne), valeurLisible(t.objet, t.nouvelle), t.commentaire ?? null],
  );
}

/**
 * Trace la consultation de données personnelles d'un autre salarié (RGPD : CF-60, BS-48, RC-49) : historique des
 * formations, besoin, notes de compétences. Une consultation de ses propres données n'est pas tracée ; une même
 * consultation (auteur, objet, salarié) n'est enregistrée qu'une fois par période de 30 minutes. Jamais bloquant.
 */
export async function tracerConsultation(c: { auteur: number; idSalaries: (number | null)[]; action: ActionConsultation; detail: string }) {
  const ids = [...new Set(c.idSalaries.filter((id): id is number => id !== null && Number.isSafeInteger(id) && id > 0 && id !== c.auteur))];
  if (!ids.length) return;
  try {
    await db().query(
      `insert into public.formation_historique (objet, id_objet, action, id_auteur, nouvelle)
       select 'CONSULTATION', s.id, $2, $3, $4 from unnest($1::int[]) as s (id)
        where not exists (select 1 from public.formation_historique h where h.objet = 'CONSULTATION' and h.id_objet = s.id and h.action = $2
                             and h.id_auteur = $3 and h.cree_le > now() - interval '30 minutes')`,
      [ids, c.action, c.auteur, c.detail.slice(0, 300)],
    );
  } catch (e) {
    console.error("Consultation Formation non tracée :", e instanceof Error ? e.message : e);
  }
}

export type ActionConsultation = "CONSULTATION_FORMATIONS" | "CONSULTATION_BESOIN" | "CONSULTATION_NOTES";

/** Journal des consultations et des exports (lecture réservée à l'équipe formation, contrôle RGPD). */
export async function lireJournalConsultations(limite = 200): Promise<(EvenementHistorique & { salarie: string | null })[]> {
  const { rows } = await db().query<{ id: number; objet: string; action: string; prenom: string | null; nom: string | null; sPrenom: string | null; sNom: string | null; nouvelle: string | null; creeLe: string }>(
    `select h.id::int as id, h.objet, h.action, a.prenom, a.nom, s.prenom as "sPrenom", s.nom as "sNom", h.nouvelle, h.cree_le::text as "creeLe"
       from public.formation_historique h
       left join public.collaborateurs a on a.id_collaborateur = h.id_auteur
       left join public.collaborateurs s on h.objet = 'CONSULTATION' and s.id_collaborateur = h.id_objet
      where h.objet in ('CONSULTATION', 'EXPORT') order by h.cree_le desc, h.id desc limit $1`,
    [limite],
  );
  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    auteur: r.prenom ? `${r.prenom} ${nomPropre(r.nom ?? "")}` : ANCIEN_SALARIE,
    salarie: r.sPrenom ? `${r.sPrenom} ${nomPropre(r.sNom ?? "")}` : null,
    ancienne: null,
    nouvelle: r.nouvelle,
    commentaire: null,
    creeLe: r.creeLe,
  }));
}

export const LIBELLES_ACTION: Record<string, string> = {
  CREATION: "Création",
  MODIFICATION: "Modification",
  STATUT: "Changement de statut",
  SESSION_AJOUT: "Session ajoutée",
  SESSION_MODIFICATION: "Session modifiée",
  SESSION_ANNULATION: "Session annulée",
  INSCRIPTION_DEMANDE: "Demande d’inscription",
  INSCRIPTION_ANNULATION: "Demande d’inscription annulée",
  ENREGISTREMENT: "Brouillon enregistré",
  SOUMISSION: "Proposition envoyée",
  VALIDATION_MANAGER: "Validée par le manager",
  VALIDATION_RH: "Validée par les RH : réalisation autorisée",
  COMPLEMENT: "Complément demandé",
  REFUS: "Refusée",
  LIVRAISON: "Contenu livré",
  CORRECTION: "Contenu à corriger",
  PUBLICATION: "Publiée au catalogue",
  RETRAIT: "Retirée",
  TEMPS: "Temps de création mis à jour",
  SUPPORT_AJOUT: "Support ajouté",
  SUPPORT_SUPPRESSION: "Support supprimé",
  RELANCE: "Relance (validation en retard)",
  LISTE_AJOUT: "Valeur ajoutée",
  LISTE_MODIFICATION: "Valeur modifiée",
  EXPORT: "Export du catalogue",
  // Lot 2
  BESOIN_BROUILLON: "Besoin enregistré en brouillon",
  BESOIN_SOUMISSION: "Besoin soumis",
  BESOIN_VALIDATION_MANAGER: "Besoin validé par le manager",
  BESOIN_ACCEPTATION: "Besoin validé par les RH (accepté)",
  BESOIN_COMPLEMENT: "Complément demandé",
  BESOIN_REFUS: "Besoin refusé",
  BESOIN_ANNULATION: "Besoin annulé",
  REALISATION_ETAT: "Changement d’état",
  REALISATION_PLANIFICATION: "Planifiée",
  REALISATION_ATTENTE: "Placée en liste d’attente",
  REALISATION_PROMOTION: "Sortie de la liste d’attente",
  RAPPEL: "Rappel envoyé",
  BUDGET: "Enveloppe modifiée",
  EXPORT_SUIVI: "Export du suivi",
  // Lot 3
  NOTE_PROPOSITION: "Note proposée",
  NOTE_VALIDATION: "Note validée",
  NOTE_REFUS: "Note refusée",
  NOTE_COMPLEMENT: "Complément demandé",
  NOTE_RETOUR: "Retour à une note antérieure",
  NOTE_PERTE_EXPERT: "Perte du niveau Expert",
  COMPETENCE_AJOUT: "Compétence ajoutée",
  COMPETENCE_MODIFICATION: "Compétence modifiée",
  COMPETENCE_ARCHIVAGE: "Compétence archivée",
  COMPETENCE_REACTIVATION: "Compétence réactivée",
  COMPETENCE_FUSION: "Compétences fusionnées",
  FAMILLE_AJOUT: "Famille ajoutée",
  FAMILLE_MODIFICATION: "Famille modifiée",
  FAMILLE_FUSION: "Familles fusionnées",
  COMPETENCE_SUPPRESSION: "Compétence supprimée",
  PALIERS_MODIFICATION: "Échelle des paliers modifiée",
  ATTENDU_MODIFICATION: "Niveau attendu défini",
  ATTENDU_SUPPRESSION: "Niveau attendu supprimé",
  SOLLICITATION_EXPERT: "Experts sollicités",
  JUSTIFICATIF_AJOUT: "Justificatif déposé",
  DATE_CIBLE: "Date cible de livraison modifiée",
  JUSTIFICATIF_SUPPRESSION: "Justificatif retiré",
  AFFECTATION_CHARGE: "Chargé de formation affecté",
  DEROGATION_BUDGET: "Dérogation budgétaire RH",
  // Consultations (RGPD)
  CONSULTATION_FORMATIONS: "Consultation des formations",
  CONSULTATION_BESOIN: "Consultation d’un besoin",
  CONSULTATION_NOTES: "Consultation des notes de compétences",
  CONSULTATION_JUSTIFICATIF: "Consultation d’un justificatif",
};

/** Journal du référentiel de compétences (familles, compétences, échelle, niveaux attendus), le plus récent d'abord. */
export async function lireJournalReferentiel(limite = 30): Promise<EvenementHistorique[]> {
  const { rows } = await db().query<{ id: number; action: string; prenom: string | null; nom: string | null; ancienne: string | null; nouvelle: string | null; commentaire: string | null; creeLe: string }>(
    `select h.id::int as id, h.action, c.prenom, c.nom, h.ancienne, h.nouvelle, h.commentaire, h.cree_le::text as "creeLe"
       from public.formation_historique h left join public.collaborateurs c on c.id_collaborateur = h.id_auteur
      where h.objet in ('COMPETENCE', 'FAMILLE', 'PARAMETRE', 'ATTENDU') order by h.cree_le desc, h.id desc limit $1`,
    [limite],
  );
  return rows.map((r) => ({ id: r.id, action: r.action, auteur: r.prenom ? `${r.prenom} ${nomPropre(r.nom ?? "")}` : ANCIEN_SALARIE, ancienne: r.ancienne, nouvelle: r.nouvelle, commentaire: r.commentaire, creeLe: r.creeLe }));
}

export async function lireHistorique(objet: ObjetHistorique, idObjet: number): Promise<EvenementHistorique[]> {
  const { rows } = await db().query<{ id: number; action: string; prenom: string | null; nom: string | null; ancienne: string | null; nouvelle: string | null; commentaire: string | null; creeLe: string }>(
    `select h.id::int as id, h.action, c.prenom, c.nom, h.ancienne, h.nouvelle, h.commentaire, h.cree_le::text as "creeLe"
       from public.formation_historique h left join public.collaborateurs c on c.id_collaborateur = h.id_auteur
      where h.objet = $1 and h.id_objet = $2 order by h.cree_le desc, h.id desc limit 100`,
    [objet, idObjet],
  );
  return rows.map((r) => ({ id: r.id, action: r.action, auteur: r.prenom ? `${r.prenom} ${nomPropre(r.nom ?? "")}` : ANCIEN_SALARIE, ancienne: valeurLisible(objet, r.ancienne), nouvelle: valeurLisible(objet, r.nouvelle), commentaire: r.commentaire, creeLe: r.creeLe }));
}
