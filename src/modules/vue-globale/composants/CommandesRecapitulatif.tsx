"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
import { adresseRecapitulatif, decalerMois, estMois, libelleMois, versParametresRecapitulatif, type Colonne, type Option, type Selection } from "../donnees/selectionRecapitulatif";
import { Cases } from "./Cases";

const FLECHE = "grid size-10 place-items-center rounded-lg border border-bord-champ text-texte-2 hover:text-texte";

/** Mois, services et colonnes : chaque choix réécrit l'adresse, d'où la page est recalculée par le serveur. */
export function CommandesRecapitulatif({ selection, services, colonnes }: { selection: Selection; services: Option[]; colonnes: Colonne[] }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  // Cases à jour dès le clic : plusieurs clics de suite s'ajoutent, sans attendre la réponse du serveur.
  const [choix, poser] = useOptimistic(selection);

  const changer = (suite: Partial<Selection>) => {
    const s = { ...choix, ...suite };
    const p = versParametresRecapitulatif(s, services.map((x) => x.valeur), colonnes.map((c) => c.cle));
    demarrer(() => {
      poser(s);
      router.push(adresseRecapitulatif(p), { scroll: false });
    });
  };

  return (
    <section aria-label="Contenu du récapitulatif" aria-busy={enCours} data-tour="vue-globale-recapitulatif-choix" className="space-y-5 rounded-2xl border border-bord bg-surface p-5">
      <div role="group" aria-label="Mois" className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Mois précédent" className={FLECHE} onClick={() => changer({ mois: decalerMois(choix.mois, -1) })}>
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        {/* Clé : le champ reprend le mois appliqué après un retour en arrière du navigateur. */}
        <input
          key={selection.mois}
          type="month"
          aria-label="Choisir le mois"
          defaultValue={selection.mois}
          min="2000-01"
          max="2099-12"
          onChange={(e) => estMois(e.target.value) && changer({ mois: e.target.value })}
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
  );
}
