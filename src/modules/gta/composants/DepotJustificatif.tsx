"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { CloudUpload, FileText, ImageIcon, LoaderCircle, Trash2 } from "lucide-react";
import { MAX_JUSTIFICATIF, TYPES_JUSTIFICATIF, formaterNombre } from "../donnees/types";

const MAX_KO = Math.round(MAX_JUSTIFICATIF / 1024);

const taille = (octets: number) =>
  octets < 1024 * 1024 ? `${formaterNombre(Math.max(1, Math.round(octets / 1024)))} Ko` : `${formaterNombre(Math.round(octets / 104857.6) / 10)} Mo`;

/** Type reconnu d'après le type annoncé, ou l'extension si le navigateur n'en donne pas. */
function typeDuFichier(f: File): string {
  if (f.type) return f.type === "image/jpg" ? "image/jpeg" : f.type;
  const ext = f.name.split(".").pop()?.toLowerCase();
  return ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : ext === "jpg" || ext === "jpeg" ? "image/jpeg" : "";
}

/**
 * Photo trop lourde : redimensionnée (2000 px au plus) et réenregistrée en JPEG, qualité décroissante,
 * jusqu'à passer sous la limite. Renvoie null si c'est impossible.
 */
async function compresser(f: File): Promise<File | null> {
  const image = await createImageBitmap(f).catch(() => null);
  if (!image) return null;
  for (const [cote, qualite] of [
    [2000, 0.82],
    [1600, 0.75],
    [1280, 0.7],
    [1024, 0.6],
  ] as const) {
    const echelle = Math.min(1, cote / Math.max(image.width, image.height));
    const toile = document.createElement("canvas");
    toile.width = Math.round(image.width * echelle);
    toile.height = Math.round(image.height * echelle);
    const ctx = toile.getContext("2d");
    if (!ctx) return null;
    // Fond blanc : la transparence d'un PNG deviendrait noire en JPEG.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, toile.width, toile.height);
    ctx.drawImage(image, 0, 0, toile.width, toile.height);
    const blob = await new Promise<Blob | null>((ok) => toile.toBlob(ok, "image/jpeg", qualite));
    if (blob && blob.size <= MAX_JUSTIFICATIF) {
      image.close();
      return new File([blob], f.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
    }
  }
  image.close();
  return null;
}

/**
 * Zone de dépôt du justificatif (glisser-déposer ou sélection), PDF, JPG ou PNG. Le fichier reste en mémoire
 * dans la modale et part avec la demande ; le serveur recontrôle sa taille et son format réel.
 */
export function DepotJustificatif({
  obligatoire,
  fichier,
  onChange,
  onPreparation,
}: {
  obligatoire: boolean;
  fichier: File | null;
  onChange: (f: File | null) => void;
  onPreparation: (enCours: boolean) => void;
}) {
  const id = useId();
  const champ = useRef<HTMLInputElement>(null);
  const [survol, setSurvol] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [compression, setCompression] = useState(false);

  async function recevoir(f: File | undefined) {
    if (!f) return;
    setErreur(null);
    const type = typeDuFichier(f);
    if (!(TYPES_JUSTIFICATIF as readonly string[]).includes(type)) {
      setErreur("Format non accepté : déposez un fichier PDF, JPG ou PNG.");
      return;
    }
    if (f.size <= MAX_JUSTIFICATIF) {
      onChange(f);
      return;
    }
    if (type === "application/pdf") {
      setErreur(`Ce PDF pèse ${taille(f.size)} : ${MAX_KO} Ko au plus. Réduisez-le ou joignez une photo.`);
      return;
    }
    setCompression(true);
    onPreparation(true);
    try {
      const leger = await compresser(f);
      if (leger) onChange(leger);
      else setErreur(`Cette image pèse ${taille(f.size)} et n'a pas pu être réduite sous ${MAX_KO} Ko.`);
    } finally {
      setCompression(false);
      onPreparation(false);
    }
  }

  const deposer = (e: DragEvent) => {
    e.preventDefault();
    setSurvol(false);
    void recevoir(e.dataTransfer.files[0]);
  };

  const IconeFichier = fichier?.type === "application/pdf" ? FileText : ImageIcon;

  return (
    <div className="mt-4 space-y-1.5">
      <p id={`${id}-libelle`} className="flex flex-wrap items-center gap-2 text-sm font-medium">
        Justificatif
        <span
          className={`rounded-full border px-2 py-0.5 text-[11px] font-normal ${
            obligatoire ? "border-alerte/50 bg-alerte/10 text-alerte" : "border-bord text-texte-2"
          }`}
        >
          {obligatoire ? "Obligatoire" : "Facultatif"}
        </span>
      </p>

      {fichier ? (
        <div className="flex items-center gap-3 rounded-xl border border-bord bg-surface-2/60 p-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent">
            <IconeFichier size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{fichier.name}</span>
            <span className="block text-xs text-texte-2">{taille(fichier.size)} · joint à la demande</span>
          </span>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              if (champ.current) champ.current.value = "";
            }}
            aria-label={`Retirer ${fichier.name}`}
            className="grid size-9 shrink-0 place-items-center rounded-xl text-texte-2 hover:bg-surface-2 hover:text-erreur"
          >
            <Trash2 size={18} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <label
          htmlFor={`${id}-fichier`}
          onDragOver={(e) => {
            e.preventDefault();
            setSurvol(true);
          }}
          onDragLeave={() => setSurvol(false)}
          onDrop={deposer}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-accent ${
            survol ? "border-accent bg-accent/10" : obligatoire ? "border-alerte/50 bg-fond/60 hover:border-accent/60" : "border-bord-champ bg-fond/60 hover:border-accent/60"
          }`}
        >
          <span aria-hidden="true" className="grid size-11 place-items-center rounded-xl bg-(image:--degrade) text-white shadow-[0_8px_24px_rgb(102_71_193/0.35)]">
            {compression ? <LoaderCircle size={20} className="animate-spin" /> : <CloudUpload size={20} />}
          </span>
          <span className="text-sm">
            {compression ? (
              "Réduction de l’image…"
            ) : (
              <>
                <span className="font-medium text-accent">Choisissez un fichier</span> ou glissez-le ici
              </>
            )}
          </span>
          <span className="text-xs text-texte-2">PDF, JPG ou PNG · {MAX_KO} Ko max (photos réduites automatiquement)</span>
          <input
            ref={champ}
            id={`${id}-fichier`}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            aria-labelledby={`${id}-libelle`}
            aria-required={obligatoire}
            disabled={compression}
            onChange={(e) => void recevoir(e.target.files?.[0])}
            className="sr-only"
          />
        </label>
      )}

      {erreur && (
        <p role="alert" className="text-xs text-erreur">
          {erreur}
        </p>
      )}
    </div>
  );
}
