import type { Metadata } from "next";
import { exigerUtilisateur } from "@/core/auth/session";

export const metadata: Metadata = { title: "GTA" };

/**
 * Accueil du module. Les sous-onglets internes seront ajoutés ici par le binôme GTA.
 * Phase de développement : même vue pour tous les collaborateurs connectés (voir CLAUDE.md).
 */
export default async function AccueilGta() {
  await exigerUtilisateur();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-2 font-titre text-2xl font-semibold">GTA</h1>
      <p className="text-sm text-texte-2">Gestion des temps et des activités : module en cours de construction.</p>
    </div>
  );
}
