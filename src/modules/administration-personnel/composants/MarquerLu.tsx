"use client";

import { useTransition } from "react";
import { Check } from "lucide-react";
import { acquitterNotifications } from "@/core/alertes/actions";

/** « Marquer lu », pour un élément mis en valeur qui s'affiche en entier dans la liste (rien à ouvrir). */
export function MarquerLu({ lien }: { lien: string }) {
  const [enCours, demarrer] = useTransition();
  return (
    <button
      type="button"
      disabled={enCours}
      onClick={() => demarrer(() => acquitterNotifications([lien]).catch(() => undefined))}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg whitespace-nowrap border border-bord px-2.5 text-xs hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
    >
      <Check size={14} aria-hidden="true" /> Marquer lu
    </button>
  );
}
