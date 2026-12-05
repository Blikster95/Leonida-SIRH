"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Eye, FileText, ImageIcon, LoaderCircle, Paperclip, X } from "lucide-react";
import { lireMorceauPieceJointe } from "./messagerie";
import { TYPES_APERCU, formaterTaille, type PieceJointe } from "./types";

/** Recompose le fichier à partir de ses morceaux (contrôle d'accès côté serveur pour chacun). */
async function chargerFichier(p: PieceJointe, typeForce?: string): Promise<Blob> {
  const parties: Uint8Array<ArrayBuffer>[] = [];
  for (let rang = 0; rang < p.morceaux; rang++) {
    const r = await lireMorceauPieceJointe(p.id, rang);
    if (!r.ok) throw new Error(r.erreur);
    parties.push(Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0)));
  }
  return new Blob(parties, { type: typeForce ?? p.type });
}

const CLASSE_MODALE =
  "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto rounded-2xl border border-bord bg-surface/95 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm";

/** Pièces jointes d'un mail ouvert : aperçu intégré (PDF, images) en modale, et téléchargement. */
export function PiecesJointesLecture({ pieces }: { pieces: PieceJointe[] }) {
  const total = pieces.reduce((s, p) => s + p.taille, 0);
  return (
    <section aria-label="Pièces jointes" className="border-t border-bord px-5 py-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-medium">
        <Paperclip size={16} aria-hidden="true" className="text-accent" />
        {pieces.length} pièce{pieces.length > 1 ? "s" : ""} jointe{pieces.length > 1 ? "s" : ""}
        <span className="font-normal text-texte-2">· {formaterTaille(total)}</span>
      </h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {pieces.map((p) => (
          <li key={p.id}>
            <CartePiece piece={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function CartePiece({ piece: p }: { piece: PieceJointe }) {
  const apercu = TYPES_APERCU.includes(p.type);
  const pdf = p.type === "application/pdf";
  const [url, setUrl] = useState<string | null>(null);
  const [charge, setCharge] = useState<"apercu" | "telechargement" | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const modale = useRef<HTMLDialogElement>(null);

  // Le fichier reste en mémoire tant que l'aperçu est ouvert, pas au-delà.
  const liberer = useCallback(() => {
    setUrl((u) => {
      if (u) URL.revokeObjectURL(u);
      return null;
    });
  }, []);
  useEffect(() => liberer, [liberer]);

  async function afficher() {
    setCharge("apercu");
    setErreur(null);
    try {
      setUrl(URL.createObjectURL(await chargerFichier(p)));
      modale.current?.showModal();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La pièce jointe n'a pas pu être chargée.");
    } finally {
      setCharge(null);
    }
  }

  async function telecharger() {
    setCharge("telechargement");
    setErreur(null);
    try {
      // Type neutre : le navigateur enregistre le fichier au lieu de l'ouvrir.
      const lien = URL.createObjectURL(await chargerFichier(p, "application/octet-stream"));
      const a = document.createElement("a");
      a.href = lien;
      a.download = p.nom;
      a.click();
      setTimeout(() => URL.revokeObjectURL(lien), 10_000);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La pièce jointe n'a pas pu être téléchargée.");
    } finally {
      setCharge(null);
    }
  }

  const Icone = pdf ? FileText : apercu ? ImageIcon : Paperclip;
  const bouton = "inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord px-2.5 text-xs hover:bg-surface-2 disabled:cursor-wait disabled:opacity-60";

  return (
    <div className="rounded-xl border border-bord-champ bg-surface-2/60 p-3">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent">
          <Icone size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={p.nom}>
            {p.nom}
          </p>
          <p className="text-xs text-texte-2">{formaterTaille(p.taille)}</p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {apercu && (
          <button type="button" onClick={afficher} disabled={charge !== null} className={bouton} aria-label={`Aperçu de ${p.nom}`}>
            {charge === "apercu" ? <LoaderCircle size={14} aria-hidden="true" className="animate-spin" /> : <Eye size={14} aria-hidden="true" />}
            Aperçu
          </button>
        )}
        <button type="button" onClick={telecharger} disabled={charge !== null} className={bouton} aria-label={`Télécharger ${p.nom}`}>
          {charge === "telechargement" ? (
            <LoaderCircle size={14} aria-hidden="true" className="animate-spin" />
          ) : (
            <Download size={14} aria-hidden="true" />
          )}
          Télécharger
        </button>
      </div>
      {erreur && (
        <p role="alert" className="mt-2 text-xs text-erreur">
          {erreur}
        </p>
      )}

      <dialog
        ref={modale}
        onClose={liberer}
        onClick={(e) => e.target === e.currentTarget && modale.current?.close()}
        aria-label={`Aperçu de ${p.nom}`}
        className={CLASSE_MODALE}
      >
        <div className="p-5">
          <div className="mb-4 flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-titre text-lg font-semibold">{p.nom}</h2>
              <p className="text-xs text-texte-2">
                {pdf ? "PDF" : "Image"} · {formaterTaille(p.taille)}
              </p>
            </div>
            <button type="button" onClick={telecharger} disabled={charge !== null} className={bouton}>
              <Download size={14} aria-hidden="true" /> Télécharger
            </button>
            <button
              type="button"
              onClick={() => modale.current?.close()}
              aria-label="Fermer l'aperçu"
              className="grid size-9 shrink-0 place-items-center rounded-xl text-texte-2 hover:bg-surface-2 hover:text-texte"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          {url && (
            <div className="overflow-hidden rounded-xl border border-bord bg-fond">
              {pdf ? (
                <iframe src={url} title={`Aperçu de ${p.nom}`} className="h-[70dvh] w-full bg-white" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- fichier en mémoire (blob:), hors optimisation d'images.
                <img src={url} alt={`Aperçu de ${p.nom}`} className="mx-auto max-h-[70dvh] w-auto object-contain" />
              )}
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
