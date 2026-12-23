"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, CircleHelp, X } from "lucide-react";
import { creerDefilement, memoriserDepart, remonterPuis, revenirAuDepart, type Ouvrir } from "@/core/visiteGuidee/defilement";
import type { EtapeParcours } from "../donnees/fichesUtilisation";

/**
 * Visite guidée : met en surbrillance, étape par étape, les blocs réels de la page (attributs `data-tour`).
 *
 * L'état vit hors de React : une étape peut se trouver sur un autre onglet de la GTA, et le parcours doit survivre au
 * changement de page. Il est perdu au rechargement complet, ou si l'on quitte la GTA.
 */
type Parcours = { etapes: EtapeParcours[]; n: number; /** Dernier déplacement : 1 en avant, -1 en arrière. */ sens: 1 | -1 };
let parcours: Parcours | null = null;
let montes = 0;
const abonnes = new Set<() => void>();
const lire = () => parcours;
const lireServeur = () => null;
function definir(p: Parcours | null) {
  parcours = p;
  abonnes.forEach((f) => f());
}
/** Fin voulue par l'utilisateur : l'onglet de départ est rouvert, et l'écran revient où il était au lancement. */
function terminer(ouvrir: Ouvrir) {
  definir(null);
  revenirAuDepart(ouvrir);
}
function abonner(f: () => void) {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}

/** Bloc réellement affiché : pendant un chargement, la page peut contenir une copie encore masquée du même bloc. */
const cibler = (e: EtapeParcours) =>
  [...document.querySelectorAll(`[data-tour="${e.cible}"]`)].find((b) => b.getClientRects().length > 0) ?? null;
/** Squelette de la GTA à l'écran (`Chargement.tsx`) : les blocs vont arriver. */
const enChargement = () => document.querySelector("[data-chargement-gta]") !== null;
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
      // Changement d'onglet : le bouton est remonté dès la fin du chargement, même lent. Fin de la visite si la GTA est quittée.
      const verifier = () => {
        if (montes > 0 || !parcours) return;
        if (window.location.pathname === "/gta") setTimeout(verifier, 2000);
        else definir(null);
      };
      setTimeout(verifier, 2000);
    };
  }, []);

  // Étapes de la page affichée sans bloc correspondant (compteur masqué pour ce profil…) : sautées.
  const demarrer = () => {
    // Page encore en chargement : toutes les étapes du profil sont gardées.
    const visibles = enChargement() ? etapes : etapes.filter((e) => !surPage(e, params) || cibler(e));
    if (visibles.length === 0) return;
    memoriserDepart();
    definir({ etapes: visibles, n: 0, sens: 1 });
  };

  return (
    <>
      <button
        type="button"
        data-visite-guidee=""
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

type Cadre = { x: number; y: number; l: number; h: number };
type Mesure = {
  /** Étape mesurée : une mesure de l'étape précédente ne sert jamais à placer la suivante. */
  n: number;
  /** Surbrillance, en pixels dans la fenêtre ; null tant que le bloc n'est pas à l'écran. */
  cadre: Cadre | null;
  bulle: { top: number; left: number };
  /** Bloc pas encore affiché : onglet en cours d'ouverture. */
  attente: boolean;
};

const MARGE = 8;
const ECART = 12;
const BORD = 16;
/** Hauteur minimale surlignée d'un bloc trop grand pour l'écran ; en dessous, la bulle recouvre le bloc. */
const CADRE_MIN = 96;
/** Délai laissé à un bloc absent avant de passer à l'étape voisine. */
const ABSENCE_MS = 600;
const borner = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)));

/** Bas de la barre supérieure fixe, qui masque le haut de la page (plus bas en mode proxy). */
const basBarre = () =>
  Math.max(0, document.querySelector('[data-tour="alertes-messagerie"]')?.closest(".sticky")?.getBoundingClientRect().bottom ?? 0);

