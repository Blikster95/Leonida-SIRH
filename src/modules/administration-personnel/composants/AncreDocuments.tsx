"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { MES_DOCUMENTS } from "../donnees/chemins";

/**
 * Anciennes notifications « Mon dossier#documents-administratifs » (avant les sous-onglets) : l'ancre n'est pas
 * visible du serveur, on bascule donc ici sur le sous-onglet « Mes documents ».
 */
export function AncreDocuments() {
  const router = useRouter();
  useEffect(() => {
    if (window.location.hash === "#documents-administratifs") router.replace(MES_DOCUMENTS);
  }, [router]);
  return null;
}
