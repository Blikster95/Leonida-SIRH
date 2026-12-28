import "server-only";
import { creerAlerte, type Niveau } from "@/core/alertes";
import { nomPropre } from "@/core/auth/identite";
import { decrireJours } from "./annulation";
import { decrirePeriode, decrireVolume } from "./calendrier";
import { PLAFOND_ANNUEL_CET, PLAFOND_CP_CET, type DetailTransfertCet } from "./reglesCet";
import { formaterNombre, LIBELLES_COURTS, LIBELLES_TYPE, type TypeDemande } from "./types";

/** Longueur maximale d'un intitulé d'alerte GTA. */
const MAX_INTITULE = 38;
const couper = (s: string) => (Array.from(s).length <= MAX_INTITULE ? s : Array.from(s).slice(0, MAX_INTITULE - 1).join("") + "…");

/** « Pierre », « BLANC » -> « P. Blanc » */
export const nomAbrege = (prenom: string, nom: string) => `${Array.from(prenom)[0] ?? ""}. ${nomPropre(nom)}`;
export const nomComplet = (prenom: string, nom: string) => `${prenom} ${nomPropre(nom)}`;

export type DemandeNotifiee = {
  type: TypeDemande;
  dateDebut: string;
  demiJourneeDebut: "JOURNEE" | "APRES_MIDI";
  dateFin: string;
  demiJourneeFin: "JOURNEE" | "MATIN";
  nbJoursOuvres: number;
  nbHeures: number | null;
};

/** Destinataire à prévenir ; `manager` : manager direct du demandeur, qui traite la demande dans son Espace Manager. */
type Destinataire = { id: number; manager: boolean };
/** Espace où le destinataire retrouve la demande : son équipe directe, ou le reste de l'entreprise pour les RH / Admin. */
const espaceDe = (manager: boolean) =>
  manager ? { nom: "Espace Manager", lien: "/gta?onglet=manager" } : { nom: "Espace Expert", lien: "/gta?onglet=expert" };

const resume = (d: DemandeNotifiee) =>
  `${LIBELLES_TYPE[d.type]} : ${decrirePeriode(d).replace(/^Du /, "du ")} (${decrireVolume(d)}).`;

/**
 * Envoie une alerte APRÈS le commit : un échec d'envoi ne doit jamais annuler l'opération déjà enregistrée.
 * L'erreur est seulement journalisée côté serveur.
 */
async function envoyer(destinataire: number, niveau: Niveau, intitule: string, lien: string, corps: string) {
  try {
    await creerAlerte({ destinataire, module: "GTA", niveau, intitule: couper(intitule), lien, corps });
  } catch (e) {
    console.error("Alerte GTA non envoyée :", e instanceof Error ? e.message : e);
  }
}

/**
 * Nouvelle demande à traiter (ORANGE) : au manager ou, si le salarié n'a pas de manager en poste (`sansManager`), aux
 * RH / Admin présents, qui la traitent dans l'Espace Expert.
 */
export async function alerterNouvelleDemande(
  destinataires: number[],
  demandeur: { prenom: string; nom: string },
  d: DemandeNotifiee,
  commentaire: string,
  sansManager: boolean,
) {
  const espace = espaceDe(!sansManager);
  const corps =
    `${nomComplet(demandeur.prenom, demandeur.nom)} a déposé une nouvelle demande en attente de validation.\n\n` +
    resume(d) +
    (commentaire ? `\n\nCommentaire : ${commentaire}` : "") +
    (sansManager ? "\n\nCe salarié n'a pas de manager en poste : la demande est à traiter par les RH / Admin." : "") +
    `\n\nLa demande est à traiter dans la GTA, onglet « ${espace.nom} ».`;
  for (const id of destinataires)
    await envoyer(id, "ORANGE", `Demande GTA : ${nomAbrege(demandeur.prenom, demandeur.nom)}`, espace.lien, corps);
}

