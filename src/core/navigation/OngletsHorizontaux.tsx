import { DefilementOnglets } from "@/core/navigation/DefilementOnglets";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import type { LucideIcon } from "lucide-react";

/** `pastille` : nombre d'actions attendues sur l'onglet (pastille orange, comme les alertes orange), masquée à 0. */
export type OngletHorizontal = { cle: string; libelle: string; href: string; icone: LucideIcon; pastille?: number };

/**
 * Barre de sous-onglets horizontale d'une page (même rendu que celle du Paramétrage) : un lien par onglet,
 * l'actif souligné du dégradé signature. Partagée par les modules qui découpent une page en rubriques.
 */
export function OngletsHorizontaux({ onglets, actif, libelle }: { onglets: readonly OngletHorizontal[]; actif: string; libelle: string }) {
  return (
    <DefilementOnglets aria-label={libelle}>
      <ul className="flex min-w-max gap-1 border-b border-bord">
        {onglets.map(({ cle, libelle: texte, href, icone: Icone, pastille }) => {
          const estActif = cle === actif;
          return (
            <li key={cle}>
              <Link
                href={href}
                aria-current={estActif ? "page" : undefined}
                className={`relative flex items-center gap-2 px-3 py-2.5 text-sm whitespace-nowrap ${
                  estActif ? "font-medium text-texte" : "text-texte-2 hover:text-texte"
                }`}
              >
                <Icone size={16} aria-hidden="true" />
                {texte}
                {!!pastille && pastille > 0 && (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-orange-400 px-1.5 text-xs font-semibold text-slate-950 tabular-nums">
                    {pastille}
                    <span className="sr-only"> action(s) en attente</span>
                  </span>
                )}
                {estActif && <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-(image:--degrade)" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </DefilementOnglets>
  );
}
