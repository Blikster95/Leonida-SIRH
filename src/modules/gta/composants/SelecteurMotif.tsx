"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  BriefcaseMedical,
  CalendarClock,
  Check,
  ChevronDown,
  Clock,
  GraduationCap,
  HeartHandshake,
  Lock,
  House,
  Plane,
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
import type { Eligibilites } from "../donnees/eligibilite";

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

/** Barre « Mes favoris » : un clic choisit la bonne nature et présélectionne le motif. */
export function BarreFavoris({ favoris, valeur, onChoisir }: { favoris: readonly TypeDemande[]; valeur: TypeDemande; onChoisir: (t: TypeDemande) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-bord bg-surface-2/40 px-3 py-2">
      <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-texte-2 uppercase">
        <Star size={12} aria-hidden="true" fill="currentColor" className="text-alerte" />
        Mes favoris
      </p>
      {favoris.length === 0 ? (
        <p className="text-xs text-texte-2">Épinglez un motif avec l’étoile ★ pour le retrouver ici en un clic.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {favoris.map((t) => {
            const choisi = t === valeur;
            const c = categorieDe(t);
            return (
              <li key={t}>
                <button
                  type="button"
                  onClick={() => onChoisir(t)}
                  aria-pressed={choisi}
                  title={`${LIBELLES_TYPE[t]} · ${LIBELLES_NATURE[c.nature]}`}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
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
 * « Absence » : un bouton affiche le motif choisi et déroule sous lui les 4 catégories d'absence. Les motifs sont
 * des boutons radio natifs (flèches pour parcourir, Entrée ou Échap pour refermer), chacun avec son étoile ★.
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
  const panneau = useRef<HTMLDivElement>(null);
  const categorie = categorieDe(valeur);
  const Icone = ICONES[categorie.cle];
  const solde = soldeDispo(valeur, disponible);

  // À l'ouverture, le focus va sur le motif sélectionné.
  useEffect(() => {
    if (ouvert) panneau.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
  }, [ouvert]);

  const refermer = () => {
    setOuvert(false);
    bouton.current?.focus();
  };

  const surTouche = (e: KeyboardEvent) => {
    // Échap fermerait la modale ; Entrée sur un motif validerait le formulaire (sur une étoile, elle l'active).
    const surMotif = e.target instanceof HTMLInputElement;
    if (e.key === "Escape" || (e.key === "Enter" && surMotif)) {
      e.preventDefault();
      e.stopPropagation();
      refermer();
    }
  };

  return (
    <div>
      <p id={`${id}-libelle`} className="mb-2 text-sm font-medium">
        Motif
      </p>
      <button
        ref={bouton}
        type="button"
        aria-expanded={ouvert}
        aria-controls={`${id}-liste`}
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

      <div
        ref={panneau}
        id={`${id}-liste`}
        hidden={!ouvert}
        onKeyDown={surTouche}
        className="mt-2 max-h-80 overflow-y-auto overscroll-contain rounded-xl border border-bord bg-surface-2/60 p-2 shadow-[0_12px_32px_rgb(5_8_22/0.35)] backdrop-blur-md"
      >
        {CATEGORIES_ABSENCE.map((c) => {
          const IconeCategorie = ICONES[c.cle];
          // Motifs hors profil (ex. « Contrat école » hors alternance) retirés ; catégorie vide non affichée.
          const types = c.types.filter((t) => eligibilites[t].etat !== "MASQUE");
          if (types.length === 0) return null;
          return (
            <fieldset key={c.cle} className="mb-1 last:mb-0">
              <legend className="flex w-full items-center gap-2 px-2 pt-2 pb-1.5 text-xs font-medium tracking-wide text-texte-2 uppercase">
                <IconeCategorie size={14} aria-hidden="true" style={{ color: c.couleur }} />
                {c.libelle}
              </legend>
              <div className="space-y-0.5">
                {types.map((t) => {
                  const e = eligibilites[t];
                  const inactif = e.etat === "DESACTIVE";
                  const info = indication(t, disponible);
                  return (
                    <div
                      key={t}
                      className={`group flex items-center gap-1 rounded-lg pr-1 text-sm text-texte-2 has-checked:bg-surface-2 has-checked:text-texte has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-accent ${
                        inactif ? "" : "hover:bg-surface-2 hover:text-texte"
                      }`}
                    >
                      <label className={`flex min-w-0 flex-1 items-center gap-3 px-2 py-2 ${inactif ? "cursor-not-allowed" : "cursor-pointer"}`}>
                        <input
                          type="radio"
                          name={`${id}-motif`}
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
