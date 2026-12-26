import type { Metadata } from "next";
import { BoutonTheme } from "@/core/navigation/BoutonTheme";
import { Logo } from "@/core/navigation/Logo";
import { FormulaireActivation } from "./FormulaireActivation";

export const metadata: Metadata = { title: "Activer mon compte" };

/** Page publique du lien d'activation (`/activation#<jeton>`). Aucune donnée lue ici : le jeton ne quitte le navigateur qu'à la vérification. */
export default function PageActivation() {
  return (
    <main className="connexion relative grid min-h-dvh place-items-center px-4 py-10">
      <BoutonTheme className="absolute top-4 right-4" />
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <section className="rounded-2xl border border-bord bg-surface p-6 sm:p-8">
          <h1 className="font-titre text-xl font-semibold">Activer mon compte</h1>
          <FormulaireActivation />
        </section>
      </div>
    </main>
  );
}
