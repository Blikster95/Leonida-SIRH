import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EspaceExpert, type ParamsExpert } from "../composants/expert/EspaceExpert";
import { EspaceUtilisateur } from "../composants/EspaceUtilisateur";
import { InfosUtiles } from "../composants/InfosUtiles";
import type { ParamsPlanning } from "../composants/PlanningUtilisateur";
import { lireAcces } from "../donnees/droits";
import { EspaceParametrage, type ParamsParametrage } from "../composants/parametrage/EspaceParametrage";
import { ONGLETS, Onglets, type CleOnglet } from "../composants/Onglets";

export const metadata: Metadata = { title: "GTA" };

/**
 * Accueil du module : 4 onglets internes (`/gta`, `/gta?onglet=expert`, `/gta?onglet=parametrage`, `/gta?onglet=infos`).
 * Onglets visibles selon le rôle (`donnees/droits.ts`) ; un onglet interdit forcé dans l'URL renvoie vers `/gta`.
 */
export default async function AccueilGta({ searchParams }: { searchParams: Promise<{ onglet?: string } & ParamsExpert & ParamsParametrage & ParamsPlanning> }) {
  const acces = await lireAcces();
  const params = await searchParams;
  const autorises: CleOnglet[] = ["utilisateur"];
  if (acces.expert) autorises.push("expert");
  if (acces.parametrage) autorises.push("parametrage");
  autorises.push("infos"); // Ouvert à tous les profils.
  const onglet: CleOnglet = ONGLETS.some((o) => o.cle === params.onglet) ? (params.onglet as CleOnglet) : "utilisateur";
  if (!autorises.includes(onglet)) redirect("/gta");

  return (
    <div className="max-w-6xl">
      <h1 className="mb-1 font-titre text-2xl font-semibold">GTA</h1>
      <p className="mb-5 text-sm text-texte-2">Gestion des temps et des activités</p>
      <Onglets actif={onglet} visibles={autorises} />
      <div className="pt-6">
        {onglet === "utilisateur" && <EspaceUtilisateur idCollaborateur={acces.utilisateur.id} params={params} />}
        {onglet === "expert" && <EspaceExpert params={params} idManager={acces.idManager} />}
        {onglet === "parametrage" && <EspaceParametrage params={params} />}
        {onglet === "infos" && <InfosUtiles />}
      </div>
    </div>
  );
}
