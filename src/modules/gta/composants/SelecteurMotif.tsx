"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { comportementDefilement } from "@/core/visiteGuidee/defilement";
import {
  BriefcaseMedical,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  HeartHandshake,
  Lock,
  House,
  Plane,
  Search,
  Star,
  type LucideIcon,
} from "lucide-react";
import {
  CATEGORIES,
  DEBITS,
  LIBELLES_COURTS,
  LIBELLES_NATURE,
  LIBELLES_TYPE,
  categorieDe,
  formaterNombre,
  justificatifPour,
  type CleCategorie,
  type Nature,
  type TypeDemande,
} from "../donnees/types";
import type { Disponible } from "../donnees/calendrier";
import { estActif, type Eligibilites } from "../donnees/eligibilite";
import { correspond } from "../donnees/infosUtiles";

const ICONES: Record<CleCategorie, LucideIcon> = {
  PRESENCE: House,
  COMPTEURS: CalendarClock,
  FAMILLE: HeartHandshake,
  FORMATION: GraduationCap,
  DIVERS: BriefcaseMedical,
};

const CATEGORIES_ABSENCE = CATEGORIES.filter((c) => c.nature === "ABSENCE");

/** Favoris du collaborateur et bascule (épingler / désépingler), partagés par tous les sélecteurs. */
export type PropsFavoris = { favoris: readonly TypeDemande[]; onFavori: (t: TypeDemande) => void };

/** Éligibilité de chaque motif pour le profil connecté : masqué, grisé avec sa raison, ou actif. */
type PropsEligibilite = { eligibilites: Eligibilites };

/** « 0,6 j dispo » : solde du compteur que le motif débite, demandes en attente déduites ; null s'il n'en débite aucun. */
function soldeDispo(t: TypeDemande, disponible: Disponible): { texte: string; fort: boolean } | null {
  const debit = DEBITS[t];
  if (!debit) return null;
  const solde = Math.max(0, disponible[debit.compteur]);
  return { texte: `${formaterNombre(solde)} ${debit.unite} dispo`, fort: solde === 0 };
}

/** Courte indication à droite d'un motif : solde disponible du compteur débité, ou justificatif attendu. */
function indication(t: TypeDemande, disponible: Disponible): { texte: string; fort: boolean } | null {
  const solde = soldeDispo(t, disponible);
  if (solde) return solde;
  const j = justificatifPour(t);
  if (j === "OBLIGATOIRE") return { texte: "Justificatif requis", fort: true };
  if (j === "FACULTATIF") return { texte: "Justificatif possible", fort: false };
  return null;
}

/** Étoile ★ : épingle ou désépingle le motif dans « Mes favoris ». */
export function Etoile({ type, favoris, onFavori }: { type: TypeDemande } & PropsFavoris) {
  const actif = favoris.includes(type);
  return (
    <button
      type="button"
      onClick={() => onFavori(type)}
      aria-pressed={actif}
      aria-label={`${actif ? "Retirer" : "Ajouter"} « ${LIBELLES_TYPE[type]} » ${actif ? "des" : "aux"} favoris`}
      title={actif ? "Retirer des favoris" : "Ajouter aux favoris"}
      className={`grid size-8 shrink-0 place-items-center rounded-lg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent ${
        actif ? "text-alerte" : "text-texte-2/60 hover:text-texte"
      }`}
    >
      <Star size={16} aria-hidden="true" fill={actif ? "currentColor" : "none"} />
    </button>
  );
}

/**
 * Barre « Mes favoris » : un clic choisit la bonne nature et présélectionne le motif. Toujours sur une ligne, de hauteur fixe :
 * épingler ou désépingler un motif ne déplace pas le reste de la modale. Un fondu et une flèche signalent les favoris masqués.
 * Le défilement ne bouge pas non plus : les favoris visibles restent en place, ou glissent si leur place change.
 */
