"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, CircleHelp, X } from "lucide-react";
import { creerDefilement, enChargement, finirSiQuittee, memoriserDepart, montrerBloc, remonterPuis, retourEnCours } from "@/core/visiteGuidee/defilement";
import type { EtapeParcours } from "../donnees/fichesUtilisation";
import { abonner, adresseVisite, definir, lire, lireServeur, saisieEnCours, terminer, type Parcours } from "./etatVisite";

/**
 * Visite guidée : met en surbrillance, étape par étape, les blocs réels de la page (attributs `data-tour`).
 * 100 % lecture seule : elle ne fait que défiler et ouvrir des pages ; aucun champ, bouton ni enregistrement n'est actionné.
 */
let montes = 0;

const cibler = (e: EtapeParcours, page: Document = document) => page.querySelector(`[data-tour="${e.cible}"]`);

/** Contenu d'un autre écran, pour savoir avant de commencer quels blocs il affiche ; null s'il ne répond pas, ou en affiche un autre. */
async function lirePage(adresse: string): Promise<Document | null> {
  try {
    const r = await fetch(adresseVisite(adresse), { signal: AbortSignal.timeout(10_000) });
    return r.ok && !r.redirected ? new DOMParser().parseFromString(await r.text(), "text/html") : null;
  } catch {
    return null;
  }
}
/** Écrans lus en même temps au lancement : la visite en compte jusqu'à 17, à ne pas demander tous d'un coup à la base. */
const LECTURES = 4;
async function lirePages(adresses: Map<string, string>): Promise<Map<string, Document | null>> {
  const pages = new Map<string, Document | null>();
  const file = [...adresses];
  const lecteur = async () => {
    for (let x = file.shift(); x; x = file.shift()) pages.set(x[0], await lirePage(x[1]));
  };
  await Promise.all(Array.from({ length: LECTURES }, lecteur));
  return pages;
}
/** Délai laissé à un bloc pour apparaître, une fois son écran affiché, avant de passer à l'étape voisine. */
const ATTENTE_MS = 400;

