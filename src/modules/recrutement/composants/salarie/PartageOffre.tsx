"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Link2, Share2 } from "lucide-react";

/**
 * L1-03 : lien de partage de l'offre. Lien interne au SIRH (accessible aux salariés connectés) ; sa portée
 * publique dépend de l'existence d'un site carrière (À VALIDER n° 4). Partage natif sur mobile si disponible.
 */
export function PartageOffre({ chemin, intitule }: { chemin: string; intitule: string }) {
  const [message, setMessage] = useState("");
  // Partage natif détecté après hydratation seulement (le serveur ne connaît pas le navigateur).
  const peutPartager = useSyncExternalStore(() => () => {}, () => "share" in navigator, () => false);
  const url = () => new URL(chemin, window.location.origin).toString();

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setMessage("Lien copié dans le presse-papiers.");
    } catch {
      setMessage(`Copie impossible : ${url()}`);
    }
  };
  const partager = async () => {
    try {
      await navigator.share({ title: intitule, text: `Offre ouverte à la cooptation : ${intitule}`, url: url() });
    } catch {
      /* Partage annulé par l'utilisateur. */
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={copier} className="inline-flex h-11 items-center gap-2 rounded-xl border border-bord-champ px-4 text-sm hover:bg-surface-2">
        {message.startsWith("Lien copié") ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
        Copier le lien de l’offre
      </button>
      {peutPartager && (
        <button type="button" onClick={partager} className="inline-flex h-11 items-center gap-2 rounded-xl border border-bord-champ px-4 text-sm hover:bg-surface-2 sm:hidden">
          <Share2 size={16} aria-hidden="true" />
          Partager
        </button>
      )}
      <p role="status" className="basis-full text-xs text-texte-2 empty:hidden">
        {message}
      </p>
    </div>
  );
}
