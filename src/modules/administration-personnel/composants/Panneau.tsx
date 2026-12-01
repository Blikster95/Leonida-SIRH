"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { ANNUAIRE } from "../donnees/chemins";

/** Panneau latéral modal : <dialog> natif (piège de focus et touche Échap inclus). */
export function Panneau({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const fermer = () => router.push(ANNUAIRE, { scroll: false });

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      d?.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label="Dossier collaborateur"
      onCancel={(e) => {
        e.preventDefault();
        fermer();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) fermer();
      }}
      className="panneau fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-xl border-l border-bord bg-fond text-texte"
    >
      <div className="relative h-full overflow-y-auto overscroll-contain">
        <button
          type="button"
          onClick={fermer}
          aria-label="Fermer le dossier"
          className="absolute top-4 right-4 z-10 grid size-10 place-items-center rounded-xl text-texte-2 hover:bg-surface-2 hover:text-texte"
        >
          <X size={20} aria-hidden="true" />
        </button>
        {children}
      </div>
    </dialog>
  );
}
