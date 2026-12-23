"use client";

import { useEffect, useRef } from "react";
import { visiteEnCours } from "./etatVisite";

/**
 * Acquittement à l'affichage (pastille orange) : appelle une fois la Server Action fournie (ex. ticket lu, refus
 * consulté). L'action ne rafraîchit la page et le menu que si elle a réellement acquitté quelque chose.
 * Page ouverte par la visite guidée : rien n'est acquitté, la notification reste non lue.
 */
export function AcquitterLecture({ action }: { action: () => Promise<unknown> }) {
  const fait = useRef(false);
  useEffect(() => {
    if (fait.current || visiteEnCours()) return;
    fait.current = true;
    action().catch(() => undefined);
  }, [action]);
  return null;
}
