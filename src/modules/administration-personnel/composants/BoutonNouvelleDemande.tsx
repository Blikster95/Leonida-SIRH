"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { CheckCircle2, Plus } from "lucide-react";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { TICKETS_PERSO } from "../donnees/reglesTickets";
import type { Choix } from "../donnees/reglesReferentiels";

/**
 * Formulaire téléchargé au premier clic seulement. `loading`, même vide, est nécessaire : sans lui, l'attente remonterait au
 * squelette de la page, qui remplacerait l'écran (et ferait perdre le focus) le temps du téléchargement.
 */
const ModaleNouveauTicket = dynamic(() => import("./ModaleNouveauTicket").then((m) => m.ModaleNouveauTicket), { loading: () => null });

/**
 * « Nouvelle demande » d'une autre brique : le formulaire de ticket s'ouvre sur place, sans changer d'adresse ni d'onglet.
 * À placer directement dans un en-tête `flex flex-wrap` : la confirmation y occupe sa propre ligne, sous `children` et le bouton.
 */
export function BoutonNouvelleDemande({ categories, principal, repere, children }: { categories: Choix[]; principal: boolean; repere: string; children?: React.ReactNode }) {
  const [ouverte, setOuverte] = useState(false);
  const [cree, setCree] = useState<{ id: number; message: string } | null>(null);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        <button
          type="button"
          data-tour={repere}
          aria-haspopup="dialog"
          title="Poser une question au service RH, en votre nom"
          onClick={() => {
            setCree(null);
            setOuverte(true);
          }}
          className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-medium ${
            principal ? "degrade-action text-white" : "border border-bord-champ text-texte hover:bg-surface-2"
          }`}
        >
          <Plus size={16} aria-hidden="true" /> Nouvelle demande
        </button>
      </div>
      {cree && (
        <p role="status" className="flex basis-full flex-wrap items-center gap-2 rounded-xl border border-succes/40 bg-succes/10 p-3 text-sm">
          <CheckCircle2 size={16} aria-hidden="true" className="shrink-0 text-succes" />
          {cree.message}
          <LienSurvol href={`${TICKETS_PERSO}/${cree.id}`} className="font-medium text-accent hover:underline">
            Voir mon ticket
          </LienSurvol>
        </p>
      )}
      {ouverte && (
        <ModaleNouveauTicket
          categories={categories}
          fermer={() => setOuverte(false)}
          cree={(ticket) => {
            setOuverte(false);
            setCree(ticket);
          }}
        />
      )}
    </>
  );
}
