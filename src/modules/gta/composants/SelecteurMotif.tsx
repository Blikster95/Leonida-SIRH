"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { BriefcaseMedical, CalendarClock, Check, ChevronDown, Clock, GraduationCap, HeartHandshake, type LucideIcon } from "lucide-react";
import { CATEGORIES, DEBITS, LIBELLES_TYPE, categorieDe, justificatifPour, type CleCategorie, type TypeDemande } from "../donnees/types";

const ICONES: Record<CleCategorie, LucideIcon> = {
  COMPTEURS: CalendarClock,
  FAMILLE: HeartHandshake,
  FORMATION: GraduationCap,
  DIVERS: BriefcaseMedical,
  DECLARATION: Clock,
};

/** Courte indication à droite d'un motif : compteur débité ou justificatif attendu. */
function indication(t: TypeDemande): { texte: string; fort: boolean } | null {
  const debit = DEBITS[t];
  if (debit) return { texte: `Débite ${debit.compteur === "RECUP" ? "Récup" : debit.compteur}`, fort: false };
  const j = justificatifPour(t);
  if (j === "OBLIGATOIRE") return { texte: "Justificatif requis", fort: true };
  if (j === "FACULTATIF") return { texte: "Justificatif possible", fort: false };
  return null;
}

/**
 * Sélecteur de motif aux couleurs de la modale : un bouton affiche le motif choisi, et déroule sous lui
 * les 4 catégories d'absence (puis la déclaration d'heures sup). Les motifs sont des boutons radio natifs
 * (flèches pour parcourir, Entrée ou Échap pour refermer). La valeur part dans le champ caché `type`.
 */
export function SelecteurMotif({ valeur, onChange }: { valeur: TypeDemande; onChange: (t: TypeDemande) => void }) {
  const id = useId();
  const [ouvert, setOuvert] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const panneau = useRef<HTMLDivElement>(null);
  const categorie = categorieDe(valeur);
  const Icone = ICONES[categorie.cle];

  // À l'ouverture, le focus va sur le motif sélectionné.
  useEffect(() => {
    if (ouvert) panneau.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
  }, [ouvert]);

  const refermer = () => {
    setOuvert(false);
    bouton.current?.focus();
  };

  const surTouche = (e: KeyboardEvent) => {
    // Entrée validerait le formulaire, Échap fermerait la modale : ici, ils referment seulement la liste.
    if (e.key === "Enter" || e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      refermer();
    }
  };

  return (
    <div>
      <input type="hidden" name="type" value={valeur} />
      <p id={`${id}-libelle`} className="mb-2 text-sm font-medium">
        Motif
      </p>
      <button
        ref={bouton}
        type="button"
        aria-expanded={ouvert}
        aria-controls={`${id}-liste`}
        aria-labelledby={`${id}-libelle ${id}-valeur`}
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
        <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-texte-2 transition-transform ${ouvert ? "rotate-180" : ""}`} />
      </button>

      <div
        ref={panneau}
        id={`${id}-liste`}
        hidden={!ouvert}
        onKeyDown={surTouche}
        className="mt-2 max-h-80 overflow-y-auto overscroll-contain rounded-xl border border-bord bg-surface-2/60 p-2 shadow-[0_12px_32px_rgb(5_8_22/0.35)] backdrop-blur-md"
      >
        {CATEGORIES.map((c) => {
          const IconeCategorie = ICONES[c.cle];
          return (
            <fieldset key={c.cle} className="mb-1 last:mb-0">
              <legend className="flex w-full items-center gap-2 px-2 pt-2 pb-1.5 text-xs font-medium tracking-wide text-texte-2 uppercase">
                <IconeCategorie size={14} aria-hidden="true" style={{ color: c.couleur }} />
                {c.libelle}
              </legend>
              <div className="space-y-0.5">
                {c.types.map((t) => {
                  const info = indication(t);
                  return (
                    <label
                      key={t}
                      className="group flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte has-checked:bg-surface-2 has-checked:text-texte has-focus-visible:outline-2 has-focus-visible:outline-accent"
                    >
                      <input
                        type="radio"
                        name={`${id}-motif`}
                        value={t}
                        checked={valeur === t}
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
                      <span className="flex-1">{LIBELLES_TYPE[t]}</span>
                      {info && (
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] ${
                            info.fort ? "border-alerte/50 bg-alerte/10 text-alerte" : "border-bord text-texte-2"
                          }`}
                        >
                          {info.texte}
                        </span>
                      )}
                      <Check size={16} aria-hidden="true" className="shrink-0 text-accent opacity-0 group-has-checked:opacity-100" />
                    </label>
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