/** Bouton « Visite guidée ». `etapes` : visite du compte connecté (`construireVisite`) ; `page` : écran affiché. */
export function VisiteGuidee({ etapes: toutes, page }: { etapes: EtapeParcours[]; page: string }) {
  const enCours = useSyncExternalStore(abonner, lire, lireServeur);
  const params = useSearchParams();
  const surPage = (e: EtapeParcours) => e.page === null || e.page === page;
  const [preparation, setPreparation] = useState(false);

  useEffect(() => {
    montes++;
    return () => {
      montes--;
      // Simple changement d'onglet : le bouton est remonté aussitôt. Sinon, le module est quitté : fin de la visite.
      finirSiQuittee(() => montes > 0, () => definir(null));
    };
  }, []);

  // Visite finie : l'adresse redevient ordinaire, sans recharger l'écran.
  useEffect(() => {
    if (enCours || retourEnCours() || !params.has("visite")) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("visite");
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }, [enCours, params]);

  // Étapes sans bloc correspondant (aucune proposition à valider…) : écartées une fois pour toutes, sur tous les écrans.
  const demarrer = async () => {
    memoriserDepart();
    setPreparation(true);
    // Saisie pas encore enregistrée : changer d'écran l'effacerait, la visite reste sur celui qui est affiché.
    const saisie = saisieEnCours();
    const etapes = toutes.filter((e) => surPage(e) || (!saisie && e.adresse !== null));
    const affichees = new Set(etapes.filter((e) => surPage(e) && (cibler(e) || enChargement())));
    const pages = await lirePages(new Map(etapes.flatMap((e) => (!surPage(e) && e.page && e.adresse ? [[e.page, e.adresse] as const] : []))));
    setPreparation(false);
    // Saisie commencée pendant la préparation : même protection.
    const rester = saisieEnCours();
    const visibles = etapes.filter((e) => {
      if (surPage(e) || e.page === null) return affichees.has(e);
      const contenu = rester ? null : pages.get(e.page);
      return contenu ? cibler(e, contenu) : false;
    });
    const depart = { page, adresse: `${window.location.pathname}${window.location.search}` };
    if (montes > 0 && visibles.length > 0) definir({ etapes: visibles, n: 0, sens: 1, depart });
  };

  const etape = enCours?.etapes[enCours.n];
  const adresse = etape && (etape.page === enCours.depart.page ? enCours.depart.adresse : etape.adresse);
  return (
    <>
      <button
        type="button"
        data-visite-guidee=""
        onClick={demarrer}
        disabled={preparation}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-bord px-3 text-xs text-texte-2 hover:border-bord-champ hover:text-texte disabled:cursor-progress disabled:opacity-60"
      >
        <CircleHelp size={14} aria-hidden="true" />
        {preparation ? "Préparation…" : "Visite guidée"}
      </button>
      {enCours && etape && <Projecteur parcours={enCours} ici={surPage(etape)} lien={adresse ?? null} />}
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
  /** Le bloc existe dans la page, même défilé hors de l'écran. */
  trouve: boolean;
};

const MARGE = 8;
const ECART = 12;
const BORD = 16;
/** Hauteur minimale surlignée d'un bloc trop grand pour l'écran ; en dessous, la bulle recouvre le bloc. */
const CADRE_MIN = 96;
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
function Projecteur({ parcours: { etapes, n, sens, depart }, ici, lien }: { parcours: Parcours; ici: boolean; lien: string | null }) {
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
      else if (cible >= 0) definir({ etapes, n: cible, sens: cible < n ? -1 : 1, depart });
    },
    [depart, etapes, fermer, n],
  );

  useLayoutEffect(() => {
    if (!dialogue.current?.open) dialogue.current?.showModal();
  }, []);

  // Étape d'un autre onglet : la page est ouverte ; le voile reste seul jusqu'à ce que le bloc y soit affiché.
  // Adresse marquée `visite=1` : le serveur affiche l'écran sans jouer les automatismes du module.
  useEffect(() => {
    if (!ici && lien) return remonterPuis(() => router.push(adresseVisite(lien), { scroll: false }));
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

  // Suivi image par image : défilement de l'utilisateur, redimensionnement, bloc qui grandit, contenu rechargé.
  // Première mesure avant l'affichage : d'une étape à l'autre du même onglet, la carte ne clignote pas.
  useLayoutEffect(() => {
    let image = 0;
    let precedente = "";
    const defilement = creerDefilement();
    let disposition = "";
    let absentDepuis: number | null = null;
    const suivre = (maintenant: number) => {
      const bloc = ici ? cibler(etape) : null;
      const page = document.documentElement;
      const fenetre = { l: dialogue.current?.clientWidth ?? 0, h: dialogue.current?.clientHeight ?? 0 };
      const dims = { l: carte.current?.offsetWidth ?? 0, h: carte.current?.offsetHeight ?? 0 };
      // Bloc disparu depuis le lancement : étape voisine, dans le même sens, sans changer le total.
      if (!ici || bloc || enChargement()) absentDepuis = null;
      else if (maintenant - (absentDepuis ??= maintenant) > ATTENTE_MS) {
        aller(n === 0 ? 1 : n + sens);
        return;
      }
      let m: Mesure = { n, trouve: false, cadre: null, bulle: { top: 0, left: 0 } };
      if (bloc) {
        const haut = basBarre();
        let r = bloc.getBoundingClientRect();
        // Nouvelle étape ou mise en page modifiée : le bloc est ramené à l'écran. Un simple défilement ne déclenche rien.
        const mesures = [r.width, r.height, page.scrollHeight, page.clientWidth, page.clientHeight, dims.h, haut].map(Math.round).join();
        if (mesures !== disposition) {
          disposition = mesures;
          // Onglet hors de la barre défilante (téléphone) : elle est d'abord amenée sur lui.
          if (r.left < 0 || (r.right > page.clientWidth && r.width < page.clientWidth)) montrerBloc(bloc, "nearest");
          defilement.vers(destination(r, dims.h, haut));
          r = bloc.getBoundingClientRect();
        }
        if (r.width > 0) m = { n, trouve: true, ...placerEnRoute(r, defilement.reste(), dims, fenetre, haut) };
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

  // Carte et surbrillance : uniquement une fois l'onglet ouvert et le bloc de cette étape mesuré. La bulle reste affichée si
  // l'utilisateur fait défiler le bloc hors de l'écran.
  const courante = ici && mesure?.n === n && mesure.trouve ? mesure : null;
  const c = courante?.cadre;
  const visible = courante !== null;
  useEffect(() => {
    if (visible && !carte.current?.contains(document.activeElement)) suivant.current?.focus({ preventScroll: true });
  }, [visible]);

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
      className={`fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-texte backdrop:bg-transparent ${visible ? "" : "cursor-progress"}`}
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
