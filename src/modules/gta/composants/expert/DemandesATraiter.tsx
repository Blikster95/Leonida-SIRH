"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { versFermetures, type JourFerme } from "../../donnees/calendrier";
import type { DemandeAValider } from "../../donnees/types";
import { ActionsDemande, DetailDemande } from "./DetailDemande";

const Contexte = createContext<((id: number) => void) | null>(null);

/**
 * Traitement direct d'une demande depuis « Qui est absent cette semaine ? » et le planning : un clic (`BoutonTraiter`) ouvre
 * une modale avec le détail et les mêmes actions que la file (valider, refuser avec motif, accepter ou refuser une annulation).
 * `demandes` : la file de validation du périmètre ; le serveur revérifie rôle, périmètre et statut à chaque action, puis
 * renvoie la page à jour (compteurs, planning et file).
 */
export function DemandesATraiter({ demandes, fermetures, children }: { demandes: DemandeAValider[]; fermetures: JourFerme[]; children: React.ReactNode }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  // Demande figée à l'ouverture : une fois traitée, elle quitte la file avant la fermeture de la modale. `n` : saisie remise à zéro.
  const [ouverte, setOuverte] = useState<{ n: number; demande: DemandeAValider } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const fermes = useMemo(() => versFermetures(fermetures), [fermetures]);

  const traiter = useCallback(
    (id: number) => {
      const demande = demandes.find((d) => d.id === id);
      if (!demande) return;
      setMessage(null);
      setOuverte((o) => ({ n: (o?.n ?? 0) + 1, demande }));
      dialogue.current?.showModal();
    },
    [demandes],
  );
  const fermer = () => dialogue.current?.close();

  return (
    <Contexte.Provider value={traiter}>
      <div role="status">
        {message && ouverte && (
          <p className="mb-4 flex items-start gap-2 rounded-xl border border-succes/50 bg-succes/10 px-4 py-2.5 text-sm">
            <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-succes" />
            {ouverte.demande.prenom} {nomPropre(ouverte.demande.nom)} : {message}
          </p>
        )}
      </div>
      {children}
      <dialog
        ref={dialogue}
        aria-labelledby="titre-traitement"
        onClick={(e) => {
          if (e.target === e.currentTarget) fermer();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-bord bg-surface/90 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
      >
        {ouverte && (
          <div key={ouverte.n} className="p-6">
            <div className="mb-4 flex items-start justify-between gap-4">
              <h2 id="titre-traitement" className="font-titre text-xl font-semibold">
                Traiter la demande
              </h2>
              <button
                type="button"
                onClick={fermer}
                aria-label="Fermer"
                className="grid size-9 shrink-0 place-items-center rounded-xl text-texte-2 hover:bg-surface-2 hover:text-texte"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="mb-5 rounded-xl border border-bord bg-surface-2/60 p-4">
              <DetailDemande demande={ouverte.demande} fermes={fermes} />
            </div>
            <ActionsDemande
              demande={ouverte.demande}
              fermes={fermes}
              surPlace
              onFait={(m) => {
                fermer();
                setMessage(m);
              }}
            />
          </div>
        )}
      </dialog>
    </Contexte.Provider>
  );
}

/** Ouvre la modale de traitement d'une demande de la file. */
export function BoutonTraiter({ id, children, ...props }: { id: number } & Omit<React.ComponentProps<"button">, "id" | "type" | "onClick">) {
  const traiter = useContext(Contexte);
  if (!traiter) throw new Error("À utiliser dans <DemandesATraiter>");
  return (
    <button type="button" aria-haspopup="dialog" onClick={() => traiter(id)} {...props}>
      {children}
    </button>
  );
}
