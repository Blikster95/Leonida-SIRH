/** Seule porte d'entrée du module Parcours : embauche, sortie et intégration des salariés (service RH et RH_ADMIN). */
export { default as ParcoursPage, metadata as metadataParcours } from "./pages/Parcours";
export { FICHES_PARCOURS } from "./donnees/fichesUtilisation";
/** Import et export en masse (ADP, `src/workflows/sortie-masse.ts`) : sorties écrites et lues comme ici. L'appelant vérifie les droits. */
export { enregistrerSortieDans, lireMotifsSortie } from "./donnees/enregistrement";
export { sortiesEnCours, sortiesMigrees } from "./donnees/sorties";
/** Certificats de travail : après un import en masse, et tâche quotidienne (`/api/cron/certificats-travail`). */
export { certifierSalaries, tacheCertificats } from "./donnees/certificats";
/** Entretiens de période d'essai à valider par le manager (`/parcours/entretiens`). */
export { default as EntretiensEquipePage, metadata as metadataEntretiensEquipe } from "./pages/EntretiensEquipe";
/** « Mon dossier > Mon espace » (ADP, `src/workflows/mon-espace.ts`) et « Mon planning » (GTA, `src/workflows/rendez-vous-planning.ts`). */
export { MonEspace } from "./composants/IntegrationMonEspace";
export { lireRendezVous, type RendezVous } from "./donnees/integration";
