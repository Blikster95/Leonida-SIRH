"use client";

import { useId, useRef, useState } from "react";
import { Download, FileImage, FileSpreadsheet, FileText, Paperclip, Trash2, Upload } from "lucide-react";
import { ajouterPiecesJointes, supprimerPieceJointe, telechargerPieceJointe } from "../../donnees/actionsPiecesJointes";
import { EXTENSIONS_PIECE_JOINTE, LIBELLES_DOCUMENT, TYPES_DOCUMENT, type FormatPieceJointe, type PieceJointe, type TypeDocument } from "../../donnees/typesPilotage";
import { FormAction } from "../production/FormAction";
import { BOUTON, CHAMP } from "../production/styles";

type Objet = "DEMANDE" | "OFFRE" | "CANDIDATURE";
export type PieceAffichee = PieceJointe & { categorie?: TypeDocument; supprimable: boolean };

const taille = (o: number) => (o < 1024 ? `${o} o` : `${Math.round(o / 1024)} Ko`);
const date = (iso: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" }).format(new Date(iso));
function IconeFichier({ type }: { type: string }) {
  const props = { size: 18, "aria-hidden": true, className: "shrink-0 text-texte-2" } as const;
  if (type.startsWith("image/")) return <FileImage {...props} />;
  if (type.includes("spreadsheet")) return <FileSpreadsheet {...props} />;
  return <FileText {...props} />;
}

/**
 * Pièces jointes d'une demande, d'une offre ou d'une candidature (recette Lot 2, évolution A) : liste,
 * téléchargement, suppression (si autorisée) et ajout de un ou plusieurs fichiers. Le serveur revérifie
 * format réel, taille, nombre et droits ; les contrôles ici évitent seulement un envoi inutile.
 */
export function PiecesJointes({
  objet,
  id,
  pieces,
  peutAjouter,
  formats,
  tailleMaxKo,
  titre = "Pièces jointes",
  aide,
}: {
  objet: Objet;
  id: number;
  pieces: PieceAffichee[];
  peutAjouter: boolean;
  formats: FormatPieceJointe[];
  tailleMaxKo: number;
  titre?: string;
  aide?: string;
}) {
  const uid = useId();
  return (
    <section aria-labelledby={`${uid}-titre`} className="rounded-2xl border border-bord bg-surface p-5">
      <h3 id={`${uid}-titre`} className="mb-1 flex items-center gap-2 text-sm font-medium">
        <Paperclip size={16} aria-hidden="true" />
        {titre} ({pieces.length})
      </h3>
      {aide && <p className="mb-3 text-xs text-texte-2">{aide}</p>}
      {pieces.length === 0 ? (
        <p className="text-sm text-texte-2">Aucune pièce jointe.</p>
      ) : (
        <ul className="space-y-2">
          {pieces.map((p) => (
            <LignePiece key={p.id} objet={objet} piece={p} />
          ))}
        </ul>
      )}
      {peutAjouter && <AjoutPieces objet={objet} id={id} formats={formats} tailleMaxKo={tailleMaxKo} />}
    </section>
  );
}

function LignePiece({ objet, piece: p }: { objet: Objet; piece: PieceAffichee }) {
  const [erreur, setErreur] = useState("");
  const telecharger = async () => {
    setErreur("");
    const r = await telechargerPieceJointe(objet, p.id);
    if (!r.ok) return setErreur(r.erreur);
    const octets = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([octets], { type: r.type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = r.nom;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-bord p-3">
      <IconeFichier type={p.type} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium" title={p.nom}>
          {p.categorie ? `${LIBELLES_DOCUMENT[p.categorie]} · ` : ""}
          {p.nom}
        </span>
        <span className="block text-xs text-texte-2">
          {taille(p.taille)} · ajouté le {date(p.ajouteLe)}
          {p.auteur ? ` par ${p.auteur}` : ""}
        </span>
        {erreur && (
          <span role="alert" className="block text-xs text-erreur">
            {erreur}
          </span>
        )}
      </span>
      <button type="button" onClick={telecharger} className={BOUTON}>
        <Download size={16} aria-hidden="true" />
        Télécharger<span className="sr-only"> {p.nom}</span>
      </button>
      {p.supprimable && (
        <FormAction action={supprimerPieceJointe} confirmer={`Supprimer « ${p.nom} » ?`}>
          {(enCours) => (
            <>
              <input type="hidden" name="objet" value={objet} />
              <input type="hidden" name="idPiece" value={p.id} />
              <button type="submit" disabled={enCours} className={`${BOUTON} text-erreur`}>
                <Trash2 size={16} aria-hidden="true" />
                Supprimer<span className="sr-only"> {p.nom}</span>
              </button>
            </>
          )}
        </FormAction>
      )}
    </li>
  );
}

function AjoutPieces({ objet, id, formats, tailleMaxKo }: { objet: Objet; id: number; formats: FormatPieceJointe[]; tailleMaxKo: number }) {
  const uid = useId();
  const champ = useRef<HTMLInputElement>(null);
  const [alerte, setAlerte] = useState("");
  const accept = formats.map((f) => EXTENSIONS_PIECE_JOINTE[f]).join(",");
  const verifier = () => {
    const fichiers = [...(champ.current?.files ?? [])];
    const total = fichiers.reduce((n, f) => n + f.size, 0);
    setAlerte(total > tailleMaxKo * 1024 ? `Envoi limité à ${tailleMaxKo} Ko au total : ajoutez vos fichiers en plusieurs fois.` : "");
  };
  return (
    <FormAction action={ajouterPiecesJointes} className="mt-4 flex flex-wrap items-end gap-3 border-t border-bord pt-4">
      {(enCours) => (
        <>
          <input type="hidden" name="objet" value={objet} />
          <input type="hidden" name="id" value={id} />
          {objet === "CANDIDATURE" && (
            <div>
              <label htmlFor={`${uid}-type`} className="mb-1 block text-xs text-texte-2">
                Type
              </label>
              <select id={`${uid}-type`} name="type" defaultValue="AUTRE" className={CHAMP}>
                {TYPES_DOCUMENT.map((t) => (
                  <option key={t} value={t}>
                    {LIBELLES_DOCUMENT[t]}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="min-w-0 flex-1">
            <label htmlFor={`${uid}-fichiers`} className="mb-1 block text-xs text-texte-2">
              Ajouter un ou plusieurs fichiers ({formats.join(", ")} ; {tailleMaxKo} Ko au total par envoi)
            </label>
            <input
              ref={champ}
              id={`${uid}-fichiers`}
              name="pieces"
              type="file"
              multiple
              required
              accept={accept}
              onChange={verifier}
              aria-describedby={alerte ? `${uid}-alerte` : undefined}
              className="w-full text-sm file:mr-3 file:h-10 file:rounded-xl file:border file:border-bord-champ file:bg-surface-2 file:px-3 file:text-sm file:text-texte"
            />
            {alerte && (
              <p id={`${uid}-alerte`} role="alert" className="mt-1 text-xs text-erreur">
                {alerte}
              </p>
            )}
          </div>
          <button type="submit" disabled={enCours || !!alerte} className={BOUTON}>
            <Upload size={16} aria-hidden="true" />
            Joindre
          </button>
        </>
      )}
    </FormAction>
  );
}
