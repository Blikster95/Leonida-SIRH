import { startTransition, type FormEvent } from "react";
import type { EtatAction } from "../donnees/types";

/**
 * Envoie un formulaire à une action sans la remise à zéro automatique de React 19 (`<form action>`) :
 * celle-ci vide le DOM des champs contrôlés (listes, cases) sans prévenir React, et l'écran ne
 * correspondrait plus à l'état du formulaire, notamment quand le serveur renvoie une erreur.
 */
export const surSoumission =
  (executer: (f: FormData) => void) =>
  (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    startTransition(() => executer(f));
  };

/** Action suivie d'un rappel en cas de succès (fermeture d'une modale, message), avant que l'écran ne soit mis à jour. */
export const puis =
  (action: (precedent: EtatAction, f: FormData) => Promise<EtatAction>, onFait?: (message: string) => void) =>
  async (precedent: EtatAction, f: FormData): Promise<EtatAction> => {
    const r = await action(precedent, f);
    if (r?.ok) onFait?.(r.message);
    return r;
  };
