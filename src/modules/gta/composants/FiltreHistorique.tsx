"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Trash2 } from "lucide-react";
import { supprimerDemande } from "../donnees/actions";

const AnnuleesVisibles = createContext(false);

/** État de l'interrupteur « Afficher les demandes annulées », lu par la liste filtrable. */
export const useAnnuleesVisibles = () => useContext(AnnuleesVisibles);

/**
 * Titre « Mes demandes » et interrupteur « Afficher les demandes annulées (N) ». Les demandes annulées restent
 * dans la page (piste d'audit) : la liste filtrable (`RechercheHistorique`) les masque tant que l'interrupteur
 * est éteint, d'après `useAnnuleesVisibles`.
 */
export function FiltreAnnulees({ nombre, children }: { nombre: number; children: React.ReactNode }) {
  const [afficher, setAfficher] = useState(false);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="titre-historique" className="font-titre text-xl font-semibold">
          Mes demandes
        </h2>
        {nombre > 0 && (
          <button
            type="button"
            role="switch"
            aria-checked={afficher}
            onClick={() => setAfficher((a) => !a)}
            className="group inline-flex items-center gap-2.5 rounded-lg px-2 py-1 text-sm text-texte-2 hover:text-texte focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span
              aria-hidden="true"
              className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors ${
                afficher ? "border-transparent bg-(image:--degrade)" : "border-bord-champ bg-surface-2"
              }`}
            >
              <span
                className={`absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full bg-white shadow transition-[left] ${
                  afficher ? "left-[calc(100%-1rem)]" : "left-0.5 opacity-70"
                }`}
              />
            </span>
            Afficher les demandes annulées ({nombre})
          </button>
        )}
      </div>
      <AnnuleesVisibles.Provider value={afficher}>{children}</AnnuleesVisibles.Provider>
    </div>
  );
}

/** « Supprimer » sur une demande annulée ou un brouillon (`objet`, pour les lecteurs d'écran), avec une petite confirmation en ligne (Échap ou « Non » pour revenir). */
export function SupprimerDemande({ id, resume, objet }: { id: number; resume: string; objet: "la demande annulée" | "le brouillon" }) {
  const [confirmer, setConfirmer] = useState(false);
  const non = useRef<HTMLButtonElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const dejaOuvert = useRef(false);

  // Focus sur « Non » à l'ouverture (choix sans risque), retour sur « Supprimer » à la fermeture.
  useEffect(() => {
    if (confirmer) non.current?.focus();
    else if (dejaOuvert.current) bouton.current?.focus();
    dejaOuvert.current ||= confirmer;
  }, [confirmer]);

  if (!confirmer)
    return (
      <button
        ref={bouton}
        type="button"
        onClick={() => setConfirmer(true)}
        aria-label={`Supprimer définitivement ${objet} ${resume}`}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm text-texte-2 hover:bg-erreur/10 hover:text-erreur"
      >
        <Trash2 size={14} aria-hidden="true" />
        Supprimer
      </button>
    );

  return (
    <form
      action={supprimerDemande}
      role="group"
      aria-label={`Confirmer la suppression : ${resume}`}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          // Échap referme la confirmation, pas la page.
          e.preventDefault();
          setConfirmer(false);
        }
      }}
      className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-erreur/50 bg-erreur/10 px-2.5 py-1 text-sm"
    >
      <input type="hidden" name="id" value={id} />
      <span>Supprimer définitivement ?</span>
      <BoutonOui />
      <button
        ref={non}
        type="button"
        onClick={() => setConfirmer(false)}
        className="h-7 rounded-md px-2.5 text-texte-2 hover:bg-surface-2 hover:text-texte"
      >
        Non
      </button>
    </form>
  );
}

function BoutonOui() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-7 rounded-md bg-erreur/80 px-2.5 font-medium text-white hover:bg-erreur disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Suppression…" : "Oui, supprimer"}
    </button>
  );
}
