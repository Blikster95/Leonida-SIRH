/** Motifs d'effacement (RGPD, art. 17 §1) et résultats, communs au serveur et au navigateur. */
export const MOTIFS_EFFACEMENT = {
  DONNEES_INUTILES: "Les données ne sont plus nécessaires",
  RETRAIT_CONSENTEMENT: "Retrait du consentement",
  OPPOSITION: "Opposition au traitement",
  TRAITEMENT_ILLICITE: "Traitement illicite",
  OBLIGATION_LEGALE: "Obligation légale d'effacer",
} as const;
export type MotifEffacement = keyof typeof MOTIFS_EFFACEMENT;

export type ResultatEffacement = "EFFACE" | "RGPD_INTROUVABLE" | "RGPD_RECRUTE" | "RGPD_PRESENT" | "RGPD_CONSERVATION";
export const LIBELLES_REFUS: Record<Exclude<ResultatEffacement, "EFFACE">, string> = {
  RGPD_INTROUVABLE: "Aucun dossier ne correspond. Vérifiez l'adresse e-mail ou le matricule ; un dossier déjà anonymisé n'est plus retrouvable.",
  RGPD_RECRUTE: "Effacement refusé : cette personne a été recrutée. Ses données relèvent du contrat de travail (art. 17 §3 b).",
  RGPD_PRESENT: "Effacement refusé : ce salarié est présent. Ses données sont nécessaires au contrat de travail (art. 17 §3 b).",
  RGPD_CONSERVATION: "Effacement refusé : moins de 3 ans depuis la sortie. Les données sont conservées pour les obligations légales et la défense de droits en justice (art. 17 §3 b et e).",
};
