"use client";

import { useEffect } from "react";
import { acquitterNotifications } from "@/core/alertes/actions";

/** À l'ouverture d'un dossier, ses notifications destinées à l'utilisateur passent en lu (bandeau et pastilles). */
export function AcquitterLecture({ lien }: { lien: string }) {
  useEffect(() => {
    acquitterNotifications([lien]).catch(() => undefined);
  }, [lien]);
  return null;
}
