/**
 * Workflow « certificat de travail » : le module Parcours décide quand le déposer (sortie enregistrée, terme proche d'un CDD ou d'une alternance)
 * et connaît le motif de sortie. L'Administration du personnel en réunit le contenu (contrats, protection sociale, adresse) et le range dans
 * « Mon dossier > Mes documents ». Aucun droit vérifié ici : l'appelant l'a fait, ou c'est la tâche quotidienne.
 */
export { certificatsDisponibles, contratsATerme, deposerCertificat, lireCertificats, retirerCertificats, retirerCertificatsAVenir } from "@/modules/administration-personnel";
