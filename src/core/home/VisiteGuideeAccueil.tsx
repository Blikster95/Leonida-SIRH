"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, CircleHelp, X } from "lucide-react";
import type { EtapeParcours } from "./fichesUtilisationSirh";

/**
 * Visite guidée de l'accueil : met en surbrillance, étape par étape, les blocs réels de la page et du socle (attributs
 * `data-tour`). Même principe que les visites de la GTA et des entretiens, sur une seule page.
 */

/** `etapes` est figée au lancement (le compteur ne varie plus) ; `sens` : dernier déplacement, 1 en avant, -1 en arrière. */
type Parcours = { etapes: EtapeParcours[]; n: number; sens: 1 | -1 };

const trouver = (cible: string) => document.querySelector(`[data-tour="${cible}"]`);
const affiche = (e: EtapeParcours) => e.cible === null || (trouver(e.cible)?.getBoundingClientRect().width ?? 0) > 0;

/** Délai laissé à un bloc pour apparaître avant de passer à l'étape voisine. */
const ATTENTE_MS = 400;

const EVENEMENT = "leonida:visite-accueil";
const abonner = (rappel: () => void) => {
  window.addEventListener("storage", rappel);
  window.addEventListener(EVENEMENT, rappel);
  return () => {
    window.removeEventListener("storage", rappel);
    window.removeEventListener(EVENEMENT, rappel);
  };
};

/** Bandeau de première visite, mémorisé par salarié dans le navigateur ; masqué si le stockage est indisponible. */
function useProposition(idCollaborateur: number) {
  const cle = `leonida:visite-accueil:${idCollaborateur}`;
  const proposer = useSyncExternalStore(
    abonner,
    () => {
      try {
        return localStorage.getItem(cle) === null;
      } catch {
        return false;
      }
    },
    () => false,
  );
  const masquer = () => {
    try {
      localStorage.setItem(cle, "vue");
    } catch {
      /* stockage plein ou bloqué : le bandeau reviendra, sans gêner la page */
    }
    window.dispatchEvent(new Event(EVENEMENT));
  };
  return [proposer, masquer] as const;
}

/**
 * Bouton « Visite guidée » et bandeau discret de première visite. La visite ne s'ouvre jamais seule.
 * Rendu dans une rangée `flex-wrap` : le bandeau occupe la dernière ligne.
 */
export function VisiteGuideeAccueil({ idCollaborateur, etapes }: { idCollaborateur: number; etapes: EtapeParcours[] }) {
  const [parcours, setParcours] = useState<Parcours | null>(null);
  const [proposer, masquer] = useProposition(idCollaborateur);
  const bouton = useRef<HTMLButtonElement>(null);

  const demarrer = () => {
    masquer();
    // Étapes sans bloc pour ce profil : écartées une fois pour toutes, le total ne change plus ensuite.
    setParcours({ etapes: etapes.filter(affiche), n: 0, sens: 1 });
  };
  const terminer = () => {
    setParcours(null);
    bouton.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <button
        ref={bouton}
        type="button"
        onClick={demarrer}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-bord bg-surface/60 px-3 text-xs text-texte-2 hover:border-bord-champ hover:text-texte"
      >
        <CircleHelp size={14} aria-hidden="true" />
        Visite guidée
      </button>
      {proposer && (
        <div
          role="note"
          className="order-last mt-4 flex basis-full flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-bord bg-surface-2/70 px-4 py-2.5 text-xs"
        >
          <p className="text-texte-2">Première visite ? Découvrez le SIRH en {etapes.length} étapes.</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" onClick={demarrer} className="font-medium text-accent hover:underline">
              Lancer la visite
            </button>
            <button type="button" onClick={masquer} className="inline-flex items-center gap-1 text-texte-2 hover:text-texte">
              <X size={14} aria-hidden="true" />
              Ne plus proposer automatiquement
            </button>
          </div>
        </div>
      )}
      {parcours && <Projecteur parcours={parcours} definir={setParcours} terminer={terminer} />}
    </>
  );
}

type Cadre = { x: number; y: number; l: number; h: number };
type Mesure = {
  /** Étape mesurée : une mesure de l'étape précédente ne sert jamais à placer la suivante. */
  n: number;
  /** Bloc surligné, en pixels dans la fenêtre ; null tant qu'il n'est pas à l'écran. */
  cadre: Cadre | null;
  /** Détail entouré dans le bloc (`repere`). */
  repere: Cadre | null;
  fenetre: { l: number; h: number };
  carte: { l: number; h: number };
};

const MARGE = 8;
const ECART = 12;
const BORD = 16;
/** Barre supérieure collante : un bloc placé dessous est considéré comme masqué. */
const HAUT = 64;
const borner = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)));

