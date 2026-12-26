"use client";

import { useState, useTransition } from "react";
import { FileSpreadsheet, LoaderCircle } from "lucide-react";
import type { Feuille } from "./classeurExcel";

export type ClasseurPret = { ok: true; nomFichier: string; feuilles: Feuille[] } | { ok: false; erreur: string };

/**
 * Bouton « Excel » réutilisable par une autre brique (via `src/workflows/`) : la Server Action reçue contrôle les droits et
 * prépare les feuilles, le classeur mis en forme (`telechargerClasseur`) est généré dans le navigateur.
 */
export function BoutonClasseur({ preparer, className }: { preparer: () => Promise<ClasseurPret>; className: string }) {
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const exporter = () => {
    setErreur(null);
    demarrer(async () => {
      try {
        const r = await preparer();
        if (!r.ok) return setErreur(r.erreur);
        const { telechargerClasseur } = await import("./classeurExcel");
        await telechargerClasseur(r.nomFichier, r.feuilles);
      } catch {
        setErreur("Le fichier Excel n'a pas pu être généré. Réessayez.");
      }
    });
  };
  return (
    <>
      <button type="button" className={className} onClick={exporter} disabled={enCours}>
        {enCours ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet size={16} aria-hidden="true" />}
        Excel
      </button>
      {erreur && <p role="alert" className="order-last w-full text-sm text-erreur">{erreur}</p>}
    </>
  );
}
