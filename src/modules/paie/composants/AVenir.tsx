import type { LucideIcon } from "lucide-react";
import { CarteVerre } from "./commun";

/** Onglet dont l'écran arrive avec un prochain lot. */
export function AVenir({ icone: Icone, titre, texte }: { icone: LucideIcon; titre: string; texte: string }) {
  return (
    <CarteVerre className="flex flex-col items-center px-6 py-14 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-(image:--degrade) text-white">
        <Icone size={24} aria-hidden="true" />
      </span>
      <h2 className="font-titre text-xl font-semibold">{titre}</h2>
      <p className="mt-1 max-w-md text-sm text-texte-2">{texte}</p>
    </CarteVerre>
  );
}
