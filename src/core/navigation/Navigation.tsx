"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { usePathname } from "next/navigation";
import type { Role } from "@/core/auth/session";
import { modulesPour } from "./menu";
import { Pastille } from "./Pastille";

/** Total d'une entrée de menu : ses pastilles et celles de ses sous-chemins (copie client de `totalPastilles`). */
const total = (pastilles: Record<string, number>, href: string) =>
  Object.entries(pastilles).reduce((n, [h, v]) => (h === href || h.startsWith(`${href}/`) ? n + v : n), 0);

/** `equipe` : manager d'une équipe. `pastilles` : nombre d'actions attendues par `href` d'entrée de menu (notifications « pastille » non lues, `@/core/navigation/pastilles`). */
export function Navigation({ role, service, equipe, pastilles = {} }: { role: Role; service: string; equipe: boolean; pastilles?: Record<string, number> }) {
  const chemin = usePathname();

  return (
    <nav aria-label="Navigation principale">
      <ul className="space-y-1">
        {modulesPour(role, service, equipe).map(({ id, libelle, icone: Icone, onglets, href, bientot }) => {
          // Module à onglets déclarés dans le menu (ADP) : seules les pages de ses onglets comptent (état actif, pastilles), car
          // « Mon dossier » et l'Annuaire partagent son préfixe d'adresse sans en faire partie.
          const actif = chemin === href || (onglets.length ? onglets.map((o) => o.href) : [href]).some((h) => chemin === h || chemin.startsWith(`${h}/`));
          const nombre = onglets.length ? onglets.reduce((n, o) => n + total(pastilles, o.href), 0) : total(pastilles, href);
          return (
            <li key={id}>
              <Link
                href={href}
                aria-current={actif ? "page" : undefined}
                className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-surface-2 ${
                  actif ? "bg-surface-2" : ""
                }`}
              >
                {actif && (
                  <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-full" style={{ background: "var(--degrade-v)" }} />
                )}
                <Icone size={20} className="shrink-0" aria-hidden="true" />
                <span className="flex-1">{libelle}</span>
                {bientot && <span className="shrink-0 rounded-full border border-bord px-2 text-xs font-normal text-texte-2">Bientôt</span>}
                <Pastille nombre={nombre} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
