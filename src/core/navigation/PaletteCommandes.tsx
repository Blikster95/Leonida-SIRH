"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent as ToucheReact } from "react";
import { Search, X } from "lucide-react";
import { ouvrirAssistant } from "@/core/assistant/ouvrir";
import type { Role } from "@/core/auth/session";
import { commandesPour, filtrer, type Commande, type DroitModule } from "./commandes";
import { basculerTheme, lireTheme, type Theme } from "./theme";

const estMac = () => /mac|iphone|ipad/i.test(navigator.userAgent);
const sansAbonnement = () => () => {};

/** Bouton « Visite guidée » de la page affichée : chaque visite garde son propre déclencheur, la palette ne fait que l'actionner. */
const boutonVisite = () =>
  [...document.querySelectorAll<HTMLButtonElement>("main button")].find((b) => !b.disabled && b.textContent?.trim() === "Visite guidée");

/** Pause avant de précharger la page sélectionnée : parcourir la liste ne déclenche pas une requête par ligne. */
const ATTENTE_PRECHARGE_MS = 150;

/** Droits calculés par les modules (`src/workflows/droits-recherche.ts`) ; aucun si la réponse manque : rien d'interdit n'est proposé. */
async function lireDroits(): Promise<DroitModule[]> {
  try {
    const r = await fetch("/api/recherche/droits", { signal: AbortSignal.timeout(10_000) });
    return r.ok && !r.redirected ? await r.json() : [];
  } catch {
    return [];
  }
}

/** État de la page relevé à l'ouverture. */
type Contexte = { theme: Theme; visite: boolean };

/** Pilule de la barre supérieure et palette de commandes, ouverte aussi par Ctrl + K (⌘ + K sur Mac). */
export function PaletteCommandes({ role, service, equipe }: { role: Role; service: string; /** Manager d'une équipe. */ equipe: boolean }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  /** Appui commencé sur le voile : une sélection de texte relâchée au-dehors ne ferme pas la palette. */
  const appuiDehors = useRef(false);
  /** Entrée encore enfoncée après l'exécution d'une commande. */
  const entreeTenue = useRef(false);
  const [contexte, setContexte] = useState<Contexte | null>(null);
  const [droits, setDroits] = useState<DroitModule[]>([]);
  const mac = useSyncExternalStore(sansAbonnement, estMac, () => false);
  const raccourci = mac ? "⌘ K" : "Ctrl K";

  const ouvrir = useCallback(() => {
    // Une fenêtre déjà ouverte (formulaire, visite guidée) garde la main : sa saisie ne doit pas être perdue.
    if (document.querySelector("dialog:modal")) return;
    setContexte({ theme: lireTheme(), visite: boutonVisite() !== undefined });
    dialogue.current?.showModal();
    // Relus à chaque ouverture, sans l'attendre : les pages réservées rejoignent la liste à l'arrivée de la réponse.
    void lireDroits().then(setDroits);
  }, []);
  // `close()` rend le focus à l'élément actif avant l'ouverture.
  const fermer = useCallback(() => {
    dialogue.current?.close();
    setContexte(null);
  }, []);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      // Touche Entrée gardée enfoncée : sa répétition cliquerait sur le bouton qui vient de reprendre le focus, et rouvrirait la palette.
      if (!e.repeat) entreeTenue.current = false;
      else if (entreeTenue.current && e.key === "Enter") return e.preventDefault();
      const commande = estMac() ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
      if (!commande || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
      e.preventDefault(); // Le navigateur y associe sa barre de recherche.
      if (e.repeat) return;
      if (dialogue.current?.open) fermer();
      else ouvrir();
    };
    // En capture : avant les champs de la palette.
    window.addEventListener("keydown", touche, true);
    return () => window.removeEventListener("keydown", touche, true);
  }, [ouvrir, fermer]);

  // Hauteur réellement visible : le clavier virtuel ne réduit pas `dvh`. Le zoom au doigt, lui, ne doit rien changer.
  const ouverte = contexte !== null;
  useEffect(() => {
    const vue = window.visualViewport;
    if (!ouverte || !vue) return;
    const ajuster = () => dialogue.current?.style.setProperty("--hauteur-visible", `${Math.round(vue.height * vue.scale)}px`);
    ajuster();
    vue.addEventListener("resize", ajuster);
    return () => vue.removeEventListener("resize", ajuster);
  }, [ouverte]);

  return (
    <>
      <button
        type="button"
        data-tour="recherche"
        onClick={ouvrir}
        aria-haspopup="dialog"
        aria-keyshortcuts={mac ? "Meta+K" : "Control+K"}
        aria-label="Rechercher une page ou une action"
        title={`Rechercher (${raccourci})`}
        className="flex size-10 items-center justify-center gap-2 rounded-xl border border-bord bg-surface/60 text-sm text-texte-2 hover:border-bord-champ hover:text-texte md:h-9 md:w-52 lg:w-44 xl:w-52 md:justify-start md:rounded-full md:px-3"
      >
        <Search size={16} aria-hidden="true" className="shrink-0" />
        <span className="hidden flex-1 text-left md:inline">Rechercher…</span>
        <kbd className="hidden rounded-md border border-bord px-1.5 font-sans text-xs md:inline">{raccourci}</kbd>
      </button>
      <dialog
        ref={dialogue}
        aria-label="Palette de commandes"
        onCancel={(e) => {
          e.preventDefault();
          fermer();
        }}
        onClose={(e) => !e.currentTarget.open && setContexte(null)}
        onPointerDown={(e) => {
          appuiDehors.current = e.target === e.currentTarget;
        }}
        onClick={(e) => appuiDehors.current && e.target === e.currentTarget && fermer()}
        className="mx-auto mt-4 mb-auto max-h-[calc(var(--hauteur-visible,100dvh)-2rem)] w-[min(40rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-bord-champ bg-surface/90 p-0 text-left text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl transition-opacity duration-150 backdrop:bg-[rgb(5_8_22/0.6)] open:flex sm:mt-[12dvh] sm:max-h-[calc(var(--hauteur-visible,100dvh)-12dvh-1rem)] starting:open:opacity-0"
      >
        {contexte && <Contenu commandes={commandesPour(role, service, droits, { ...contexte, equipe })} role={role} fermer={fermer} surEntree={() => (entreeTenue.current = true)} />}
      </dialog>
    </>
  );
}

