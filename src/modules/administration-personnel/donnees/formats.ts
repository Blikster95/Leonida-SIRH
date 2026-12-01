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

/** "2024-06-28" -> "28/06/2024" */
export const formaterDateCourte = (iso: string) => iso.split("-").reverse().join("/");
