"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
import { adresseRecapitulatif, decalerMois, estMois, libelleMois, versParametresRecapitulatif, type Colonne, type Option, type Selection } from "../donnees/selectionRecapitulatif";
import { Cases } from "./Cases";

const FLECHE = "grid size-10 place-items-center rounded-lg border border-bord-champ text-texte-2 hover:text-texte";

/**
 * Mois, services et colonnes : chaque choix réécrit l'adresse, d'où la page est recalculée par le serveur. `children` : résultat de
 * `selection` (titre, tableau, exports). Tant que le serveur calcule un autre choix, il n'est ni cliquable ni, pour un autre mois,
 * affiché : le titre et les exports porteraient sur l'ancien mois.
 */
export function CommandesRecapitulatif({ selection, services, colonnes, children }: { selection: Selection; services: Option[]; colonnes: Colonne[]; children: React.ReactNode }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  // Cases à jour dès le clic : plusieurs clics de suite s'ajoutent, sans attendre la réponse du serveur.
  const [choix, poser] = useOptimistic(selection);
  /** Mois en cours de frappe (« 0202-12 »), pas encore applicable. */
  const [frappe, setFrappe] = useState<string | null>(null);

  const changer = (suite: Partial<Selection>) => {
    const s = { ...choix, ...suite };
    const p = versParametresRecapitulatif(s, services.map((x) => x.valeur), colonnes.map((c) => c.cle));
    demarrer(() => {
      poser(s);
      router.push(adresseRecapitulatif(p), { scroll: false });
    });
  };

  const autreMois = choix.mois !== selection.mois;

  return (
    <>
      <section aria-label="Contenu du récapitulatif" aria-busy={enCours} data-tour="vue-globale-recapitulatif-choix" className="space-y-5 rounded-2xl border border-bord bg-surface p-5">
        <div role="group" aria-label="Mois" className="flex flex-wrap items-center gap-2">
          <button type="button" aria-label="Mois précédent" className={FLECHE} onClick={() => changer({ mois: decalerMois(choix.mois, -1) })}>
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          {/* Toujours le mois choisi : ni saisie abandonnée, ni valeur remise par le navigateur au rechargement. */}
          <input
            type="month"
            aria-label="Choisir le mois"
            value={frappe ?? choix.mois}
            min="2000-01"
            max="2099-12"
            autoComplete="off"
            onChange={(e) => {
              const applicable = estMois(e.target.value);
              setFrappe(applicable ? null : e.target.value);
              if (applicable) changer({ mois: e.target.value });
            }}
            onBlur={() => setFrappe(null)}
            className="h-10 rounded-lg border border-bord-champ bg-fond px-3 text-sm text-texte"
          />
          <button type="button" aria-label="Mois suivant" className={FLECHE} onClick={() => changer({ mois: decalerMois(choix.mois, 1) })}>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          <span className="ml-1 font-titre text-lg font-semibold first-letter:uppercase">{libelleMois(choix.mois)}</span>
          {enCours && <LoaderCircle size={18} className="animate-spin text-texte-2" aria-label="Mise à jour" />}
        </div>
        <Cases titre="Services" options={services} coches={choix.services} changer={(v) => changer({ services: v })} />
        <Cases
          titre="Colonnes"
          options={colonnes.map((c) => ({ valeur: c.cle, libelle: `${c.libelle} (${c.unite})`, detail: c.detail }))}
          coches={choix.colonnes}
          changer={(v) => changer({ colonnes: v })}
        />
      </section>
      {autreMois ? (
        <div role="status" className="min-h-96 rounded-2xl border border-bord bg-surface p-5">
          <h2 className="font-titre text-xl font-semibold">Variables de {libelleMois(choix.mois)}</h2>
          <p className="mt-1 text-sm text-texte-2">Calcul en cours…</p>
        </div>
      ) : (
        <div inert={enCours} className={`space-y-4 ${enCours ? "opacity-60" : ""}`}>{children}</div>
      )}
    </>
  );
}
