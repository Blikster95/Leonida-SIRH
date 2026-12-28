/** « Mon dossier » (menu du profil) et « Annuaire » (barre supérieure) : hors des onglets de l'ADP, adresses conservées. */
export const MON_DOSSIER = "/administration/mon-dossier";
/** Sous-onglet « Mes documents » de Mon dossier (dépôt des justificatifs). */
export const MES_DOCUMENTS = `${MON_DOSSIER}?onglet=documents`;
/** Sous-onglet « Mon espace » : checklist d'intégration, servie par le module Parcours. */
export const MON_ESPACE = `${MON_DOSSIER}?onglet=espace`;
/** Vues de « Mes documents » : Synthèse (par défaut), Demandes du service RH et Dépôts. */
export const MES_DEMANDES = `${MES_DOCUMENTS}&vue=demandes`;
export const MES_DEPOTS = `${MES_DOCUMENTS}&vue=depots`;
export const ANNUAIRE = "/administration/annuaire";
/* Onglets de l'ADP. */
/** Gestion des contrats (service RH et RH_ADMIN) : recherche, puis page entière par salarié. */
export const CONTRATS = "/administration/contrats";
/** Dossier personnel unique par salarié (service RH et RH_ADMIN) : modale de recherche, puis dossier en page entière. */
export const DOSSIERS_PERSONNELS = "/administration/dossiers-personnels";
/** Suivi des événements d'absence (service RH et RH_ADMIN) : modale de recherche, puis écran par salarié. */
export const EVENEMENTS = "/administration/evenements";
/** Mutuelle et prévoyance (service RH et RH_ADMIN) : modale de recherche, puis écran par salarié. */
export const PROTECTION_SOCIALE = "/administration/protection-sociale";
/** Import / Export : déplacé dans la brique « Vue globale » (l'ancienne adresse y redirige). */
export const VUE_GLOBALE = "/vue-globale";
