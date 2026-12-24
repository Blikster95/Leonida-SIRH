"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, LoaderCircle, Send, Star, X } from "lucide-react";
import { envoyerMessage } from "./messagerie";
import { PiecesJointesBrouillon } from "./PiecesJointesBrouillon";
import { chercherSalaries } from "./recherche";
import { commencePar, MIN_RECHERCHE, type Favori, type Personne } from "./types";

type Champ = "a" | "cc" | "cci";
const LIBELLES: Record<Champ, string> = { a: "À", cc: "Cc", cci: "Cci" };

/**
 * Rédaction d'un nouveau message ou d'une réponse : À, Cc et Cci en badges (auto-complétion sur les salariés actifs),
 * objet, corps et pièces jointes (25 Mo au total). Bandeau « Favoris » : un clic ajoute le contact au champ où se trouve
 * le curseur (À par défaut) ; les favoris passent aussi en tête de l'auto-complétion.
 * L'envoi est réel : le message part en base, puis s'ouvre dans « Envoyés ».
 */
export function Redaction({
  titre,
  objet,
  initial,
  annuler,
  favoris = [],
  cadre = false,
}: {
  titre: string;
  objet: string;
  initial: { a: Personne[]; cc: Personne[] };
  annuler: string;
  /** Contacts favoris du salarié connecté. */
  favoris?: Favori[];
  /** Nouveau message : panneau autonome encadré (et non zone sous un mail ouvert). */
  cadre?: boolean;
}) {
  const [champs, setChamps] = useState<Record<Champ, Personne[]>>({ a: initial.a, cc: initial.cc, cci: [] });
  const [etat, envoyer, enCours] = useActionState(envoyerMessage, null);
  const [televersement, setTeleversement] = useState(false);
  // Champ destinataire où se trouve le curseur (null : aucun, les favoris vont alors dans « À »).
  const [champActif, setChampActif] = useState<Champ | null>(null);
  const dejaChoisis = new Set(Object.values(champs).flat().map((p) => p.id));
  const sansDestinataire = dejaChoisis.size === 0;

  const ajouter = (c: Champ, p: Personne) => setChamps((s) => ({ ...s, [c]: [...s[c], p] }));
  const retirer = (c: Champ, id: number) => setChamps((s) => ({ ...s, [c]: s[c].filter((p) => p.id !== id) }));

  return (
    <form
      // Soumission manuelle : en cas d'erreur, l'objet et le texte saisis ne sont pas effacés (pas de reset automatique).
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        startTransition(() => envoyer(donnees));
      }}
      aria-label={titre}
      className={`space-y-3 px-5 py-4 ${cadre ? "rounded-2xl border border-bord bg-surface" : "border-t border-bord"}`}
    >
      <h3 className={`font-titre font-medium ${cadre ? "text-xl" : "text-base"}`}>{titre}</h3>
      {favoris.length > 0 && (
        <BandeauFavoris favoris={favoris} choisis={dejaChoisis} cible={LIBELLES[champActif ?? "a"]} onChoisir={(p) => ajouter(champActif ?? "a", p)} />
      )}
      <div className="divide-y divide-bord rounded-xl border border-bord">
        {(["a", "cc", "cci"] as const).map((c) => (
          <ChampDestinataires
            key={c}
            nom={c}
            libelle={LIBELLES[c]}
            personnes={champs[c]}
            exclus={dejaChoisis}
            favoris={favoris}
            onFocus={() => setChampActif(c)}
            onBlur={() => setChampActif((a) => (a === c ? null : a))}
            onAjouter={(p) => ajouter(c, p)}
            onRetirer={(id) => retirer(c, id)}
          />
        ))}
        <label className="flex items-center gap-3 px-3 py-2 text-sm">
          <span className="w-10 shrink-0 text-texte-2">Objet</span>
          <input
            name="objet"
            required
            maxLength={200}
            defaultValue={objet}
            autoComplete="off"
            placeholder="Objet du message"
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            className="h-7 min-w-0 flex-1 bg-transparent outline-none placeholder:text-texte-2"
          />
        </label>
      </div>
      <textarea
        name="corps"
        rows={cadre ? 10 : 6}
        maxLength={20000}
        aria-label="Message"
        placeholder={cadre ? "Votre message…" : "Votre réponse…"}
        className="w-full rounded-xl border border-bord-champ bg-fond p-3 text-sm"
      />
      <PiecesJointesBrouillon onOccupe={setTeleversement} />
      {etat?.erreur && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" />
          {etat.erreur}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={enCours || televersement || sansDestinataire}
          className="degrade-action inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enCours ? <LoaderCircle size={16} aria-hidden="true" className="animate-spin" /> : <Send size={16} aria-hidden="true" />}
          {enCours ? "Envoi…" : "Envoyer"}
        </button>
        <Link href={annuler} className="text-sm text-texte-2 hover:text-texte">
          Annuler
        </Link>
        {televersement && <span className="text-xs text-texte-2">Téléversement des pièces jointes en cours…</span>}
        {!televersement && sansDestinataire && <span className="text-xs text-texte-2">Ajoutez au moins un destinataire.</span>}
      </div>
    </form>
  );
}

