"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Mail, X } from "lucide-react";
import type { Role } from "@/core/auth/session";
import { modulesPour } from "@/core/navigation/menu";

type ModuleAffiche = ReturnType<typeof modulesPour>[number];

/** Messagerie commune à tous les profils, ajoutée aux espaces en version compacte. */
const ECHANGES: ModuleAffiche = {
  id: "mes-echanges",
  libelle: "Mes échanges",
  description: "Messages et notifications",
  icone: Mail,
  href: "/mes-echanges",
  onglets: [],
};

/** `compact` : rangée basse de l'accueil (cartes réduites, « Mes échanges » inclus). */
export function CartesModules({ role, service, compact = false }: { role: Role; service: string; compact?: boolean }) {
  const modules = compact ? [...modulesPour(role, service), ECHANGES] : modulesPour(role, service);
  return (
    <ul className={compact ? "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" : "flex flex-wrap justify-center gap-6"}>
      {modules.map((m) => (
        <li key={m.id} className={compact ? "" : "w-full max-w-sm"}>
          {m.onglets.length > 0 ? <CarteModule module={m} compact={compact} /> : <CarteLien module={m} href={m.href} compact={compact} />}
        </li>
      ))}
    </ul>
  );
}

const CLASSES_CARTE = {
  normale: "min-h-64 gap-4 p-8",
  compacte: "h-full min-h-36 gap-2 p-4",
};

function Entete({ module: m, compact }: { module: ModuleAffiche; compact: boolean }) {
  const Icone = m.icone;
  return (
    <>
      <span className={`degrade-action grid place-items-center text-white ${compact ? "size-11 rounded-xl" : "size-20 rounded-2xl"}`}>
        <Icone size={compact ? 22 : 40} aria-hidden="true" />
      </span>
      <span className={`font-titre font-semibold ${compact ? "text-base" : "text-xl"}`}>{m.libelle}</span>
      <span className={`text-texte-2 ${compact ? "text-xs" : "text-sm"}`}>{m.description}</span>
    </>
  );
}

/** Module à page propre : la carte mène directement à son accueil. */
function CarteLien({ module: m, href, compact }: { module: ModuleAffiche; href: string; compact: boolean }) {
  return (
    <Link
      href={href}
      className={`carte-module flex w-full flex-col items-center justify-center rounded-2xl text-center ${compact ? CLASSES_CARTE.compacte : CLASSES_CARTE.normale}`}
    >
      <Entete module={m} compact={compact} />
    </Link>
  );
}

function CarteModule({ module: m, compact }: { module: ModuleAffiche; compact: boolean }) {
  const [ouverte, setOuverte] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const bulle = useRef<HTMLDivElement>(null);
  const idBulle = useId();

  const fermer = () => {
    setOuverte(false);
    bouton.current?.focus();
  };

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
      className={compact ? "relative h-full" : "relative"}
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
        className={`carte-module flex w-full flex-col items-center justify-center rounded-2xl text-center ${compact ? CLASSES_CARTE.compacte : CLASSES_CARTE.normale} ${ouverte ? "est-ouverte" : ""}`}
      >
        <Entete module={m} compact={compact} />
        <ChevronDown
          size={compact ? 16 : 20}
          aria-hidden="true"
          className={`text-texte-2 transition-transform ${ouverte ? "rotate-180" : ""}`}
        />
      </button>

      <div
        ref={bulle}
        id={idBulle}
        hidden={!ouverte}
        className={`bulle absolute top-full left-1/2 z-20 ${compact ? "mt-3" : "-mt-6"} w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 scroll-mb-6 rounded-2xl border border-bord-champ bg-surface-2 p-4`}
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
