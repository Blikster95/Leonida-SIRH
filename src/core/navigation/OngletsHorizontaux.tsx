import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export type OngletHorizontal = { cle: string; libelle: string; href: string; icone: LucideIcon };

/**
 * Barre de sous-onglets horizontale d'une page (même rendu que celle du Paramétrage) : un lien par onglet,
 * l'actif souligné du dégradé signature. Partagée par les modules qui découpent une page en rubriques.
 */
export function OngletsHorizontaux({ onglets, actif, libelle }: { onglets: readonly OngletHorizontal[]; actif: string; libelle: string }) {
  return (
    <nav aria-label={libelle} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
      <ul className="flex min-w-max gap-1 border-b border-bord">
        {onglets.map(({ cle, libelle: texte, href, icone: Icone }) => {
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
                {estActif && <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-(image:--degrade)" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
