"use client";

import { startTransition, useActionState, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AlertTriangle, Download, ExternalLink, FileText, ImageIcon, LoaderCircle, Paperclip, RefreshCw, X } from "lucide-react";
import { lireContenuJustificatif, remplacerJustificatif } from "../donnees/justificatifs";
import { formaterNombre, type EtatAction, type InfoJustificatif } from "../donnees/types";
import { DepotJustificatif } from "./DepotJustificatif";

const CLASSE_MODALE =
  "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-bord bg-surface/90 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm";

const CLASSE_PUCE =
  "inline-flex h-8 max-w-full items-center gap-1.5 rounded-lg border border-bord-champ bg-surface-2/60 px-2.5 text-sm text-texte-2 transition-colors hover:border-accent/60 hover:text-texte disabled:cursor-wait";

const taille = (octets: number) =>
  octets < 1024 * 1024 ? `${formaterNombre(Math.max(1, Math.round(octets / 1024)))} Ko` : `${formaterNombre(Math.round(octets / 104857.6) / 10)} Mo`;

/** Modale native : ouverture/fermeture, clic sur le fond pour fermer. */
function useModale(surFermeture?: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const ouvrir = useCallback(() => ref.current?.showModal(), []);
  const fermer = useCallback(() => ref.current?.close(), []);
  const props = {
    ref,
    onClose: surFermeture,
    onClick: (e: React.MouseEvent<HTMLDialogElement>) => {
      if (e.target === e.currentTarget) fermer();
    },
  };
  return { ouvrir, fermer, props };
}

function BoutonFermer({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Fermer"
      className="grid size-9 shrink-0 place-items-center rounded-xl text-texte-2 hover:bg-surface-2 hover:text-texte"
    >
      <X size={20} aria-hidden="true" />
    </button>
  );
}

/**
 * Bouton au nom du fichier : charge le justificatif (contrôle d'accès côté serveur) et l'affiche dans une modale,
 * PDF dans un cadre, image en grand, avec ouverture dans un nouvel onglet et téléchargement.
 */
export function ApercuJustificatif({ idDemande, info }: { idDemande: number; info: InfoJustificatif }) {
  const [url, setUrl] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const liberer = useCallback(() => {
    // Le fichier reste en mémoire tant que l'aperçu est ouvert, pas au-delà.
    setUrl((u) => {
      if (u) URL.revokeObjectURL(u);
      return null;
    });
  }, []);
  const { ouvrir, fermer, props } = useModale(liberer);

  useEffect(() => liberer, [liberer]);

  async function afficher() {
    setChargement(true);
    setErreur(null);
    try {
      const r = await lireContenuJustificatif(idDemande);
      if (!r.ok) {
        setErreur(r.erreur);
        return;
      }
      const octets = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
      setUrl(URL.createObjectURL(new Blob([octets], { type: r.type })));
      ouvrir();
    } catch {
      setErreur("Le justificatif n’a pas pu être chargé.");
    } finally {
      setChargement(false);
    }
  }

  const Icone = info.type === "application/pdf" ? FileText : ImageIcon;

  return (
    <>
      <button type="button" onClick={afficher} disabled={chargement} className={CLASSE_PUCE} aria-label={`Voir le justificatif ${info.nom}`}>
        {chargement ? (
          <LoaderCircle size={14} aria-hidden="true" className="shrink-0 animate-spin text-accent" />
        ) : (
          <Paperclip size={14} aria-hidden="true" className="shrink-0 text-accent" />
        )}
        <span className="truncate">{info.nom}</span>
        <span className="shrink-0 text-xs text-texte-2">· {taille(info.taille)}</span>
      </button>
      {erreur && (
        <span role="alert" className="text-xs text-erreur">
          {erreur}
        </span>
      )}
      <dialog {...props} aria-label={`Justificatif ${info.nom}`} className={`${CLASSE_MODALE} max-w-3xl`}>
        <div className="p-5">
          <div className="mb-4 flex items-start gap-3">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent">
              <Icone size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-titre text-lg font-semibold">{info.nom}</h2>
              <p className="text-xs text-texte-2">
                {info.type === "application/pdf" ? "PDF" : info.type === "image/png" ? "Image PNG" : "Image JPG"} · {taille(info.taille)}
              </p>
            </div>
            <BoutonFermer onClick={fermer} />
          </div>
          {url && (
            <>
              <div className="overflow-hidden rounded-xl border border-bord bg-fond">
                {info.type === "application/pdf" ? (
                  <iframe src={url} title={`Aperçu de ${info.nom}`} className="h-[65dvh] w-full bg-white" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- fichier local en mémoire (blob:), hors optimisation d'images.
                  <img src={url} alt={`Justificatif ${info.nom}`} className="mx-auto max-h-[65dvh] w-auto object-contain" />
                )}
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-3">
                <a
                  href={url}
                  download={info.nom}
                  className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte"
                >
                  <Download size={16} aria-hidden="true" />
                  Télécharger
                </a>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener"
                  className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white"
                >
                  <ExternalLink size={16} aria-hidden="true" />
                  Ouvrir dans un nouvel onglet
                </a>
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}

/** « Remplacer le justificatif » (ou « Joindre » s'il n'y en a pas) d'une demande encore en attente. */
export function RemplacerJustificatif({ idDemande, existe, resume }: { idDemande: number; existe: boolean; resume: string }) {
  const { ouvrir, fermer, props } = useModale();
  // Change à chaque ouverture : le formulaire repart vide.
  const [ouverture, setOuverture] = useState(0);
  const libelle = existe ? "Remplacer le justificatif" : "Joindre un justificatif";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOuverture((n) => n + 1);
          ouvrir();
        }}
        className={CLASSE_PUCE}
        aria-label={`${libelle} : ${resume}`}
      >
        <RefreshCw size={14} aria-hidden="true" className="shrink-0" />
        {libelle}
      </button>
      <dialog {...props} aria-labelledby={`titre-remplacer-${idDemande}`} className={`${CLASSE_MODALE} max-w-lg`}>
        {ouverture > 0 && (
          <FormulaireRemplacement key={ouverture} idDemande={idDemande} titre={libelle} resume={resume} fermer={fermer} />
        )}
      </dialog>
    </>
  );
}

function FormulaireRemplacement({ idDemande, titre, resume, fermer }: { idDemande: number; titre: string; resume: string; fermer: () => void }) {
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(remplacerJustificatif, null);
  const [fichier, setFichier] = useState<File | null>(null);
  const [preparation, setPreparation] = useState(false);

  useEffect(() => {
    if (etat?.ok) fermer();
  }, [etat, fermer]);

  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!fichier) return;
    const f = new FormData();
    f.set("id", String(idDemande));
    f.set("justificatif", fichier);
    startTransition(() => envoyer(f));
  };

  return (
    <form onSubmit={soumettre} className="p-6" noValidate>
      <div className="mb-2 flex items-start justify-between gap-4">
        <div>
          <h2 id={`titre-remplacer-${idDemande}`} className="font-titre text-xl font-semibold">
            {titre}
          </h2>
          <p className="text-sm text-texte-2">{resume}</p>
        </div>
        <BoutonFermer onClick={fermer} />
      </div>
      <DepotJustificatif obligatoire fichier={fichier} onChange={setFichier} onPreparation={setPreparation} />
      {etat && !etat.ok && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" />
          {etat.erreur}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={fermer} className="h-10 rounded-xl px-4 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte">
          Annuler
        </button>
        <button
          type="submit"
          disabled={!fichier || enCours || preparation}
          className="degrade-action h-10 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enCours ? "Envoi…" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
