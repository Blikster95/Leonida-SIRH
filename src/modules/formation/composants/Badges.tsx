import {
  Archive,
  Award,
  Ban,
  Building2,
  CheckCircle2,
  CircleDashed,
  CircleSlash,
  Clock,
  FilePen,
  Globe,
  Hammer,
  Laptop,
  MonitorPlay,
  PackageCheck,
  PauseCircle,
  PenLine,
  Send,
  Shuffle,
  Sparkles,
  Undo2,
  Users,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import {
  LIBELLES_ETAT_SESSION,
  LIBELLES_MODALITE,
  LIBELLES_STATUT_FORMATION,
  LIBELLES_STATUT_INSCRIPTION,
  LIBELLES_STATUT_PROPOSITION,
  type EtatSession,
  type Modalite,
  type StatutFormation,
  type StatutInscription,
  type StatutProposition,
} from "../donnees/types";
import { PASTILLE } from "./styles";

/** Pastille icône + libellé : le statut ne repose jamais sur la couleur seule (RGAA 3.1). */
export function Pastille({ icone: Icone, libelle, ton = "neutre", titre }: { icone: LucideIcon; libelle: string; ton?: "neutre" | "ok" | "attente" | "ko"; titre?: string }) {
  const couleur = { neutre: "text-texte-2", ok: "text-accent", attente: "text-alerte", ko: "text-erreur" }[ton];
  return (
    <span className={PASTILLE} title={titre}>
      <Icone size={14} aria-hidden="true" className={couleur} />
      <span>{libelle}</span>
    </span>
  );
}

const MODALITE: Record<Modalite, LucideIcon> = { PRESENTIEL: Users, DISTANCIEL: MonitorPlay, ELEARNING: Laptop, MIXTE: Shuffle };
export const IconeModalite = ({ m }: { m: Modalite }) => <Pastille icone={MODALITE[m]} libelle={LIBELLES_MODALITE[m]} />;

export const BadgeOrigine = ({ interne }: { interne: boolean }) => <Pastille icone={interne ? Building2 : Globe} libelle={interne ? "Interne" : "Externe"} />;
export const BadgeModuleInterne = () => <Pastille icone={Sparkles} libelle="Module interne" ton="ok" />;
export const BadgeCertifiante = ({ titre }: { titre?: string | null }) => <Pastille icone={Award} libelle="Certifiante" ton="ok" titre={titre ?? undefined} />;

const FORMATION: Record<StatutFormation, [LucideIcon, "neutre" | "ok" | "attente" | "ko"]> = {
  BROUILLON: [FilePen, "neutre"],
  PUBLIEE: [CheckCircle2, "ok"],
  SUSPENDUE: [PauseCircle, "attente"],
  ARCHIVEE: [Archive, "neutre"],
};
export const BadgeStatutFormation = ({ s }: { s: StatutFormation }) => <Pastille icone={FORMATION[s][0]} ton={FORMATION[s][1]} libelle={LIBELLES_STATUT_FORMATION[s]} />;

const SESSION: Record<EtatSession, [LucideIcon, "neutre" | "ok" | "attente" | "ko"]> = {
  OUVERTE: [CheckCircle2, "ok"],
  COMPLETE: [CircleSlash, "attente"],
  TERMINEE: [CircleDashed, "neutre"],
  ANNULEE: [Ban, "ko"],
};
export const BadgeEtatSession = ({ e }: { e: EtatSession }) => <Pastille icone={SESSION[e][0]} ton={SESSION[e][1]} libelle={LIBELLES_ETAT_SESSION[e]} />;

const INSCRIPTION: Record<StatutInscription, [LucideIcon, "neutre" | "ok" | "attente" | "ko"]> = {
  TRANSMISE: [Send, "attente"],
  VALIDEE_MANAGER: [CheckCircle2, "ok"],
  ACCEPTEE: [CheckCircle2, "ok"],
  REFUSEE: [XCircle, "ko"],
  ANNULEE: [Ban, "neutre"],
};
export const BadgeInscription = ({ s }: { s: StatutInscription }) => <Pastille icone={INSCRIPTION[s][0]} ton={INSCRIPTION[s][1]} libelle={LIBELLES_STATUT_INSCRIPTION[s]} />;

const PROPOSITION: Record<StatutProposition, [LucideIcon, "neutre" | "ok" | "attente" | "ko"]> = {
  BROUILLON: [PenLine, "neutre"],
  SOUMISE: [Send, "attente"],
  VALIDEE_MANAGER: [CheckCircle2, "attente"],
  EN_REALISATION: [Hammer, "attente"],
  CONTENU_LIVRE: [PackageCheck, "attente"],
  PUBLIEE: [Sparkles, "ok"],
  A_COMPLETER: [Undo2, "attente"],
  REFUSEE: [XCircle, "ko"],
  CONTENU_A_CORRIGER: [Undo2, "attente"],
  RETIREE: [Ban, "neutre"],
};
export const BadgeProposition = ({ s }: { s: StatutProposition }) => <Pastille icone={PROPOSITION[s][0]} ton={PROPOSITION[s][1]} libelle={LIBELLES_STATUT_PROPOSITION[s]} />;
export const BadgeRetard = () => <Pastille icone={Clock} ton="ko" libelle="En retard" />;
