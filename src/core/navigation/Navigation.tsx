"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Role } from "@/core/auth/session";
import { modulesPour } from "./menu";

export function Navigation({ role, service }: { role: Role; service: string }) {
  const chemin = usePathname();
  // Choix explicites de l'utilisateur ; sinon, le module de la page affichée est déplié.
  const [choix, setChoix] = useState<Record<string, boolean>>({});
  const estActif = (href: string) => chemin === href || chemin.startsWith(`${href}/`);

  return (
    <nav aria-label="Navigation principale">
      <ul className="space-y-1">
        {modulesPour(role, service).map(({ id, libelle, icone: Icone, onglets, href: lien }) => {
          if (lien) {
            const actif = estActif(lien);
            return (
              <li key={id}>
                <Link
                  href={lien}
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
                </Link>
              </li>
            );
          }
          const ouvert = choix[id] ?? onglets.some((o) => estActif(o.href));
          return (
            <li key={id}>
              <button
                type="button"
                aria-expanded={ouvert}
                aria-controls={`onglets-${id}`}
                onClick={() => setChoix((c) => ({ ...c, [id]: !ouvert }))}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-surface-2"
              >
                <Icone size={20} className="shrink-0" aria-hidden="true" />
                <span className="flex-1">{libelle}</span>
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={`shrink-0 text-texte-2 transition-transform ${ouvert ? "rotate-180" : ""}`}
                />
              </button>
              <ul id={`onglets-${id}`} hidden={!ouvert} className="mt-1 ml-5 space-y-1 border-l border-bord pl-3">
                {onglets.map(({ href, libelle: nom, icone: IconeOnglet }) => {
                  const actif = estActif(href);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        aria-current={actif ? "page" : undefined}
                        className={`relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                          actif ? "bg-surface-2 font-medium text-texte" : "text-texte-2 hover:bg-surface-2 hover:text-texte"
                        }`}
                      >
                        {actif && (
                          <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-full" style={{ background: "var(--degrade-v)" }} />
                        )}
                        <IconeOnglet size={18} className="shrink-0" aria-hidden="true" />
                        {nom}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
