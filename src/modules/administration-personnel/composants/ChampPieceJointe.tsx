"use client";

import { Paperclip, X } from "lucide-react";
import { ACCEPT_DOCUMENT, erreurFichier, formaterTailleDocument } from "../donnees/reglesDocuments";

/**
 * Pièce jointe facultative (PDF, JPG, PNG, 10 Mo) : contrôle immédiat du format et de la taille, message explicite,
 * barre de progression pendant l'envoi.
 */
export function ChampPieceJointe({
  fichier,
  changer,
  desactive,
  progression,
}: {
  fichier: File | null;
  changer: (f: File | null) => void;
  desactive: boolean;
  progression: number | null;
}) {
  const erreur = fichier ? erreurFichier(fichier) : null;
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <label className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-bord px-3 text-sm hover:bg-surface-2 ${desactive ? "pointer-events-none opacity-50" : ""}`}>
          <Paperclip size={15} aria-hidden="true" /> Joindre un fichier
          <input
            type="file"
            accept={ACCEPT_DOCUMENT}
            disabled={desactive}
            className="sr-only"
            onChange={(e) => {
              changer(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
        </label>
        <span className="text-xs text-texte-2">Facultatif · PDF, JPG ou PNG, 10 Mo au maximum</span>
      </div>
      {fichier && (
        <p className={`flex items-center gap-2 text-xs ${erreur ? "text-erreur" : ""}`} role={erreur ? "alert" : undefined}>
          <span className="break-all">{erreur ?? `${fichier.name} · ${formaterTailleDocument(fichier.size)}`}</span>
          {!desactive && (
            <button type="button" onClick={() => changer(null)} className="rounded p-0.5 text-texte-2 hover:text-texte" aria-label="Retirer la pièce jointe">
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </p>
      )}
      {progression !== null && (
        <div aria-live="polite" className="h-1.5 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${progression * 100}%` }} />
        </div>
      )}
    </div>
  );
}
