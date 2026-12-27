"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { MOIS } from "../donnees/reglesSortie";
import { CHAMP } from "./styles";

/** Période affichée : une année, puis un mois ou toute l'année. Le choix vit dans l'adresse ; le nombre de sorties suit chaque choix. */
export function SortieFiltre({ sous, annee, mois, annees, parMois }: {
  /** Sous-onglet filtré. */
  sous: string;
  annee: number;
  /** 1 à 12 ; 0 : toute l'année. */
  mois: number;
  annees: { annee: number; nombre: number }[];
  parMois: number[];
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const ouvrir = (a: number, m: number) =>
    demarrer(() => router.push(`/parcours?onglet=sortie&sous=${sous}&annee=${a}${m ? `&mois=${m}` : ""}`, { scroll: false }));
  const nombre = (n: number) => (n ? ` (${n})` : "");
  return (
    <div role="group" aria-label="Période affichée" aria-busy={enCours} data-tour="parcours-sorties-filtre" className="flex flex-wrap gap-3">
      <label className="block w-32">
        <span className="mb-1 block text-xs text-texte-2">Année</span>
        <select className={CHAMP} value={annee} onChange={(e) => ouvrir(Number(e.target.value), mois)}>
          {annees.map((a) => <option key={a.annee} value={a.annee}>{a.annee}{nombre(a.nombre)}</option>)}
        </select>
      </label>
      <label className="block w-44">
        <span className="mb-1 block text-xs text-texte-2">Mois</span>
        <select className={CHAMP} value={mois} onChange={(e) => ouvrir(annee, Number(e.target.value))}>
          <option value={0}>Toute l&apos;année</option>
          {MOIS.map((m, i) => <option key={m} value={i + 1}>{m}{nombre(parMois[i])}</option>)}
        </select>
      </label>
    </div>
  );
}
