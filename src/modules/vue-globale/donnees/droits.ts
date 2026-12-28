import { redirect } from "next/navigation";
import { estManagerEquipe } from "@/core/auth/equipe";
import { accesIndicateursRh } from "@/core/auth/indicateurs";
import { utilisateurCourant, type Utilisateur } from "@/core/auth/session";

/** Salariés couverts par un onglet : toute l'entreprise (`equipe` null), ou les subordonnés directs de ce manager, toujours le compte connecté. */
export type Perimetre = { equipe: number | null };

export type AccesVueGlobale = {
  utilisateur: Utilisateur;
  /** Service RH et RH_ADMIN : tous les onglets, dont l'import et l'export (salaires, IBAN, NIR), jamais ouverts aux autres. */
  complet: boolean;
  /** RH : toute l'entreprise ; manager d'une équipe, directeur compris : son équipe directe ; null : onglet fermé. */
  recapitulatif: Perimetre | null;
  /** RH et directeurs : toute l'entreprise ; manager d'une équipe : son équipe directe, avec des indicateurs restreints ; null : onglet fermé. */
  tableau: Perimetre | null;
};

const ENTREPRISE: Perimetre = { equipe: null };

/** Droits du compte effectif, relus en base ; null sans session ou sans aucun onglet. À appeler par chaque lecture et chaque Server Action. */
export async function lireAccesVueGlobale(): Promise<AccesVueGlobale | null> {
  const u = await utilisateurCourant();
  if (!u) return null;
  const complet = u.role === "RH_ADMIN" || u.code_service === "RH";
  const equipe: Perimetre | null = !complet && (await estManagerEquipe(u)) ? { equipe: u.id } : null;
  const recapitulatif = complet ? ENTREPRISE : equipe;
  const tableau = accesIndicateursRh(u) ? ENTREPRISE : equipe;
  return recapitulatif || tableau ? { utilisateur: u, complet, recapitulatif, tableau } : null;
}

/** Entrée dans la brique ; tout profil sans aucun onglet est renvoyé vers l'accueil. */
export const exigerAccesVueGlobale = async (): Promise<AccesVueGlobale> => (await lireAccesVueGlobale()) ?? redirect("/accueil");

/** Droits pour l'assistant : ni un directeur ni un manager d'équipe ne se reconnaît à son rôle seul. */
export async function droitsFiches(): Promise<string[]> {
  const a = await lireAccesVueGlobale();
  return [
    ...(a?.tableau ? [a.tableau.equipe === null ? "vue-globale:tableau" : "vue-globale:tableau-equipe"] : []),
    ...(a?.recapitulatif && a.recapitulatif.equipe !== null ? ["vue-globale:recapitulatif-equipe"] : []),
  ];
}
