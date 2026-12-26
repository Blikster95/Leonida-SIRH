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

/** Intitulé comparable : l'écriture inclusive (« Développeur·se », « .se », « (se) ») et la ponctuation ne comptent pas. */
const cleIntitule = (s: string) => cle(s).replace(/[·•.()]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Ville d'une adresse française : « …, 69007 Lyon » → « lyon ». */
const ville = (adresse: string | null) => cle(/\b\d{5}\s+([^,]+)/.exec(adresse ?? "")?.[1] ?? "");

/** Site actif du Paramétrage situé dans la ville de l'offre ; null s'il n'y en a pas, ou plusieurs. */
async function siteDeLaVille(lieu: string): Promise<string | null> {
  const { rows } = await db().query<{ libelle: string; adresse: string | null }>("select libelle, adresse from public.param_adp_sites where actif");
  const sites = rows.filter((s) => ville(s.adresse) !== "" && ville(s.adresse) === cle(lieu));
  return sites.length === 1 ? sites[0].libelle : null;
}

/**
 * Valeurs du formulaire tirées de la candidature et de son offre. Les textes libres du Recrutement (poste, lieu) ne sont repris que s'ils
 * existent dans le Paramétrage ; sinon la valeur d'origine est signalée. Un poste proche est seulement suggéré ; un lieu qui est la ville d'un
 * seul site est repris, et signalé.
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
      const postes = listes.postes[o.codeService];
      const demande = cleIntitule(o.intitule);
      const poste = postes.find((p) => cleIntitule(p) === demande);
      // Le plus précis des postes par lesquels commence l'intitulé de l'offre.
      const proche = postes.filter((p) => demande.startsWith(`${cleIntitule(p)} `)).sort((a, b) => b.length - a.length)[0];
      if (poste) valeurs.intitule_poste = poste;
      else aVerifier.push(`Poste de l'offre « ${o.intitule} » absent des postes de ce service : ${proche ? `le plus proche est « ${proche} », à choisir s'il convient.` : "choisissez le bon."}`);
    } else aVerifier.push(`Service de l'offre (${o.codeService}) indisponible : choisissez le service et le poste (« ${o.intitule} »).`);
    if (o.lieu) {
      const lieu = listes.lieux.find((l) => cle(l) === cle(o.lieu!));
      const site = lieu ? null : await siteDeLaVille(o.lieu);
      if (lieu) valeurs.lieu_travail = lieu;
      else if (site && listes.lieux.includes(site)) {
        valeurs.lieu_travail = site;
        aVerifier.push(`Lieu de l'offre « ${o.lieu} » : site « ${site} » repris d'après la ville de son adresse, à vérifier.`);
      } else aVerifier.push(`Lieu de l'offre « ${o.lieu} » absent des sites du Paramétrage : choisissez un site, ou laissez vide.`);
    }
    if (o.idManager && listes.managers.some((m) => m.id === o.idManager)) valeurs.manager_id = String(o.idManager);
    else aVerifier.push(o.idManager ? "Le manager de l'offre n'est plus proposé : choisissez-en un autre." : "Aucun manager sur l'offre : choisissez-le.");
  }
  return { candidature: k.id, valeurs, emailPropose: await proposerEmail(db(), k.prenom, k.nom), aVerifier };
}
