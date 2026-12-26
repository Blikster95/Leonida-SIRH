import {
  Banknote,
  BookOpen,
  BookUser,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  CalendarX2,
  ChartColumn,
  ClipboardCheck,
  FileCheck2,
  FileSignature,
  FileUp,
  FolderOpen,
  GraduationCap,
  Handshake,
  IdCard,
  LifeBuoy,
  Mail,
  MessagesSquare,
  Network,
  ReceiptEuro,
  SlidersHorizontal,
  UserPlus,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/core/auth/session";
import { SERVICES_DIRECTION } from "@/core/navigation/menu";

/**
 * Catalogue des raccourcis de l'accueil. Confort d'affichage uniquement :
 * chaque page cible revérifie l'identité et le rôle côté serveur.
 * Un raccourci n'est proposé qu'aux rôles dont la page cible l'accepte
 * (ex. l'annuaire renvoie un collaborateur vers « Mon dossier » : il ne lui est pas proposé).
 */
export type Raccourci = { id: string; libelle: string; href: string; icone: LucideIcon; roles: Role[]; /** Services qui y accèdent aussi, quel que soit le rôle, comme dans `menu.ts`. */ services?: string[] };

export const MAX_RACCOURCIS = 6;

const TOUS: Role[] = ["COLLABORATEUR", "MANAGER", "RH_ADMIN"];

const CATALOGUE: Raccourci[] = [
  // Pour tous
  { id: "conge", libelle: "Poser un congé / TTV", href: "/gta", icone: CalendarPlus, roles: TOUS },
  { id: "mon-planning", libelle: "Mon planning", href: "/gta#planning", icone: CalendarDays, roles: TOUS },
  { id: "planning-collegues", libelle: "Planning de mes collègues", href: "/gta?planning=equipe#planning", icone: UsersRound, roles: ["COLLABORATEUR"] },
  { id: "mon-dossier", libelle: "Mon dossier", href: "/administration/mon-dossier", icone: UserRound, roles: TOUS },
  { id: "mes-documents", libelle: "Mes documents", href: "/administration/mon-dossier?onglet=documents", icone: FolderOpen, roles: TOUS },
  // L'organigramme s'ouvre par le bouton « Mon équipe » de « Mon dossier » (pas d'URL propre).
  { id: "organigramme", libelle: "Organigramme", href: "/administration/mon-dossier", icone: Network, roles: TOUS },
  { id: "coopter", libelle: "Coopter un talent", href: "/recrutement", icone: Handshake, roles: TOUS },
  { id: "tickets", libelle: "Mes tickets RH", href: "/mes-echanges/tickets", icone: LifeBuoy, roles: TOUS },
  { id: "echanges", libelle: "Mes échanges", href: "/mes-echanges", icone: Mail, roles: TOUS },
  { id: "infos-gta", libelle: "Infos utiles GTA", href: "/gta?onglet=infos", icone: BookOpen, roles: TOUS },
  { id: "bulletins-paie", libelle: "Mes bulletins de paie", href: "/paie?onglet=bulletins", icone: ReceiptEuro, roles: TOUS },
  { id: "formation", libelle: "Formation", href: "/formation", icone: GraduationCap, roles: TOUS },
  // Manager
  { id: "valider-gta", libelle: "Valider les demandes GTA", href: "/gta?onglet=expert", icone: ClipboardCheck, roles: ["MANAGER"] },
  { id: "planning-equipe", libelle: "Planning de mon équipe", href: "/gta?onglet=expert&vue=planning", icone: CalendarRange, roles: ["MANAGER", "RH_ADMIN"] },
  { id: "pilotage-recrutement", libelle: "Pilotage Recrutement", href: "/recrutement", icone: UserPlus, roles: ["MANAGER"] },
  { id: "annuaire", libelle: "Annuaire", href: "/administration/annuaire", icone: BookUser, roles: ["MANAGER", "RH_ADMIN"] },
  // RH / Admin, et service RH pour la Communication
  { id: "paie", libelle: "Gérer la paie", href: "/paie", icone: Banknote, roles: ["RH_ADMIN"] },
  { id: "communication", libelle: "Communication RH", href: "/communication/tickets", icone: MessagesSquare, roles: ["RH_ADMIN"], services: ["RH"] },
  { id: "documents-a-valider", libelle: "Documents salariés à valider", href: "/communication/documents", icone: FileCheck2, roles: ["RH_ADMIN"] },
  { id: "suivi-tickets", libelle: "Suivi des tickets RH", href: "/communication/tickets", icone: LifeBuoy, roles: ["RH_ADMIN"] },
  { id: "import-export", libelle: "Import / Export", href: "/vue-globale", icone: FileUp, roles: ["RH_ADMIN"] },
  { id: "tableau-bord-rh", libelle: "Tableau de bord RH", href: "/vue-globale?onglet=tableau", icone: ChartColumn, roles: ["RH_ADMIN"], services: ["RH", ...SERVICES_DIRECTION] },
  { id: "gta-attente", libelle: "Demandes GTA en attente", href: "/gta?onglet=expert", icone: ClipboardCheck, roles: ["RH_ADMIN"] },
  { id: "recrutement", libelle: "Recrutement", href: "/recrutement", icone: UserPlus, roles: ["RH_ADMIN"] },
  { id: "contrats", libelle: "Gérer un contrat", href: "/administration/contrats", icone: FileSignature, roles: ["RH_ADMIN"] },
  { id: "dossiers-personnels", libelle: "Dossiers personnels", href: "/administration/dossiers-personnels", icone: IdCard, roles: ["RH_ADMIN"] },
  { id: "evenements", libelle: "Événements salariés", href: "/administration/evenements", icone: CalendarX2, roles: ["RH_ADMIN"] },
  { id: "parametrage-gta", libelle: "Paramétrage GTA", href: "/gta?onglet=parametrage", icone: SlidersHorizontal, roles: ["RH_ADMIN"] },
];

/** Ordre d'affichage par défaut (le bandeau suit l'ordre de la sélection). */
const PAR_DEFAUT: Record<Role, string[]> = {
  COLLABORATEUR: ["conge", "tickets", "mes-documents", "mon-planning", "mon-dossier", "echanges"],
  MANAGER: ["valider-gta", "planning-equipe", "pilotage-recrutement", "echanges", "annuaire"],
  RH_ADMIN: ["documents-a-valider", "gta-attente", "recrutement", "suivi-tickets", "contrats", "annuaire"],
};

/** Raccourcis autorisés pour ce rôle et ce service, dans l'ordre du catalogue. */
export const cataloguePour = (role: Role, service: string) => CATALOGUE.filter((r) => r.roles.includes(role) || (r.services ?? []).includes(service));
export const raccourcisParDefaut = (role: Role) => PAR_DEFAUT[role];
