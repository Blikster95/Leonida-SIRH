import { Suspense } from "react";
import { CalendarCheck2, CalendarClock, DatabaseZap, FileText, LogOut, ScrollText, UserX } from "lucide-react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { aujourdhuiParis } from "@/core/outils";
import { MOIS } from "../donnees/reglesSortie";
import { lireSalariesSortis, lireSortants, lireSortiesSuivies, sortiesMigrees } from "../donnees/sorties";
import { SortieFiltre } from "./SortieFiltre";
import { SortieFinContrat } from "./SortieFinContrat";
import { SortieListe } from "./SortieListe";

const SORTIE = "/parcours?onglet=sortie";
const SOUS_ONGLETS = [
  { cle: "fin-contrat", libelle: "Fin de contrat", href: SORTIE, icone: LogOut },
  { cle: "en-cours", libelle: "Sortie en cours", href: `${SORTIE}&sous=en-cours`, icone: CalendarClock },
  { cle: "sortis", libelle: "Salarié sortie", href: `${SORTIE}&sous=sortis`, icone: UserX },
];

/** Les deux listes partagent le tableau et le filtre ; seules les sorties lues et l'annulation changent. */
const LISTES = {
  "en-cours": { titre: "Sorties en cours", lire: lireSortiesSuivies },
  sortis: { titre: "Salariés sortis", lire: lireSalariesSortis },
};
type CleListe = keyof typeof LISTES;

export type ParamsSortie = { sous?: string | string[]; annee?: string | string[]; mois?: string | string[] };

/** Onglet « Sortie » : `&sous=en-cours` et `&sous=sortis` ouvrent les listes, filtrées par `&annee=` et `&mois=` (1 à 12 ; absent : toute l'année). */
export function Sortie({ params }: { params: ParamsSortie }) {
  const liste: CleListe | null = params.sous === "en-cours" || params.sous === "sortis" ? params.sous : null;
  const actif = liste ?? "fin-contrat";
  return (
    <div className="space-y-6">
      <div data-tour="parcours-sortie-onglets">
        <OngletsHorizontaux onglets={SOUS_ONGLETS} actif={actif} libelle="Rubriques de la sortie" />
      </div>
      <Suspense key={actif} fallback={<ChargementContenu />}>
        {liste ? <Liste cle={liste} params={params} /> : <FinContrat />}
      </Suspense>
    </div>
  );
}

const EFFETS = [
  { icone: FileText, texte: "La date de fin est écrite dans le contrat et dans la fiche du salarié. Son accès se ferme le lendemain." },
  { icone: CalendarCheck2, texte: "Licenciement, rupture conventionnelle ou démission : « Préavis en cours » est posé dans la GTA, d'aujourd'hui à la date de fin." },
  { icone: ScrollText, texte: "La sortie est inscrite au journal d'audit et suivie dans « Sortie en cours », où elle s'annule jusqu'au dernier jour." },
];

async function FinContrat() {
  if (!(await sortiesMigrees())) return <BaseEnRetard />;
  const salaries = await lireSortants();
  return (
    <section aria-labelledby="titre-section" className="rounded-2xl border border-bord bg-surface p-6 shadow-carte">
      <h2 id="titre-section" className="font-titre text-xl font-semibold">Fin de contrat</h2>
      <p className="mt-1 text-sm text-texte-2">Choisissez le salarié, le motif et la date de fin. Tout est enregistré ensemble, ou pas du tout.</p>
      <div className="mt-5"><SortieFinContrat salaries={salaries} aujourdhui={aujourdhuiParis()} /></div>
      <ul className="mt-6 space-y-3 border-t border-bord pt-5 text-sm text-texte-2">
        {EFFETS.map(({ icone: Icone, texte }) => (
          <li key={texte} className="flex items-start gap-3"><Icone size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" /> {texte}</li>
        ))}
      </ul>
    </section>
  );
}

async function Liste({ cle, params }: { cle: CleListe; params: ParamsSortie }) {
  if (!(await sortiesMigrees())) return <BaseEnRetard />;
  const { titre, lire } = LISTES[cle];
  const sorties = await lire();
  const cetteAnnee = Number(aujourdhuiParis().slice(0, 4));
  const date = (s: (typeof sorties)[number]) => s.fin ?? s.finSaisie;
  const parAnnee = Map.groupBy(sorties, (s) => Number(date(s).slice(0, 4)));
  const annees = [...new Set([...parAnnee.keys(), cetteAnnee, ...(cle === "en-cours" ? [cetteAnnee + 1] : [])])].sort((a, b) => a - b);
  const annee = annees.find((a) => String(a) === params.annee) ?? cetteAnnee;
  const mois = MOIS.findIndex((_, i) => String(i + 1) === params.mois) + 1;
  const deLAnnee = parAnnee.get(annee) ?? [];
  const affichees = mois ? deLAnnee.filter((s) => Number(date(s).slice(5, 7)) === mois) : deLAnnee;
  return (
    <section aria-labelledby="titre-section" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="titre-section" className="font-titre text-xl font-semibold">{titre}</h2>
        <SortieFiltre
          sous={cle}
          annee={annee}
          mois={mois}
          annees={annees.map((a) => ({ annee: a, nombre: parAnnee.get(a)?.length ?? 0 }))}
          parMois={MOIS.map((_, i) => deLAnnee.filter((s) => Number(date(s).slice(5, 7)) === i + 1).length)}
        />
      </div>
      <SortieListe consultation={cle === "sortis"} sorties={affichees} periode={mois ? `${MOIS[mois - 1].toLowerCase()} ${annee}` : `${annee}`} />
    </section>
  );
}

function BaseEnRetard() {
  return (
    <section aria-labelledby="titre-section" className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-14 text-center">
      <DatabaseZap size={28} className="mx-auto mb-3 text-texte-2" aria-hidden="true" />
      <h2 id="titre-section" className="font-medium">Sortie</h2>
      <p className="mt-1 text-sm text-texte-2">La base de données n&apos;est pas encore à jour : cette section sera disponible après sa mise à jour.</p>
    </section>
  );
}
