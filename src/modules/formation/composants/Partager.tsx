"use client";

import { useState } from "react";
import { Link2 } from "lucide-react";
import { BOUTON } from "./styles";

/** F1-09 : copie le lien interne de la fiche (accessible après connexion, selon les droits). */
export function BoutonPartager({ chemin }: { chemin: string }) {
  const [message, setMessage] = useState("");
  const copier = async () => {
    const url = `${window.location.origin}${chemin}`;
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Lien copié.");
    } catch {
      setMessage(`Copiez ce lien : ${url}`);
    }
  };
  return (
    <span className="inline-flex flex-col">
      <button type="button" onClick={copier} className={BOUTON}>
        <Link2 size={16} aria-hidden="true" />
        Partager le lien
      </button>
      <span role="status" className="text-xs text-texte-2">
        {message}
      </span>
    </span>
  );
}
