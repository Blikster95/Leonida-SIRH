"use client";

import { useState, useTransition } from "react";
import { Download, FileText } from "lucide-react";

const LIEN = "inline-flex items-center gap-1.5 font-medium text-accent hover:underline disabled:cursor-progress disabled:opacity-60";

/** Fichier d'un export, en `.dsn` ou, au contenu identique, en `.txt`. Un refus du serveur est affiché avec son motif. */
export function TelechargerDsn({ id, nomFichier }: { id: number; nomFichier: string }) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const telecharger = (txt: boolean) =>
    demarrer(async () => {
      setErreur(null);
      try {
        const r = await fetch(`/api/paie/dsn/${id}${txt ? "?format=txt" : ""}`);
        // Session expirée : la réponse peut être une page, jamais à enregistrer comme une DSN.
        if (!r.ok || !r.headers.get("Content-Type")?.startsWith("text/plain")) {
          const corps: { erreur?: string } | null = await r.json().catch(() => null);
          return setErreur(corps?.erreur ?? "Téléchargement impossible : rechargez la page.");
        }
        const url = URL.createObjectURL(await r.blob());
        const lien = document.createElement("a");
        lien.href = url;
        lien.download = txt ? nomFichier.replace(/\.dsn$/, ".txt") : nomFichier;
        lien.click();
        // Libérée après coup : certains navigateurs lisent l'adresse juste après le clic.
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      } catch {
        setErreur("Le serveur n'a pas répondu. Réessayez.");
      }
    });

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button type="button" disabled={enCours} onClick={() => telecharger(false)} aria-label={`Télécharger ${nomFichier}`} title={nomFichier} className={LIEN}>
        <Download size={16} aria-hidden="true" />
        Télécharger
      </button>
      <button type="button" disabled={enCours} onClick={() => telecharger(true)} aria-label={`Télécharger ${nomFichier} en .txt`} className={LIEN}>
        <FileText size={16} aria-hidden="true" />
        Télécharger en .txt
      </button>
      {erreur && <p role="alert" className="max-w-56 text-xs whitespace-normal text-erreur">{erreur}</p>}
    </div>
  );
}
