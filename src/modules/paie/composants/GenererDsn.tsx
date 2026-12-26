"use client";

import { useState, useTransition } from "react";
import { FileCode2, FlaskConical } from "lucide-react";
import { genererDsn } from "../donnees/actionsDsn";
import { enErreur, LIBELLES_TYPE, MENTION_DSN, TYPES_DECLARATION, type Controle, type TypeDeclaration } from "../donnees/dsn";
import type { EtatAction } from "../donnees/types";
import { BOUTON_PRINCIPAL, CarteVerre, Retour } from "./commun";
import { ListeControles } from "./ListeControles";

/** Choix du type, contrôles correspondants et génération. Les contrôles affichés sont refaits par le serveur. */
export function GenererDsn({ idPeriode, mois, dejaGenere, controles }: { idPeriode: number; mois: string; /** Une DSN a déjà été générée pour cette période. */ dejaGenere: boolean; controles: Record<TypeDeclaration, Controle[]> }) {
  /** Null tant que l'utilisateur n'a rien choisi : le type attendu est proposé. */
  const [choix, setChoix] = useState<TypeDeclaration | null>(null);
  const type = choix ?? (dejaGenere ? "ANNULE_REMPLACE" : "NORMALE");
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();
  const bloque = enErreur(controles[type]);

  const generer = () =>
    demarrer(async () => {
      const r = await genererDsn(idPeriode, type).catch((): EtatAction => ({
        ok: false,
        erreur: "Le serveur n'a pas répondu. Rechargez la page et vérifiez l'historique avant de recommencer.",
      }));
      setEtat(r);
      if (r?.ok) setChoix(null);
    });

  return (
    <CarteVerre className="relative overflow-hidden p-4 sm:p-5">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-(image:--degrade)" />
      <h2 className="font-titre text-xl font-semibold">DSN de {mois}</h2>
      <p className="mt-1 flex items-start gap-1.5 text-sm text-alerte">
        <FlaskConical size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        {MENTION_DSN}
      </p>

      <div data-tour="paie-dsn-generer" className="my-5 flex flex-wrap items-end justify-between gap-4">
        <fieldset disabled={enCours}>
          <legend className="mb-1 text-xs font-medium text-texte-2">Type de déclaration</legend>
          <div className="flex flex-wrap gap-2">
            {TYPES_DECLARATION.map((t) => (
              <label key={t} className={`flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-4 text-sm ${t === type ? "border-accent bg-surface-2" : "border-bord-champ hover:bg-surface-2"}`}>
                <input
                  type="radio"
                  name="type"
                  value={t}
                  checked={t === type}
                  onChange={() => {
                    setChoix(t);
                    setEtat(null);
                  }}
                  className="accent-(--accent)"
                />
                {LIBELLES_TYPE[t]}
              </label>
            ))}
          </div>
        </fieldset>
        <button type="button" disabled={enCours} onClick={generer} className={BOUTON_PRINCIPAL}>
          <FileCode2 size={16} aria-hidden="true" />
          {enCours ? "Génération…" : "Générer la DSN (ESSAI)"}
        </button>
      </div>
      <Retour etat={etat} />

      <div data-tour="paie-dsn-controles" className="mt-5">
        <h3 className="mb-2 text-sm font-semibold">Contrôles de cohérence</h3>
        {bloque && <p className="mb-3 text-sm text-texte-2">Un contrôle en erreur empêche la création du fichier. Une tentative serait inscrite à l&apos;historique au statut Erreur.</p>}
        <ListeControles controles={controles[type]} colonnes />
      </div>
    </CarteVerre>
  );
}