/** Au demandeur : demande validée. */
export const alerterValidation = (idDemandeur: number, valideur: { prenom: string; nom: string }, d: DemandeNotifiee) =>
  envoyer(
    idDemandeur,
    "VERT",
    `Demande validée : ${LIBELLES_COURTS[d.type]}`,
    "/gta",
    `Votre demande a été validée par ${nomComplet(valideur.prenom, valideur.nom)}.\n\n` +
      resume(d) +
      (d.type === "CP" || d.type === "RTT"
        ? `\n\nVotre solde ${d.type === "CP" ? "de congés payés" : "de RTT / JDR"} a été débité de ${decrireVolume(d).replace(/ ouvrés?$/, "")}.`
        : d.type === "HEURES_SUP"
          ? `\n\nVotre compteur de récupération a été crédité de ${decrireVolume(d)}.`
          : ""),
  );

/**
 * Au demandeur : demande refusée, avec le motif (VERT : décision rendue). Refus pour justificatif rejeté
 * ou manquant : ROUGE, le collaborateur doit fournir une pièce conforme et redéposer sa demande.
 */
export const alerterRefus = (
  idDemandeur: number,
  valideur: { prenom: string; nom: string },
  d: DemandeNotifiee,
  motif: string,
  justificatifRejete = false,
) =>
  envoyer(
    idDemandeur,
    justificatifRejete ? "ROUGE" : "VERT",
    justificatifRejete ? `Justificatif rejeté : ${LIBELLES_COURTS[d.type]}` : `Demande refusée : ${LIBELLES_COURTS[d.type]}`,
    "/gta",
    `Votre demande a été refusée par ${nomComplet(valideur.prenom, valideur.nom)}` +
      (justificatifRejete ? ", car son justificatif est rejeté ou manquant.\n\n" : ".\n\n") +
      resume(d) +
      `\n\nMotif du refus : ${motif}` +
      (justificatifRejete ? "\n\nDéposez une nouvelle demande avec un justificatif conforme (PDF, JPG ou PNG)." : ""),
  );

/**
 * Arrêt de travail déclaré : ROUGE au manager N+1 et aux RH / Admin (présents), sans doublon ni envoi au déclarant.
 * Remplace l'alerte ORANGE « nouvelle demande » pour ce motif.
 */
export async function alerterArretTravail(
  destinataires: Destinataire[],
  demandeur: { id: number; prenom: string; nom: string },
  d: DemandeNotifiee,
  commentaire: string,
) {
  const corps = (espace: string) =>
    `${nomComplet(demandeur.prenom, demandeur.nom)} a déclaré un arrêt de travail, en attente de validation.\n\n` +
    resume(d) +
    (commentaire ? `\n\nCommentaire : ${commentaire}` : "") +
    `\n\nLe justificatif est consultable dans la GTA, onglet « ${espace} ».`;
  for (const { id, manager } of destinataires) {
    if (id === demandeur.id) continue;
    const { nom, lien } = espaceDe(manager);
    await envoyer(id, "ROUGE", `Arrêt de travail : ${nomAbrege(demandeur.prenom, demandeur.nom)}`, lien, corps(nom));
  }
}

/** Au manager et aux RH / Admin : demande d'annulation d'une absence validée, à traiter (ORANGE). Jamais au demandeur. */
export async function alerterDemandeAnnulation(
  destinataires: Destinataire[],
  demandeur: { id: number; prenom: string; nom: string },
  d: DemandeNotifiee,
  motif: string,
  /** Jours à retirer, ou null pour toute la demande. */
  jours: string[] | null,
) {
  const corps = (espace: string) =>
    `${nomComplet(demandeur.prenom, demandeur.nom)} demande l'annulation ${jours ? "de certains jours " : ""}d'une demande déjà validée.\n\n` +
    resume(d) +
    (jours ? `\n\nAnnulation partielle, jours à retirer : ${decrireJours(jours)}.` : "\n\nAnnulation de toute la demande.") +
    (motif ? `\n\nMotif : ${motif}` : "") +
    `\n\nL'annulation est à accepter ou à refuser dans la GTA, onglet « ${espace} ».`;
  for (const { id, manager } of destinataires) {
    if (id === demandeur.id) continue;
    const { nom, lien } = espaceDe(manager);
    await envoyer(id, "ORANGE", `Annulation : ${nomAbrege(demandeur.prenom, demandeur.nom)}`, lien, corps(nom));
  }
}

