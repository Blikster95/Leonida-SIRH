"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { service } from "@/core/auth/identite";
import { LIBELLES_NIVEAU, NIVEAUX, pluriel, type EtatAction, type Matrice, type Niveau, type SalarieMatrice } from "../donnees/types";
import { CARTE, CHAMP, Retour } from "./commun";
import { PanneauPotentiel } from "./PanneauPotentiel";

/** Nom des cases, par potentiel puis par performance. */
const CASES: Record<Niveau, Record<Niveau, string>> = {
  3: { 1: "Potentiel à révéler", 2: "Fort potentiel", 3: "Talent clé" },
  2: { 1: "Performance à redresser", 2: "Contributeur solide", 3: "Très performant" },
  1: { 1: "À accompagner", 2: "Contributeur fiable", 3: "Expert reconnu" },
};

/** Matrice Performance × Potentiel : 3 × 3 cases, filtres, salariés à positionner et saisie du potentiel. */
export function Matrice9Box({ matrice: m }: { matrice: Matrice }) {
  const router = useRouter();
  const [filtrage, demarrer] = useTransition();
  const [choisi, setChoisi] = useState<number | null>(null);
  const [etat, setEtat] = useState<EtatAction>(null);
  const salarie = m.salaries.find((s) => s.id === choisi);

  const filtrer = (champ: "service" | "campagne", valeur: string) => {
    const f = { service: m.filtres.service ?? "", campagne: String(m.filtres.campagne ?? ""), [champ]: valeur };
    const q = new URLSearchParams({ onglet: "9box", ...(f.service && { service: f.service }), ...(f.campagne && { campagne: f.campagne }) });
    setEtat(null);
    demarrer(() => router.replace(`/entretiens?${q}`, { scroll: false }));
  };
  const ouvrir = (s: SalarieMatrice) => {
    setEtat(null);
    setChoisi(s.id);
  };

  const places = m.salaries.filter((s) => s.performance !== null && s.potentiel !== null);
  const sansPotentiel = m.salaries.filter((s) => s.performance !== null && s.potentiel === null);
  const sansNote = m.salaries.filter((s) => s.performance === null);
  const { faible_max: faible, moyen_max: moyen } = m.seuils;
  const bornes: Record<Niveau, string> = {
    1: `note jusqu'à ${faible}`,
    2: moyen === faible + 1 ? `note ${moyen}` : `note de ${faible + 1} à ${moyen}`,
    3: moyen >= 4 ? "note 5" : `note de ${moyen + 1} à 5`,
  };

  return (
    <div className="space-y-5">
      <div data-tour="9box-filtres" className="flex scroll-mt-6 flex-wrap items-end gap-3">
        <div className="w-full sm:w-56">
          <label htmlFor="matrice-service" className="mb-1 block text-xs font-medium text-texte-2">Service</label>
          <select id="matrice-service" value={m.filtres.service ?? ""} disabled={filtrage} onChange={(e) => filtrer("service", e.target.value)} className={CHAMP}>
            <option value="">Tous les services</option>
            {m.services.map((s) => (
              <option key={s} value={s}>{service(s).libelle}</option>
            ))}
          </select>
        </div>
        <div className="w-full sm:w-72">
          <label htmlFor="matrice-campagne" className="mb-1 block text-xs font-medium text-texte-2">Évaluation retenue</label>
          <select id="matrice-campagne" value={m.filtres.campagne ?? ""} disabled={filtrage} onChange={(e) => filtrer("campagne", e.target.value)} className={CHAMP}>
            <option value="">Dernière note signée</option>
            {m.campagnes.map((k) => (
              <option key={k.id} value={k.id}>{k.nom}</option>
            ))}
          </select>
        </div>
        <p role="status" className="pb-2 text-sm text-texte-2">
          {filtrage ? "Chargement…" : `${pluriel(places.length, "salarié positionné", "salariés positionnés")} sur ${m.salaries.length}`}
        </p>
      </div>
      <Retour etat={etat} />

      <section data-tour="9box-grille" aria-labelledby="matrice-titre" className={`${CARTE} scroll-mt-6 p-5`}>
        <h2 id="matrice-titre" className="font-titre text-xl font-semibold">Performance × Potentiel</h2>
        <p className="mb-4 text-sm text-texte-2">
          Performance issue de l&apos;évaluation globale signée. Cliquez sur un salarié pour modifier son potentiel.
        </p>
        <div className="overflow-x-auto">
          <div className="grid min-w-2xl grid-cols-[5.5rem_repeat(3,minmax(0,1fr))] gap-2">
            {[...NIVEAUX].reverse().map((potentiel) => (
              <div key={potentiel} className="contents">
                <p className="flex flex-col justify-center text-right text-xs text-texte-2">
                  Potentiel
                  <span className="text-sm font-semibold text-texte">{m.libellesPotentiel[potentiel] ?? LIBELLES_NIVEAU[potentiel]}</span>
                </p>
                {NIVEAUX.map((performance) => (
                  <Case
                    key={performance}
                    titre={CASES[potentiel][performance]}
                    intensite={potentiel + performance - 2}
                    salaries={places.filter((s) => s.potentiel === potentiel && s.performance === performance)}
                    onChoisir={ouvrir}
                  />
                ))}
              </div>
            ))}
            <span aria-hidden="true" />
            {NIVEAUX.map((n) => (
              <p key={n} className="text-center text-xs text-texte-2">
                Performance <span className="block text-sm font-semibold text-texte">{LIBELLES_NIVEAU[n]}</span> {bornes[n]}
              </p>
            ))}
          </div>
        </div>
      </section>

      <section data-tour="9box-a-positionner" aria-labelledby="positionner-titre" className={`${CARTE} scroll-mt-6 space-y-4 p-5`}>
        <div>
          <h2 id="positionner-titre" className="font-titre text-xl font-semibold">
            À positionner <span className="text-sm font-normal text-texte-2">({sansPotentiel.length + sansNote.length})</span>
          </h2>
          <p className="text-sm text-texte-2">Il faut une évaluation globale signée et un potentiel pour figurer dans la matrice.</p>
        </div>
        {sansPotentiel.length + sansNote.length === 0 && <p className="text-sm">Tous les salariés affichés sont positionnés.</p>}
        <div className={`grid items-start gap-4 ${sansPotentiel.length > 0 && sansNote.length > 0 ? "lg:grid-cols-2" : ""}`}>
          <ListeAttente
            titre="Potentiel à définir"
            aide="Note déjà signée : cliquez sur un nom pour définir son potentiel et le placer dans la matrice."
            salaries={sansPotentiel}
            onChoisir={ouvrir}
          />
          <ListeAttente
            titre="Sans note signée"
            aide="En attente d'une évaluation globale signée. Le potentiel peut déjà être saisi."
            salaries={sansNote}
            onChoisir={ouvrir}
          />
        </div>
      </section>

      {salarie && (
        <PanneauPotentiel
          key={salarie.id}
          salarie={salarie}
          libelles={m.libellesPotentiel}
          onFermer={() => setChoisi(null)}
          onEnregistre={(r) => {
            setEtat(r);
            setChoisi(null);
          }}
        />
      )}
    </div>
  );
}

