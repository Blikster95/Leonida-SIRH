"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAVIGATION } from "@/lib/navigation";

export function Navigation() {
  const chemin = usePathname();
  return (
    <nav aria-label="Navigation principale" className="space-y-6">
      {NAVIGATION.map((section) => (
        <div key={section.titre}>
          <p className="mb-2 hidden px-3 font-titre text-xs font-medium tracking-[0.12em] text-texte-2 uppercase lg:block">
            {section.titre}
          </p>
          <ul className="space-y-1">
            {section.modules.map(({ href, libelle, icone: Icone }) => {
              const actif = chemin === href || chemin.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={actif ? "page" : undefined}
                    className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                      actif ? "bg-surface-2 font-medium text-texte" : "text-texte-2 hover:bg-surface-2 hover:text-texte"
                    }`}
                  >
                    {actif && (
                      <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-full" style={{ background: "var(--degrade-v)" }} />
                    )}
                    <Icone size={20} className="shrink-0" aria-hidden="true" />
                    {libelle}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