/** Défilement qui montre le bloc et sa bulle : l'ensemble centré s'il tient à l'écran, sinon le haut du bloc sous la barre. */
function destination(r: DOMRect, hCarte: number, haut: number): number {
  const hFenetre = document.documentElement.clientHeight;
  const ensemble = r.height + 2 * MARGE + ECART + hCarte;
  const libre = Math.max(0, hFenetre - BORD - (haut + BORD) - ensemble);
  const y = r.y + window.scrollY - MARGE - haut - BORD - libre / 2;
  return Math.round(borner(y, 0, document.documentElement.scrollHeight - hFenetre));
}

/**
 * Bulle et surbrillance d'un bloc. Sous le bloc, sinon au-dessus, sinon en bas de l'écran : la surbrillance s'arrête
 * alors au-dessus de la bulle, qui ne cache pas la zone montrée.
 */
function placer(r: DOMRect, carte: { l: number; h: number }, f: { l: number; h: number }, haut: number) {
  const basMax = f.h - carte.h - BORD;
  const dessous = r.bottom + MARGE + ECART;
  const dessus = r.y - MARGE - ECART - carte.h;
  const tient = dessous >= BORD && dessous <= basMax ? dessous : dessus >= BORD && dessus <= basMax ? dessus : null;
  const bulle = {
    top: tient ?? Math.max(BORD, basMax),
    left: borner(tient === null ? r.x + r.width - carte.l - BORD : r.x + r.width / 2 - carte.l / 2, BORD, f.l - carte.l - BORD),
  };
  const y = tient === null ? Math.max(r.y - MARGE, haut) : r.y - MARGE;
  const bas = r.bottom + MARGE;
  const limite = bulle.top - ECART;
  const h = (tient === null && limite - y >= CADRE_MIN ? Math.min(bas, limite) : bas) - y;
  return { bulle, cadre: h > 0 ? { x: r.x - MARGE, y, l: r.width + 2 * MARGE, h } : null };
}

/** Pendant le défilement (`reste` pixels à parcourir) : bulle déjà à son emplacement final, surbrillance calée sur le bloc. */
function placerEnRoute(r: DOMRect, reste: number, ...suite: [{ l: number; h: number }, { l: number; h: number }, number]) {
  const { bulle, cadre } = placer(new DOMRect(r.x, r.y - reste, r.width, r.height), ...suite);
  return { bulle, cadre: cadre && { ...cadre, y: cadre.y + reste } };
}

