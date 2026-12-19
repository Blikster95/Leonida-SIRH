import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { LogOut } from "lucide-react";
import { seDeconnecter } from "@/core/auth/actions";
import { BarreAlertes, EchangesLateral } from "@/core/alertes/BarreAlertes";
import { Avatar } from "./Avatar";
import { BoutonTheme } from "./BoutonTheme";
import { Logo } from "./Logo";
import { Navigation } from "./Navigation";
import { CHEMIN_PASTILLE_TICKETS, lirePastillesMenu, totalPastilles } from "./pastilles";
import { ACCUEIL, exigerUtilisateur } from "@/core/auth/session";
import { nomPropre, PROFILS } from "@/core/auth/identite";

export default async function CoquilleApplication({ children }: { children: React.ReactNode }) {
  const u = await exigerUtilisateur();
  const pastilles = await lirePastillesMenu(u.id);
  return (
    <div className="min-h-dvh lg:pl-72">
      {/* Barre supérieure globale : alertes au centre, mode clair/sombre à droite. */}
      <div className="sticky top-0 z-30 flex items-center justify-center border-b border-bord bg-fond px-4 py-2 lg:border-b-0">
        <BarreAlertes idUtilisateur={u.id} />
        <div className="absolute top-1/2 right-4 -translate-y-1/2">
          <BoutonTheme />
        </div>
      </div>
      <aside data-tour="menu-lateral" className="flex flex-col border-b border-bord bg-surface px-4 py-4 lg:fixed lg:inset-y-0 lg:left-0 lg:w-72 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:py-6">
        <div className="mb-4 flex lg:mb-10">
          <Link
            href={ACCUEIL}
            aria-label="Leonida People Platform, page d’accueil"
            className="rounded-xl px-3 py-1 hover:bg-surface-2"
          >
            <Logo />
          </Link>
        </div>
        <Navigation role={u.role} service={u.code_service} pastilles={pastilles} />
        {/* « Mes échanges » tout en bas, juste au-dessus du trait qui précède l'utilisateur connecté. */}
        <div className="mt-4 lg:mt-auto">
          <EchangesLateral idUtilisateur={u.id} ticketsNonLus={totalPastilles(pastilles, CHEMIN_PASTILLE_TICKETS)} />
        </div>
        <div className="mt-3 flex items-center gap-3 border-t border-bord pt-4 lg:flex-wrap">
          <Avatar prenom={u.prenom} nom={u.nom} code={u.code_service} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{u.prenom} {nomPropre(u.nom)}</p>
            <p className="truncate text-xs text-texte-2">{PROFILS[u.role]}</p>
          </div>
          <form action={seDeconnecter} className="lg:basis-full">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-xl px-2 text-xs text-texte-2 hover:bg-surface-2 hover:text-texte"
            >
              <LogOut size={16} aria-hidden="true" /> Déconnexion
            </button>
          </form>
        </div>
      </aside>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:pt-2 lg:pb-8">{children}</main>
    </div>
  );
}
