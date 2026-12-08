import "server-only";
import { creerAlerte, type Niveau } from "@/core/alertes";
import { nomPropre } from "@/core/auth/identite";

/*
 * Notifications de la cooptation (L1-07, EB § 7), envoyées dans le centre existant (`@/core/alertes`),
 * chacune limitée au profil concerné :
 *   - au salarié : confirmation de dépôt, puis « Recrutement clôturé » avec le message de décision du RH ;
 *   - à l'équipe RH : nouvelle cooptation, doublon détecté.
 * Toujours APRÈS le commit : un échec d'envoi n'annule jamais l'opération enregistrée.
 */

const MAX_INTITULE = 38;
const couper = (s: string) => (Array.from(s).length <= MAX_INTITULE ? s : Array.from(s).slice(0, MAX_INTITULE - 1).join("") + "…");
const nom = (p: { prenom: string; nom: string }) => `${p.prenom} ${nomPropre(p.nom)}`;

async function envoyer(destinataire: number, niveau: Niveau, intitule: string, lien: string, corps: string) {
  try {
    await creerAlerte({ destinataire, module: "RECRUTEMENT", niveau, intitule: couper(intitule), lien, corps });
  } catch (e) {
    console.error("Alerte Recrutement non envoyée :", e instanceof Error ? e.message : e);
  }
}

/** Au salarié : confirmation de dépôt. */
export const alerterDepot = (idCoopteur: number, offre: string, candidat: { prenom: string; nom: string }) =>
  envoyer(
    idCoopteur,
    "VERT",
    "Cooptation bien reçue",
    "/recrutement?onglet=mes-cooptations",
    `Merci ! Votre recommandation de ${nom(candidat)} pour l’offre « ${offre} » a bien été transmise à l’équipe recrutement.\n\n` +
      "Vous pouvez suivre son avancement dans Recrutement, onglet « Mes cooptations ».",
  );

/**
 * Au salarié : recrutement clôturé (Retenue ou Non retenue), sans statut ni motif (recette C-35). Le message
 * de décision finale rédigé par le RH est joint, signé de son auteur.
 */
export const alerterRecrutementCloture = (
  idCoopteur: number,
  offre: string,
  candidat: { prenom: string; nom: string },
  message: string,
  auteur: { prenom: string; nom: string },
) =>
  envoyer(
    idCoopteur,
    "VERT",
    "Recrutement clôturé",
    "/recrutement?onglet=mes-cooptations&archive=1",
    `Le recrutement pour lequel vous avez recommandé ${nom(candidat)} (offre « ${offre} ») est clôturé.\n\n` +
      `Message de ${nom(auteur)}, équipe recrutement :\n${message}\n\n` +
      "Merci pour votre recommandation ! Elle est désormais rangée dans vos archives.",
  );

/** À l'équipe RH (sauf l'auteur de la cooptation) : nouvelle cooptation à traiter. */
export async function alerterEquipeNouvelle(
  destinataires: number[],
  idCoopteur: number,
  idCooptation: number,
  offre: string,
  coopteur: { prenom: string; nom: string },
  candidat: { prenom: string; nom: string },
) {
  for (const id of new Set(destinataires))
    if (id !== idCoopteur)
      await envoyer(
        id,
        "ORANGE",
        `Nouvelle cooptation : ${offre}`,
        `/recrutement?vue=production&cooptation=${idCooptation}`,
        `${nom(coopteur)} recommande ${nom(candidat)} pour l’offre « ${offre} ».\n\n` +
          "La cooptation est à traiter dans Recrutement, écran production.",
      );
}

/** À l'équipe RH : personne déjà candidate ou déjà recommandée sur la même offre (L1-G08). */
export async function alerterEquipeDoublon(
  destinataires: number[],
  idCooptation: number,
  offre: string,
  candidat: { prenom: string; nom: string },
  motifs: string[],
) {
  for (const id of new Set(destinataires))
    await envoyer(
      id,
      "ROUGE",
      `Doublon cooptation : ${nom(candidat)}`,
      `/recrutement?vue=production&cooptation=${idCooptation}`,
      `La nouvelle cooptation de ${nom(candidat)} pour l’offre « ${offre} » concerne une personne ${motifs.join(" et ")}.\n\n` +
        "Vérifiez la cooptation avant de la traiter (Recrutement, écran production).",
    );
}
