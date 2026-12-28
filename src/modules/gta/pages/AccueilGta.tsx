import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ChargementOnglet } from "../composants/Chargement";
import { EspaceEncadrant, type ParamsEncadrant } from "../composants/expert/EspaceEncadrant";
import { EspaceUtilisateur } from "../composants/EspaceUtilisateur";
import { InfosUtiles } from "../composants/InfosUtiles";
import type { ParamsPlanning } from "../composants/PlanningUtilisateur";
import { ONGLETS, Onglets, type CleOnglet } from "../composants/Onglets";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { lireAcces } from "../donnees/droits";
import { sansCompteursCpRtt, type ProfilEligibilite } from "../donnees/eligibilite";
import { construireVisite, type ConditionVisite } from "../donnees/fichesUtilisation";
import { rappelHoraire, type HoraireCycle } from "../donnees/horaires";
import { lireProfilEligibilite } from "../donnees/lecture";
import { lireHoraireSalarie } from "../donnees/parametrage";

export const metadata: Metadata = { title: "GTA" };

/** Étapes de la visite guidée utiles au salarié : mêmes règles que l'affichage des compteurs (`EspaceUtilisateur`). */
function conditionsVisite(profil: ProfilEligibilite | null, horaire: HoraireCycle | null): ConditionVisite[] {
  const c: ConditionVisite[] = [];
  if (profil && sansCompteursCpRtt(profil)) c.push("sansCompteur");
  else if (profil) {
    c.push("cp", "cet");
    if (profil.droitsRepos) c.push(profil.forfaitJours ? "jdr" : "rtt");
    if (!profil.forfaitJours) c.push("recup");
  }
  if (horaire) c.push(horaire.forfait ? "forfait" : "horaire");
  return c;
}

/**
 * Accueil du module : 4 onglets internes (`/gta`, `/gta?onglet=manager`, `/gta?onglet=expert`, `/gta?onglet=infos`).
 * Onglets visibles selon le rôle (`donnees/droits.ts`) ; un onglet interdit forcé dans l'URL renvoie vers `/gta`.
 * Un manager qui ouvre « Espace Expert », réservé aux RH / Admin, arrive sur son Espace Manager : c'est l'adresse des
 * notifications déjà envoyées et des raccourcis.
 * L'ancien onglet « Espace Paramétrage » est dans le module Paramétrage : son adresse y redirige les RH / Admin.
 */
export default async function AccueilGta({ searchParams }: { searchParams: Promise<{ onglet?: string; visite?: string } & ParamsEncadrant & ParamsPlanning> }) {
  const acces = await lireAcces();
  const params = await searchParams;
  if (params.onglet === "parametrage") redirect(acces.utilisateur.role === "RH_ADMIN" ? "/parametrage?onglet=gta" : "/gta");
  const autorises: CleOnglet[] = ["utilisateur"];
  if (acces.manager) autorises.push("manager");
  if (acces.expert) autorises.push("expert");
  autorises.push("infos"); // Ouvert à tous les profils.
  const onglet: CleOnglet = ONGLETS.some((o) => o.cle === params.onglet) ? (params.onglet as CleOnglet) : "utilisateur";
  if (!autorises.includes(onglet)) {
    if (onglet !== "expert" || !acces.manager) redirect("/gta");
    const q = new URLSearchParams({ onglet: "manager" });
    for (const cle of ["vue", "mois", "service", "visite"] as const) if (typeof params[cle] === "string") q.set(cle, params[cle]);
    redirect(`/gta?${q}`);
  }
  const [profil, horaire] = await Promise.all([lireProfilEligibilite(acces.utilisateur.id), lireHoraireSalarie(acces.utilisateur.id)]);
  const etapes = construireVisite(onglet, conditionsVisite(profil, horaire), acces);

  return (
    <div className="max-w-6xl">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="mb-1 font-titre text-2xl font-semibold">GTA</h1>
          <p className="text-sm text-texte-2">Gestion des temps et des activités</p>
        </div>
        {/* Espace Manager sans équipe directe : aucun bloc à présenter. */}
        {etapes.length > 0 && <VisiteGuidee etapes={etapes} />}
      </div>
      <Onglets actif={onglet} visibles={autorises} />
      <div className="pt-6">
        {/* Clé : changer d'onglet affiche le squelette ; changer de mois ou de rubrique garde l'écran en place. */}
        <Suspense key={onglet} fallback={<ChargementOnglet onglet={onglet} />}>
          {onglet === "utilisateur" && <EspaceUtilisateur idCollaborateur={acces.utilisateur.id} params={params} />}
          {(onglet === "manager" || onglet === "expert") && <EspaceEncadrant espace={onglet} params={params} idManager={acces.utilisateur.id} recapitulatif={acces.recapitulatif} />}
          {onglet === "infos" && <InfosUtiles horaire={rappelHoraire(horaire)} />}
        </Suspense>
      </div>
    </div>
  );
}