export function BarreFavoris({ favoris, valeur, onChoisir }: { favoris: readonly TypeDemande[]; valeur: TypeDemande; onChoisir: (t: TypeDemande) => void }) {
  const piste = useRef<HTMLDivElement>(null);
  /** Position à l'écran de chaque favori au dernier affichage. */
  const positions = useRef(new Map<string, number>());
  const cle = favoris.join();
  const [masques, setMasques] = useState({ avant: false, apres: false });

  useEffect(() => {
    const p = piste.current;
    if (!p) return;
    const mesurer = () => {
      const avant = p.scrollLeft > 1;
      const apres = p.scrollLeft + p.clientWidth < p.scrollWidth - 1;
      setMasques((m) => (m.avant === avant && m.apres === apres ? m : { avant, apres }));
      positions.current = releverFavoris(p);
    };
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(p);
    if (p.firstElementChild) observateur.observe(p.firstElementChild);
    p.addEventListener("scroll", mesurer, { passive: true });
    return () => {
      observateur.disconnect();
      p.removeEventListener("scroll", mesurer);
    };
  }, []);

  // Liste modifiée : le premier favori visible garde sa place, ceux qui doivent bouger glissent au lieu de sauter.
  useLayoutEffect(() => {
    const p = piste.current;
    if (!p) return;
    const avant = positions.current;
    const repere = [...releverFavoris(p)].find(([t]) => (avant.get(t) ?? -1) >= 0);
    if (repere) p.scrollLeft += repere[1] - avant.get(repere[0])!;
    const apres = releverFavoris(p);
    if (comportementDefilement() === "smooth") {
      for (const li of p.querySelectorAll<HTMLElement>("[data-favori]")) {
        const t = li.dataset.favori!;
        const ecart = (avant.get(t) ?? apres.get(t)!) - apres.get(t)!;
        if (Math.abs(ecart) > 1) li.animate([{ transform: `translateX(${ecart}px)` }, { transform: "none" }], { duration: 200, easing: "ease-out" });
      }
    }
    positions.current = apres;
  }, [cle]);

  const defiler = (sens: 1 | -1) => piste.current?.scrollBy({ left: sens * piste.current.clientWidth * 0.7, behavior: comportementDefilement() });
  const fondu = `linear-gradient(to right, ${masques.avant ? "transparent, #000 2.5rem" : "#000"}, ${masques.apres ? "#000 calc(100% - 2.5rem), transparent" : "#000"})`;

  return (
    <div className="flex h-12 items-center gap-3 rounded-xl border border-bord bg-surface-2/40 px-3">
      <p className="flex shrink-0 items-center gap-1.5 text-xs font-medium tracking-wide text-texte-2 uppercase">
        <Star size={12} aria-hidden="true" fill="currentColor" className="text-alerte" />
        <span className="max-sm:sr-only">Mes favoris</span>
      </p>
      <div className="relative min-w-0 flex-1">
        {/* Barre de défilement masquée : son apparition changerait la hauteur. `p-1` laisse la place au contour de focus. */}
        <div ref={piste} className="-mx-1 overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:none]" style={{ maskImage: fondu }}>
          <div className="w-max min-w-full">
            {favoris.length === 0 ? (
              <p className="flex h-8 w-0 min-w-full items-center text-xs text-texte-2">Épinglez un motif avec ★ pour le retrouver ici.</p>
            ) : (
              <ul className="flex gap-2">
                {favoris.map((t) => {
                  const choisi = t === valeur;
                  const c = categorieDe(t);
                  return (
                    <li key={t} data-favori={t} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => onChoisir(t)}
                        aria-pressed={choisi}
                        title={`${LIBELLES_TYPE[t]} · ${LIBELLES_NATURE[c.nature]}`}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                          choisi
                            ? "border-transparent degrade-action font-medium text-white"
                            : "border-bord-champ text-texte-2 hover:border-accent/60 hover:text-texte"
                        }`}
                      >
                        <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: choisi ? "#fff" : c.couleur }} />
                        {LIBELLES_COURTS[t]}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
        {masques.avant && <FlecheFavoris sens={-1} onClick={() => defiler(-1)} />}
        {masques.apres && <FlecheFavoris sens={1} onClick={() => defiler(1)} />}
      </div>
    </div>
  );
}

/** Position de chaque favori dans la partie visible de la barre (négative : masqué à gauche). */
const releverFavoris = (piste: HTMLElement) =>
  new Map([...piste.querySelectorAll<HTMLElement>("[data-favori]")].map((li) => [li.dataset.favori!, li.offsetLeft - piste.scrollLeft]));

/** Raccourci de souris (masqué sur écran tactile, où la barre glisse au doigt) : au clavier, la tabulation fait déjà défiler la barre. */
function FlecheFavoris({ sens, onClick }: { sens: 1 | -1; onClick: () => void }) {
  const Icone = sens === 1 ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      onClick={onClick}
      className={`absolute top-1/2 grid pointer-coarse:hidden size-7 -translate-y-1/2 place-items-center rounded-lg border border-bord bg-surface text-texte-2 hover:border-bord-champ hover:text-texte ${
        sens === 1 ? "-right-1" : "-left-1"
      }`}
    >
      <Icone size={14} />
    </button>
  );
}

/** Pilules [ Présence & Activité ] [ Absence ] (boutons radio natifs : flèches du clavier). */
export function ChoixNature({ nature, onChange }: { nature: Nature; onChange: (n: Nature) => void }) {
  const id = useId();
  const icones: Record<Nature, LucideIcon> = { PRESENCE: House, ABSENCE: Plane };
  return (
    <fieldset>
      <legend className="sr-only">Nature de la demande</legend>
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-bord-champ bg-fond p-1">
        {(["PRESENCE", "ABSENCE"] as const).map((n) => {
          const Icone = icones[n];
          return (
            <label
              key={n}
              className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm text-texte-2 transition-colors hover:text-texte has-checked:bg-(image:--degrade-action) has-checked:font-medium has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input type="radio" name={`${id}-nature`} value={n} checked={nature === n} onChange={() => onChange(n)} className="sr-only" />
              <Icone size={16} aria-hidden="true" />
              {LIBELLES_NATURE[n]}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

const PRESENCE: { type: TypeDemande; icone: LucideIcon; description: string }[] = [
  { type: "TELETRAVAIL", icone: House, description: "Journée ou demi-journée de travail à distance" },
  { type: "HEURES_SUP", icone: Clock, description: "Déclaration créditée en récupération après validation" },
];

/** « Présence & Activité » : Télétravail ou Heures supplémentaires, en cartes. */
export function ChoixPresence({
  valeur,
  onChange,
  eligibilites,
  ...favoris
}: { valeur: TypeDemande; onChange: (t: TypeDemande) => void } & PropsFavoris & PropsEligibilite) {
  const id = useId();
  // Heures supplémentaires masquées pour un stagiaire, grisées avec leur explication en forfait jours.
  const cartes = PRESENCE.filter(({ type }) => eligibilites[type].etat !== "MASQUE");
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Motif</legend>
      <div className={`grid gap-3 ${cartes.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {cartes.map(({ type, icone: Icone, description }) => {
          const e = eligibilites[type];
          const inactif = e.etat === "DESACTIVE";
          return (
            <div
              key={type}
              className={`relative flex items-start rounded-xl border border-bord-champ bg-fond transition-colors has-checked:border-accent has-checked:bg-accent/10 has-focus-visible:outline-2 has-focus-visible:outline-accent ${
                inactif ? "opacity-55" : "hover:border-accent/60"
              }`}
            >
              <label className={`flex flex-1 items-start gap-3 p-3 pr-1 ${inactif ? "cursor-not-allowed" : "cursor-pointer"}`}>
                <input
                  type="radio"
                  name={`${id}-presence`}
                  value={type}
                  checked={valeur === type}
                  disabled={inactif}
                  onChange={() => onChange(type)}
                  className="sr-only"
                />
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-alerte/15 text-alerte">
                  <Icone size={18} />
                </span>
                <span>
                  <span className="block text-sm font-medium">{LIBELLES_TYPE[type]}</span>
                  <span className="block text-xs text-texte-2">{e.etat === "DESACTIVE" ? e.raison : description}</span>
                </span>
              </label>
              {(!inactif || favoris.favoris.includes(type)) && (
                <div className="p-1.5">
                  <Etoile type={type} {...favoris} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * « Absence » : un bouton affiche le motif choisi et ouvre la liste flottante des 4 catégories d'absence (`ListeMotifs`),
 * au-dessus du formulaire qui ne bouge pas. Un clic à l'extérieur ou Échap ferme la liste, jamais la modale.
 */
export function SelecteurMotif({
  valeur,
  onChange,
  eligibilites,
  disponible,
  ...favoris
}: { valeur: TypeDemande; onChange: (t: TypeDemande) => void; disponible: Disponible } & PropsFavoris & PropsEligibilite) {
  const id = useId();
  const [ouvert, setOuvert] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const categorie = categorieDe(valeur);
  const Icone = ICONES[categorie.cle];
  const solde = soldeDispo(valeur, disponible);

  const refermer = () => {
    setOuvert(false);
    bouton.current?.focus({ preventScroll: true });
  };

  // Écoute au niveau de la fenêtre, avant la modale : Échap ou un clic sur son fond la fermerait et perdrait la saisie.
  useEffect(() => {
    if (!ouvert) return;
    const surTouche = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setOuvert(false);
      bouton.current?.focus({ preventScroll: true });
    };
    const surClic = (e: MouseEvent) => {
      if (!(e.target instanceof Node) || zone.current?.contains(e.target)) return;
      if (e.target instanceof HTMLDialogElement) e.stopPropagation();
      setOuvert(false);
    };
    window.addEventListener("keydown", surTouche, true);
    window.addEventListener("click", surClic, true);
    return () => {
      window.removeEventListener("keydown", surTouche, true);
      window.removeEventListener("click", surClic, true);
    };
  }, [ouvert]);

  return (
    <div
      ref={zone}
      // Tabulation hors de la liste : elle se referme. Un clic est traité plus haut.
      onBlur={(e) => {
        const vers = e.relatedTarget;
        if (vers && !e.currentTarget.contains(vers) && !vers.contains(e.currentTarget)) setOuvert(false);
      }}
    >
      <p id={`${id}-libelle`} className="mb-2 text-sm font-medium">
        Motif
      </p>
      <button
        ref={bouton}
        type="button"
        aria-expanded={ouvert}
        aria-controls={ouvert ? `${id}-liste` : undefined}
        aria-labelledby={`${id}-libelle ${id}-valeur${solde ? ` ${id}-solde` : ""}`}
        onClick={() => setOuvert((o) => !o)}
        className={`flex min-h-12 w-full items-center gap-3 rounded-xl border bg-fond px-3 py-2 text-left transition-colors hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-accent ${
          ouvert ? "border-accent/60" : "border-bord-champ"
        }`}
      >
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-lg"
          style={{ backgroundColor: `${categorie.couleur}26`, color: categorie.couleur }}
        >
          <Icone size={16} />
        </span>
        <span id={`${id}-valeur`} className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{LIBELLES_TYPE[valeur]}</span>
          <span className="block truncate text-xs text-texte-2">{categorie.libelle}</span>
        </span>
        {solde && (
          <span
            id={`${id}-solde`}
            className={`shrink-0 rounded-full border px-2 py-0.5 text-xs tabular-nums ${solde.fort ? "border-alerte/50 bg-alerte/10 text-alerte" : "border-bord text-texte"}`}
          >
            {solde.texte}
          </span>
        )}
        <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-texte-2 transition-transform ${ouvert ? "rotate-180" : ""}`} />
      </button>

      {ouvert && (
        <ListeMotifs
          id={`${id}-liste`}
          ancre={bouton}
          valeur={valeur}
          onChange={onChange}
          refermer={refermer}
          eligibilites={eligibilites}
          disponible={disponible}
          {...favoris}
        />
      )}
    </div>
  );
}

/** Hauteur maximale de la liste, marge gardée avec les bords de l'écran et hauteur en dessous de laquelle elle s'ouvre vers le haut. */
const HAUTEUR_LISTE = 384;
const MARGE = 8;
const HAUTEUR_CONFORT = 240;

/**
 * Colle la liste sous le bouton, ou au-dessus s'il y a plus de place. En bas, elle s'arrête à la zone de saisie (`data-zone-saisie`) :
 * les boutons « Annuler », « Enregistrer en brouillon » et « Soumettre » ne sont jamais recouverts. Mesure l'écran réellement visible (clavier d'un téléphone déduit).
 * Vers le haut, la hauteur est fixe : le champ de recherche ne se déplace pas pendant la saisie.
 */
function placer(liste: HTMLElement, ancre: HTMLElement) {
  const a = ancre.getBoundingClientRect();
  const vue = window.visualViewport;
  const haut = vue?.offsetTop ?? 0;
  const zone = ancre.closest("[data-zone-saisie]")?.getBoundingClientRect();
  const bas = Math.min(haut + (vue?.height ?? window.innerHeight), zone?.bottom ?? Infinity);
  // Bouton sorti de la zone par le défilement : la liste reste au bord, toujours visible.
  const sousBouton = Math.max(a.bottom, haut, zone?.top ?? 0);
  const surBouton = Math.min(a.top, bas);
  const dessous = bas - sousBouton - 2 * MARGE;
  const dessus = surBouton - haut - 2 * MARGE;
  const versLeHaut = dessous < HAUTEUR_CONFORT && dessus > dessous;
  const hauteur = `${Math.min(HAUTEUR_LISTE, Math.max(0, versLeHaut ? dessus : dessous))}px`;
  Object.assign(liste.style, {
    left: `${a.left}px`,
    width: `${a.width}px`,
    top: versLeHaut ? "auto" : `${sousBouton + MARGE}px`,
    bottom: versLeHaut ? `${document.documentElement.clientHeight - surBouton + MARGE}px` : "auto",
    height: versLeHaut ? hauteur : "auto",
    maxHeight: hauteur,
  });
}

/**
 * Liste flottante des motifs d'absence. `popover` : affichée au premier plan du navigateur, donc jamais coupée par la modale qui défile.
 * Recherche en haut (sans casse ni accents ; Entrée choisit le premier motif trouvé), puis des boutons radio natifs
 * (flèches pour parcourir, Entrée pour choisir), chacun avec son étoile ★. Montée à chaque ouverture : la recherche repart vide.
 */
function ListeMotifs({
  id,
  ancre,
  valeur,
  onChange,
  refermer,
  eligibilites,
  disponible,
  ...favoris
}: {
  id: string;
  ancre: RefObject<HTMLButtonElement | null>;
  valeur: TypeDemande;
  onChange: (t: TypeDemande) => void;
  refermer: () => void;
  disponible: Disponible;
} & PropsFavoris &
  PropsEligibilite) {
  const liste = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const motifs = useRef<HTMLDivElement>(null);
  const [recherche, setRecherche] = useState("");

  // Motifs hors profil (ex. « Contrat école » hors alternance) retirés ; catégorie vide non affichée.
  const groupes = CATEGORIES_ABSENCE.map((c) => ({
    ...c,
    types: c.types.filter(
      (t) => eligibilites[t].etat !== "MASQUE" && correspond(`${LIBELLES_TYPE[t]} ${LIBELLES_COURTS[t]} ${c.libelle}`, recherche),
    ),
  })).filter((c) => c.types.length > 0);
  const trouves = groupes.flatMap((c) => c.types);

  useLayoutEffect(() => {
    const l = liste.current;
    const a = ancre.current;
    if (!l || !a) return;
    l.showPopover();
    const suivre = () => placer(l, a);
    suivre();
    const choisi = l.querySelector<HTMLInputElement>("input:checked");
    // Motif choisi centré. Pas de `scrollIntoView`, qui ferait aussi défiler le cadre et rognerait le champ de recherche.
    const ligne = choisi?.closest("[data-motif]")?.getBoundingClientRect();
    const m = motifs.current;
    if (ligne && m) {
      const cadre = m.getBoundingClientRect();
      m.scrollTop += ligne.top - cadre.top - (cadre.height - ligne.height) / 2;
    }
    // Écran tactile : pas de focus dans la recherche, qui ouvrirait le clavier par-dessus la liste.
    const cible = window.matchMedia("(pointer: fine)").matches ? champ.current : (choisi ?? l);
    cible?.focus({ preventScroll: true });

    // Le défilement du formulaire, un redimensionnement ou le clavier d'un téléphone déplacent le bouton : la liste le suit.
    const surDefilement = (e: Event) => {
      if (!(e.target instanceof Node && l.contains(e.target))) suivre();
    };
    const observateur = new ResizeObserver(suivre);
    observateur.observe(a);
    // Un motif parcouru au clavier peut ajouter la zone de justificatif : la modale grandit et se recentre.
    const zone = a.closest("[data-zone-saisie]");
    if (zone) observateur.observe(zone);
    window.addEventListener("scroll", surDefilement, true);
    window.addEventListener("resize", suivre);
    window.visualViewport?.addEventListener("resize", suivre);
    return () => {
      observateur.disconnect();
      window.removeEventListener("scroll", surDefilement, true);
      window.removeEventListener("resize", suivre);
      window.visualViewport?.removeEventListener("resize", suivre);
    };
  }, [ancre]);

  const surTouche = (e: KeyboardEvent) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    const dansRecherche = e.target === champ.current;
    if (e.key === "Enter") {
      // Entrée validerait le formulaire (sur une étoile, qui n'est pas un champ, elle l'active).
      e.preventDefault();
      if (!dansRecherche) onChange(e.target.value as TypeDemande);
      else if (recherche.trim()) {
        const premier = trouves.find((t) => estActif(eligibilites, t));
        if (!premier) return;
        onChange(premier);
      }
      refermer();
    } else if (e.key === "ArrowDown" && dansRecherche) {
      e.preventDefault();
      const l = liste.current;
      (l?.querySelector<HTMLInputElement>("input:checked") ?? l?.querySelector<HTMLInputElement>("input[type=radio]:enabled"))?.focus();
    }
  };

  return (
    <div
      ref={liste}
      id={id}
      popover="manual"
      role="group"
      aria-label="Choisir un motif"
      tabIndex={-1}
      onKeyDown={surTouche}
      className="fixed inset-auto m-0 flex flex-col overflow-clip rounded-xl border border-bord-champ bg-surface text-texte shadow-[0_16px_40px_rgb(5_8_22/0.4)] outline-none transition-opacity duration-150 motion-reduce:transition-none starting:opacity-0"
    >
      <div className="relative shrink-0 border-b border-bord p-2">
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-texte-2" />
        {/* 16 px sur téléphone : en dessous, iOS agrandit la page à la saisie. Sans `name` : jamais envoyé avec le formulaire. */}
        <input
          ref={champ}
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Rechercher un motif"
          aria-label="Rechercher un motif"
          autoComplete="off"
          enterKeyHint="done"
          className="h-10 w-full rounded-lg border border-bord-champ bg-fond pr-3 pl-9 text-base text-texte placeholder:text-texte-2 sm:text-sm"
        />
      </div>
      <p role="status" className="sr-only">
        {recherche.trim() && trouves.length > 0 ? `${trouves.length} motif${trouves.length > 1 ? "s" : ""}` : ""}
      </p>
      <div ref={motifs} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {trouves.length === 0 && (
          <p role="status" className="px-2 py-6 text-center text-sm text-texte-2">
            Aucun motif ne correspond à « {recherche.trim()} ».
          </p>
        )}
        {groupes.map((c) => {
          const IconeCategorie = ICONES[c.cle];
          return (
            <fieldset key={c.cle} className="mb-1 last:mb-0">
              <legend className="flex w-full items-center gap-2 px-2 pt-2 pb-1.5 text-xs font-medium tracking-wide text-texte-2 uppercase">
                <IconeCategorie size={14} aria-hidden="true" style={{ color: c.couleur }} />
                {c.libelle}
              </legend>
              <div className="space-y-0.5">
                {c.types.map((t) => {
                  const e = eligibilites[t];
                  const inactif = e.etat === "DESACTIVE";
                  const info = indication(t, disponible);
                  return (
                    <div
                      key={t}
                      data-motif={t}
                      className={`group flex items-center gap-1 rounded-lg pr-1 text-sm text-texte-2 has-checked:bg-surface-2 has-checked:text-texte has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-accent ${
                        inactif ? "" : "hover:bg-surface-2 hover:text-texte"
                      }`}
                    >
                      <label className={`flex min-w-0 flex-1 items-center gap-3 px-2 py-2 ${inactif ? "cursor-not-allowed" : "cursor-pointer"}`}>
                        <input
                          type="radio"
                          name={id}
                          value={t}
                          checked={valeur === t}
                          disabled={inactif}
                          onChange={() => onChange(t)}
                          // Un clic de souris (detail > 0) choisit et referme ; les flèches du clavier ne font que parcourir.
                          onClick={(e) => {
                            if (e.detail > 0) refermer();
                          }}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className="h-5 w-1 shrink-0 rounded-full bg-bord-champ group-has-checked:bg-(image:--degrade-v)"
                        />
                        <span className={`flex-1 ${inactif ? "opacity-55" : ""}`}>{LIBELLES_TYPE[t]}</span>
                        {e.etat === "DESACTIVE" ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-bord px-2 py-0.5 text-[11px] text-texte-2">
                            <Lock size={11} aria-hidden="true" />
                            {e.raison}
                          </span>
                        ) : (
                          info && (
                            <span
                              className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] ${
                                info.fort ? "border-alerte/50 bg-alerte/10 text-alerte" : "border-bord text-texte-2"
                              }`}
                            >
                              {info.texte}
                            </span>
                          )
                        )}
                        <Check size={16} aria-hidden="true" className="shrink-0 text-accent opacity-0 group-has-checked:opacity-100" />
                      </label>
                      {/* Pas d'épinglage d'un motif grisé ; un favori déjà épinglé reste désépinglable. */}
                      {!inactif || favoris.favoris.includes(t) ? (
                        <Etoile type={t} {...favoris} />
                      ) : (
                        <span aria-hidden="true" className="size-8 shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}
