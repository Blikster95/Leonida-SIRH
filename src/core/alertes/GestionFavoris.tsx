"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { LoaderCircle, Search, Star, Trash2 } from "lucide-react";
import { ajouterFavori, chercherPourFavoris, retirerFavori } from "./favoris";
import { MIN_RECHERCHE, type Favori } from "./types";

/**
 * Vue « Favoris » de « Mes échanges » : recherche d'un salarié présent (nom, prénom, matricule ou service)
 * pour l'ajouter en un clic, et liste des contacts favoris avec retrait.
 */
export function GestionFavoris({ favoris }: { favoris: Favori[] }) {
  const router = useRouter();
  const [saisie, setSaisie] = useState("");
  const [resultats, setResultats] = useState<Favori[]>([]);
  const [recherche, setRecherche] = useState(false);
  const [enCours, demarrer] = useTransition();
  const idRecherche = useId();
  const ids = new Set(favoris.map((f) => f.id));
  const suffisant = Array.from(saisie.trim()).length >= MIN_RECHERCHE;

  useEffect(() => {
    if (!suffisant) return;
    let annule = false;
    const minuterie = setTimeout(async () => {
      setRecherche(true);
      const r = await chercherPourFavoris(saisie);
      if (!annule) {
        setResultats(r);
        setRecherche(false);
      }
    }, 150);
    return () => {
      annule = true;
      clearTimeout(minuterie);
    };
  }, [saisie, suffisant]);

  const basculer = (f: Favori, ajouter: boolean) =>
    demarrer(async () => {
      await (ajouter ? ajouterFavori(f.id) : retirerFavori(f.id));
      router.refresh();
    });

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section aria-labelledby="titre-ajout-favori" className="rounded-2xl border border-bord bg-surface p-5">
        <h2 id="titre-ajout-favori" className="font-titre text-base font-medium">
          Ajouter un contact
        </h2>
        <label htmlFor={idRecherche} className="mt-1 block text-xs text-texte-2">
          Nom, prénom, matricule ou service (au moins {MIN_RECHERCHE} caractères)
        </label>
        <div className="mt-2 flex h-10 items-center gap-2 rounded-xl border border-bord-champ bg-fond px-3">
          <Search size={16} aria-hidden="true" className="text-texte-2" />
          <input
            id={idRecherche}
            type="search"
            autoComplete="off"
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder="Ex. Martin, 1043, Ventes…"
            className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-texte-2"
          />
          {(recherche || enCours) && <LoaderCircle size={16} aria-label="Chargement" className="animate-spin text-accent" />}
        </div>
        {suffisant && !recherche && resultats.length === 0 && <p className="mt-3 text-sm text-texte-2">Aucun salarié trouvé.</p>}
        {suffisant && resultats.length > 0 && (
          <ul aria-label="Résultats de la recherche" className="mt-3 divide-y divide-bord rounded-xl border border-bord">
            {resultats.map((r) => {
              const deja = ids.has(r.id);
              return (
                <li key={r.id} className="flex items-center gap-3 px-3 py-2">
                  <Identite f={r} />
                  <button
                    type="button"
                    disabled={deja || enCours}
                    onClick={() => basculer(r, true)}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-bord px-2.5 text-xs hover:bg-surface-2 disabled:cursor-default disabled:opacity-60"
                  >
                    <Star size={14} aria-hidden="true" className={deja ? "fill-amber-400 text-amber-400" : ""} />
                    {deja ? "Déjà en favori" : "Ajouter"}
                    {!deja && <span className="sr-only"> {r.nom} aux favoris</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="titre-mes-favoris" className="rounded-2xl border border-bord bg-surface">
        <h2 id="titre-mes-favoris" className="flex items-center gap-2 border-b border-bord px-5 py-3 font-titre text-base font-medium">
          <Star size={16} aria-hidden="true" className="fill-amber-400 text-amber-400" /> Mes contacts favoris
          <span className="text-sm font-normal text-texte-2">({favoris.length})</span>
        </h2>
        {favoris.length === 0 ? (
          <p className="px-5 py-6 text-sm text-texte-2">
            Aucun favori. Recherchez un collègue, ou cliquez sur l&apos;étoile à côté d&apos;un nom dans un message.
          </p>
        ) : (
          <ul className="divide-y divide-bord">
            {favoris.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-5 py-2.5">
                <Identite f={f} />
                <button
                  type="button"
                  disabled={enCours}
                  onClick={() => basculer(f, false)}
                  aria-label={`Retirer ${f.nom} des favoris`}
                  title="Retirer des favoris"
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-texte-2 hover:bg-fond hover:text-erreur disabled:opacity-50"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Identite({ f }: { f: Favori }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm text-texte">{f.nom}</span>
      <span className="block truncate text-xs text-texte-2">
        {f.poste} · {f.service} · matricule {f.matricule}
      </span>
    </span>
  );
}
