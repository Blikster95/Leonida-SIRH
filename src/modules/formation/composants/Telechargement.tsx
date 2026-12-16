"use client";

import { useState, useTransition } from "react";
import { Download, ExternalLink, Loader2 } from "lucide-react";
import { BOUTON } from "./styles";

type Resultat = { ok: true; nom: string; type: string; base64: string } | { ok: false; erreur: string };

const versBlob = (r: { type: string; base64: string }) => {
  const octets = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
  return new Blob([octets], { type: r.type });
};

/**
 * Ouvre (PDF, images : lecture directe dans le SIRH) ou télécharge un fichier renvoyé par une action serveur,
 * après contrôle des droits côté serveur.
 */
export function BoutonFichier({ charger, libelle, ouvrir = false, compact = false }: { charger: () => Promise<Resultat>; libelle: string; ouvrir?: boolean; compact?: boolean }) {
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const agir = () =>
    demarrer(async () => {
      setErreur(null);
      const r = await charger();
      if (!r.ok) return setErreur(r.erreur);
      const url = URL.createObjectURL(versBlob(r));
      const lisible = ouvrir && (r.type === "application/pdf" || r.type.startsWith("image/"));
      if (lisible) window.open(url, "_blank", "noopener");
      else {
        const lienA = document.createElement("a");
        lienA.href = url;
        lienA.download = r.nom;
        lienA.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    });
  const Icone = enCours ? Loader2 : ouvrir ? ExternalLink : Download;
  return (
    <span className="inline-flex flex-col">
      <button type="button" onClick={agir} disabled={enCours} className={compact ? "inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-sm underline-offset-2 hover:underline" : BOUTON}>
        <Icone size={16} aria-hidden="true" className={enCours ? "animate-spin" : ""} />
        {libelle}
      </button>
      {erreur && (
        <span role="alert" className="text-xs text-erreur">
          {erreur}
        </span>
      )}
    </span>
  );
}
