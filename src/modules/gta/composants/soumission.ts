import { startTransition, type FormEvent } from "react";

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
