"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { chercherSalaries } from "./recherche";
import { MIN_RECHERCHE, type Personne } from "./types";

type Champ = "a" | "cc" | "cci";
const LIBELLES: Record<Champ, string> = { a: "À", cc: "Cc", cci: "Cci" };

/** Zone de réponse : À, Cc et Cci en badges, auto-complétion sur les salariés actifs. L'envoi sera paramétré plus tard. */
export function Redaction({
  titre,
  objet,
  initial,
  annuler,
}: {
  titre: string;
  objet: string;
  initial: { a: Personne[]; cc: Personne[] };
  annuler: string;
}) {
  const [champs, setChamps] = useState<Record<Champ, Personne[]>>({ a: initial.a, cc: initial.cc, cci: [] });
  const dejaChoisis = new Set(Object.values(champs).flat().map((p) => p.id));

  const ajouter = (c: Champ, p: Personne) => setChamps((s) => ({ ...s, [c]: [...s[c], p] }));
  const retirer = (c: Champ, id: number) => setChamps((s) => ({ ...s, [c]: s[c].filter((p) => p.id !== id) }));

  return (
    <section aria-label={titre} className="space-y-3 border-t border-bord px-5 py-4">
      <h3 className="font-titre text-base font-medium">{titre}</h3>
      <div className="divide-y divide-bord rounded-xl border border-bord">
        {(["a", "cc", "cci"] as const).map((c) => (
          <ChampDestinataires
            key={c}
            nom={c}
            libelle={LIBELLES[c]}
            personnes={champs[c]}
            exclus={dejaChoisis}
            onAjouter={(p) => ajouter(c, p)}
            onRetirer={(id) => retirer(c, id)}
          />
        ))}
        <div className="flex items-center gap-3 px-3 py-2 text-sm">
          <span className="w-10 shrink-0 text-texte-2">Objet</span>
          <span className="min-w-0 break-words">{objet}</span>
        </div>
      </div>
      <textarea
        rows={5}
        aria-label="Votre réponse"
        placeholder="Votre réponse…"
        className="w-full rounded-xl border border-bord-champ bg-fond p-3 text-sm"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled className="h-9 cursor-not-allowed rounded-lg bg-accent px-4 text-sm font-medium text-fond opacity-50">
          Envoyer
        </button>
        <Link href={annuler} className="text-sm text-texte-2 hover:text-texte">
          Annuler
        </Link>
        <span className="text-xs text-texte-2">L&apos;envoi des réponses sera paramétré prochainement.</span>
      </div>
    </section>
  );
}

function ChampDestinataires({
  nom,
  libelle,
  personnes,
  exclus,
  onAjouter,
  onRetirer,
}: {
  nom: Champ;
  libelle: string;
  personnes: Personne[];
  exclus: Set<number>;
  onAjouter: (p: Personne) => void;
  onRetirer: (id: number) => void;
}) {
  const [saisie, setSaisie] = useState("");
  const [resultats, setResultats] = useState<Personne[]>([]);
  const [actif, setActif] = useState(0);
  const [ouvert, setOuvert] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  const idListe = useId();
  const idChamp = useId();

  const suffisant = Array.from(saisie.trim()).length >= MIN_RECHERCHE;
  const suggestions = suffisant ? resultats.filter((p) => !exclus.has(p.id)) : [];

  // Recherche à chaque caractère dès le 3e ; une réponse arrivée après une saisie plus récente est ignorée.
  useEffect(() => {
    if (!suffisant) return;
    let annule = false;
    const minuterie = setTimeout(async () => {
      const r = await chercherSalaries(saisie);
      if (!annule) {
        setResultats(r);
        setActif(0);
      }
    }, 120);
    return () => {
      annule = true;
      clearTimeout(minuterie);
    };
  }, [saisie, suffisant]);

  const choisir = (p: Personne) => {
    onAjouter(p);
    setSaisie("");
    setResultats([]);
    champ.current?.focus();
  };

  const afficherListe = ouvert && suffisant && suggestions.length > 0;

  return (
    <div className="relative flex items-start gap-3 px-3 py-2 text-sm">
      <label htmlFor={idChamp} className="w-10 shrink-0 pt-1 text-texte-2">
        {libelle}
      </label>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {personnes.map((p) => (
          <span key={p.id} className="inline-flex items-center gap-1 rounded-full border border-bord-champ bg-surface-2 py-0.5 pr-1 pl-2.5 text-xs">
            {p.nom}
            <input type="hidden" name={nom} value={p.id} />
            <button
              type="button"
              onClick={() => onRetirer(p.id)}
              aria-label={`Retirer ${p.nom} du champ ${libelle}`}
              className="grid size-5 place-items-center rounded-full text-texte-2 hover:bg-fond hover:text-texte"
            >
              <X size={12} aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          ref={champ}
          id={idChamp}
          type="text"
          role="combobox"
          aria-expanded={afficherListe}
          aria-controls={idListe}
          aria-autocomplete="list"
          aria-activedescendant={afficherListe ? `${idListe}-${actif}` : undefined}
          autoComplete="off"
          value={saisie}
          placeholder={personnes.length ? "" : "Saisir au moins 3 lettres…"}
          onChange={(e) => {
            setSaisie(e.target.value);
            setOuvert(true);
          }}
          onFocus={() => setOuvert(true)}
          onBlur={() => setOuvert(false)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && saisie === "" && personnes.length) onRetirer(personnes[personnes.length - 1].id);
            if (!afficherListe) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActif((i) => (i + 1) % suggestions.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActif((i) => (i - 1 + suggestions.length) % suggestions.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              choisir(suggestions[Math.min(actif, suggestions.length - 1)]);
            } else if (e.key === "Escape") {
              setOuvert(false);
            }
          }}
          className="h-7 min-w-32 flex-1 bg-transparent outline-none placeholder:text-texte-2"
        />
      </div>
      {afficherListe && (
        <ul
          id={idListe}
          role="listbox"
          aria-label={`Suggestions pour ${libelle}`}
          className="absolute top-full right-3 left-16 z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border border-bord-champ bg-surface-2 p-1 shadow-2xl"
        >
          {suggestions.map((p, i) => (
            <li
              key={p.id}
              id={`${idListe}-${i}`}
              role="option"
              aria-selected={i === actif}
              // mousedown plutôt que click : le champ ne perd pas le focus avant la sélection.
              onMouseDown={(e) => {
                e.preventDefault();
                choisir(p);
              }}
              onMouseEnter={() => setActif(i)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 ${i === actif ? "bg-fond text-texte" : "text-texte-2"}`}
            >
              {p.nom}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
