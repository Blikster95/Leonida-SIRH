"use client";

import { useEffect, useState } from "react";
import { CarteVerre } from "./CarteVerre";

const ATTENDUS: [string, (v: string) => boolean][] = [
  ["X-Frame-Options", (v) => v === "DENY"],
  ["X-Content-Type-Options", (v) => v === "nosniff"],
  ["Referrer-Policy", (v) => v === "same-origin" || v === "strict-origin-when-cross-origin"],
  ["Content-Security-Policy", (v) => v.includes("frame-ancestors 'none'")],
  ["Permissions-Policy", (v) => ["camera=()", "microphone=()", "geolocation=()"].every((p) => v.includes(p))],
  ["Strict-Transport-Security", (v) => /max-age=[1-9]/.test(v)],
];

/** En-têtes de sécurité réellement reçus par ce navigateur (requête vers ce site), et non une liste déclarée. */
export function EntetesHttp() {
  const [recus, setRecus] = useState<{ valeurs: Record<string, string>; https: boolean } | "ERREUR" | null>(null);
  useEffect(() => {
    const controle = new AbortController();
    fetch("/icon.svg", { method: "HEAD", cache: "no-store", signal: controle.signal })
      .then((r) => setRecus({ valeurs: Object.fromEntries(ATTENDUS.map(([n]) => [n, r.headers.get(n) ?? ""])), https: location.protocol === "https:" }))
      .catch(() => !controle.signal.aborted && setRecus("ERREUR"));
    return () => controle.abort();
  }, []);

  return (
    <CarteVerre as="section" aria-labelledby="titre-entetes" className="p-4">
      <h3 id="titre-entetes" className="text-sm font-medium">En-têtes HTTP de sécurité</h3>
      <p className="mt-1 text-xs text-texte-2">Mesurés à l&apos;instant sur une réponse de ce site.</p>
      {recus === null && <p role="status" className="mt-3 text-sm text-texte-2">Mesure en cours…</p>}
      {recus === "ERREUR" && <p role="alert" className="mt-3 text-sm text-erreur">Mesure impossible : le site n&apos;a pas répondu.</p>}
      {recus && recus !== "ERREUR" && (
        <dl className="mt-3 divide-y divide-bord text-sm">
          {ATTENDUS.map(([nom, conforme]) => {
            const v = recus.valeurs[nom];
            // HSTS n'a de sens qu'en HTTPS : son absence en local n'est pas un défaut.
            const sansObjet = !v && nom === "Strict-Transport-Security" && !recus.https;
            return (
              <div key={nom} className="grid gap-1 py-2 sm:grid-cols-[14rem_1fr_auto] sm:gap-3">
                <dt className="font-medium">{nom}</dt>
                <dd className="min-w-0 break-words text-texte-2">{v || (sansObjet ? "Absent : sans effet hors HTTPS" : "Absent")}</dd>
                <dd className={sansObjet ? "text-texte-2" : conforme(v) ? "" : "font-medium text-erreur"}>{sansObjet ? "Sans objet" : conforme(v) ? "Conforme" : "À vérifier"}</dd>
              </div>
            );
          })}
        </dl>
      )}
    </CarteVerre>
  );
}
