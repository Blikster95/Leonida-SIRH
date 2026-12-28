import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { BookUser, LogOut } from "lucide-react";
import { seDeconnecter } from "@/core/auth/actions";
import { BarreAlertes, EchangesLateral } from "@/core/alertes/BarreAlertes";
import { lireNonLus } from "@/core/alertes/donnees";
import { BoutonAssistant } from "@/core/assistant/BoutonAssistant";
import { BandeauSimulation } from "./BandeauSimulation";
import { BoutonTheme } from "./BoutonTheme";
import { GardienSession } from "./GardienSession";
import { Logo } from "./Logo";
import { ANNUAIRE, MON_DOSSIER, ROLES_ANNUAIRE } from "./menu";
import { MenuProfil } from "./MenuProfil";
import { Navigation } from "./Navigation";
import { PaletteCommandes } from "./PaletteCommandes";
import { CHEMIN_PASTILLE_TICKETS, lirePastillesMenu, totalPastilles } from "./pastilles";
import { estManagerEquipe } from "@/core/auth/equipe";
import { resteS } from "@/core/auth/jeton";
import { ACCUEIL, exigerUtilisateur, sessionCourante } from "@/core/auth/session";

export default async function CoquilleApplication({ children }: { children: React.ReactNode }) {
  const u = await exigerUtilisateur();
  // Lectures mémorisées pour la requête : lancées ensemble ici, `lireNonLus` est reprise par BarreAlertes et EchangesLateral.
  const [session, pastilles, equipe] = await Promise.all([sessionCourante(), lirePastillesMenu(u.id), estManagerEquipe(u), lireNonLus(u.id)]);
  const simulation = session?.simulation ?? false;
  return (
    <>
    {session && <GardienSession reste={resteS(session.jeton)} identite={`${session.reel.id}:${u.id}`} />}
    {session && simulation && <BandeauSimulation session={session} />}
    <div className="min-h-dvh lg:pl-72">
      {/* Barre supérieure globale : recherche et annuaire à gauche, alertes au centre, assistant et mode clair/sombre à droite. */}
      <div className={`sticky ${simulation ? "top-11" : "top-0"} z-30 flex items-center justify-between gap-1 border-b border-bord bg-fond px-2 py-2 sm:gap-2 sm:px-4 md:justify-center lg:border-b-0`}>
        <div className="flex items-center gap-1 sm:gap-2 md:absolute md:top-1/2 md:left-4 md:-translate-y-1/2">
          <PaletteCommandes key={u.id} role={u.role} service={u.code_service} equipe={equipe} />
          {ROLES_ANNUAIRE.includes(u.role) && (
            <Link
              href={ANNUAIRE}
              aria-label="Annuaire"
              title="Annuaire des salariés"
              className="flex size-10 items-center justify-center gap-2 rounded-xl border border-bord bg-surface/60 text-sm text-texte-2 hover:border-bord-champ hover:text-texte md:h-9 md:w-9 md:rounded-full xl:w-auto xl:px-3"
            >
              <BookUser size={16} aria-hidden="true" className="shrink-0" />
              <span className="hidden xl:inline">Annuaire</span>
            </Link>
          )}
        </div>
        <BarreAlertes idUtilisateur={u.id} />
        <div className="flex items-center gap-1 sm:gap-2 md:absolute md:top-1/2 md:right-4 md:-translate-y-1/2">
          <BoutonAssistant key={u.id} />
          <BoutonTheme />
        </div>
      </div>
      <aside data-tour="menu-lateral" className={`flex flex-col border-b border-bord bg-surface px-4 py-4 lg:fixed lg:bottom-0 ${simulation ? "lg:top-11" : "lg:top-0"} lg:left-0 lg:w-72 lg:border-r lg:border-b-0 lg:py-6`}>
        <div className="mb-4 flex lg:mb-10">
          <Link
            href={ACCUEIL}
            aria-label="Leonida People Platform, page d’accueil"
            className="rounded-xl px-3 py-1 hover:bg-surface-2"
          >
            <Logo />
          </Link>
        </div>
        {/* Seul le menu défile : le profil et « Déconnexion » restent entiers, même avec le bandeau du mode proxy. */}
        <div className="lg:-mx-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-2">
          <Navigation role={u.role} service={u.code_service} equipe={equipe} pastilles={pastilles} />
        </div>
        {/* « Mes échanges » tout en bas, juste au-dessus du trait qui précède l'utilisateur connecté. */}
        <div className="mt-4">
          <EchangesLateral idUtilisateur={u.id} ticketsNonLus={totalPastilles(pastilles, CHEMIN_PASTILLE_TICKETS)} />
        </div>
        <div className="mt-3 flex items-center gap-3 border-t border-bord pt-4 lg:flex-wrap">
          <MenuProfil
            key={u.id}
            prenom={u.prenom}
            nom={u.nom}
            code={u.code_service}
            role={u.role}
            proxyAutorise={session?.reel.role === "RH_ADMIN"}
            simulation={simulation}
            aTraiter={totalPastilles(pastilles, MON_DOSSIER)}
          />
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
    </>
  );
}
