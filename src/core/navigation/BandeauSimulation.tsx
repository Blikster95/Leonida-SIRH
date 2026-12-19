import { UserCog } from "lucide-react";
import { nomPropre, PROFILS } from "@/core/auth/identite";
import type { Session } from "@/core/auth/session";
import { quitterSimulation } from "@/core/auth/simulation";

/** Bandeau permanent du mode proxy (hauteur fixe : la barre supérieure et le menu latéral se décalent d'autant). */
export function BandeauSimulation({ session: { reel, effectif } }: { session: Session }) {
  return (
    <div role="status" className="sticky top-0 z-40 flex h-11 items-center justify-center gap-3 bg-orange-400 px-4 text-sm text-slate-950">
      <UserCog size={18} aria-hidden="true" className="shrink-0" />
      <p className="min-w-0 truncate">
        <span className="sr-only font-semibold sm:not-sr-only">Mode Proxy : </span>
        {effectif.prenom} {nomPropre(effectif.nom)} ({PROFILS[effectif.role]})
        <span className="hidden sm:inline">
          {" "}
          · connecté en tant que {reel.prenom} {nomPropre(reel.nom)}
        </span>
      </p>
      <form action={quitterSimulation} className="shrink-0">
        <button type="submit" className="h-8 rounded-lg bg-slate-950 px-3 text-xs font-medium text-white hover:bg-slate-800">
          Quitter
        </button>
      </form>
    </div>
  );
}
