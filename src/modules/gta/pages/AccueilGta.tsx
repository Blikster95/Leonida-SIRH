import type { Metadata } from "next";
import { exigerUtilisateur } from "@/core/auth/session";
import { EspaceExpert, EspaceParametrage } from "../composants/EspacesAVenir";
import { EspaceUtilisateur } from "../composants/EspaceUtilisateur";
import { ONGLETS, Onglets, type CleOnglet } from "../composants/Onglets";

export const metadata: Metadata = { title: "GTA" };

/**
 * Accueil du module : 3 onglets internes (`/gta`, `/gta?onglet=expert`, `/gta?onglet=parametrage`).
 * Phase de développement : même vue pour tous les collaborateurs connectés (voir CLAUDE.md).
 */
export default async function AccueilGta({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const u = await exigerUtilisateur();
  const { onglet: demande } = await searchParams;
  const onglet: CleOnglet = ONGLETS.some((o) => o.cle === demande) ? (demande as CleOnglet) : "utilisateur";

  return (
    <div className="max-w-6xl">
      <h1 className="mb-1 font-titre text-2xl font-semibold">GTA</h1>
      <p className="mb-5 text-sm text-texte-2">Gestion des temps et des activités</p>
      <Onglets actif={onglet} />
      <div className="pt-6">
        {onglet === "utilisateur" && <EspaceUtilisateur idCollaborateur={u.id} />}
        {onglet === "expert" && <EspaceExpert />}
        {onglet === "parametrage" && <EspaceParametrage />}
      </div>
    </div>
  );
}
