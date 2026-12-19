"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { usePathname } from "next/navigation";
import { LifeBuoy, Mail } from "lucide-react";

/** Lien « Mes échanges » de la barre latérale, avec le nombre de mails non lus en dessous. */
/** `ticketsNonLus` : réponses du service RH non lues sur ses tickets, pastille orange distincte du compteur de mails. */
export function LienEchangesLateral({ href, nonLus, aucun, ticketsNonLus = 0 }: { href: string; nonLus: string; aucun: boolean; ticketsNonLus?: number }) {
  const chemin = usePathname();
  const actif = chemin === href || chemin.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={`relative flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-surface-2 ${actif ? "bg-surface-2" : ""}`}
    >
      {actif && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-full" style={{ background: "var(--degrade-v)" }} />}
      <Mail size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">Mes échanges</span>
        <span className={`block text-xs font-bold ${aucun ? "text-texte-2" : "text-accent"}`}>{nonLus}</span>
      </span>
      {ticketsNonLus > 0 && (
        <span
          title={`${ticketsNonLus} réponse(s) du service RH sur vos tickets`}
          className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full bg-orange-400 px-1.5 text-xs font-semibold text-slate-950 tabular-nums"
        >
          <LifeBuoy size={12} aria-hidden="true" />
          {ticketsNonLus}
          <span className="sr-only"> réponse(s) du service RH sur vos tickets</span>
        </span>
      )}
    </Link>
  );
}
