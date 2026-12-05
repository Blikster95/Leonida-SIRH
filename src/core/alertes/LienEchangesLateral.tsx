"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mail } from "lucide-react";

/** Lien « Mes échanges » de la barre latérale, avec le nombre de mails non lus en dessous. */
export function LienEchangesLateral({ href, nonLus, aucun }: { href: string; nonLus: string; aucun: boolean }) {
  const actif = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={`relative flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-surface-2 ${actif ? "bg-surface-2" : ""}`}
    >
      {actif && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-full" style={{ background: "var(--degrade-v)" }} />}
      <Mail size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span className="min-w-0">
        <span className="block font-medium">Mes échanges</span>
        <span className={`block text-xs font-bold ${aucun ? "text-texte-2" : "text-accent"}`}>{nonLus}</span>
      </span>
    </Link>
  );
}
