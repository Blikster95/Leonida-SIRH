"use client";

import { useEffect, useRef } from "react";

/**
 * Acquittement à l'affichage (pastille orange) : appelle une fois la Server Action fournie (ex. ticket lu, refus
 * consulté). L'action ne rafraîchit la page et le menu que si elle a réellement acquitté quelque chose.
 */
export function AcquitterLecture({ action }: { action: () => Promise<unknown> }) {
  const fait = useRef(false);
  useEffect(() => {
    if (fait.current) return;
    fait.current = true;
    action().catch(() => undefined);
  }, [action]);
  return null;
}
