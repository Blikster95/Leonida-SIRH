"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Download, LoaderCircle, X } from "lucide-react";
import { chargerFichier, type Fichier, type LireMorceau } from "./fichierDocument";

type Etat = { id: number; url: string } | { id: number; erreur: string };

/**
 * Prévisualisation intégrée d'un document, dépliée sous sa ligne : encart de hauteur fixe (500 px) qui défile
 * verticalement, PDF dans un cadre ou image JPG / PNG, avec « Télécharger » et « Fermer l'aperçu ».
 * À monter avec `key={document.id}` : un autre document recrée l'aperçu.
 */
export function ApercuDocument({ document: d, fermer, lire }: { document: Fichier; fermer: () => void; lire?: LireMorceau }) {
  const [etat, setEtat] = useState<Etat | null>(null);
  // Dépendances primitives : un rafraîchissement de la liste (nouvel objet) ne recharge pas le fichier.
  const { id, morceaux, type_mime, nom_fichier } = d;

  useEffect(() => {
    let actif = true;
    let url: string | null = null;
    chargerFichier({ id, morceaux, type_mime, nom_fichier }, lire)
      .then((blob) => {
        url = URL.createObjectURL(blob);
        if (actif) setEtat({ id, url });
        else URL.revokeObjectURL(url);
      })
      .catch((e: unknown) => {
        if (actif) setEtat({ id, erreur: e instanceof Error && e.message ? e.message : "Le fichier n'a pas pu être chargé." });
      });
    return () => {
      actif = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, morceaux, type_mime, nom_fichier, lire]);

  const courant = etat?.id === d.id ? etat : null;
  const telecharger = () => {
    if (!courant || !("url" in courant)) return;
    const a = window.document.createElement("a");
    a.href = courant.url;
    a.download = d.nom_fichier;
    a.click();
  };

  return (
    <div role="region" aria-label={`Aperçu de ${d.nom_fichier}`} className="mt-3 overflow-hidden rounded-xl border border-bord bg-fond">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-bord bg-surface-2 px-3 py-2">
        <p className="min-w-0 truncate text-xs text-texte-2">Aperçu · {d.nom_fichier}</p>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={telecharger}
            disabled={!courant || !("url" in courant)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord bg-surface px-2.5 text-xs hover:bg-surface-2 disabled:opacity-40"
          >
            <Download size={14} aria-hidden="true" /> Télécharger
          </button>
          <button type="button" onClick={fermer} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord bg-surface px-2.5 text-xs hover:bg-surface-2">
            <X size={14} aria-hidden="true" /> Fermer l&apos;aperçu
          </button>
        </div>
      </div>
      {/* Hauteur fixe et défilement vertical : le document se parcourt sans allonger la page. */}
      <div className="h-[500px] overflow-y-auto">
        {!courant ? (
          <p className="flex h-full items-center justify-center gap-2 text-sm text-texte-2">
            <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Chargement de l&apos;aperçu…
          </p>
        ) : "erreur" in courant ? (
          <p role="alert" className="flex h-full items-center justify-center gap-2 p-4 text-sm">
            <AlertTriangle size={16} className="text-erreur" aria-hidden="true" /> {courant.erreur}
          </p>
        ) : d.type_mime === "application/pdf" ? (
          <iframe src={courant.url} title={`Aperçu de ${d.nom_fichier}`} className="h-full w-full border-0 bg-white" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- fichier en mémoire (blob:), hors optimisation d'images.
          <img src={courant.url} alt={`Aperçu de ${d.nom_fichier}`} className="mx-auto block h-auto max-w-full" />
        )}
      </div>
    </div>
  );
}
