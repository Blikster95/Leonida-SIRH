"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import type { Dossier } from "../donnees/types";
import { BOUTON_PRINCIPAL, Retour } from "./commun";
import { telechargerPdf } from "./pdf";

/** Téléchargement du PDF officiel d'un dossier signé. */
export function ExportPdf({ dossier, auteur }: { dossier: Dossier; auteur: string }) {
  const [enCours, setEnCours] = useState(false);
  const [echec, setEchec] = useState(false);
  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        disabled={enCours}
        onClick={async () => {
          setEnCours(true);
          setEchec(false);
          try {
            await telechargerPdf(dossier, auteur);
          } catch (e) {
            console.error(e);
            setEchec(true);
          } finally {
            setEnCours(false);
          }
        }}
        className={BOUTON_PRINCIPAL}
      >
        <FileDown size={16} aria-hidden="true" />
        {enCours ? "Préparation…" : "Exporter le PDF officiel"}
      </button>
      {echec && <Retour etat={{ ok: false, erreur: "Le PDF n'a pas pu être généré. Réessayez." }} />}
    </div>
  );
}
