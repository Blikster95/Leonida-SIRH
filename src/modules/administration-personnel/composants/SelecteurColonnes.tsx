"use client";

import { useEffect, useRef, useState } from "react";
import { Info, Lock, X } from "lucide-react";
import { CATEGORIES_IMPORT, CHAMPS_IMPORT, type CategorieImport, type ChampImport } from "../donnees/configImportMasse";
import { colonnesMatrice, type CleImport } from "../donnees/reglesImportMasse";

/** Champs ayant leur propre case (les autres accompagnent la case de `avec`). */
const AVEC_CASE = CHAMPS_IMPORT.filter((c) => !c.avec);
const LIBRES = AVEC_CASE.filter((c) => !c.required);
/** Cases cochées à l'ouverture (hors clé obligatoire, toujours incluse). */
export const cochesParDefaut = (): ReadonlySet<CleImport> => new Set(LIBRES.filter((c) => c.defaultSelected).map((c) => c.id));

const bouton = "inline-flex h-10 items-center justify-center rounded-xl border border-bord-champ bg-surface px-4 text-sm font-medium transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Choix des colonnes, commun à l'import et à l'export en masse : une case par champ de `configImportMasse.ts`, par thème.
 * Le matricule reste coché. L'icône « i » ouvre la description et le format attendu du champ.
 */
export function SelecteurColonnes({
  titre,
  aide,
  coches,
  changer,
  children,
}: {
  titre: string;
  aide: string;
  coches: ReadonlySet<CleImport>;
  changer: (coches: ReadonlySet<CleImport>) => void;
  /** Pied du bloc (bouton d'action). */
  children?: React.ReactNode;
}) {
  const [info, setInfo] = useState<CleImport | null>(null);
  const basculer = (id: CleImport) => {
    const suite = new Set(coches);
    if (!suite.delete(id)) suite.add(id);
    changer(suite);
  };
  const total = colonnesMatrice(coches).length;
  return (
    <section className="rounded-2xl border border-bord bg-surface p-5" aria-labelledby="titre-colonnes">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="titre-colonnes" className="font-medium">{titre}</h2>
          <p className="mt-1 text-texte-2">{aide}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={bouton} disabled={coches.size === LIBRES.length} onClick={() => changer(new Set(LIBRES.map((c) => c.id)))}>
            Tout sélectionner
          </button>
          <button type="button" className={bouton} disabled={coches.size === 0} onClick={() => changer(new Set())}>
            Tout désélectionner
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-5">
        {(Object.keys(CATEGORIES_IMPORT) as CategorieImport[]).map((categorie) => {
          const champs = AVEC_CASE.filter((c) => c.category === categorie);
          if (champs.length === 0) return null;
          return (
            <fieldset key={categorie}>
              <legend className="mb-2 text-xs font-medium text-texte-2">{CATEGORIES_IMPORT[categorie]}</legend>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {champs.map((c) => (
                  <Case
                    key={c.id}
                    champ={c}
                    coche={Boolean(c.required) || coches.has(c.id)}
                    basculer={() => basculer(c.id)}
                    ouvert={info === c.id}
                    ouvrir={(o) => setInfo(o ? c.id : null)}
                  />
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-bord pt-4">
        {children}
        <p className="text-texte-2" role="status">
          {coches.size === 0 ? "Cochez au moins une information en plus du matricule." : `${total} colonnes, matricule compris.`}
        </p>
      </div>
    </section>
  );
}

function Case({ champ, coche, basculer, ouvert, ouvrir }: { champ: ChampImport; coche: boolean; basculer: () => void; ouvert: boolean; ouvrir: (o: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const suite = CHAMPS_IMPORT.filter((x) => x.avec === champ.id);
  const idBulle = `info-${champ.id}`;

  // Bulle ouverte : un clic ailleurs ou Échap la ferme.
  useEffect(() => {
    if (!ouvert) return;
    const clic = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) ouvrir(false);
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      ouvrir(false);
      bouton.current?.focus();
    };
    document.addEventListener("pointerdown", clic);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("pointerdown", clic);
      document.removeEventListener("keydown", touche);
    };
  });

  return (
    <div ref={ref} className={`relative flex items-center rounded-xl border ${coche ? "border-accent/60 bg-accent/5" : "border-bord"}`}>
      <label className={`flex min-w-0 flex-1 items-center gap-3 py-2 pl-3 font-medium ${champ.required ? "cursor-not-allowed" : "cursor-pointer"}`}>
        <input type="checkbox" className="size-4 shrink-0 accent-accent" checked={coche} disabled={champ.required} onChange={basculer} />
        <span className="min-w-0">{champ.label}</span>
        {champ.required && <Lock size={14} className="shrink-0 text-texte-2" aria-label="Toujours incluse" />}
      </label>
      <button
        ref={bouton}
        type="button"
        aria-label={`Description et format : ${champ.label}`}
        aria-expanded={ouvert}
        aria-controls={ouvert ? idBulle : undefined}
        onClick={() => ouvrir(!ouvert)}
        className={`m-1 inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-surface-2 ${ouvert ? "text-accent" : "text-texte-2 hover:text-texte"}`}
      >
        <Info size={16} aria-hidden="true" />
      </button>
      {ouvert && (
        <div
          id={idBulle}
          role="note"
          className="absolute inset-x-0 top-full z-20 mt-1 rounded-xl border border-bord-champ bg-surface-2 p-3 text-xs leading-5 shadow-[0_12px_32px_rgb(5_8_22/0.4)]"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="font-medium">{champ.label}</p>
            <button type="button" aria-label="Fermer" className="-m-1 rounded p-1 text-texte-2 hover:text-texte" onClick={() => ouvrir(false)}>
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-texte-2">{champ.description}</p>
          {suite.length > 0 && (
            <p className="mt-2 text-texte-2">
              Colonnes ajoutées avec cette case : {suite.map((x) => x.label.toLowerCase()).join(", ")}.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
