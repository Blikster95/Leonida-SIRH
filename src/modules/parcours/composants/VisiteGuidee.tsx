"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, CircleHelp, X } from "lucide-react";
import { creerDefilement, enChargement, finirSiQuittee, memoriserDepart, remonterPuis, revenirAuDepart, type Ouvrir } from "@/core/visiteGuidee/defilement";
import { basBarre, destination, placerEnRoute, type Bulle, type Cadre } from "@/core/visiteGuidee/placement";
import { ADRESSES, type EcranVisite, type EtapeParcours } from "../donnees/fichesUtilisation";

/**
 * Visite guidée : met en surbrillance, étape par étape, les blocs réels de la page (attributs `data-tour`).
 *
 * L'état vit hors de React : les étapes se trouvent sur plusieurs écrans, et la visite doit survivre au changement
 * de page. Elle est perdue au rechargement complet, ou si l'on quitte le module. Lecture seule : ces écrans n'écrivent rien à l'ouverture.
 */
/** `etapes` est figée au lancement (le compteur ne varie plus) ; `sens` : dernier déplacement, 1 en avant, -1 en arrière. */
type Parcours = { etapes: EtapeParcours[]; n: number; sens: 1 | -1 };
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

const cibler = (e: EtapeParcours, page: Document = document) => page.querySelector(`[data-tour="${e.cible}"]`);

/** Écran affiché ; null pour la fiche d'intégration d'un salarié, que la visite n'ouvre pas. Mêmes règles que `pages/Parcours.tsx`. */
function ecranAffiche(params: { get(cle: string): string | null }): EcranVisite | null {
  const onglet = params.get("onglet");
  if (onglet === "integration") return params.get("salarie") ? null : "integration";
  if (onglet === "sortie") return params.get("sous") === "en-cours" ? "sorties" : params.get("sous") === "sortis" ? "sortis" : "sortie";
  return params.get("vue") === "nouvelle" ? "nouvelle" : "embauche";
}

/** Contenu d'un autre écran, pour savoir avant de commencer quels blocs il affiche ; null s'il ne répond pas. */
async function lireEcran(ecran: EcranVisite): Promise<Document | null> {
  try {
    const r = await fetch(ADRESSES[ecran], { signal: AbortSignal.timeout(5000) });
    return r.ok ? new DOMParser().parseFromString(await r.text(), "text/html") : null;
  } catch {
    return null;
  }
}
/** Délai laissé à un bloc pour apparaître, une fois son écran affiché, avant de passer à l'étape voisine. */
const ATTENTE_MS = 400;

/**
 * Bouton « Visite guidée ». `etapes` : visite du module (`construireVisite`).
 */
export function VisiteGuidee({ etapes: toutes }: { etapes: EtapeParcours[] }) {
  const params = useSearchParams();
  const enCours = useSyncExternalStore(abonner, lire, lireServeur);
  const ecran = ecranAffiche(params);
  const surPage = (e: EtapeParcours) => e.ecran === null || e.ecran === ecran;
  const [preparation, setPreparation] = useState(false);

  useEffect(() => {
    montes++;
    return () => {
      montes--;
      // Simple changement d'onglet : le bouton est remonté aussitôt. Sinon, la page est quittée : fin de la visite.
      finirSiQuittee(() => montes > 0, () => definir(null));
    };
  }, []);

  // Étapes sans bloc correspondant (aucune arrivée récente…) : écartées une fois pour toutes, sur tous les écrans.
  const demarrer = async () => {
    memoriserDepart();
    setPreparation(true);
    // Formulaire commencé : changer d'écran l'effacerait, la visite reste sur la page affichée.
    const etapes = document.querySelector("[data-saisie-en-cours]") ? toutes.filter(surPage) : toutes;
    const affichees = new Set(etapes.filter((e) => surPage(e) && (cibler(e) || enChargement())));
    const autres = [...new Set(etapes.filter((e) => !surPage(e)).map((e) => e.ecran))].filter((o) => o !== null);
    const pages = new Map(await Promise.all(autres.map(async (o) => [o, await lireEcran(o)] as const)));
    setPreparation(false);
    const visibles = etapes.filter((e) => {
      if (surPage(e) || e.ecran === null) return affichees.has(e);
      const page = pages.get(e.ecran);
      return !page || cibler(e, page);
    });
    if (montes > 0 && visibles.length > 0) definir({ etapes: visibles, n: 0, sens: 1 });
  };

  return (
    <>
      <button
        type="button"
        data-visite-guidee=""
        onClick={demarrer}
        disabled={preparation}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord px-3 text-xs text-texte-2 hover:border-bord-champ hover:text-texte disabled:cursor-progress disabled:opacity-60"
      >
        <CircleHelp size={14} aria-hidden="true" />
        {preparation ? "Préparation…" : "Visite guidée"}
      </button>
      {enCours && <Projecteur parcours={enCours} ici={surPage(enCours.etapes[enCours.n])} />}
    </>
  );
}

type Mesure = {
  /** Étape mesurée : une mesure de l'étape précédente ne sert jamais à placer la suivante. */
  n: number;
  /** Surbrillance, en pixels dans la fenêtre ; null tant que le bloc n'est pas à l'écran. */
  cadre: Cadre | null;
  bulle: Bulle;
  /** Le bloc existe dans la page, même défilé hors de l'écran. */
  trouve: boolean;
};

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

  useLayoutEffect(() => {
    if (!dialogue.current?.open) dialogue.current?.showModal();
  }, []);

  // Étape d'un autre écran : la page est ouverte ; le voile reste seul jusqu'à ce que le bloc y soit affiché.
  const lien = etape.ecran === null ? null : ADRESSES[etape.ecran];
  useEffect(() => {
    if (!ici && lien) return remonterPuis(() => router.push(lien, { scroll: false }));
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
      const hBulle = carte.current?.offsetHeight ?? 0;
      // Bloc disparu depuis le lancement : étape voisine, dans le même sens, sans changer le total.
      if (!ici || bloc || enChargement()) absentDepuis = null;
      else if (maintenant - (absentDepuis ??= maintenant) > ATTENTE_MS) {
        aller(n === 0 ? 1 : n + sens);
        return;
      }
      let m: Mesure = { n, trouve: false, cadre: null, bulle: { top: 0, left: 0, width: 0 } };
      if (bloc) {
        const haut = basBarre();
        let r = bloc.getBoundingClientRect();
        // Nouvelle étape ou mise en page modifiée : le bloc est ramené à l'écran. Un simple défilement ne déclenche rien.
        const mesures = [r.width, r.height, page.scrollHeight, page.clientWidth, page.clientHeight, hBulle, haut].map(Math.round).join();
        if (mesures !== disposition) {
          disposition = mesures;
          defilement.vers(destination(r, hBulle, haut));
          r = bloc.getBoundingClientRect();
        }
        if (r.width > 0) m = { n, trouve: true, ...placerEnRoute(r, defilement.reste(), hBulle, fenetre, haut) };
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
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            {derniere ? (
              <span />
            ) : (
              <button type="button" onClick={fermer} className="h-9 rounded-lg px-2 text-sm text-texte-2 hover:text-texte hover:underline">
                Passer
              </button>
            )}
            <div className="ml-auto flex gap-2">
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
