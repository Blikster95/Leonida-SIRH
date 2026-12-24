"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, UserCheck } from "lucide-react";
import { testerCompte } from "../donnees/actionsAcces";

/** Bouton « Tester » d'une ligne : ouvre l'application avec les droits de ce compte (mode proxy). */
export function TesterCompte({ id, nom }: { id: number; nom: string }) {
  const [erreur, setErreur] = useState("");
  const [enCours, demarrer] = useTransition();
  return (
    <>
      <button
        type="button"
        disabled={enCours}
        aria-label={`Tester le compte de ${nom}`}
        onClick={() =>
          demarrer(async () => {
            setErreur("");
            const r = await testerCompte(id);
            if (r?.erreur) setErreur(r.erreur);
          })
        }
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord px-2.5 text-xs text-texte-2 hover:border-bord-champ hover:text-texte disabled:opacity-60"
      >
        {enCours ? <LoaderCircle size={14} aria-hidden="true" className="animate-spin" /> : <UserCheck size={14} aria-hidden="true" />}
        Tester
      </button>
      {erreur && <p role="alert" className="mt-1 text-xs text-erreur">{erreur}</p>}
    </>
  );
}
