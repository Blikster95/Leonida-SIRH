import type { LucideIcon } from "lucide-react";
import { CarteVerre } from "./commun";

/** Écran vide : rien à afficher pour l'instant. `children` : action proposée ; `tour` : repère de la visite guidée. */
export function AVenir({ icone: Icone, titre, texte, tour, children }: { icone: LucideIcon; titre: string; texte: string; tour?: string; children?: React.ReactNode }) {
  return (
    <CarteVerre tour={tour} className="flex flex-col items-center px-6 py-14 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-(image:--degrade) text-white">
        <Icone size={24} aria-hidden="true" />
      </span>
      <h2 className="font-titre text-xl font-semibold">{titre}</h2>
      <p className="mt-1 max-w-md text-sm text-texte-2">{texte}</p>
      {children}
    </CarteVerre>
  );
}
