"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ouvrirNotification } from "./actions";
import { COULEURS_NIVEAU, LIBELLES_NIVEAU, NIVEAUX, decouperIntitule, type Alerte, type Niveau } from "./types";

/** Trois pastilles (rouge, orange, verte) et leur bulle déroulante : notifications de modules uniquement, jamais les mails. */
export function PastillesAlertes({ alertes }: { alertes: Alerte[] }) {
  const [ouvert, setOuvert] = useState<Niveau | null>(null);
  const racine = useRef<HTMLDivElement>(null);
  const idBulle = useId();

  useEffect(() => {
    if (!ouvert) return;
    const clicDehors = (e: PointerEvent) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(null);
    };
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOuvert(null);
    document.addEventListener("pointerdown", clicDehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("pointerdown", clicDehors);
      document.removeEventListener("keydown", echap);
    };
  }, [ouvert]);

  const liste = ouvert ? alertes.filter((a) => a.niveau === ouvert) : [];

  return (
    <div ref={racine} className="relative flex items-center gap-1 sm:gap-2">
      {NIVEAUX.map((n) => {
        const nonLues = alertes.filter((a) => a.niveau === n && !a.lu).length;
        return (
          <button
            key={n}
            type="button"
            aria-expanded={ouvert === n}
            aria-controls={idBulle}
            aria-label={`Alertes ${LIBELLES_NIVEAU[n].toLowerCase()}s : ${nonLues} non lue${nonLues > 1 ? "s" : ""}`}
            title={`Alertes ${LIBELLES_NIVEAU[n].toLowerCase()}s`}
            onClick={() => setOuvert((o) => (o === n ? null : n))}
            className={`flex h-8 items-center gap-1.5 rounded-full border px-1.5 text-xs sm:px-2 font-medium hover:bg-surface-2 ${
              ouvert === n ? "border-bord-champ bg-surface-2" : "border-bord bg-surface"
            }`}
          >
            <span aria-hidden="true" className={`size-3 rounded-full ${COULEURS_NIVEAU[n]}`} />
            <span className={nonLues ? "text-texte" : "text-texte-2"}>{nonLues}</span>
          </button>
        );
      })}

      <div
        id={idBulle}
        hidden={!ouvert}
        className="absolute shadow-2xl top-full left-1/2 z-40 mt-2 w-64 -translate-x-1/2 rounded-2xl border border-bord-champ bg-surface-2 p-2"
      >
        {liste.length === 0 ? (
          <p className="px-2 py-3 text-center text-xs text-texte-2">Aucune alerte.</p>
        ) : (
          <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {liste.map((a) => (
              <li key={a.id}>
                <CarteAlerte alerte={a} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function CarteAlerte({ alerte: a }: { alerte: Alerte }) {
  const [l1, l2] = decouperIntitule(a.intitule);
  return (
    // Clic : marquée lue en base, puis redirection directe vers la demande concernée (ticket, document…).
    <form action={ouvrirNotification}>
      <input type="hidden" name="id" value={a.id} />
      <button
        type="submit"
        title={a.intitule}
        className={`flex w-full items-start gap-2 rounded-xl border border-bord bg-surface px-3 py-2 text-left hover:border-bord-champ ${
          a.lu ? "text-texte-2" : "font-semibold text-texte"
        }`}
      >
        <span aria-hidden="true" className={`mt-1 size-2 shrink-0 rounded-full ${a.lu || !a.niveau ? "bg-transparent" : COULEURS_NIVEAU[a.niveau]}`} />
        <span className="min-w-0">
          <span className="block text-sm leading-5 whitespace-pre">{l1}</span>
          {l2 && <span className="block text-sm leading-5 whitespace-pre">{l2}</span>}
          <span className="mt-1 block text-xs font-normal text-texte-2">{a.genereLe}</span>
        </span>
      </button>
    </form>
  );
}
