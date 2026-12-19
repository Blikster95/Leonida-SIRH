import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import type { ReactNode } from "react";
import { ArrowRight, type LucideIcon } from "lucide-react";
import type { EtatJour, Statut } from "./tableauBord";

/** Éléments visuels du tableau de bord : carte en verre dépoli, KPI, badges. */

const FORMAT = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
export const nombreFr = (n: number | null) => (n === null ? "—" : FORMAT.format(n));

const DATE_COURTE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });
const JOUR_COURT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
export const dateCourte = (iso: string) => DATE_COURTE.format(new Date(iso));
/** "2026-12-15" (date SQL) → "15 déc." */
export const jourCourt = (jour: string) => JOUR_COURT.format(new Date(`${jour}T00:00:00Z`));

export function Carte({
  titre,
  icone: Icone,
  lien,
  libelleLien = "Voir",
  children,
  className = "",
}: {
  titre: string;
  icone: LucideIcon;
  lien?: string;
  libelleLien?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex flex-col rounded-2xl border border-bord bg-surface/70 p-5 backdrop-blur-md ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-titre text-base font-semibold">
          <span className="degrade-action grid size-8 place-items-center rounded-lg text-white">
            <Icone size={16} aria-hidden="true" />
          </span>
          {titre}
        </h3>
        {lien && (
          <Link href={lien} className="inline-flex shrink-0 items-center gap-1 text-xs text-accent hover:underline">
            {libelleLien}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="flex flex-1 flex-col">{children}</div>
    </section>
  );
}

/** Compteur ; cliquable si `href` est fourni. */
export function Kpi({
  valeur,
  libelle,
  unite,
  href,
  accent = false,
}: {
  valeur: string | number;
  libelle: string;
  unite?: string;
  href?: string;
  accent?: boolean;
}) {
  const contenu = (
    <>
      <span className="text-xs text-texte-2">{libelle}</span>
      <span className="mt-1 flex items-baseline gap-1">
        <span className={`font-titre text-2xl font-semibold ${accent ? "text-alerte" : ""}`}>{valeur}</span>
        {unite && <span className="text-xs text-texte-2">{unite}</span>}
      </span>
    </>
  );
  const classes = "flex flex-col rounded-xl p-3";
  return href ? (
    <Link href={href} className={`carte-module ${classes}`}>
      {contenu}
    </Link>
  ) : (
    <div className={`border border-bord bg-surface-2/60 ${classes}`}>{contenu}</div>
  );
}

const STATUTS: Record<Statut, { libelle: string; classes: string }> = {
  EN_ATTENTE: { libelle: "En attente", classes: "border-alerte text-alerte" },
  VALIDEE: { libelle: "Validée", classes: "border-accent text-accent" },
  REFUSEE: { libelle: "Refusée", classes: "border-erreur text-erreur" },
  ANNULEE: { libelle: "Annulée", classes: "border-bord-champ text-texte-2" },
  CLOTURE: { libelle: "Clôturé", classes: "border-bord-champ text-texte-2" },
};

export function BadgeStatut({ statut }: { statut: Statut }) {
  const s = STATUTS[statut];
  return <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${s.classes}`}>{s.libelle}</span>;
}

/** État du jour d'un collègue : libellé neutre uniquement (RGPD). */
export function BadgeEtat({ etat }: { etat: EtatJour }) {
  if (etat === "TELETRAVAIL")
    return <span className="shrink-0 rounded-full border border-accent px-2 py-0.5 text-xs font-medium text-accent">Télétravail</span>;
  if (etat === "ABSENT")
    return <span className="shrink-0 rounded-full border border-alerte px-2 py-0.5 text-xs font-medium text-alerte">Absent</span>;
  return <span className="shrink-0 rounded-full border border-bord-champ px-2 py-0.5 text-xs text-texte-2">Présent</span>;
}

export function Vide({ children }: { children: ReactNode }) {
  return <p className="my-auto py-4 text-center text-sm text-texte-2">{children}</p>;
}