function ChampDestinataires({
  nom,
  libelle,
  personnes,
  exclus,
  favoris,
  onFocus,
  onBlur,
  onAjouter,
  onRetirer,
}: {
  nom: Champ;
  libelle: string;
  personnes: Personne[];
  exclus: Set<number>;
  favoris: Favori[];
  onFocus: () => void;
  onBlur: () => void;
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
  // Favoris en tête (étoile), dès le clic dans le champ et avant 3 lettres ; puis les autres salariés présents trouvés.
  const idsFavoris = new Set(favoris.map((f) => f.id));
  const favorisProposes = favoris.filter((f) => !exclus.has(f.id) && (saisie.trim() === "" || commencePar(f, saisie)));
  const suggestions: (Personne & { favori?: boolean })[] = [
    ...favorisProposes.map((f) => ({ id: f.id, nom: f.nom, favori: true })),
    ...(suffisant ? resultats.filter((p) => !exclus.has(p.id) && !idsFavoris.has(p.id)) : []),
  ];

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

  const afficherListe = ouvert && suggestions.length > 0;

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
          onFocus={() => {
            setOuvert(true);
            setActif(0);
            onFocus();
          }}
          onBlur={() => {
            setOuvert(false);
            onBlur();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && saisie === "" && personnes.length) onRetirer(personnes[personnes.length - 1].id);
            // Entrée choisit une suggestion, mais n'envoie jamais le message depuis un champ destinataire.
            if (e.key === "Enter") e.preventDefault();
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
              className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 ${i === actif ? "bg-fond text-texte" : "text-texte-2"}`}
            >
              {p.favori && <Star size={13} aria-label="Favori" className="shrink-0 fill-amber-400 text-amber-400" />}
              {p.nom}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Bandeau « Favoris » : badges cliquables (« ★ Prénom Nom ») ; un contact déjà choisi est grisé.
 * mousedown évité : le curseur reste dans le champ destinataire actif, qui reçoit le contact.
 */
function BandeauFavoris({
  favoris,
  choisis,
  cible,
  onChoisir,
}: {
  favoris: Favori[];
  choisis: Set<number>;
  cible: string;
  onChoisir: (p: Personne) => void;
}) {
  return (
    <div role="group" aria-label={`Favoris : ajouter au champ ${cible}`} className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="mr-1 text-texte-2">
        Favoris <span className="sr-only">(ajout dans le champ {cible})</span>
        <span aria-hidden="true">→ {cible}</span>
      </span>
      {favoris.map((f) => {
        const deja = choisis.has(f.id);
        return (
          <button
            key={f.id}
            type="button"
            disabled={deja}
            title={deja ? `${f.nom} est déjà destinataire` : `Ajouter ${f.nom} au champ ${cible}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChoisir({ id: f.id, nom: f.nom })}
            className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-0.5 text-texte hover:bg-amber-400/20 disabled:cursor-default disabled:border-bord disabled:bg-transparent disabled:text-texte-2 disabled:line-through disabled:opacity-60"
          >
            <Star size={12} aria-hidden="true" className="fill-amber-400 text-amber-400" />
            {f.nom}
          </button>
        );
      })}
    </div>
  );
}
