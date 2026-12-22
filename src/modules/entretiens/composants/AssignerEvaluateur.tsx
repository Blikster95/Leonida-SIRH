"use client";

import { useState, useTransition } from "react";
import { UserCheck } from "lucide-react";
import { service } from "@/core/auth/identite";
import { assignerEvaluateur } from "../donnees/actions";
import type { ChoixEvaluateur, EtatAction } from "../donnees/types";
import { Retour } from "./commun";

/** Désigne l'évaluateur d'un dossier orphelin (RH_ADMIN) ; le dossier rejoint ensuite le groupe de cet évaluateur. */
export function AssignerEvaluateur({
  dossier,
  idSalarie,
  salarie,
  choix,
}: {
  dossier: number;
  idSalarie: number;
  salarie: string;
  choix: ChoixEvaluateur[];
}) {
  const [evaluateur, setEvaluateur] = useState("");
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();
  const possibles = choix.filter((c) => c.id !== idSalarie);
  const groupes = [
    { libelle: "Managers", liste: possibles.filter((c) => c.encadrant) },
    { libelle: "Autres salariés", liste: possibles.filter((c) => !c.encadrant) },
  ];
  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <select
        aria-label={`Évaluateur de ${salarie}`}
        value={evaluateur}
        disabled={enCours}
        onChange={(e) => {
          setEvaluateur(e.target.value);
          setEtat(null);
        }}
        className="h-9 min-w-0 grow rounded-lg border border-bord-champ bg-fond px-2 text-sm text-texte sm:w-64"
      >
        <option value="">Choisir un évaluateur…</option>
        {groupes.map((g) => (
          <optgroup key={g.libelle} label={g.libelle}>
            {g.liste.map((c) => (
              <option key={c.id} value={c.id}>{c.nom} · {service(c.service).libelle}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <button
        type="button"
        disabled={enCours || !evaluateur}
        onClick={() => demarrer(async () => setEtat(await assignerEvaluateur(dossier, Number(evaluateur))))}
        className="inline-flex h-9 items-center gap-2 rounded-xl border border-bord-champ px-3 text-sm hover:bg-surface-2 disabled:opacity-50"
      >
        <UserCheck size={16} aria-hidden="true" />
        {enCours ? "Envoi…" : "Assigner"}
      </button>
      <Retour etat={etat} />
    </div>
  );
}
