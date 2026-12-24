import { DefilementOnglets } from "@/core/navigation/DefilementOnglets";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import type { LucideIcon } from "lucide-react";

/**
 * En-tête du module. La bascule « Écran salarié / Écran production » a été supprimée (recette Lot 2,
 * évolution C) : l'équipe recrutement dispose d'un espace unique à deux onglets (Cooptation, Pilotage recrutement).
 */
export function EnTete({ sousTitre, children }: { sousTitre: string; children?: React.ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="font-titre text-2xl font-semibold">Recrutement</h1>
        <p className="text-sm text-texte-2">{sousTitre}</p>
      </div>
      {children}
    </header>
  );
}

/** Onglets internes d'un écran, soulignés du dégradé de la charte (même rendu que la GTA). */
export function Onglets({ onglets, label }: { onglets: { href: string; libelle: string; actif: boolean; icone: LucideIcon; compteur?: number }[]; label: string }) {
  return (
    <DefilementOnglets aria-label={label} data-tour="recrutement-onglets">
      <ul className="flex min-w-max gap-1 border-b border-bord">
        {onglets.map(({ href, libelle, actif, icone: Icone, compteur }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={actif ? "page" : undefined}
              className={`relative flex min-h-11 items-center gap-2 px-3 py-2.5 text-sm whitespace-nowrap ${actif ? "font-medium text-texte" : "text-texte-2 hover:text-texte"}`}
            >
              <Icone size={16} aria-hidden="true" />
              {libelle}
              {compteur !== undefined && compteur > 0 && (
                <span className="rounded-full bg-surface-2 px-2 text-xs text-texte">
                  {compteur}
                  <span className="sr-only"> à traiter</span>
                </span>
              )}
              {actif && <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-(image:--degrade)" />}
            </Link>
          </li>
        ))}
      </ul>
    </DefilementOnglets>
  );
}
