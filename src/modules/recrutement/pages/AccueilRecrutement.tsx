import type { Metadata } from "next";
import { exigerUtilisateur } from "@/core/auth/session";

export const metadata: Metadata = { title: "Recrutement" };

/** Accueil du module. Les sous-onglets internes seront ajoutés ici par le binôme Recrutement. */
export default async function AccueilRecrutement() {
  await exigerUtilisateur();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-2 font-titre text-2xl font-semibold">Recrutement</h1>
      <p className="text-sm text-texte-2">Module en cours de construction.</p>
    </div>
  );
}