/** Voile, surbrillance et bulle. <dialog> natif : premier plan, page inerte et touche Échap inclus. */
function Projecteur({ parcours: { etapes, n, sens }, ici }: { parcours: Parcours; ici: boolean }) {
  const router = useRouter();
  const dialogue = useRef<HTMLDialogElement>(null);
  const carte = useRef<HTMLDivElement>(null);
  const suivant = useRef<HTMLButtonElement>(null);
  const [mesure, setMesure] = useState<Mesure | null>(null);
  const etape = etapes[n];
  const derniere = n === etapes.length - 1;

  // Fin immédiate, sans attendre l'événement `close`, qui peut arriver près d'une seconde plus tard.
  const fermer = useCallback(() => {
    dialogue.current?.close();
    terminer((adresse) => router.replace(adresse, { scroll: false }));
  }, [router]);
  const aller = useCallback(
    (cible: number) => {
      if (cible >= etapes.length) fermer();
      else if (cible >= 0) definir({ etapes, n: cible, sens: cible < n ? -1 : 1 });
    },
    [etapes, fermer, n],
  );

  // Ouvert avant la première mesure : un <dialog> fermé n'a pas de dimensions.
  useLayoutEffect(() => {
    if (!dialogue.current?.open) dialogue.current?.showModal();
  }, []);
  useEffect(() => suivant.current?.focus({ preventScroll: true }), []);

  // Étape d'un autre onglet : la page est ouverte, le bloc est surligné dès qu'il apparaît.
  const lien = adresse(etape);
  useEffect(() => {
    if (!ici) return remonterPuis(() => router.push(lien, { scroll: false }));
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

  // Suivi image par image : défilement de l'utilisateur, redimensionnement, bloc qui grandit, contenu qui arrive.
  // Première mesure avant l'affichage : d'une étape à l'autre, la bulle ne passe pas par l'ancienne position.
  useLayoutEffect(() => {
    let image = 0;
    let precedente = "";
    const defilement = creerDefilement();
    let disposition = "";
    let absentDepuis: number | null = null;

    const suivre = (maintenant: number) => {
      const page = document.documentElement;
      const fenetre = { l: dialogue.current?.clientWidth ?? 0, h: dialogue.current?.clientHeight ?? 0 };
      const dims = { l: carte.current?.offsetWidth ?? 0, h: carte.current?.offsetHeight ?? 0 };
      const bloc = ici ? cibler(etape) : null;
      let m: Mesure;
      if (bloc) {
        absentDepuis = null;
        const haut = basBarre();
        let r = bloc.getBoundingClientRect();
        // Nouvelle étape ou mise en page modifiée : le bloc est ramené à l'écran. Un simple défilement ne déclenche rien.
        const cle = [r.width, r.height, page.scrollHeight, page.clientWidth, page.clientHeight, dims.h, haut].map(Math.round).join();
        if (cle !== disposition) {
          disposition = cle;
          defilement.vers(destination(r, dims.h, haut));
          r = bloc.getBoundingClientRect();
        }
        m = { n, attente: false, ...placerEnRoute(r, defilement.reste(), dims, fenetre, haut) };
      } else {
        // Bloc disparu depuis le lancement : étape voisine, dans le même sens. Pendant un chargement, on l'attend.
        if (!ici || enChargement()) absentDepuis = null;
        else if (maintenant - (absentDepuis ??= maintenant) > ABSENCE_MS) {
          aller(n === 0 ? 1 : n + sens);
          return;
        }
        const centre = (f: number, c: number) => borner((f - c) / 2, BORD, f - c - BORD);
        m = { n, attente: true, cadre: null, bulle: { top: centre(fenetre.h, dims.h), left: centre(fenetre.l, dims.l) } };
      }
      const cle = JSON.stringify(m);
      if (cle !== precedente) {
        precedente = cle;
        setMesure(m);
      }
      image = requestAnimationFrame(suivre);
    };
    suivre(performance.now());
    return () => cancelAnimationFrame(image);
  }, [aller, etape, ici, n, sens]);

  const courante = mesure?.n === n ? mesure : null;
  const c = courante?.cadre;
  return (
    <dialog
      ref={dialogue}
      aria-labelledby="titre-visite"
      aria-describedby="texte-visite"
      onCancel={(e) => {
        e.preventDefault();
        fermer();
      }}
      onClose={fermer}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-texte backdrop:bg-transparent"
    >
      {c ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-2xl shadow-[0_0_0_200vmax_rgb(5_8_22/0.72)] outline-2 outline-accent"
          style={{ top: c.y, left: c.x, width: c.l, height: c.h }}
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-[rgb(5_8_22/0.72)]" />
      )}
      <div
        ref={carte}
        className="absolute max-h-[calc(100dvh-2rem)] w-[min(24rem,calc(100vw-2rem))] overflow-x-hidden overflow-y-auto rounded-2xl border border-bord bg-surface/95 shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl"
        style={courante?.bulle ?? { visibility: "hidden" }}
      >
        <div aria-hidden="true" className="h-1 bg-surface-2">
          <div className="h-full bg-(image:--degrade) transition-[width] motion-reduce:transition-none" style={{ width: `${((n + 1) / etapes.length) * 100}%` }} />
        </div>
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div aria-live="polite">
              <p className="text-xs text-texte-2 tabular-nums">
                Étape {n + 1} / {etapes.length}
                {courante?.attente && " · Chargement de la page…"}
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
