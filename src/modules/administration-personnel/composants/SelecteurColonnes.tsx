"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ChevronDown, Info, ListFilter, Lock, X } from "lucide-react";
import { CATEGORIES_IMPORT, CHAMPS_IMPORT, type CategorieImport, type ChampImport } from "../donnees/configImportMasse";
import { colonnesMatrice, type CleImport } from "../donnees/reglesImportMasse";

/** Champs ayant leur propre case (les autres accompagnent la case de `avec`). */
const AVEC_CASE = CHAMPS_IMPORT.filter((c) => !c.avec);
const LIBRES = AVEC_CASE.filter((c) => !c.required);
/** Catégories proposées au filtre : toutes celles de la configuration qui ont une case, hors clé obligatoire (toujours affichée). */
const FILTRABLES = (Object.keys(CATEGORIES_IMPORT) as CategorieImport[]).filter((k) => k !== "CLE" && LIBRES.some((c) => c.category === k));
/** Cases cochées à l'ouverture (hors clé obligatoire, toujours incluse). */
export const cochesParDefaut = (): ReadonlySet<CleImport> => new Set(LIBRES.filter((c) => c.defaultSelected).map((c) => c.id));
/** Choix différent de celui de l'ouverture : quitter l'écran l'effacerait (`data-saisie-en-cours`). */
export const cochesModifiees = (coches: ReadonlySet<CleImport>) => LIBRES.some((c) => coches.has(c.id) !== Boolean(c.defaultSelected));

const bouton = "inline-flex h-10 items-center justify-center rounded-xl border border-bord-champ bg-surface px-4 text-sm font-medium transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Choix des colonnes, commun à l'import et à l'export en masse : une case par champ de `configImportMasse.ts`, par thème.
 * Le filtre des catégories ne change que l'affichage : un champ coché puis masqué reste dans le fichier. Le matricule reste coché. L'icône « i » ouvre la description et le format attendu du champ.
 */
export function SelecteurColonnes({
  titre,
  aide,
  coches,
  changer,
  tour,
  total = colonnesMatrice(coches).length,
  children,
}: {
  titre: string;
  aide: string;
  coches: ReadonlySet<CleImport>;
  changer: (coches: ReadonlySet<CleImport>) => void;
  /** Repère de la visite guidée (`data-tour`). */
  tour: string;
  /** Nombre de colonnes du fichier, s'il diffère de la matrice d'import. */
  total?: number;
  /** Pied du bloc (bouton d'action). */
  children?: React.ReactNode;
}) {
  const [info, setInfo] = useState<CleImport | null>(null);
  // Catégories masquées (et non affichées) : une catégorie ajoutée à la configuration est visible d'office.
  const [masquees, setMasquees] = useState<ReadonlySet<CategorieImport>>(new Set());
  const visibles = LIBRES.filter((c) => !masquees.has(c.category));
  const cochesMasques = LIBRES.filter((c) => masquees.has(c.category) && coches.has(c.id)).length;
  const basculer = (id: CleImport) => {
    const suite = new Set(coches);
    if (!suite.delete(id)) suite.add(id);
    changer(suite);
  };
  return (
    <section data-tour={tour} className="rounded-2xl border border-bord bg-surface p-5" aria-labelledby="titre-colonnes">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="titre-colonnes" className="font-medium">{titre}</h2>
          <p className="mt-1 text-texte-2">{aide}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={bouton} disabled={visibles.every((c) => coches.has(c.id))} onClick={() => changer(new Set([...coches, ...visibles.map((c) => c.id)]))}>
            Tout sélectionner
          </button>
          <button type="button" className={bouton} disabled={!visibles.some((c) => coches.has(c.id))} onClick={() => changer(new Set([...coches].filter((id) => !visibles.some((c) => c.id === id))))}>
            Tout désélectionner
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-5">
        {(Object.keys(CATEGORIES_IMPORT) as CategorieImport[]).map((categorie) => {
          const champs = AVEC_CASE.filter((c) => c.category === categorie);
          if (champs.length === 0 || masquees.has(categorie)) return null;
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
                {categorie === "CLE" && <FiltreCategories masquees={masquees} changer={setMasquees} />}
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-bord pt-4">
        {children}
        <p className="text-texte-2" role="status">
          {coches.size === 0 ? "Cochez au moins une information en plus du matricule." : `${total} colonnes, matricule compris.`}
          {cochesMasques > 0 && ` Dont ${cochesMasques} case${cochesMasques > 1 ? "s" : ""} cochée${cochesMasques > 1 ? "s" : ""} dans une catégorie masquée.`}
        </p>
      </div>
    </section>
  );
}

/** Panneau flottant ouvert : un clic ailleurs ou Échap le ferme (Échap rend le focus à son bouton). */
function useFermeture(zone: RefObject<HTMLElement | null>, bouton: RefObject<HTMLButtonElement | null>, ouvert: boolean, fermer: () => void) {
  useEffect(() => {
    if (!ouvert) return;
    const clic = (e: PointerEvent) => {
      if (!zone.current?.contains(e.target as Node)) fermer();
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      fermer();
      bouton.current?.focus();
    };
    document.addEventListener("pointerdown", clic);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("pointerdown", clic);
      document.removeEventListener("keydown", touche);
    };
  });
}

/** Liste déroulante à cases : catégories affichées à l'écran, sans effet sur les champs cochés. */
function FiltreCategories({ masquees, changer }: { masquees: ReadonlySet<CategorieImport>; changer: (m: ReadonlySet<CategorieImport>) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  useFermeture(ref, bouton, ouvert, () => setOuvert(false));
  const basculer = (k: CategorieImport) => {
    const suite = new Set(masquees);
    if (!suite.delete(k)) suite.add(k);
    changer(suite);
  };
  return (
    <div ref={ref} className="relative">
      <button
        ref={bouton}
        type="button"
        aria-expanded={ouvert}
        aria-controls={ouvert ? "filtre-categories" : undefined}
        onClick={() => setOuvert(!ouvert)}
        className="flex h-full min-h-10 w-full items-center gap-2 rounded-xl border border-bord-champ px-3 text-left font-medium hover:bg-surface-2"
      >
        <ListFilter size={16} className="shrink-0 text-texte-2" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">
          {masquees.size === 0 ? "Toutes les catégories" : `Catégories (${FILTRABLES.length - masquees.size}/${FILTRABLES.length})`}
        </span>
        <ChevronDown size={16} className={`shrink-0 text-texte-2 transition-transform ${ouvert ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {ouvert && (
        <div
          id="filtre-categories"
          role="group"
          aria-label="Catégories affichées"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border border-bord-champ bg-surface-2 p-1.5 shadow-[0_12px_32px_rgb(5_8_22/0.4)]"
        >
          {FILTRABLES.map((k) => (
            <label key={k} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-surface">
              <input type="checkbox" className="size-4 shrink-0 accent-accent" checked={!masquees.has(k)} onChange={() => basculer(k)} />
              <span className="min-w-0">{CATEGORIES_IMPORT[k]}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function Case({ champ, coche, basculer, ouvert, ouvrir }: { champ: ChampImport; coche: boolean; basculer: () => void; ouvert: boolean; ouvrir: (o: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const suite = CHAMPS_IMPORT.filter((x) => x.avec === champ.id);
  const idBulle = `info-${champ.id}`;

  useFermeture(ref, bouton, ouvert, () => ouvrir(false));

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
