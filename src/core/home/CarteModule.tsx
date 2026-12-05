"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import type { Role } from "@/core/auth/session";
import { modulesPour } from "@/core/navigation/menu";

export function CartesModules({ role, service }: { role: Role; service: string }) {
  const modules = modulesPour(role, service);
  return (
    <ul className="flex flex-wrap justify-center gap-6">
      {modules.map((m) => (
        <li key={m.id} className="w-full max-w-sm">
          {m.href ? <CarteLien module={m} href={m.href} /> : <CarteModule module={m} />}
        </li>
      ))}
    </ul>
  );
}

/** Module à page propre : la carte mène directement à son accueil. */
function CarteLien({ module: m, href }: { module: ReturnType<typeof modulesPour>[number]; href: string }) {
  const Icone = m.icone;
  return (
    <Link
      href={href}
      className="carte-module flex min-h-64 w-full flex-col items-center justify-center gap-4 rounded-2xl p-8 text-center"
    >
      <span className="degrade-action grid size-20 place-items-center rounded-2xl text-white">
        <Icone size={40} aria-hidden="true" />
      </span>
      <span className="font-titre text-xl font-semibold">{m.libelle}</span>
      <span className="text-sm text-texte-2">{m.description}</span>
    </Link>
  );
}

function CarteModule({ module: m }: { module: ReturnType<typeof modulesPour>[number] }) {
  const [ouverte, setOuverte] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const bulle = useRef<HTMLDivElement>(null);
  const idBulle = useId();

  const fermer = () => {
    setOuverte(false);
    bouton.current?.focus();
  };
  const Icone = m.icone;

  useEffect(() => {
    if (!ouverte) return;
    // Petits écrans : la bulle doit être visible en entier.
    bulle.current?.scrollIntoView({ block: "nearest" });
    const clicDehors = (e: PointerEvent) => {
      if (!racine.current?.contains(e.target as Node)) setOuverte(false);
    };
    const echap = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOuverte(false);
      bouton.current?.focus();
    };
    document.addEventListener("pointerdown", clicDehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("pointerdown", clicDehors);
      document.removeEventListener("keydown", echap);
    };
  }, [ouverte]);

  return (
    <div
      ref={racine}
      className="relative"
      onBlur={(e) => {
        // Tabulation hors de la carte ; un clic dans le vide est géré par clicDehors.
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOuverte(false);
      }}
    >
      <button
        ref={bouton}
        type="button"
        aria-expanded={ouverte}
        aria-controls={idBulle}
        onClick={() => setOuverte((o) => !o)}
        className={`carte-module flex min-h-64 w-full flex-col items-center justify-center gap-4 rounded-2xl p-8 text-center ${ouverte ? "est-ouverte" : ""}`}
      >
        <span className="degrade-action grid size-20 place-items-center rounded-2xl text-white">
          <Icone size={40} aria-hidden="true" />
        </span>
        <span className="font-titre text-xl font-semibold">{m.libelle}</span>
        <span className="text-sm text-texte-2">{m.description}</span>
        <ChevronDown
          size={20}
          aria-hidden="true"
          className={`text-texte-2 transition-transform ${ouverte ? "rotate-180" : ""}`}
        />
      </button>

      <div
        ref={bulle}
        id={idBulle}
        hidden={!ouverte}
        className="bulle absolute top-full left-1/2 z-20 -mt-6 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 scroll-mb-6 rounded-2xl border border-bord-champ bg-surface-2 p-4"
      >
        <div className="mb-3 flex items-center justify-between gap-4">
          <p className="text-sm text-texte-2">Choisissez un onglet</p>
          <button
            type="button"
            onClick={fermer}
            aria-label="Fermer"
            title="Fermer"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-texte-2 hover:bg-fond hover:text-texte"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <ul className="flex flex-wrap justify-center gap-3">
          {m.onglets.map(({ href, libelle, icone: IconeOnglet }) => (
            <li key={href}>
              <Link
                href={href}
                className="carte-module flex h-44 w-36 flex-col items-center justify-center gap-4 rounded-2xl p-4 text-center sm:w-48"
              >
                <span className="font-titre text-base font-medium">{libelle}</span>
                <IconeOnglet size={64} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
