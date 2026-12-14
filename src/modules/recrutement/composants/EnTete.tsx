import Link from "next/link";
import { Briefcase, UserRound, type LucideIcon } from "lucide-react";

/**
 * En-tête du module : titre et bascule « Écran salarié ⇄ Écran production » (L1-G01).
 * La bascule n'est rendue que pour le profil recrutement ; les autres profils n'en voient aucune trace.
 * Les deux liens portent le contexte (offre ou cooptation consultée), calculé côté serveur.
 */
export function EnTete({
  production,
  bascule,
}: {
  production: boolean;
  bascule: { salarie: string; production: string } | null;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-titre text-2xl font-semibold">Recrutement</h1>
        <p className="text-sm text-texte-2">{production ? "Écran production : pilotage des demandes, offres, candidatures et cooptations" : "Besoins de recrutement, suivi de votre équipe et cooptation"}</p>
      </div>
      {bascule && (
        <nav aria-label="Changer d’écran" className="flex rounded-xl border border-bord bg-surface p-1">
          <LienBascule href={bascule.salarie} actif={!production} icone={UserRound} libelle="Écran salarié" />
          <LienBascule href={bascule.production} actif={production} icone={Briefcase} libelle="Écran production" />
        </nav>
      )}
    </header>
  );
}

function LienBascule({ href, actif, icone: Icone, libelle }: { href: string; actif: boolean; icone: LucideIcon; libelle: string }) {
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={`inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm whitespace-nowrap ${
        actif ? "degrade-action font-medium text-white" : "text-texte-2 hover:bg-surface-2 hover:text-texte"
      }`}
    >
      <Icone size={16} aria-hidden="true" />
      {libelle}
    </Link>
  );
}

/** Onglets internes d'un écran, soulignés du dégradé de la charte (même rendu que la GTA). */
export function Onglets({ onglets, label }: { onglets: { href: string; libelle: string; actif: boolean; icone: LucideIcon; compteur?: number }[]; label: string }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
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
    </nav>
  );
}