/** Au demandeur : annulation acceptée (avec l'effet sur le compteur) ou refusée (avec le motif éventuel). */
export const alerterDecisionAnnulation = (
  idDemandeur: number,
  decideur: { prenom: string; nom: string },
  d: DemandeNotifiee,
  { acceptee, jours, detail }: { acceptee: boolean; jours: string[] | null; detail: string },
) =>
  envoyer(
    idDemandeur,
    "VERT",
    `Annulation ${acceptee ? "acceptée" : "refusée"} : ${LIBELLES_COURTS[d.type]}`,
    "/gta",
    `${nomComplet(decideur.prenom, decideur.nom)} a ${acceptee ? "accepté" : "refusé"} l'annulation de ${jours ? "certains jours de " : ""}votre demande.\n\n` +
      resume(d) +
      (jours ? `\n\nJours concernés : ${decrireJours(jours)}.` : "") +
      (acceptee ? "" : "\n\nVotre demande reste validée.") +
      (detail ? `\n\n${detail}` : ""),
  );

/** Au salarié : solde régularisé manuellement (VERT), avec l'ancienne et la nouvelle valeur et le motif. */
export const alerterRegularisation = (
  idSalarie: number,
  auteur: { prenom: string; nom: string },
  compteur: string,
  ancienne: string,
  nouvelle: string,
  motif: string,
) =>
  envoyer(
    idSalarie,
    "VERT",
    `Solde régularisé : ${compteur}`,
    "/gta",
    `${nomComplet(auteur.prenom, auteur.nom)} a régularisé votre solde ${compteur}.\n\n` +
      `Ancien solde : ${ancienne}\nNouveau solde : ${nouvelle}\n\nMotif : ${motif}`,
  );

/**
 * Au salarié : transfert vers le CET enregistré (VERT), avec le détail par compteur source, le solde CET
 * avant / après et le cumul de l'année civile face aux plafonds (10 j au total, dont 5 j de CP).
 */
export function alerterTransfertCet(idSalarie: number, t: DetailTransfertCet, cumul: { annee: number; total: number; cp: number }) {
  const j = (n: number) => `${formaterNombre(n)} j`;
  const lignes = [
    t.rtt > 0 ? `RTT : ${j(t.rtt)}` : null,
    t.jdr > 0 ? `Jours de repos (JDR) : ${j(t.jdr)}` : null,
    t.cp > 0 ? `Congés payés (5e semaine) : ${j(t.cp)}` : null,
  ].filter((l): l is string => l !== null);
  return envoyer(
    idSalarie,
    "VERT",
    `Transfert CET : +${j(t.total)}`,
    "/gta",
    "Votre transfert vers le compte épargne-temps (CET) est enregistré.\n\n" +
      `Jours transférés :\n${lignes.map((l) => `- ${l}`).join("\n")}\n` +
      `Total : +${j(t.total)} sur votre CET (1 j transféré = 1 j crédité).\n\n` +
      `Solde CET : ${j(t.cetAvant)} avant, ${j(t.cetApres)} après.\n\n` +
      `Cumul ${cumul.annee} : ${j(cumul.total)} transférés sur ${PLAFOND_ANNUEL_CET} j autorisés, ` +
      `dont ${j(cumul.cp)} de CP sur ${PLAFOND_CP_CET} j.`,
  );
}
