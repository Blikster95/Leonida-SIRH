"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { Star } from "lucide-react";
import { ajouterFavori, retirerFavori } from "./favoris";

/** Petite étoile à côté d'un nom : ajoute le salarié aux favoris ou l'en retire, en un clic. */
export function EtoileFavori({ id, nom, favori }: { id: number; nom: string; favori: boolean }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [affiche, setAffiche] = useOptimistic(favori);
  const libelle = affiche ? `Retirer ${nom} des favoris` : `Ajouter ${nom} aux favoris`;
  return (
    <button
      type="button"
      aria-pressed={affiche}
      aria-label={libelle}
      title={libelle}
      disabled={enCours}
      onClick={() =>
        demarrer(async () => {
          setAffiche(!affiche);
          await (affiche ? retirerFavori(id) : ajouterFavori(id));
          router.refresh();
        })
      }
      className="inline-grid size-6 shrink-0 place-items-center rounded-md align-middle text-texte-2 hover:bg-surface-2 hover:text-amber-400 disabled:opacity-60"
    >
      <Star size={14} aria-hidden="true" className={affiche ? "fill-amber-400 text-amber-400" : ""} />
    </button>
  );
}