function mesurer(bloc: Element | null | undefined): Cadre | null {
  const r = bloc?.getBoundingClientRect();
  return r && r.width > 0 ? { x: r.x, y: r.y, l: r.width, h: r.height } : null;
}

/** Cadre élargi de `marge`, sans sortir de la fenêtre : le contour reste visible sur un bloc collé au bord (menu). */
function contour(c: Cadre, marge: number, f: Mesure["fenetre"]) {
  const left = borner(c.x - marge, 4, f.l - 4);
  const top = borner(c.y - marge, 4, f.h - 4);
  return { left, top, width: borner(c.x + c.l + marge, left, f.l - 4) - left, height: borner(c.y + c.h + marge, top, f.h - 4) - top };
}

/**
 * Sous le bloc, sinon au-dessus, à droite, à gauche, ou en bas à droite de l'écran (bloc plus grand que la fenêtre).
 * Sans bloc, au centre. Dans tous les cas, la carte reste entière dans la fenêtre, à `BORD` pixels au moins des bords.
 */
function placer({ cadre: c, fenetre: f, carte }: Mesure): { top: number; left: number } {
  const basMax = f.h - carte.h - BORD;
  const droiteMax = f.l - carte.l - BORD;
  const dans = (top: number, left: number) => ({ top: borner(top, BORD, basMax), left: borner(left, BORD, droiteMax) });
  if (!c) return dans((f.h - carte.h) / 2, (f.l - carte.l) / 2);

  const espace = MARGE + ECART;
  const centre = c.x + c.l / 2 - carte.l / 2;
  const dessous = c.y + c.h + espace;
  const dessus = c.y - espace - carte.h;
  const droite = c.x + c.l + espace;
  const gauche = c.x - espace - carte.l;
  if (dessous <= basMax) return dans(dessous, centre);
  if (dessus >= BORD) return dans(dessus, centre);
  if (droite <= droiteMax) return dans(c.y + BORD, droite);
  if (gauche >= BORD) return dans(c.y + BORD, gauche);
  return dans(basMax, droiteMax);
}

/** Bloc fixe ou collant (menu, barre supérieure) : toujours à l'écran, la page n'a pas à défiler. */
function estFixe(bloc: Element): boolean {
  for (let e: Element | null = bloc; e; e = e.parentElement) if (["fixed", "sticky"].includes(getComputedStyle(e).position)) return true;
  return false;
}

/** Fait défiler la page jusqu'au bloc, seulement s'il n'est pas déjà entièrement visible. */
function montrer(bloc: Element) {
  const r = bloc.getBoundingClientRect();
  if (estFixe(bloc) || (r.top >= HAUT && r.bottom <= window.innerHeight - BORD)) return;
  bloc.scrollIntoView({
    block: r.height > window.innerHeight * 0.5 ? "start" : "center",
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  });
}

