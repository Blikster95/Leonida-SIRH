import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { BOUTON } from "../styles";

/** Sous-rubriques d'un onglet (liens, la rubrique courante est annoncée). `tour` : préfixe de leurs repères de visite guidée. */
export function SousNav({ libelle, tour, liens }: { libelle: string; tour: string; liens: { cle: string; href: string; libelle: string; actif: boolean; compteur?: number }[] }) {
  return (
    <nav aria-label={libelle} data-tour={`${tour}-vues`} className="mb-4 flex flex-wrap gap-2">
      {liens.map((l) => (
        <Link key={l.href} href={l.href} data-tour={`${tour}-${l.cle}`} aria-current={l.actif ? "page" : undefined} className={`${BOUTON} ${l.actif ? "bg-surface-2 font-medium" : ""}`}>
          {l.libelle}
          {!!l.compteur && (
            <span className="rounded-full bg-fond px-2 text-xs">
              {l.compteur}
              <span className="sr-only"> à traiter</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** Filtre en lien (pastille), état annoncé. */
export function Filtre({ href, actif, libelle }: { href: string; actif: boolean; libelle: string }) {
  return (
    <Link href={href} aria-current={actif ? "true" : undefined} className={`inline-flex min-h-9 items-center rounded-lg px-2 py-1 text-sm ${actif ? "bg-surface-2 font-medium" : "text-texte-2 hover:text-texte"}`}>
      {libelle}
    </Link>
  );
}