type PropsContenu = { commandes: Commande[]; role: Role; fermer: () => void; surEntree: () => void };

function Contenu({ commandes, role, fermer, surEntree }: PropsContenu) {
  const router = useRouter();
  const id = useId();
  const liste = useRef<HTMLDivElement>(null);
  const [saisie, setSaisie] = useState("");
  const [actif, setActif] = useState(0);
  const resultats = filtrer(commandes, saisie, role);
  /** Pages non affichées avant la saisie. */
  const masquees = saisie.trim() ? 0 : commandes.filter((c) => !c.titreModule).length - resultats.length;
  const groupes = [...new Set(resultats.map((c) => c.groupe))];
  const idOption = (n: number) => `${id}-option-${n}`;

  // Page sélectionnée préchargée, une fois la recherche commencée : elle s'affiche plus vite, sans écran intermédiaire inutile.
  const choisie = resultats[actif]?.action;
  const cible = (saisie.trim() || actif > 0) && typeof choisie === "object" ? choisie.href : null;
  useEffect(() => {
    if (!cible) return;
    const minuterie = setTimeout(() => router.prefetch(cible), ATTENTE_PRECHARGE_MS);
    return () => clearTimeout(minuterie);
  }, [cible, router]);

  const executer = ({ action }: Commande) => {
    // Fermeture d'abord : la palette disparaît aussitôt, la page suivante se prépare ensuite sans bloquer l'affichage.
    fermer();
    if (action === "theme") basculerTheme();
    else if (action === "visite") boutonVisite()?.click();
    else if (action === "assistant") ouvrirAssistant();
    else router.push(action.href);
  };

  const surTouche = (e: ToucheReact) => {
    if (e.nativeEvent.isComposing || !resultats.length) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.repeat) return;
      surEntree();
      executer(resultats[actif]);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = (actif + (e.key === "ArrowDown" ? 1 : -1) + resultats.length) % resultats.length;
      setActif(n);
      document.getElementById(idOption(n))?.scrollIntoView({ block: "nearest" });
    }
  };

  return (
    <>
      <div aria-hidden="true" className="h-1 shrink-0 bg-(image:--degrade)" />
      <div className="flex shrink-0 items-center gap-3 border-b border-bord pr-2 pl-4 sm:pr-4">
        <Search size={18} aria-hidden="true" className="shrink-0 text-accent" />
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-label="Rechercher une page ou une action"
          aria-expanded={resultats.length > 0}
          aria-controls={`${id}-liste`}
          aria-autocomplete="list"
          aria-activedescendant={resultats.length ? idOption(actif) : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Une page, une action… ex. congés, 9box, export"
          value={saisie}
          onChange={(e) => {
            setSaisie(e.target.value);
            setActif(0);
            liste.current?.scrollTo({ top: 0 });
          }}
          onKeyDown={surTouche}
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-texte-2"
        />
        <button type="button" onClick={fermer} aria-label="Fermer la palette" className="grid size-11 shrink-0 place-items-center rounded-lg text-texte-2 hover:bg-surface-2 hover:text-texte sm:size-8">
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {/* Seule partie qui rétrécit et défile : le champ reste visible au-dessus du clavier virtuel. */}
      <div
        ref={liste}
        id={`${id}-liste`}
        role="listbox"
        aria-label="Commandes"
        className="min-h-0 touch-pan-y overflow-y-auto overscroll-contain p-2 sm:max-h-[min(30rem,60dvh)]"
      >
        {groupes.map((groupe, g) => (
          <div key={groupe} role="group" aria-labelledby={`${id}-groupe-${g}`}>
            <p id={`${id}-groupe-${g}`} className="px-3 pt-2 pb-1 text-xs font-medium text-texte-2">
              {groupe}
            </p>
            {resultats.map((c, n) => {
              if (c.groupe !== groupe) return null;
              const choisi = n === actif;
              const Icone = c.icone;
              return (
                <div
                  key={c.id}
                  id={idOption(n)}
                  role="option"
                  aria-selected={choisi}
                  // Le focus reste dans le champ ; un défilement, à la molette ou au doigt, ne change pas la sélection.
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerMove={(e) => e.pointerType === "mouse" && !choisi && setActif(n)}
                  onClick={() => executer(c)}
                  className={`relative flex scroll-my-9 cursor-pointer items-center gap-3 rounded-xl px-3 py-3.5 text-sm active:bg-surface-2 sm:py-2.5 ${choisi ? "bg-surface-2 font-medium" : ""}`}
                >
                  {choisi && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-full bg-(image:--degrade-v)" />}
                  <Icone size={18} aria-hidden="true" className={`shrink-0 ${choisi ? "text-accent" : "text-texte-2"}`} />
                  <span className="min-w-0 flex-1 truncate">{c.libelle}</span>
                  <span className="max-w-[40%] shrink-0 truncate text-xs font-normal text-texte-2">{c.espace}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p role="status" className={resultats.length ? "sr-only" : "shrink-0 px-4 pt-4 pb-8 text-center text-sm text-texte-2"}>
        {resultats.length ? `${resultats.length} résultat${resultats.length > 1 ? "s" : ""}` : "Aucun résultat. Essayez un autre mot."}
      </p>
      {masquees > 0 && (
        <p className="shrink-0 border-t border-bord px-4 py-2 text-xs text-texte-2">
          {masquees} autre{masquees > 1 ? "s" : ""} page{masquees > 1 ? "s" : ""} : tapez un mot pour {masquees > 1 ? "les" : "la"} trouver.
        </p>
      )}
      <p aria-hidden="true" className="hidden shrink-0 gap-4 border-t border-bord px-4 py-2 text-xs text-texte-2 sm:flex">
        <span>↑ ↓ Naviguer</span>
        <span>Entrée Ouvrir</span>
        <span>Échap Fermer</span>
      </p>
    </>
  );
}
