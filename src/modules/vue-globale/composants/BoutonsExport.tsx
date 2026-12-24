"use client";

import { useState, useTransition } from "react";
import { FileText, LoaderCircle, Table } from "lucide-react";
import { preparerCsv, preparerPdf } from "../donnees/actionsExports";
import type { Parametres } from "../donnees/filtres";
import { capturerGraphiques } from "./imageGraphique";
import { BOUTON_EXPORT, ZONE_GRAPHIQUES } from "./styles";

function telecharger(contenu: Blob, nom: string) {
  const url = URL.createObjectURL(contenu);
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Exports CSV et PDF des filtres affichés (l'export Excel est la brique de l'ADP, placée à côté par la page). */
export function BoutonsExport({ parametres }: { parametres: Parametres }) {
  const [enCours, demarrer] = useTransition();
  const [format, setFormat] = useState<"CSV" | "PDF" | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const exporter = (choisi: "CSV" | "PDF") => {
    setErreur(null);
    setFormat(choisi);
    demarrer(async () => {
      try {
        if (choisi === "CSV") {
          const r = await preparerCsv(parametres);
          if (!r.ok) return setErreur(r.erreur);
          telecharger(new Blob([r.contenu], { type: "text/csv;charset=utf-8" }), r.nomFichier);
        } else {
          // Avant l'appel au serveur : l'image est celle affichée au clic, et un échec ici ne laisse pas de trace d'export.
          const graphiques = await capturerGraphiques(ZONE_GRAPHIQUES);
          const r = await preparerPdf(parametres);
          if (!r.ok) return setErreur(r.erreur);
          const { construirePdf } = await import("./pdf");
          telecharger((await construirePdf(r.rapport, graphiques)).output("blob"), `${r.rapport.nom}.pdf`);
        }
      } catch {
        setErreur(`Le fichier ${choisi} n'a pas pu être généré. Réessayez.`);
      }
    });
  };

  return (
    <>
      {(["CSV", "PDF"] as const).map((f) => {
        const Icone = f === "CSV" ? Table : FileText;
        return (
          <button key={f} type="button" className={BOUTON_EXPORT} disabled={enCours} onClick={() => exporter(f)}>
            {enCours && format === f ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Icone size={16} aria-hidden="true" />}
            {f}
          </button>
        );
      })}
      {erreur && <p role="alert" className="order-last w-full text-sm text-erreur">{erreur}</p>}
    </>
  );
}
