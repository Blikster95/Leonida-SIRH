import "server-only";
import { creerAlerte, type Niveau } from "@/core/alertes";
import { lienProduction, lienSalarie } from "./liens";

/*
 * Notifications du Lot 2 (EB § 7, L2-B08, L2-M04), envoyées dans le centre existant (`@/core/alertes`),
 * chacune limitée au profil et au périmètre concernés. Toujours APRÈS le commit : un échec d'envoi
 * n'annule jamais l'opération enregistrée. Aucune donnée personnelle de candidat dans les alertes manager.
 */

const MAX_INTITULE = 38;
const couper = (s: string) => (Array.from(s).length <= MAX_INTITULE ? s : Array.from(s).slice(0, MAX_INTITULE - 1).join("") + "…");

async function envoyer(destinataires: Iterable<number | null | undefined>, niveau: Niveau, intitule: string, lien: string, corps: string, sauf?: number) {
  for (const d of new Set(destinataires)) {
    if (!d || d === sauf) continue;
    try {
      await creerAlerte({ destinataire: d, module: "RECRUTEMENT", niveau, intitule: couper(intitule), lien, corps });
    } catch (e) {
      console.error("Alerte Recrutement non envoyée :", e instanceof Error ? e.message : e);
    }
  }
}

type Demande = { id: number; reference: string; intitule: string; idDemandeur: number; idManagerEquipe: number };
const lienDemandeManager = (d: Demande) => lienSalarie({ onglet: "besoin", demande: d.id });
const lienDemandeRh = (d: Demande) => lienProduction({ onglet: "demandes", demande: d.id });

/** Au manager : accusé de soumission. À l'équipe RH : nouvelle demande à traiter. */
export async function alerterSoumission(d: Demande, equipeRh: number[], renvoi: boolean) {
  await envoyer([d.idDemandeur], "VERT", renvoi ? "Demande renvoyée aux RH" : "Demande bien reçue", lienDemandeManager(d),
    `Votre demande ${d.reference} « ${d.intitule} » a bien été ${renvoi ? "renvoyée" : "transmise"} à l’équipe recrutement. Vous suivez son traitement dans Recrutement, onglet « Besoin ».`);
  await envoyer(equipeRh, "ORANGE", `${renvoi ? "Demande complétée" : "Nouvelle demande"} : ${d.intitule}`, lienDemandeRh(d),
    `La demande ${d.reference} « ${d.intitule} » est à traiter dans Recrutement, onglet « Demandes et processus ».`, d.idDemandeur);
}

/** Au manager (demandeur et manager de l'équipe) : décision ou demande de complément. */
export async function alerterDecision(d: Demande, decision: "VALIDEE" | "REFUSEE" | "COMPLEMENT", commentaire: string | null) {
  const titre = { VALIDEE: "Demande validée", REFUSEE: "Demande refusée", COMPLEMENT: "Complément demandé" }[decision];
  const niveau: Niveau = decision === "VALIDEE" ? "VERT" : decision === "REFUSEE" ? "ROUGE" : "ORANGE";
  const suite =
    decision === "VALIDEE"
      ? "Le recrutement est lancé : suivez-le dans l’onglet « Mon équipe »."
      : decision === "REFUSEE"
        ? "Vous pouvez répondre et renvoyer la demande depuis l’onglet « Besoin »."
        : "Répondez et renvoyez la demande depuis l’onglet « Besoin ».";
  await envoyer([d.idDemandeur, d.idManagerEquipe], niveau, `${titre} : ${d.intitule}`, lienDemandeManager(d),
    `${titre} pour ${d.reference} « ${d.intitule} ».${commentaire ? `\n\nCommentaire de l’équipe recrutement :\n${commentaire}` : ""}\n\n${suite}`);
}

/** Au chargé affecté : nouvelle demande dans son portefeuille. */
export const alerterAffectation = (d: Demande, idCharge: number, auteur: number) =>
  envoyer([idCharge], "ORANGE", `Demande affectée : ${d.intitule}`, lienDemandeRh(d),
    `La demande ${d.reference} « ${d.intitule} » vous est affectée.`, auteur);

/** Au responsable RH (circuit RESPONSABLE_RH) : demande proposée à la validation. */
export const alerterPropositionValidation = (d: Demande, responsables: number[], auteur: number) =>
  envoyer(responsables, "ORANGE", `À valider : ${d.intitule}`, lienDemandeRh(d),
    `La demande ${d.reference} « ${d.intitule} » est proposée à votre validation.`, auteur);

/** Au manager du poste : offre publiée ou recrutement clôturé (L2-M04). */
export const alerterOffreManager = (idManager: number | null, offre: { id: number; intitule: string }, evenement: "PUBLIEE" | "CLOTUREE", auteur: number) =>
  envoyer([idManager], evenement === "PUBLIEE" ? "VERT" : "VERT",
    `${evenement === "PUBLIEE" ? "Offre publiée" : "Recrutement clôturé"} : ${offre.intitule}`,
    lienSalarie({ onglet: "mon-equipe" }),
    evenement === "PUBLIEE"
      ? `L’offre « ${offre.intitule} » est publiée. Les candidatures arrivent dans l’onglet « Mon équipe ».`
      : `Le recrutement « ${offre.intitule} » est clôturé.`, auteur);

/** Au chargé de l'offre (ou à l'équipe RH) : nouvelle candidature. */
export const alerterNouvelleCandidature = (destinataires: number[], idCandidature: number, intituleOffre: string | null, auteur: number, doublon: boolean) =>
  envoyer(destinataires, doublon ? "ROUGE" : "ORANGE",
    `${doublon ? "Doublon possible" : "Nouvelle candidature"} : ${intituleOffre ?? "spontanée"}`,
    lienProduction({ onglet: "candidatures", candidature: idCandidature }),
    `Une candidature ${intituleOffre ? `pour « ${intituleOffre} »` : "spontanée"} a été enregistrée.${doublon ? "\n\nAttention : cette personne a déjà une candidature (même e-mail ou mêmes prénom et nom). Vérifiez et fusionnez si besoin." : ""}`,
    auteur);

/** Au manager du poste : étape qui l'attend (entretien manager, décision finale) ou clôture, sans donnée personnelle. */
export const alerterEtapeManager = (idManager: number | null, intituleOffre: string, etape: string, actionAttendue: boolean, auteur: number) =>
  envoyer([idManager], actionAttendue ? "ORANGE" : "VERT", `${actionAttendue ? "Action attendue" : "Étape franchie"} : ${intituleOffre}`,
    lienSalarie({ onglet: "mon-equipe" }),
    `Un candidat au poste « ${intituleOffre} » passe à l’étape « ${etape} ».${actionAttendue ? " Votre intervention est attendue : consultez l’onglet « Mon équipe »." : ""}`, auteur);

/** Aux intervenants : entretien programmé (date, poste ; jamais de commentaire interne). */
export const alerterEntretien = (intervenants: number[], intituleOffre: string | null, quand: string, auteur: number) =>
  envoyer(intervenants, "ORANGE", `Entretien programmé : ${intituleOffre ?? "candidature spontanée"}`, lienSalarie({ onglet: "mon-equipe" }),
    `Vous êtes convié·e à un entretien le ${quand}${intituleOffre ? ` pour le poste « ${intituleOffre} »` : ""}. Détails dans Recrutement, onglet « Mon équipe ».`, auteur);
