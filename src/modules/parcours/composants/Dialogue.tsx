"use client";

import { useEffect, useRef } from "react";

/** Fenêtre modale du module. Échap la ferme, sauf pendant un enregistrement. */
export function Dialogue({ titre, enCours = false, fermer, children }: { titre: string; enCours?: boolean; fermer: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={titre}
      onCancel={(e) => {
        e.preventDefault();
        if (!enCours) fermer();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-bord bg-surface p-0 text-sm leading-6 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
    >
      <div className="space-y-4 p-6">
        <h2 className="font-titre text-lg font-semibold">{titre}</h2>
        {children}
      </div>
    </dialog>
  );
}
