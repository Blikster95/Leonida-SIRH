"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { EtatAction } from "../donnees/types";

/**
 * Formulaire relié à une action serveur, avec message de retour annoncé (role="status" / "alert") et erreurs par
 * champ. Envoi sans la remise à zéro automatique de React 19, pour garder la saisie en cas d'erreur.
 */
export function FormAction({
  action,
  children,
  className = "",
  confirmer,
  id,
}: {
  action: (p: EtatAction, f: FormData) => Promise<EtatAction>;
  children: (enCours: boolean, erreurs: Record<string, string>) => React.ReactNode;
  className?: string;
  /** Question de confirmation avant un envoi irréversible. */
  confirmer?: string;
  /** Identifiant du formulaire (champs rattachés ailleurs via l’attribut `form`). */
  id?: string;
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
    const bouton = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (bouton?.name) f.set(bouton.name, bouton.value);
    setModifie(false);
    startTransition(() => envoyer(f));
  };
  const erreurs = etat && !etat.ok ? (etat.erreursChamps ?? {}) : {};
  return (
    <form id={id} onSubmit={soumettre} onChange={() => setModifie(true)} data-saisie-en-cours={modifie || enCours ? "" : undefined} className={className} noValidate>
      {children(enCours, erreurs)}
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

/** Message d'erreur d'un champ, placé dans son libellé : il fait partie du nom accessible du champ. */
export function ErreurChamp({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <span id={id} className="mt-1 flex items-start gap-1 text-xs font-normal text-erreur">
      <AlertCircle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
      {message}
    </span>
  );
}
