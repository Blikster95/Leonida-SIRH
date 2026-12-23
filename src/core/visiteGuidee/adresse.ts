/**
 * Marque `visite=1` d'une adresse interne : écran ouvert par une visite guidée, affiché sans rien enregistrer. Fonctions pures,
 * serveur et navigateur.
 */
const lire = (adresse: string) => new URL(adresse, "http://interne");
const ecrire = (url: URL) => `${url.pathname}${url.search}${url.hash}`;

export function avecVisite(adresse: string): string {
  const url = lire(adresse);
  url.searchParams.set("visite", "1");
  return ecrire(url);
}

export function sansVisite(adresse: string): string {
  const url = lire(adresse);
  if (!url.searchParams.has("visite")) return adresse;
  url.searchParams.delete("visite");
  return ecrire(url);
}

/** Même page et mêmes paramètres, quel que soit leur encodage ; l'ancre ne compte pas. */
export function memeAdresse(a: string, b: string): boolean {
  const cle = (adresse: string) => {
    const url = lire(adresse);
    return `${url.pathname}?${new URLSearchParams(url.search)}`;
  };
  return cle(a) === cle(b);
}
