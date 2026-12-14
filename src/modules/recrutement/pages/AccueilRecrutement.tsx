import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EcranSalarie } from "../composants/salarie/EcranSalarie";
import { EnTete } from "../composants/EnTete";
import { EspaceRecruteur } from "../composants/EspaceRecruteur";
import { Recherche } from "../composants/pilotage/Recherche";
import { lireAcces } from "../donnees/droits";
import type { ParamsRecrutement } from "../donnees/liens";
import { lireParametres } from "../donnees/parametres";

export const metadata: Metadata = { title: "Recrutement" };

/**
 * Accueil du module Recrutement (une seule route, `/recrutement`) :
 *   - équipe recrutement (matricules de `recrutement_equipe`) : espace unique à deux onglets, Cooptation et
 *     Pilotage recrutement (recette Lot 2, évolution C), sans bascule d'écran ;
 *   - managers et collaborateurs : écran inchangé (accueil manager, besoin, mon équipe, cooptation).
 * Les pages de pilotage (`?vue=production`) restent réservées à l'équipe recrutement : forcées dans l'adresse
 * par un autre profil, elles renvoient vers l'accueil du module.
 */
export default async function AccueilRecrutement({ searchParams }: { searchParams: Promise<ParamsRecrutement> }) {
  const [acces, params, parametres] = await Promise.all([lireAcces(), searchParams, lireParametres()]);
  if (params.vue === "production" && !acces.production) redirect("/recrutement");

  if (acces.production)
    return (
      <div className="max-w-7xl">
        <EnTete sousTitre="Cooptation et pilotage des demandes, offres et candidatures" />
        <EspaceRecruteur acces={acces} params={params} parametres={parametres} />
      </div>
    );

  return (
    <div className="max-w-7xl">
      <EnTete sousTitre="Besoins de recrutement, suivi de votre équipe et cooptation" />
      {acces.manager && <Recherche acces={acces} q={params.q} cache={{ onglet: params.onglet }} />}
      <EcranSalarie acces={acces} params={params} parametres={parametres} />
    </div>
  );
}
