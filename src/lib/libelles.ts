export const SERVICES: Record<string, { libelle: string; couleur: string }> = {
  DIR: { libelle: "Direction", couleur: "#FFBD62" },
  RH: { libelle: "Ressources humaines", couleur: "#DA4EC6" },
  IT: { libelle: "Informatique", couleur: "#5F7FF0" },
  VENTES: { libelle: "Ventes", couleur: "#FE6B8F" },
  LOG: { libelle: "Logistique", couleur: "#2EB8C4" },
  COMPTA: { libelle: "Comptabilité", couleur: "#2EC48F" },
  MKT: { libelle: "Marketing", couleur: "#9A7BF0" },
  JUR: { libelle: "Juridique", couleur: "#A9B4DE" },
  ACHAT: { libelle: "Achats", couleur: "#D98A4B" },
};

export const PROFILS: Record<string, string> = {
  RH_ADMIN: "Administrateur RH",
  MANAGER: "Manager",
  COLLABORATEUR: "Collaborateur",
};

export const service = (code: string) =>
  SERVICES[code] ?? { libelle: code, couleur: "#8B93B8" };

/** "ROUSSEAU-PETIT" -> "Rousseau-Petit" */
export const nomPropre = (s: string) =>
  s.toLocaleLowerCase("fr").replace(/(^|[\s'’-])(\p{L})/gu, (_, sep, l) => sep + l.toLocaleUpperCase("fr"));

/** Minuscules sans accents, pour la recherche. */
export const normaliser = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const fmtDate = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});
export const formaterDate = (iso: string) => fmtDate.format(new Date(`${iso}T00:00:00Z`));

export const formaterJours = (n: number) =>
  `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} j`;

export const formaterEuros = (n: number) =>
  n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
