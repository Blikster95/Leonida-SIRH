/** Classes de la charte sombre, communes au module (mêmes rendus que les autres modules). */
export const BOUTON = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-bord-champ px-3 text-sm hover:bg-surface-2 disabled:opacity-60";
export const BOUTON_PRINCIPAL = "degrade-action inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";
export const BOUTON_DANGER = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-erreur/60 px-3 text-sm text-erreur hover:bg-erreur/10 disabled:opacity-60";
export const CHAMP = "min-h-10 w-full rounded-xl border border-bord-champ bg-fond px-3 text-sm";
export const ZONE = "w-full rounded-xl border border-bord-champ bg-fond px-3 py-2 text-sm";
export const LIBELLE = "mb-1 block text-sm font-medium";
export const CARTE = "rounded-2xl border border-bord bg-surface p-4";
export const PASTILLE = "inline-flex items-center gap-1 rounded-full border border-bord px-2 py-0.5 text-xs";

const DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const DATE_HEURE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
/** « 2026-12-16 » → « 16 déc. 2026 » (date seule, sans décalage horaire). */
export const date = (iso: string | null) => (iso ? DATE.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`)) : "—");
export const dateHeure = (iso: string) => DATE_HEURE.format(new Date(iso));
export const heures = (h: number | null) => (h === null ? "—" : `${h.toLocaleString("fr-FR")} h`);
export const euros = (v: number | null) => (v === null ? "—" : v.toLocaleString("fr-FR", { style: "currency", currency: "EUR" }));
export const taille = (o: number) => (o < 1024 * 1024 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`);
