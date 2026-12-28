"use client";

import { useOptimistic, useState, useTransition } from "react";
import { cocherMonElement } from "../donnees/actionsIntegration";
import type { Element, Journee } from "../donnees/integration";
import { CRENEAUX_JOURNEE, STATUTS_ELEMENT } from "../donnees/reglesIntegration";
import { dateFr } from "./styles";

/** Checklist du salarié connecté : il valide ce qu'il a reçu, et peut retirer sa propre validation, pas celle du service RH. */
export function IntegrationMaChecklist({ elements, journee, aujourdhui }: { elements: Element[]; journee: Journee | null; aujourdhui: string }) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [enCours, demarrer] = useTransition();
  const [bascule, basculer] = useOptimistic<{ code: string; coche: boolean } | null>(null);
  const cocher = (code: string, coche: boolean) => {
    setErreur(null);
    demarrer(async () => {
      basculer({ code, coche });
      const r = await cocherMonElement(code, coche).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer." }));
      if (r.ok) setMessage(r.message);
      else setErreur(r.erreur);
    });
  };
  const lignes = [
    ...elements.map((e) => ({
      code: e.code,
      libelle: e.libelle,
      detail: e.statut === "REMIS" && e.dateRemise ? `Remis le ${dateFr(e.dateRemise)}` : STATUTS_ELEMENT[e.statut],
      fait: e.statut === "REMIS",
      bloque: e.statut === "REMIS" && !e.parSalarie,
    })),
    {
      code: "JOURNEE",
      libelle: "Journée d'intégration",
      detail: journee ? `${dateFr(journee.date)}, ${CRENEAUX_JOURNEE[journee.creneau].toLowerCase()} · inscrite dans votre planning` : "Date à venir, fixée par le service RH",
      fait: Boolean(journee?.valideLe),
      bloque: !journee || (journee.valideLe ? !journee.parSalarie : journee.date > aujourdhui),
    },
  ];
  return (
    <section aria-labelledby="titre-checklist" data-tour="mon-dossier-checklist" className="rounded-2xl border border-bord bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="titre-checklist" className="font-titre text-lg font-semibold">Ma checklist d&apos;intégration</h2>
        <p className="text-sm text-texte-2">{lignes.filter((l) => l.fait).length} sur {lignes.length}</p>
      </div>
      <p className="mt-1 text-sm text-texte-2">Cochez ce que vous avez bien reçu ou réalisé. Le service RH le voit aussitôt.</p>
      {erreur && <p role="alert" className="mt-3 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">{erreur}</p>}
      <p role="status" className="sr-only">{message}</p>
      <ul className="mt-3 divide-y divide-bord">
        {lignes.map((l) => (
          <li key={l.code}>
            <label className={`flex items-center gap-3 py-3 text-sm ${l.bloque ? "" : "cursor-pointer"}`}>
              <input type="checkbox" className="size-4" disabled={l.bloque || enCours} checked={bascule?.code === l.code ? bascule.coche : l.fait} onChange={(e) => cocher(l.code, e.target.checked)} />
              <span className="min-w-0 flex-1 font-medium">{l.libelle}</span>
              <span className={`text-right text-xs ${l.fait ? "text-succes" : "text-texte-2"}`}>{l.detail}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
