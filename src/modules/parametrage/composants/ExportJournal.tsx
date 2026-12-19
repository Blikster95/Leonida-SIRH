"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, LoaderCircle } from "lucide-react";

/** Télécharge le journal filtré en CSV. L'export est lui-même inscrit au journal : la page est rafraîchie ensuite. */
export function ExportJournal({ filtres, vide }: { filtres: Record<string, string>; vide: boolean }) {
  const router = useRouter();
  const [erreur, setErreur] = useState("");
  const [enCours, demarrer] = useTransition();
  const exporter = () =>
    demarrer(async () => {
      setErreur("");
      try {
        const r = await fetch("/api/parametrage/journal-audit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(filtres) });
        if (!r.ok) return setErreur(((await r.json()) as { erreur?: string }).erreur ?? "Export impossible.");
        const url = URL.createObjectURL(await r.blob());
        const a = document.createElement("a");
        a.href = url;
        a.download = r.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "journal-audit.csv";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        router.refresh();
      } catch {
        setErreur("Le serveur n'a pas répondu. Réessayez.");
      }
    });
  return (
    <>
      <button
        type="button"
        onClick={exporter}
        disabled={enCours || vide}
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-bord px-4 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto"
      >
        {enCours ? <LoaderCircle size={16} aria-hidden="true" className="animate-spin" /> : <Download size={16} aria-hidden="true" />} Exporter en CSV
      </button>
      {erreur && <p role="alert" className="basis-full text-sm text-erreur">{erreur}</p>}
    </>
  );
}
