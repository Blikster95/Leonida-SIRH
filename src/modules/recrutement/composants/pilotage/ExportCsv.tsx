"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { neutraliserFormule } from "@/core/outils";
import { BOUTON } from "../production/FormAction";

type Tableau = { ok: true; entetes: string[]; lignes: (string | number | null)[][] } | { ok: false; erreur: string };

/** Champ CSV : guillemets si nécessaire, formules neutralisées (=, +, -, @) pour Excel. */
const champ = (v: string | number | null) => {
  let s = v === null ? "" : typeof v === "number" ? String(v).replace(".", ",") : v;
  if (typeof v === "string") s = neutraliserFormule(s);
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/** L2-T03 : export Excel (CSV « ; », UTF-8 avec BOM) d'une liste ou des indicateurs, via une action serveur tracée. */
export function ExportCsv({ exporter, fichier, libelle = "Exporter (Excel / CSV)" }: { exporter: () => Promise<Tableau>; fichier: string; libelle?: string }) {
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const lancer = async () => {
    setEnCours(true);
    setMessage("");
    try {
      const r = await exporter();
      if (!r.ok) return setMessage(r.erreur);
      const csv = "\uFEFF" + [r.entetes, ...r.lignes].map((l) => l.map(champ).join(";")).join("\r\n") + "\r\n";
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fichier}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.append(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMessage(`${r.lignes.length} ligne(s) exportée(s).`);
    } catch {
      setMessage("Export impossible. Réessayez.");
    } finally {
      setEnCours(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={lancer} disabled={enCours} className={BOUTON}>
        <Download size={16} aria-hidden="true" />
        {libelle}
      </button>
      <p role="status" className="text-xs text-texte-2 empty:hidden">
        {message}
      </p>
    </div>
  );
}