/** Voile, surbrillance et carte. <dialog> natif : premier plan, page inerte et touche Échap inclus. */
function Projecteur({ parcours: { etapes, n, sens }, definir, terminer }: { parcours: Parcours; definir: (p: Parcours) => void; terminer: () => void }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const carte = useRef<HTMLDivElement>(null);
  const suivant = useRef<HTMLButtonElement>(null);
  const [mesure, setMesure] = useState<Mesure | null>(null);
  const etape = etapes[n];
  const derniere = n === etapes.length - 1;

  // Fin immédiate, sans attendre l'événement `close`, qui peut arriver près d'une seconde plus tard.
  // `close()` d'abord : tant que la fenêtre est ouverte, la page est inerte et le bouton ne peut pas reprendre le focus.
  const fermer = () => {
    dialogue.current?.close();
    terminer();
  };
  const aller = useCallback(
    (cible: number) => {
      if (cible >= 0 && cible < etapes.length) definir({ etapes, n: cible, sens: cible < n ? -1 : 1 });
    },
    [definir, etapes, n],
  );

  useLayoutEffect(() => {
    if (!dialogue.current?.open) dialogue.current?.showModal();
  }, []);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      aller(n + (e.key === "ArrowRight" ? 1 : -1));
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [aller, n]);

  // Suivi image par image : la surbrillance reste calée pendant le défilement, un redimensionnement ou un rechargement.
  // Première mesure avant l'affichage : d'une étape à l'autre, la carte ne clignote pas.
  useLayoutEffect(() => {
    let image = 0;
    let defile = false;
    let precedente = "";
    let absentDepuis: number | null = null;
    const suivre = (maintenant: number) => {
      const bloc = etape.cible === null ? null : trouver(etape.cible);
      const cadre = mesurer(bloc);
      if (etape.cible === null || cadre) absentDepuis = null;
      // Bloc disparu depuis le lancement : étape voisine, dans le même sens, sans changer le total.
      else if (maintenant - (absentDepuis ??= maintenant) > ATTENTE_MS) {
        aller(n === 0 ? 1 : n + sens);
        return;
      }
      if (bloc && cadre && !defile) {
        defile = true;
        montrer(bloc);
      }
      const m: Mesure = {
        n,
        cadre,
        repere: cadre && etape.repere ? mesurer(trouver(etape.repere)) : null,
        fenetre: { l: dialogue.current?.clientWidth ?? 0, h: dialogue.current?.clientHeight ?? 0 },
        carte: { l: carte.current?.offsetWidth ?? 0, h: carte.current?.offsetHeight ?? 0 },
      };
      const cle = JSON.stringify(m);
      if (cle !== precedente) {
        precedente = cle;
        setMesure(m);
      }
      image = requestAnimationFrame(suivre);
    };
    suivre(performance.now());
    return () => cancelAnimationFrame(image);
  }, [aller, etape, n, sens]);

  // Carte et surbrillance : uniquement une fois le bloc de cette étape mesuré.
  const m = mesure?.n === n && (mesure.cadre || etape.cible === null) ? mesure : null;
  const visible = m !== null;
  useEffect(() => {
    // Le focus suit la visite : « Précédent », désactivé à la première étape, ne doit pas le garder.
    const actif = document.activeElement;
    if (visible && (!carte.current?.contains(actif) || (actif instanceof HTMLButtonElement && actif.disabled))) suivant.current?.focus();
  }, [visible, n]);

  return (
    <dialog
      ref={dialogue}
      aria-labelledby="titre-visite"
      aria-describedby="texte-visite"
      onCancel={(e) => {
        e.preventDefault();
        fermer();
      }}
      onClose={terminer}
      className={`fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-left text-texte backdrop:bg-transparent ${visible ? "" : "cursor-progress"}`}
    >
      {m?.cadre ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-2xl shadow-[0_0_0_200vmax_rgb(5_8_22/0.72)] outline-2 outline-accent"
          style={contour(m.cadre, MARGE, m.fenetre)}
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-[rgb(5_8_22/0.72)]" />
      )}
      {m?.repere && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-lg outline-2 outline-accent outline-dashed"
          style={contour(m.repere, 2, m.fenetre)}
        />
      )}
      <div
        ref={carte}
        className="absolute max-h-[calc(100dvh-2rem)] w-[min(24rem,calc(100vw-2rem))] overflow-x-hidden overflow-y-auto rounded-2xl border border-bord bg-surface/95 shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl"
        style={m ? placer(m) : { visibility: "hidden" }}
      >
        <div aria-hidden="true" className="h-1 bg-surface-2">
          <div className="h-full bg-(image:--degrade) transition-[width] motion-reduce:transition-none" style={{ width: `${((n + 1) / etapes.length) * 100}%` }} />
        </div>
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div aria-live="polite">
              <p className="text-xs text-texte-2 tabular-nums">
                Étape {n + 1} / {etapes.length}
              </p>
              <h2 id="titre-visite" className="font-titre text-base font-semibold">
                {etape.titre}
              </h2>
              <p id="texte-visite" className="mt-1.5 text-sm text-texte-2">
                {etape.texte}
              </p>
            </div>
            <button
              type="button"
              onClick={fermer}
              aria-label="Fermer la visite guidée"
              className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-texte-2 hover:bg-surface-2 hover:text-texte"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          {etape.liens && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {etape.liens.map(({ libelle, href }) => (
                <li key={href} className="grow">
                  <Link href={href} className="carte-module flex h-full items-center justify-between gap-1.5 rounded-xl px-2.5 py-2.5 text-sm font-medium whitespace-nowrap">
                    {libelle}
                    <ArrowRight size={16} className="shrink-0 text-accent" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-center justify-between gap-2">
            {derniere ? (
              <span />
            ) : (
              <button type="button" onClick={fermer} className="h-9 rounded-lg px-2 text-sm text-texte-2 hover:text-texte hover:underline">
                Passer
              </button>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => aller(n - 1)}
                disabled={n === 0}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-bord-champ px-3 text-sm text-texte-2 hover:text-texte disabled:opacity-40"
              >
                <ChevronLeft size={16} aria-hidden="true" />
                Précédent
              </button>
              <button
                ref={suivant}
                type="button"
                onClick={() => (derniere ? fermer() : aller(n + 1))}
                className="degrade-action inline-flex h-9 items-center gap-1 rounded-lg px-3 text-sm font-medium text-white"
              >
                {derniere ? "Terminer" : "Suivant"}
                {!derniere && <ChevronRight size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
