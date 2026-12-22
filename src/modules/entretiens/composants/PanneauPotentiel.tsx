"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { X } from "lucide-react";
import { service } from "@/core/auth/identite";
import { definirPotentiel } from "../donnees/actions";
import { COMMENTAIRE_MAX, LIBELLES_NIVEAU, NIVEAUX, type EtatAction, type Niveau, type SalarieMatrice } from "../donnees/types";
import { BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, Retour } from "./commun";
import { ZONE } from "./Section";

/** Panneau latéral d'un salarié de la matrice : sa performance, puis son potentiel et le motif à enregistrer (RH_ADMIN). */
export function PanneauPotentiel({
  salarie: s,
  libelles,
  onFermer,
  onEnregistre,
}: {
  salarie: SalarieMatrice;
  libelles: Record<string, string>;
  onFermer: () => void;
  onEnregistre: (r: EtatAction) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [potentiel, setPotentiel] = useState<Niveau | null>(s.potentiel);
  const [motif, setMotif] = useState(s.motif);
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const fermer = () => {
    if (!enCours) onFermer();
  };
  const enregistrer = (e: React.FormEvent) => {
    e.preventDefault();
    if (potentiel === null) return setEtat({ ok: false, erreur: "Choisissez un potentiel." });
    demarrer(async () => {
      try {
        const r = await definirPotentiel(s.id, potentiel, motif);
        if (r?.ok) onEnregistre({ ...r, message: `Potentiel de ${s.nom} enregistré.` });
        else setEtat(r);
      } catch (err) {
        unstable_rethrow(err);
        setEtat({ ok: false, erreur: "L'enregistrement a échoué. Votre saisie est conservée à l'écran : réessayez." });
      }
    });
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="potentiel-titre"
      onCancel={(e) => {
        e.preventDefault();
        fermer();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) fermer();
      }}
      className="panneau fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md border-l border-bord bg-fond text-texte"
    >
      <form onSubmit={enregistrer} className="flex h-full flex-col gap-5 overflow-y-auto overscroll-contain p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="potentiel-titre" className="font-titre text-xl font-semibold break-words">{s.nom}</h2>
            <p className="text-sm text-texte-2">
              {s.poste} · {service(s.service).libelle}
            </p>
          </div>
          <button type="button" onClick={fermer} aria-label="Fermer" className="grid size-10 shrink-0 place-items-center rounded-xl text-texte-2 hover:bg-surface-2 hover:text-texte">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-xl border border-bord bg-surface p-4 text-sm">
          <p className="text-xs text-texte-2">Performance</p>
          {s.note === null || s.performance === null ? (
            <p>Aucune évaluation globale signée</p>
          ) : (
            <>
              <p className="font-titre text-xl font-semibold">
                {LIBELLES_NIVEAU[s.performance]} <span className="text-sm font-normal text-texte-2">· {s.note} / 5</span>
              </p>
              <p className="text-xs text-texte-2">{s.campagne}</p>
            </>
          )}
        </div>

        <fieldset disabled={enCours}>
          <legend className="mb-1.5 text-sm font-medium">Potentiel</legend>
          <div className="grid grid-cols-3 gap-2">
            {NIVEAUX.map((n) => (
              <label
                key={n}
                className={`relative flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
                  potentiel === n ? "degrade-action border-transparent text-white" : "border-bord-champ bg-fond hover:bg-surface-2"
                }`}
              >
                <input
                  type="radio"
                  name="potentiel"
                  value={n}
                  checked={potentiel === n}
                  onChange={() => setPotentiel(n)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
                {n}
                <span className="text-xs font-normal">{libelles[n] ?? LIBELLES_NIVEAU[n]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="potentiel-motif" className="mb-1.5 block text-sm font-medium">Motif</label>
          <textarea
            id="potentiel-motif"
            rows={5}
            disabled={enCours}
            maxLength={COMMENTAIRE_MAX}
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            className={ZONE}
          />
          {s.majLe && (
            <p className="mt-1 text-xs text-texte-2">
              Dernière modification le {s.majLe}
              {s.auteur && ` par ${s.auteur}`}
            </p>
          )}
        </div>

        <Retour etat={etat} />
        <div className="mt-auto flex justify-end gap-2">
          <button type="button" disabled={enCours} onClick={fermer} className={BOUTON_SECONDAIRE}>Annuler</button>
          <button type="submit" disabled={enCours || potentiel === null} className={BOUTON_PRINCIPAL}>
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
