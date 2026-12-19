import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { seConnecterDemo } from "@/core/auth/actions";
import { FormulaireConnexion } from "./FormulaireConnexion";
import { BoutonTheme } from "@/core/navigation/BoutonTheme";
import { Logo } from "@/core/navigation/Logo";
import { listerComptesDemo } from "@/core/auth/connexion";
import { ACCUEIL, utilisateurCourant } from "@/core/auth/session";
import { nomPropre, PROFILS } from "@/core/auth/identite";

export const metadata: Metadata = { title: "Connexion" };

/** Raison d'un retour à la connexion (`/session-expiree`). */
const MOTIFS: Record<string, string> = {
  inactivite: "Vous avez été déconnecté après 30 minutes d'inactivité.",
  expiration: "Votre session a atteint sa durée maximale de 8 heures. Reconnectez-vous.",
};

export default async function PageAccueil({ searchParams }: { searchParams: Promise<{ motif?: string | string[] }> }) {
  const u = await utilisateurCourant();
  if (u) redirect(ACCUEIL);
  const demo = await listerComptesDemo();
  const { motif } = await searchParams;
  const message = typeof motif === "string" && Object.hasOwn(MOTIFS, motif) ? MOTIFS[motif] : null;

  return (
    <main className="connexion relative grid min-h-dvh place-items-center px-4 py-10">
      <BoutonTheme className="absolute top-4 right-4" />
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <section className="rounded-2xl border border-bord bg-surface p-6 sm:p-8">
          <h1 className="font-titre text-xl font-semibold">Connexion</h1>
          <p className="mt-1 mb-6 text-sm text-texte-2">Accédez à votre espace RH.</p>
          {message && (
            <p role="status" className="mb-4 rounded-xl border border-bord-champ bg-fond px-3 py-2 text-sm">
              {message}
            </p>
          )}
          <FormulaireConnexion />
        </section>

        {demo.length > 0 && (
          <section className="mt-4 rounded-2xl border border-dashed border-bord-champ bg-surface p-6">
            <h2 className="font-titre text-base font-medium text-accent">Comptes de démonstration</h2>
            <p className="mt-1 mb-4 text-xs text-texte-2">
              Connexion en un clic pour les tests.
            </p>
            <ul className="space-y-2">
              {demo.map((c) => (
                <li key={c.id}>
                  <form action={seConnecterDemo}>
                    <button
                      name="role"
                      value={c.role}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-bord px-4 py-3 text-left text-sm hover:bg-surface-2"
                    >
                      <span className="min-w-0">
                        {c.prenom} {nomPropre(c.nom)}
                        <span className="block truncate text-xs text-texte-2">{c.email}</span>
                      </span>
                      <span className="text-xs text-texte-2">{PROFILS[c.role]}</span>
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
