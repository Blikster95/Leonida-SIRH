import Link from "next/link";
import { LogOut } from "lucide-react";
import { seDeconnecter } from "@/core/auth/actions";
import { Avatar } from "./Avatar";
import { BoutonTheme } from "./BoutonTheme";
import { Logo } from "./Logo";
import { Navigation } from "./Navigation";
import { ACCUEIL, exigerUtilisateur } from "@/core/auth/session";
import { nomPropre, PROFILS } from "@/core/auth/identite";

export default async function CoquilleApplication({ children }: { children: React.ReactNode }) {
  const u = await exigerUtilisateur();
  return (
    <div className="min-h-dvh lg:pl-72">
      <aside className="flex flex-col border-b border-bord bg-surface px-4 py-4 lg:fixed lg:inset-y-0 lg:left-0 lg:w-72 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:py-6">
        <div className="mb-4 flex lg:mb-10">
          <Link
            href={ACCUEIL}
            aria-label="Leonida People Platform, page d’accueil"
            className="rounded-xl px-3 py-1 hover:bg-surface-2"
          >
            <Logo />
          </Link>
        </div>
        <Navigation role={u.role} />
        <div className="mt-4 flex items-center gap-3 border-t border-bord pt-4 lg:mt-auto lg:flex-wrap">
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
      <div className="absolute top-5 right-4 z-30 lg:sticky lg:top-0 lg:right-0 lg:flex lg:justify-end lg:bg-fond lg:px-4 lg:py-2">
        <BoutonTheme />
      </div>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:pt-2 lg:pb-8">{children}</main>
    </div>
  );
}