/** Case de la matrice : violet de la charte, plus soutenu quand performance et potentiel montent. */
function Case({
  titre,
  intensite,
  salaries,
  onChoisir,
}: {
  titre: string;
  intensite: number;
  salaries: SalarieMatrice[];
  onChoisir: (s: SalarieMatrice) => void;
}) {
  return (
    <div
      role="group"
      aria-label={`${titre} : ${pluriel(salaries.length, "salarié")}`}
      className="flex min-h-32 flex-col gap-2 rounded-xl border border-bord p-3"
      style={{ backgroundColor: `color-mix(in srgb, #6647c1 ${intensite * 7}%, transparent)` }}
    >
      <p className="flex items-start justify-between gap-2 text-xs font-medium">
        {titre}
        <span className="font-titre text-xl font-semibold tabular-nums">{salaries.length}</span>
      </p>
      {salaries.length > 0 && (
        <ul className="flex max-h-44 flex-wrap content-start gap-1.5 overflow-y-auto p-1">
          {salaries.map((s) => (
            <li key={s.id} className="max-w-full">
              <Badge salarie={s} onChoisir={onChoisir} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Badge({ salarie: s, onChoisir }: { salarie: SalarieMatrice; onChoisir: (s: SalarieMatrice) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChoisir(s)}
      title={`${s.poste} · ${service(s.service).libelle}`}
      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-bord-champ bg-surface px-2.5 py-1 text-xs hover:bg-surface-2"
    >
      <span className="truncate">{s.nom}</span>
      {s.note !== null && <span className="shrink-0 text-texte-2 tabular-nums">{s.note}/5</span>}
    </button>
  );
}

function ListeAttente({
  titre,
  aide,
  salaries,
  onChoisir,
}: {
  titre: string;
  aide: string;
  salaries: SalarieMatrice[];
  onChoisir: (s: SalarieMatrice) => void;
}) {
  if (salaries.length === 0) return null;
  return (
    <div className="min-w-0 rounded-xl border border-bord bg-surface-2/40 p-4">
      <h3 className="text-sm font-semibold">
        {titre} <span className="font-normal text-texte-2">({salaries.length})</span>
      </h3>
      <p className="mb-3 text-xs text-texte-2">{aide}</p>
      {/* Marge intérieure : le contour de focus n'est pas coupé par la zone défilante. */}
      <ul className="-mx-1 flex max-h-60 flex-wrap gap-1.5 overflow-y-auto p-1">
        {salaries.map((s) => (
          <li key={s.id} className="max-w-full">
            <Badge salarie={s} onChoisir={onChoisir} />
          </li>
        ))}
      </ul>
    </div>
  );
}
