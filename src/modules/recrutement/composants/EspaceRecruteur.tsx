import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import {
  BarChart3,
  Briefcase,
  ClipboardList,
  FileText,
  Gift,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { lireIndicateurs, lireMesCooptations } from "../donnees/cooptations";
import type { AccesRecrutement } from "../donnees/droits";
import { lienProduction, lienSalarie, type ParamsRecrutement } from "../donnees/liens";
import type { Parametres } from "../donnees/types";
import { Onglets } from "./EnTete";
import { Recherche } from "./pilotage/Recherche";
import { EcranProduction } from "./production/EcranProduction";
import { EcranSalarie } from "./salarie/EcranSalarie";

type Section = "cooptation" | "pilotage";
type Vue = { section: Section; sous: string | null; ecran: "production" | "salarie" };

const ONGLETS_PILOTAGE = ["demandes", "offres", "candidatures", "tableau"];

/**
 * Traduit l'adresse (inchangée, donc liens, favoris et notifications restent valables) en onglet principal,
 * sous-onglet et écran à rendre. Sans paramètre : « Pilotage recrutement › Vue d'ensemble ».
 */
export function lireVue(p: ParamsRecrutement, acces: AccesRecrutement): Vue {
  if (p.vue === "production") {
    if (p.onglet === "cooptations" || (!p.onglet && p.cooptation)) return { section: "cooptation", sous: "recues", ecran: "production" };
    if (ONGLETS_PILOTAGE.includes(p.onglet ?? "")) return { section: "pilotage", sous: p.onglet!, ecran: "production" };
    return { section: "pilotage", sous: "accueil", ecran: "production" };
  }
  if (p.onglet === "mes-cooptations") return { section: "cooptation", sous: "mes", ecran: "salarie" };
  if (p.onglet === "suivi-equipe" && acces.managerPoste) return { section: "cooptation", sous: "suivi", ecran: "salarie" };
  if (p.onglet === "offres" || p.offre) return { section: "cooptation", sous: "offres", ecran: "salarie" };
  // Formulaire « Besoin » (création ou suite d'une demande) : rattaché à Pilotage › Demandes.
  if (p.onglet === "besoin") return { section: "pilotage", sous: "demandes", ecran: "salarie" };
  if (p.onglet === "mon-equipe" && acces.manager) return { section: "pilotage", sous: "mon-equipe", ecran: "salarie" };
  return { section: "pilotage", sous: "accueil", ecran: "production" };
}

/**
 * Espace unique de l'équipe recrutement (matricules de `recrutement_equipe`), recette Lot 2, évolution C :
 * deux onglets principaux, chacun avec quelques sous-onglets, sans bascule d'écran.
 *   1. Cooptation : cooptations reçues, offres à coopter, mes cooptations (et suivi d'équipe si manager de poste).
 *   2. Pilotage recrutement : vue d'ensemble (urgences, retards, KPI, actions rapides), demandes, offres,
 *      candidatures, indicateurs (et « Mon équipe » si l'utilisateur est aussi manager).
 */
export async function EspaceRecruteur({ acces, params, parametres }: { acces: AccesRecrutement; params: ParamsRecrutement; parametres: Parametres }) {
  const vue = lireVue(params, acces);
  const [indicateurs, mes] = await Promise.all([lireIndicateurs(acces.idPortefeuille), lireMesCooptations(acces.utilisateur.id)]);
  const mesEnCours = mes.filter((c) => !c.archivee).length;

  const sousOnglets =
    vue.section === "cooptation"
      ? [
          { cle: "recues", href: lienProduction(), libelle: "Cooptations reçues", icone: Inbox, compteur: indicateurs.aTraiter },
          { cle: "offres", href: lienSalarie(), libelle: "Offres à coopter", icone: Megaphone },
          { cle: "mes", href: lienSalarie({ onglet: "mes-cooptations" }), libelle: `Mes cooptations (${mesEnCours})`, icone: ListChecks },
          ...(acces.managerPoste ? [{ cle: "suivi", href: lienSalarie({ onglet: "suivi-equipe" }), libelle: "Suivi de mon équipe", icone: UsersRound }] : []),
        ]
      : [
          { cle: "accueil", href: lienProduction({ onglet: "accueil" }), libelle: "Vue d’ensemble", icone: LayoutDashboard },
          { cle: "demandes", href: lienProduction({ onglet: "demandes" }), libelle: "Demandes", icone: ClipboardList },
          { cle: "offres", href: lienProduction({ onglet: "offres" }), libelle: "Offres", icone: Briefcase },
          { cle: "candidatures", href: lienProduction({ onglet: "candidatures" }), libelle: "Candidatures", icone: FileText },
          { cle: "tableau", href: lienProduction({ onglet: "tableau" }), libelle: "Indicateurs", icone: BarChart3 },
          ...(acces.manager ? [{ cle: "mon-equipe", href: lienSalarie({ onglet: "mon-equipe" }), libelle: "Mon équipe", icone: UsersRound }] : []),
        ];

  return (
    <>
      <nav aria-label="Espaces du recrutement" className="mb-4 grid gap-2 sm:grid-cols-2 lg:max-w-2xl">
        <OngletPrincipal
          href={lienProduction()}
          actif={vue.section === "cooptation"}
          icone={Gift}
          libelle="Cooptation"
          detail="Recommandations des salariés"
          compteur={indicateurs.aTraiter}
        />
        <OngletPrincipal href={lienProduction({ onglet: "accueil" })} actif={vue.section === "pilotage"} icone={LayoutDashboard} libelle="Pilotage recrutement" detail="Demandes, offres, candidatures" />
      </nav>

      {vue.section === "pilotage" && (
        <Recherche acces={acces} q={params.q} cache={vue.ecran === "production" ? { vue: "production", onglet: params.onglet } : { onglet: params.onglet }} />
      )}

      <Onglets
        label={vue.section === "cooptation" ? "Cooptation" : "Pilotage recrutement"}
        onglets={sousOnglets.map(({ cle, ...o }) => ({ ...o, actif: vue.sous === cle }))}
      />
      <div className="pt-6">
        {vue.ecran === "production" ? (
          <EcranProduction acces={acces} params={params} parametres={parametres} integre />
        ) : (
          <EcranSalarie acces={acces} params={params} parametres={parametres} integre />
        )}
      </div>
    </>
  );
}

function OngletPrincipal({
  href,
  actif,
  icone: Icone,
  libelle,
  detail,
  compteur,
}: {
  href: string;
  actif: boolean;
  icone: LucideIcon;
  libelle: string;
  detail: string;
  compteur?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={`flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-3 ${
        actif ? "border-transparent degrade-action text-white" : "border-bord bg-surface text-texte hover:bg-surface-2"
      }`}
    >
      <Icone size={20} aria-hidden="true" className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{libelle}</span>
        <span className={`block text-xs ${actif ? "text-white/85" : "text-texte-2"}`}>{detail}</span>
      </span>
      {compteur !== undefined && compteur > 0 && (
        <span className={`rounded-full px-2 text-xs ${actif ? "bg-white/20 text-white" : "bg-surface-2 text-texte"}`}>
          {compteur}
          <span className="sr-only"> cooptation(s) à traiter</span>
        </span>
      )}
    </Link>
  );
}
