import type { Metadata } from "next";
import { exigerUtilisateur } from "@/core/auth/session";
import { CartesModules } from "./CarteModule";

export const metadata: Metadata = { title: "Accueil" };

/** Accueil connecté : les modules en grand format. */
export default async function PagePortail() {
  const u = await exigerUtilisateur();
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center pb-24">
      <h1 className="font-titre text-2xl font-semibold">Bonjour {u.prenom}</h1>
      <p className="mt-1 mb-10 text-center text-sm text-texte-2">Choisissez un module pour afficher ses onglets.</p>
      <CartesModules role={u.role} service={u.code_service} />
    </div>
  );
}
