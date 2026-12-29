"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Download, Eye, FileText, LoaderCircle, Upload } from "lucide-react";
import { erreurFichierModele, TYPES_MODELES, type TypeModele } from "../donnees/modeles/variables";
import type { EtatAction } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";
import { Retour } from "./commun";

const BOUTON = "inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-bord px-3 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50";

/** Un modèle Word : télécharger, voir l'aperçu PDF, remplacer. Le serveur contrôle le fichier et refuse ce que le PDF ne saurait reproduire. */
export function CarteModele({ type, nomFichier, origine, remplacable }: { type: TypeModele; nomFichier: string; origine: string; remplacable: boolean }) {
  const router = useRouter();
  const champ = useRef<HTMLInputElement>(null);
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, setEnCours] = useState(false);
  const { libelle } = TYPES_MODELES[type];
  const adresse = `/api/parametrage/modeles?type=${type}`;

  const envoyer = async (fichier: File) => {
    const erreur = erreurFichierModele(fichier);
    if (erreur) return setEtat({ ok: false, erreur });
    setEtat(null);
    setEnCours(true);
    const corps = new FormData();
    corps.set("type", type);
    corps.set("fichier", fichier);
    try {
      const r = (await (await fetch("/api/parametrage/modeles", { method: "POST", body: corps })).json()) as EtatAction;
      setEtat(r);
      if (r?.ok) router.refresh();
    } catch {
      setEtat({ ok: false, erreur: "Le serveur n'a pas répondu. Réessayez." });
    } finally {
      setEnCours(false);
    }
  };

  return (
    <li className="flex">
      <CarteVerre className="flex w-full flex-col gap-3 p-5">
        <div className="flex items-start gap-3">
          <FileText size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
          <div className="min-w-0">
            <h3 className="font-medium">{libelle}</h3>
            <p className="text-xs break-all text-texte-2">{nomFichier}</p>
            <p className="text-xs text-texte-2">{origine}</p>
          </div>
        </div>
        <div className="mt-auto flex flex-wrap gap-2">
          <a href={adresse} download className={BOUTON} aria-label={`Télécharger le modèle Word : ${libelle}`}>
            <Download size={15} aria-hidden="true" /> Télécharger (.docx)
          </a>
          <a href={`${adresse}&apercu=1`} target="_blank" rel="noopener" className={BOUTON} aria-label={`Aperçu PDF avec des valeurs d'exemple : ${libelle}`}>
            <Eye size={15} aria-hidden="true" /> Aperçu PDF
          </a>
          <button type="button" className={BOUTON} disabled={!remplacable || enCours} onClick={() => champ.current?.click()} aria-label={`Importer un fichier Word pour remplacer le modèle : ${libelle}`}>
            {enCours ? <LoaderCircle size={15} className="animate-spin" aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />} Remplacer (.docx)
          </button>
          <input
            ref={champ}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            aria-label={`Fichier Word : ${libelle}`}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void envoyer(f);
            }}
          />
        </div>
        <div className="whitespace-pre-line">
          <Retour etat={etat} />
        </div>
      </CarteVerre>
    </li>
  );
}
