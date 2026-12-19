"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, CircleHelp, X } from "lucide-react";
import type { EtapeParcours } from "../donnees/fichesUtilisation";

/**
 * Visite guidée : met en surbrillance, étape par étape, les blocs réels de la page (attributs `data-tour`).
 *
 * L'état vit hors de React : une étape peut se trouver sur un autre onglet de la GTA, et le parcours doit survivre au
 * changement de page. Il est perdu au rechargement complet, ou si l'on quitte la GTA.
 */
type Parcours = { etapes: EtapeParcours[]; n: number };
let parcours: Parcours | null = null;
let montes = 0;
const abonnes = new Set<() => void>();
const lire = () => parcours;
const lireServeur = () => null;
function definir(p: Parcours | null) {
  parcours = p;
  abonnes.forEach((f) => f());
}
function abonner(f: () => void) {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}

const cibler = (e: EtapeParcours) => document.querySelector(`[data-tour="${e.cible}"]`);
/** L'étape se trouve-t-elle sur la page affichée ? Onglet et rubrique par défaut omis dans l'URL. */
const surPage = (e: EtapeParcours, q: { get: (cle: string) => string | null }) =>
  e.onglet === (q.get("onglet") ?? "utilisateur") && (e.onglet !== "expert" || (e.vue ?? "validation") === (q.get("vue") ?? "validation"));

function adresse(e: EtapeParcours): string {
  if (e.onglet === "utilisateur") return "/gta";
  return `/gta?onglet=${e.onglet}${e.vue ? `&vue=${e.vue}` : ""}`;
}

/** Bouton « Visite guidée ». `etapes` : scénario du profil connecté pour l'onglet courant (`construireVisite`). */
export function VisiteGuidee({ etapes }: { etapes: EtapeParcours[] }) {
  const params = useSearchParams();
  const enCours = useSyncExternalStore(abonner, lire, lireServeur);

  useEffect(() => {
    montes++;
    return () => {
      montes--;
      // Simple changement d'onglet : le bouton est remonté aussitôt. Sinon, la GTA est quittée : fin de la visite.
      setTimeout(() => montes === 0 && definir(null), 2000);
    };
  }, []);

  // Étapes de la page affichée sans bloc correspondant (compteur masqué pour ce profil…) : sautées.
  const demarrer = () => {
    const visibles = etapes.filter((e) => !surPage(e, params) || cibler(e));
    if (visibles.length > 0) definir({ etapes: visibles, n: 0 });
  };

  return (
    <>
      <button
        type="button"
        onClick={demarrer}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord px-3 text-xs text-texte-2 hover:border-bord-champ hover:text-texte"
      >
        <CircleHelp size={14} aria-hidden="true" />
        Visite guidée
      </button>
      {enCours && <Projecteur parcours={enCours} ici={surPage(enCours.etapes[enCours.n], params)} />}
    </>
  );
}

type Mesure = {
  /** Bloc surligné, en pixels dans la fenêtre ; null tant qu'il n'est pas à l'écran. */
  cadre: { x: number; y: number; l: number; h: number } | null;
  fenetre: { l: number; h: number };
  carte: { l: number; h: number };
};

const MARGE = 8;
const ECART = 12;
const BORD = 16;
const borner = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)));

/** Sous le bloc, sinon au-dessus, sinon en bas de l'écran (bloc plus haut que la fenêtre) ; au centre sans bloc. */
function placer({ cadre: c, fenetre: f, carte }: Mesure): { top: number; left: number } {
  if (!c) return { top: borner((f.h - carte.h) / 2, BORD, f.h), left: borner((f.l - carte.l) / 2, BORD, f.l) };
  const left = borner(c.x + c.l / 2 - carte.l / 2, BORD, f.l - carte.l - BORD);
  const dessous = c.y + c.h + MARGE + ECART;
  if (dessous + carte.h + BORD <= f.h) return { top: Math.max(BORD, dessous), left };
  const dessus = c.y - MARGE - ECART - carte.h;
  if (dessus >= BORD) return { top: dessus, left };
  return { top: Math.max(BORD, f.h - carte.h - BORD), left: borner(c.x + c.l - carte.l - BORD, BORD, f.l - carte.l - BORD) };
}

/** Voile, surbrillance et bulle. <dialog> natif : premier plan, page inerte et touche Échap inclus. */
function Projecteur({ parcours: { etapes, n }, ici }: { parcours: Parcours; ici: boolean }) {
  const router = useRouter();
  const dialogue = useRef<HTMLDialogElement>(null);
  const carte = useRef<HTMLDivElement>(null);
  const suivant = useRef<HTMLButtonElement>(null);
  const [mesure, setMesure] = useState<Mesure | null>(null);
  const etape = etapes[n];
  const derniere = n === etapes.length - 1;

  const fermer = useCallback(() => dialogue.current?.close(), []);
  const aller = useCallback(
    (cible: number) => {
      if (cible >= etapes.length) fermer();
      else if (cible >= 0) definir({ etapes, n: cible });
    },
    [etapes, fermer],
  );

  useEffect(() => {
    if (!dialogue.current?.open) dialogue.current?.showModal();
    suivant.current?.focus();
  }, []);

  // Étape d'un autre onglet : la page est ouverte, le bloc est surligné dès qu'il apparaît.
  const lien = adresse(etape);
  useEffect(() => {
    if (!ici) router.push(lien, { scroll: false });
  }, [ici, lien, router]);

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
  useEffect(() => {
    let image = 0;
    let defile = false;
    let precedente = "";
    const suivre = () => {
      const bloc = ici ? cibler(etape) : null;
      const r = bloc?.getBoundingClientRect();
      if (bloc && r && !defile) {
        defile = true;
        bloc.scrollIntoView({
          block: r.height > window.innerHeight * 0.5 ? "start" : "center",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
      }
      const m: Mesure = {
        cadre: r && r.width > 0 ? { x: r.x, y: r.y, l: r.width, h: r.height } : null,
        fenetre: { l: window.innerWidth, h: window.innerHeight },
        carte: { l: carte.current?.offsetWidth ?? 0, h: carte.current?.offsetHeight ?? 0 },
      };
      const cle = JSON.stringify(m);
      if (cle !== precedente) {
        precedente = cle;
        setMesure(m);
      }
      image = requestAnimationFrame(suivre);
    };
    image = requestAnimationFrame(suivre);
    return () => cancelAnimationFrame(image);
  }, [etape, ici]);

  const c = mesure?.cadre;
  return (
    <dialog
      ref={dialogue}
      aria-labelledby="titre-visite"
      aria-describedby="texte-visite"
      onClose={() => definir(null)}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-texte backdrop:bg-transparent"
    >
      {c ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-2xl shadow-[0_0_0_200vmax_rgb(5_8_22/0.72)] outline-2 outline-accent"
          style={{ top: c.y - MARGE, left: c.x - MARGE, width: c.l + 2 * MARGE, height: c.h + 2 * MARGE }}
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-[rgb(5_8_22/0.72)]" />
      )}
      <div
        ref={carte}
        className="absolute w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-bord bg-surface/95 shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl"
        style={mesure ? placer(mesure) : { visibility: "hidden" }}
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
                onClick={() => aller(n + 1)}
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
