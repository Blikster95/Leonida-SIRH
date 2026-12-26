/** Styles communs aux écrans du module (fichier neutre : lisible par les composants serveur et navigateur). */
export const CHAMP =
  "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte disabled:cursor-not-allowed disabled:opacity-50";
export const PRINCIPAL =
  "degrade-action inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";
export const SECONDAIRE =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-bord px-4 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50";
export const dateFr = (iso: string) => iso.split("-").reverse().join("/");
