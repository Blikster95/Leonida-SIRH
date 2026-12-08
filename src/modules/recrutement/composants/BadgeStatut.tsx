import { CheckCircle2, CircleDot, Inbox, Search, XCircle, type LucideIcon } from "lucide-react";
import { LIBELLES_STATUT, type StatutCooptation } from "../donnees/types";

/** Chaque statut a une icône ET un libellé (jamais la couleur seule, RGAA 3.1). */
const ICONES: Record<StatutCooptation, LucideIcon> = {
  RECUE: Inbox,
  ETUDIEE: Search,
  RETENUE: CheckCircle2,
  NON_RETENUE: XCircle,
};

const TONS: Record<StatutCooptation, string> = {
  RECUE: "border-bord-champ text-texte",
  ETUDIEE: "border-accent/60 text-accent",
  RETENUE: "border-[#2EC48F]/70 text-[#7be0b9] [[data-theme=clair]_&]:text-[#146c4c]",
  NON_RETENUE: "border-erreur/60 text-erreur",
};

export function BadgeStatut({ statut, definition }: { statut: StatutCooptation; definition?: string }) {
  const Icone = ICONES[statut];
  return (
    <span
      title={definition}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONS[statut]}`}
    >
      <Icone size={14} aria-hidden="true" />
      {LIBELLES_STATUT[statut]}
    </span>
  );
}

/** Étiquette générique avec icône facultative (statut d'offre, doublon, recrutement abouti…). */
export function Etiquette({ icone: Icone = CircleDot, children, ton = "neutre" }: { icone?: LucideIcon; children: React.ReactNode; ton?: "neutre" | "alerte" | "succes" | "accent" }) {
  const classes = {
    neutre: "border-bord text-texte-2",
    alerte: "border-alerte/70 text-alerte",
    succes: "border-[#2EC48F]/70 text-[#7be0b9] [[data-theme=clair]_&]:text-[#146c4c]",
    accent: "border-accent/60 text-accent",
  }[ton];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${classes}`}>
      <Icone size={14} aria-hidden="true" />
      {children}
    </span>
  );
}
