import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import type { EvenementHistorique } from "./types";

export type Trace = {
  objet: "OFFRE" | "COOPTATION" | "CANDIDATURE" | "EXPORT" | "DEMANDE";
  idObjet: number | null;
  action: string;
  /** `null` = action du système (retrait automatique, anonymisation). */
  auteur: number | null;
  ancienne?: string | null;
  nouvelle?: string | null;
  commentaire?: string | null;
};

/** Trace une action (auteur, date, ancienne et nouvelle valeur, commentaire), dans la transaction si fournie. */
export async function tracer(t: Trace, client?: PoolClient) {
  await (client ?? db()).query(
    `insert into public.recrutement_historique (objet, id_objet, action, id_auteur, ancienne_valeur, nouvelle_valeur, commentaire)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [t.objet, t.idObjet, t.action, t.auteur, t.ancienne ?? null, t.nouvelle ?? null, t.commentaire?.trim() || null],
  );
}

/**
 * Consultation sensible d'une cooptation (EB § 7). Une seule trace par personne et par fiche sur 10 minutes :
 * le nouvel affichage qui suit chaque action ne doit pas noyer l'historique.
 */
export async function tracerConsultation(idObjet: number, auteur: number, objet: "COOPTATION" | "CANDIDATURE" | "DEMANDE" = "COOPTATION") {
  await db().query(
    `insert into public.recrutement_historique (objet, id_objet, action, id_auteur)
     select $3, $1, 'CONSULTATION', $2
      where not exists (select 1 from public.recrutement_historique
                         where objet = $3 and id_objet = $1 and action = 'CONSULTATION' and id_auteur = $2
                           and cree_le > now() - interval '10 minutes')`,
    [idObjet, auteur, objet],
  );
}

/** Historique d'un objet, du plus récent au plus ancien (écran production uniquement). */
export async function lireHistorique(objet: Trace["objet"], idObjet: number): Promise<EvenementHistorique[]> {
  const { rows } = await db().query<EvenementHistorique & { prenom: string | null; nom: string | null }>(
    `select h.id::int as id, h.action, c.prenom, c.nom, h.ancienne_valeur as "ancienneValeur",
            h.nouvelle_valeur as "nouvelleValeur", h.commentaire, h.cree_le::text as "creeLe"
       from public.recrutement_historique h
       left join public.collaborateurs c on c.id_collaborateur = h.id_auteur
      where h.objet = $1 and h.id_objet = $2
      order by h.cree_le desc, h.id desc
      limit 100`,
    [objet, idObjet],
  );
  return rows.map(({ prenom, nom, ...r }) => ({ ...r, auteur: prenom && nom ? `${prenom} ${nomPropre(nom)}` : "Système" }));
}

/** Libellés lisibles des actions tracées. */
export const LIBELLES_ACTION: Record<string, string> = {
  DEPOT: "Cooptation déposée",
  CONSULTATION: "Consultation de la fiche",
  CONSULTATION_CV: "Téléchargement du CV",
  STATUT: "Changement de statut",
  TRANSFORMATION: "Transformée en candidature",
  EVALUATION: "Évaluation modifiée",
  CLOTURE: "Clôture",
  MESSAGE_COOPTEUR: "Message de décision envoyé au salarié",
  RESPONSABLES: "Responsables de l’offre modifiés",
  ALERTE_DOUBLON: "Doublon signalé à l’équipe RH",
  OUVERTURE_COOPTATION: "Ouverte à la cooptation",
  RETRAIT_COOPTATION: "Retirée de la cooptation",
  RETRAIT_AUTO_COOPTATION: "Retrait automatique de la cooptation",
  STATUT_OFFRE: "Statut de l’offre modifié",
  CHARGE: "Chargé de recrutement modifié",
  ANONYMISATION_RGPD: "Anonymisation (RGPD)",
  INFORMATION_RGPD: "Information du candidat (RGPD)",
  EXPORT: "Export",
  // Lot 2.
  CREATION: "Création",
  MODIFICATION: "Modification",
  SOUMISSION: "Demande envoyée aux RH",
  PRISE_EN_CHARGE: "Prise en charge (analyse RH)",
  PROPOSITION_VALIDATION: "Proposée à la validation",
  VALIDATION: "Demande validée",
  REFUS: "Demande refusée",
  DEMANDE_COMPLEMENT: "Complément demandé",
  REPONSE_COMPLEMENT: "Réponse du manager",
  AFFECTATION: "Chargé de recrutement affecté",
  SUPPRESSION: "Brouillon supprimé",
  ANALYSE_COMPATIBILITE: "Analyse de compatibilité interne lancée (Lot 3)",
  CREATION_OFFRE: "Offre créée",
  EXCEPTION_SANS_DEMANDE: "Exception : offre sans demande validée",
  ETAPE: "Changement d’étape",
  REFUS_CANDIDATURE: "Candidature refusée",
  DOUBLON: "Doublon détecté",
  FUSION: "Fusion de candidatures",
  COMMENTAIRE: "Commentaire interne",
  ECHANGE: "Échange avec le candidat",
  DOCUMENT: "Document ajouté",
  CONSULTATION_DOCUMENT: "Document consulté",
  DOCUMENT_SUPPRESSION: "Document supprimé",
  PIECE_JOINTE_AJOUT: "Pièce jointe ajoutée",
  PIECE_JOINTE_SUPPRESSION: "Pièce jointe supprimée",
  ENTRETIEN: "Entretien programmé",
  ENTRETIEN_MAJ: "Entretien mis à jour",
  AVIS: "Avis d’intervenant",
  CONSULTATION_MANAGER: "Consultation par le manager",
};
