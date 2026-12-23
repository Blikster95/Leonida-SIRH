import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { MENTION_PEDAGOGIQUE, type EtatAction } from "../donnees/types";

/** Éléments communs aux écrans du module Paie (serveur et navigateur). */

export const CHAMP = "h-10 rounded-lg border border-bord-champ bg-fond px-3 text-sm text-texte";
export const BOUTON_PRINCIPAL =
  "degrade-action inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";
export const BOUTON =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-bord-champ px-4 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50";

/** Carte « verre dépoli » de la charte : surface translucide floutée, contour fin. `tour` : repère de la visite guidée. */
export function CarteVerre({ className = "", tour, children }: { className?: string; tour?: string; children: React.ReactNode }) {
  return <div data-tour={tour} className={`rounded-2xl border border-bord bg-surface/70 shadow-[0_8px_32px_rgb(5_8_22/0.25)] backdrop-blur-md ${className}`}>{children}</div>;
}

export function MentionPedagogique() {
  return (
    <p role="note" className="flex items-start gap-2 rounded-xl border border-alerte/40 bg-alerte/10 px-3 py-2 text-sm">
      <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-alerte" />
      <span>{MENTION_PEDAGOGIQUE}</span>
    </p>
  );
}

/** Message de retour d'une action, annoncé aux lecteurs d'écran. */
export function Retour({ etat }: { etat: EtatAction }) {
  if (!etat) return null;
  const Icone = etat.ok ? CheckCircle2 : AlertTriangle;
  return (
    <p role={etat.ok ? "status" : "alert"} className={`flex items-start gap-1.5 text-sm ${etat.ok ? "text-texte" : "text-erreur"}`}>
      <Icone size={16} aria-hidden="true" className={`mt-0.5 shrink-0 ${etat.ok ? "text-accent" : ""}`} />
      {etat.ok ? etat.message : etat.erreur}
    </p>
  );
}
