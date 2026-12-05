"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, LoaderCircle, Paperclip, X } from "lucide-react";
import { ajouterMorceauPieceJointe, commencerPieceJointe, retirerPieceJointe } from "./messagerie";
import { TAILLE_MAX_PJ, TAILLE_MORCEAU, formaterTaille } from "./types";

type Piece = { cle: number; nom: string; taille: number; id: number | null; progression: number; erreur?: string };

/**
 * Pièces jointes d'un message en cours de rédaction : téléversées dès leur sélection, par morceaux de 512 Kio,
 * 25 Mo au plus au total. Chaque pièce prête ajoute un champ caché « pj » au formulaire d'envoi.
 */
export function PiecesJointesBrouillon({ onOccupe }: { onOccupe: (occupe: boolean) => void }) {
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const champ = useRef<HTMLInputElement>(null);
  const prochaineCle = useRef(0);
  const idAide = useId();

  const total = pieces.reduce((s, p) => s + p.taille, 0);
  // Envoi bloqué tant qu'un fichier est en cours de téléversement.
  const occupe = pieces.some((p) => !p.erreur && p.progression < 1);
  useEffect(() => onOccupe(occupe), [occupe, onOccupe]);

  const maj = (cle: number, m: Partial<Piece>) => setPieces((l) => l.map((p) => (p.cle === cle ? { ...p, ...m } : p)));

  async function televerser(cle: number, fichier: File) {
    const debut = await commencerPieceJointe(fichier.name, fichier.type, fichier.size);
    if (!debut.ok) return maj(cle, { erreur: debut.erreur });
    maj(cle, { id: debut.id });
    const morceaux = Math.ceil(fichier.size / TAILLE_MORCEAU);
    for (let rang = 0; rang < morceaux; rang++) {
      const f = new FormData();
      f.set("id", String(debut.id));
      f.set("rang", String(rang));
      f.set("morceau", fichier.slice(rang * TAILLE_MORCEAU, (rang + 1) * TAILLE_MORCEAU));
      const r = await ajouterMorceauPieceJointe(f).catch(() => ({ ok: false as const, erreur: "Connexion interrompue pendant l'envoi du fichier." }));
      if (!r.ok) return maj(cle, { erreur: r.erreur });
      maj(cle, { progression: (rang + 1) / morceaux });
    }
  }

  function choisir(fichiers: FileList | null) {
    if (!fichiers?.length) return;
    const nouveaux = Array.from(fichiers);
    const poids = total + nouveaux.reduce((s, f) => s + f.size, 0);
    if (poids > TAILLE_MAX_PJ) {
      setErreur(
        `Impossible d'ajouter ${nouveaux.length > 1 ? "ces fichiers" : "ce fichier"} : les pièces jointes pèseraient ${formaterTaille(poids)}, ` +
          "or la limite est de 25 Mo par message. Retirez des fichiers ou envoyez-les dans plusieurs messages.",
      );
      return;
    }
    if (nouveaux.some((f) => f.size === 0)) {
      setErreur("Un fichier vide ne peut pas être joint.");
      return;
    }
    setErreur(null);
    for (const fichier of nouveaux) {
      const cle = prochaineCle.current++;
      setPieces((l) => [...l, { cle, nom: fichier.name, taille: fichier.size, id: null, progression: 0 }]);
      void televerser(cle, fichier);
    }
  }

  function retirer(p: Piece) {
    setPieces((l) => l.filter((x) => x.cle !== p.cle));
    if (p.id !== null) void retirerPieceJointe(p.id);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => champ.current?.click()}
          aria-describedby={idAide}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-bord px-3 text-sm hover:bg-surface-2"
        >
          <Paperclip size={16} aria-hidden="true" /> Joindre des fichiers
        </button>
        <span id={idAide} className="text-xs text-texte-2">
          {pieces.length ? `${formaterTaille(total)} sur 25 Mo` : "25 Mo au maximum par message"}
        </span>
        <input
          ref={champ}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            choisir(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {erreur && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" />
          {erreur}
        </p>
      )}
      {pieces.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {pieces.map((p) => {
            const prete = p.id !== null && p.progression >= 1 && !p.erreur;
            return (
              <li
                key={p.cle}
                className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border py-1 pr-1 pl-2.5 text-xs ${
                  p.erreur ? "border-erreur/60 text-erreur" : "border-bord-champ bg-surface-2/60"
                }`}
              >
                {prete ? (
                  <Paperclip size={13} aria-hidden="true" className="shrink-0 text-accent" />
                ) : !p.erreur ? (
                  <LoaderCircle size={13} aria-hidden="true" className="shrink-0 animate-spin text-accent" />
                ) : (
                  <AlertTriangle size={13} aria-hidden="true" className="shrink-0" />
                )}
                <span className="truncate">{p.nom}</span>
                <span className="shrink-0 text-texte-2">
                  · {p.erreur ? p.erreur : prete ? formaterTaille(p.taille) : `${Math.round(p.progression * 100)} %`}
                </span>
                {prete && <input type="hidden" name="pj" value={p.id ?? ""} />}
                <button
                  type="button"
                  onClick={() => retirer(p)}
                  aria-label={`Retirer la pièce jointe ${p.nom}`}
                  className="grid size-5 shrink-0 place-items-center rounded-full text-texte-2 hover:bg-fond hover:text-texte"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
