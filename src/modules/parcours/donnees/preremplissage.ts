import "server-only";
import { db } from "@/core/db";
import { proposerEmail, type CandidatRetenu, type ListesEmbauche, type SaisieEmbauche } from "@/workflows/embauche";

export type Preremplissage = {
  candidature: number;
  valeurs: Partial<SaisieEmbauche>;
  emailPropose: string;
  /** Données du Recrutement qui n'ont pas pu être reprises telles quelles. */
  aVerifier: string[];
};

/** Texte comparable : ni casse, ni accent, ni espace en trop. */
export const cle = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ");

/**
 * Valeurs du formulaire tirées de la candidature et de son offre. Les textes libres du Recrutement (poste, lieu) ne sont repris que s'ils
 * existent dans le Paramétrage ; sinon le champ reste vide et la valeur d'origine est signalée, jamais remplacée au hasard.
 */
export async function preremplir(k: CandidatRetenu, listes: ListesEmbauche): Promise<Preremplissage> {
  const aVerifier: string[] = [];
  const valeurs: Partial<SaisieEmbauche> = { prenom: k.prenom, nom: k.nom, email_perso: k.email, date_debut: k.datePrisePoste ?? "" };
  if (k.telephone && /^\+?[0-9 .()-]{6,20}$/.test(k.telephone)) valeurs.telephone_perso = k.telephone;
  else if (k.telephone) aVerifier.push(`Téléphone « ${k.telephone} » non repris : format à corriger.`);
  if (!k.datePrisePoste) aVerifier.push("Aucune date de prise de poste dans la candidature : saisissez la date d'arrivée.");

  const o = k.offre;
  if (!o) aVerifier.push("Candidature spontanée, sans offre : choisissez le service, le poste et le contrat.");
  else {
    const contrat = listes.typesContrat.find((t) => t === o.typeContrat);
    if (contrat) valeurs.type_contrat = contrat;
    if (contrat && contrat !== "CDI") aVerifier.push(`Contrat ${contrat} : saisissez la date de fin, absente de la candidature.`);
    if (listes.services.some((s) => s.code === o.codeService)) {
      valeurs.code_service = o.codeService;
      const poste = listes.postes[o.codeService].find((p) => cle(p) === cle(o.intitule));
      if (poste) valeurs.intitule_poste = poste;
      else aVerifier.push(`Poste de l'offre « ${o.intitule} » absent des postes de ce service : choisissez le bon.`);
    } else aVerifier.push(`Service de l'offre (${o.codeService}) indisponible : choisissez le service et le poste (« ${o.intitule} »).`);
    if (o.lieu) {
      const lieu = listes.lieux.find((l) => cle(l) === cle(o.lieu!));
      if (lieu) valeurs.lieu_travail = lieu;
      else aVerifier.push(`Lieu de l'offre « ${o.lieu} » absent des sites du Paramétrage : choisissez le bon.`);
    }
    if (o.idManager && listes.managers.some((m) => m.id === o.idManager)) valeurs.manager_id = String(o.idManager);
    else aVerifier.push(o.idManager ? "Le manager de l'offre n'est plus proposé : choisissez-en un autre." : "Aucun manager sur l'offre : choisissez-le.");
  }
  return { candidature: k.id, valeurs, emailPropose: await proposerEmail(db(), k.prenom, k.nom), aVerifier };
}
