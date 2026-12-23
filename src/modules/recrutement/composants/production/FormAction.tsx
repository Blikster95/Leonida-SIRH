"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { EtatAction } from "../../donnees/types";

/**
 * Formulaire relié à une action serveur, avec message de retour annoncé (role="status" / "alert").
 * Envoi sans la remise à zéro automatique de React 19, pour garder la saisie en cas d'erreur.
 */
export function FormAction({
  action,
  children,
  className = "",
  confirmer,
}: {
  action: (p: EtatAction, f: FormData) => Promise<EtatAction>;
  children: (enCours: boolean) => React.ReactNode;
  className?: string;
  /** Question de confirmation avant un envoi irréversible. */
  confirmer?: string;
}) {
  // Saisie pas encore enregistrée : la visite guidée ne quitte pas l'écran (`data-saisie-en-cours`).
  const [modifie, setModifie] = useState(false);
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(async (precedent, f) => {
    const r = await action(precedent, f);
    if (r && !r.ok) setModifie(true);
    return r;
  }, null);
  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (confirmer && !window.confirm(confirmer)) return;
    const f = new FormData(e.currentTarget);
    setModifie(false);
    startTransition(() => envoyer(f));
  };
  return (
    <form onSubmit={soumettre} onChange={() => setModifie(true)} data-saisie-en-cours={modifie || enCours ? "" : undefined} className={className}>
      {children(enCours)}
      {etat && (
        <p
          role={etat.ok ? "status" : "alert"}
          className={`mt-2 flex basis-full items-start gap-1.5 text-sm ${etat.ok ? "text-texte-2" : "text-erreur"}`}
        >
          {etat.ok ? <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0" /> : <AlertCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />}
          {etat.ok ? etat.message : etat.erreur}
        </p>
      )}
    </form>
  );
}

export const BOUTON = "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-bord-champ px-3 text-sm hover:bg-surface-2 disabled:opacity-60";
export const BOUTON_PRINCIPAL = "degrade-action inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium text-white disabled:opacity-60";
export const CHAMP = "h-10 rounded-xl border border-bord-champ bg-fond px-3 text-sm";
