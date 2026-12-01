export const TAILLE_PAGE = 10;

export const nombreDePages = (total: number) => Math.max(1, Math.ceil(total / TAILLE_PAGE));

/** Numéros à afficher ; null = points de suspension. Ex. : 1 … 4 [5] 6 … 12 */
export function numerosDePages(page: number, nb: number): (number | null)[] {
  if (nb <= 7) return Array.from({ length: nb }, (_, i) => i + 1);
  const debut = Math.max(2, Math.min(page - 1, nb - 4));
  const fin = Math.min(nb - 1, Math.max(page + 1, 5));
  const milieu = Array.from({ length: fin - debut + 1 }, (_, i) => debut + i);
  return [1, ...(debut > 2 ? [null] : []), ...milieu, ...(fin < nb - 1 ? [null] : []), nb];
}
