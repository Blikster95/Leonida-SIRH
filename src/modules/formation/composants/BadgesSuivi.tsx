import {
  AlertTriangle,
  Ban,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  CircleDashed,
  Clock,
  FilePen,
  Flag,
  GraduationCap,
  Hourglass,
  Loader,
  OctagonAlert,
  Send,
  ShieldAlert,
  Star,
  TrendingUp,
  Undo2,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { palier } from "../donnees/types";
import {
  LIBELLES_COUVERTURE,
  LIBELLES_JAUGE,
  LIBELLES_STATUT_BESOIN,
  LIBELLES_STATUT_NOTE,
  LIBELLES_STATUT_REALISATION,
  PRIORITES,
  type EtatCouverture,
  type EtatJauge,
  type Priorite,
  type StatutBesoin,
  type StatutNote,
  type StatutRealisation,
} from "../donnees/typesSuivi";
import { Pastille } from "./Badges";

type Ton = "neutre" | "ok" | "attente" | "ko";

const BESOIN: Record<StatutBesoin, [LucideIcon, Ton]> = {
  BROUILLON: [FilePen, "neutre"],
  SOUMIS: [Send, "attente"],
  VALIDE_MANAGER: [CheckCircle2, "attente"],
  ACCEPTE: [CheckCircle2, "ok"],
  A_COMPLETER: [Undo2, "attente"],
  REFUSE: [XCircle, "ko"],
  ANNULE: [Ban, "neutre"],
};
export const BadgeStatutBesoin = ({ s }: { s: StatutBesoin }) => <Pastille icone={BESOIN[s][0]} ton={BESOIN[s][1]} libelle={LIBELLES_STATUT_BESOIN[s]} />;

const REALISATION: Record<StatutRealisation, [LucideIcon, Ton]> = {
  A_PLANIFIER: [CalendarClock, "attente"],
  PLANIFIE: [CalendarCheck, "ok"],
  EN_COURS: [Loader, "ok"],
  TERMINE: [GraduationCap, "ok"],
  ANNULE: [Ban, "ko"],
  REPORTE: [Clock, "attente"],
};
export const BadgeStatutRealisation = ({ s, attente }: { s: StatutRealisation; attente?: boolean }) =>
  attente ? <Pastille icone={Hourglass} ton="attente" libelle="Liste d’attente" /> : <Pastille icone={REALISATION[s][0]} ton={REALISATION[s][1]} libelle={LIBELLES_STATUT_REALISATION[s]} />;

const PRIORITE: Record<Priorite, [LucideIcon, Ton]> = { FAIBLE: [CircleDashed, "neutre"], NORMALE: [Flag, "neutre"], HAUTE: [Flag, "attente"], CRITIQUE: [OctagonAlert, "ko"] };
export const BadgePriorite = ({ p }: { p: Priorite }) => <Pastille icone={PRIORITE[p][0]} ton={PRIORITE[p][1]} libelle={PRIORITES[p]} />;

const JAUGE: Record<EtatJauge, [LucideIcon, Ton]> = { NORMAL: [CheckCircle2, "ok"], ATTENTION: [AlertTriangle, "attente"], DEPASSE: [OctagonAlert, "ko"] };
export const BadgeJauge = ({ e }: { e: EtatJauge }) => <Pastille icone={JAUGE[e][0]} ton={JAUGE[e][1]} libelle={LIBELLES_JAUGE[e]} />;

const COUVERTURE: Record<EtatCouverture, [LucideIcon, Ton]> = { NORMAL: [CheckCircle2, "ok"], VIGILANCE: [AlertTriangle, "attente"], DEPENDANCE: [ShieldAlert, "ko"] };
export const BadgeCouverture = ({ e }: { e: EtatCouverture }) => <Pastille icone={COUVERTURE[e][0]} ton={COUVERTURE[e][1]} libelle={LIBELLES_COUVERTURE[e]} />;

const NOTE: Record<StatutNote, [LucideIcon, Ton]> = {
  EN_ATTENTE_MANAGER: [Hourglass, "attente"],
  EN_ATTENTE_RH: [Hourglass, "attente"],
  VALIDEE: [CheckCircle2, "ok"],
  REFUSEE: [XCircle, "ko"],
  A_COMPLETER: [Undo2, "attente"],
  ANNULEE: [Ban, "neutre"],
};
export const BadgeStatutNote = ({ s }: { s: StatutNote }) => <Pastille icone={NOTE[s][0]} ton={NOTE[s][1]} libelle={LIBELLES_STATUT_NOTE[s]} />;

/** Palier de l'échelle 1-10 (Junior, Confirmé, Senior, Expert) : icône + libellé + valeur. */
const ICONE_PALIER: Record<string, LucideIcon> = { Junior: CircleDashed, Confirmé: CheckCircle2, Senior: TrendingUp, Expert: Star };
export const BadgePalier = ({ n }: { n: number }) => {
  const p = palier(n);
  return <Pastille icone={ICONE_PALIER[p] ?? CircleDashed} ton={n >= 9 ? "ok" : "neutre"} libelle={`${n}/10 · ${p}`} />;
};
