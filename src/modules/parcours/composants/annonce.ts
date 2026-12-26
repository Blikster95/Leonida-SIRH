"use client";

import { createContext } from "react";

/** Affiche un message de réussite dans la liste des embauches, même quand la ligne d'où part l'action disparaît. */
export const Annonce = createContext<(message: string) => void>(() => {});
