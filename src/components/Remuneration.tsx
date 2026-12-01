"use client";

import { useState, useTransition } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { revelerSalaire } from "@/app/(app)/annuaire/actions";
import { formaterEuros } from "@/lib/libelles";

/** Donnée confidentielle : chargée uniquement quand on demande à l'afficher. */
export function Remuneration({ id }: { id: number }) {
  const [salaire, setSalaire] = useState<number | null>(null);
  const [erreur, setErreur] = useState(false);
  const [enCours, demarrer] = useTransition();

  const basculer = () => {
    if (salaire !== null) return setSalaire(null);
    setErreur(false);
    demarrer(async () => {
      try {
        const s = await revelerSalaire(id);
        if (s === null) setErreur(true);
        else setSalaire(s);
      } catch {
        setErreur(true);
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="flex items-center gap-1.5 text-xs text-texte-2">
          <Lock size={12} aria-hidden="true" /> Salaire brut mensuel · confidentiel
        </p>
        <p className="mt-1 text-xl font-medium tabular-nums" aria-live="polite">
          {salaire !== null ? (
            formaterEuros(salaire)
          ) : (
            <>
              <span aria-hidden="true">•••• €</span>
              <span className="sr-only">Masqué</span>
            </>
          )}
        </p>
        {erreur && (
          <p role="alert" className="text-sm text-erreur">Le salaire n’a pas pu être chargé. Réessayez.</p>
        )}
      </div>
      <button
        type="button"
        onClick={basculer}
        disabled={enCours}
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-bord-champ px-3 text-sm hover:bg-surface-2 disabled:opacity-60"
      >
        {salaire !== null ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        {enCours ? "Chargement…" : salaire !== null ? "Masquer" : "Afficher"}
      </button>
    </div>
  );
}
