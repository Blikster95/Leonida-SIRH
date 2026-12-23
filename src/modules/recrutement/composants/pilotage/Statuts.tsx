import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  CalendarCheck,
  CheckCircle2,
  CircleDashed,
  CircleDot,
  Clock,
  FileQuestion,
  FileText,
  Filter,
  Flame,
  Gavel,
  Handshake,
  Hourglass,
  Inbox,
  MessageSquareWarning,
  PauseCircle,
  PenLine,
  Search,
  Send,
  UserCheck,
  UsersRound,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { LIBELLES_STATUT_CANDIDATURE, LIBELLES_STATUT_OFFRE, type StatutCandidature, type StatutOffre } from "../../donnees/types";
import { LIBELLES_PRIORITE, LIBELLES_STATUT_DEMANDE, type Priorite, type StatutDemande } from "../../donnees/typesPilotage";
import { Etiquette } from "../BadgeStatut";

/*
 * Statuts du Lot 2 : toujours une icône ET un libellé (jamais la couleur seule, RGAA 3.1 / WCAG 1.4.1).
 */

type Ton = "neutre" | "alerte" | "succes" | "accent";

const DEMANDE: Record<StatutDemande, [LucideIcon, Ton]> = {
  BROUILLON: [PenLine, "neutre"],
  SOUMISE: [Send, "accent"],
  EN_ATTENTE_VALIDATION: [Hourglass, "accent"],
  ANALYSE_RH: [Search, "accent"],
  VALIDEE: [CheckCircle2, "succes"],
  REFUSEE: [XCircle, "alerte"],
  COMPLEMENT: [FileQuestion, "alerte"],
};

export function BadgeDemande({ statut }: { statut: StatutDemande }) {
  const [icone, ton] = DEMANDE[statut];
  return (
    <Etiquette icone={icone} ton={ton}>
      {LIBELLES_STATUT_DEMANDE[statut]}
    </Etiquette>
  );
}

const OFFRE: Record<StatutOffre, [LucideIcon, Ton]> = {
  BROUILLON: [PenLine, "neutre"],
  PUBLIEE: [CheckCircle2, "succes"],
  SUSPENDUE: [PauseCircle, "alerte"],
  CLOTUREE: [Archive, "neutre"],
};

export function BadgeOffre({ statut }: { statut: StatutOffre | null }) {
  if (!statut) return <Etiquette icone={CircleDashed}>Offre à créer</Etiquette>;
  const [icone, ton] = OFFRE[statut];
  return (
    <Etiquette icone={icone} ton={ton}>
      {LIBELLES_STATUT_OFFRE[statut]}
    </Etiquette>
  );
}

export const ICONES_ETAPE: Record<StatutCandidature, LucideIcon> = {
  RECUE: Inbox,
  PRESELECTION: Filter,
  ENTRETIEN_RH: UsersRound,
  ENTRETIEN_MANAGER: UserCheck,
  ENTRETIEN_COMPLEMENTAIRE: CalendarCheck,
  DECISION: Gavel,
  PROPOSITION: Handshake,
  FINALISEE: CheckCircle2,
  REFUSEE: XCircle,
};

export function BadgeEtape({ statut }: { statut: StatutCandidature }) {
  return (
    <Etiquette icone={ICONES_ETAPE[statut]} ton={statut === "FINALISEE" ? "succes" : statut === "REFUSEE" ? "alerte" : "accent"}>
      {LIBELLES_STATUT_CANDIDATURE[statut]}
    </Etiquette>
  );
}

const PRIORITE: Record<Priorite, [LucideIcon, Ton]> = {
  BASSE: [ArrowDown, "neutre"],
  NORMALE: [CircleDot, "neutre"],
  HAUTE: [ArrowUp, "accent"],
  URGENTE: [Flame, "alerte"],
};

export function BadgePriorite({ priorite }: { priorite: Priorite }) {
  const [icone, ton] = PRIORITE[priorite];
  return (
    <Etiquette icone={icone} ton={ton}>
      {`Urgence : ${LIBELLES_PRIORITE[priorite]}`}
    </Etiquette>
  );
}

/** Signalement de retard ou de blocage (seuil paramétrable). */
export function BadgeRetard({ jours, bloque = false }: { jours: number; bloque?: boolean }) {
  return (
    <Etiquette icone={bloque ? AlertTriangle : Clock} ton="alerte">
      {bloque ? `Bloqué : aucune action depuis ${jours} j` : `En retard : ${jours} j sans traitement`}
    </Etiquette>
  );
}

export function BadgeActionAttendue({ children }: { children: React.ReactNode }) {
  return (
    <Etiquette icone={MessageSquareWarning} ton="alerte">
      {children}
    </Etiquette>
  );
}

export function BadgeDoublon() {
  return (
    <Etiquette icone={AlertTriangle} ton="alerte">
      Doublon possible
    </Etiquette>
  );
}

export { FileText };

export const dateFr = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" }).format(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso)) : "—";
export const dateHeureFr = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(iso)) : "—";

/** Carte titre + contenu, cohérente avec le Lot 1. `repere` : attribut `data-tour` de la visite guidée. */
export function Carte({ titre, id, children, className = "", actions, repere }: { titre?: string; id?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode; repere?: string }) {
  return (
    <section aria-labelledby={titre ? id : undefined} data-tour={repere} className={`rounded-2xl border border-bord bg-surface p-5 ${className}`}>
      {titre && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 id={id} className="text-sm font-medium">
            {titre}
          </h3>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Info({ terme, large = false, children }: { terme: string; large?: boolean; children: React.ReactNode }) {
  return (
    <div className={large ? "sm:col-span-2" : ""}>
      <dt className="text-xs text-texte-2">{terme}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}

export function Vide({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-bord p-8 text-center text-sm text-texte-2">{children}</p>;
}
