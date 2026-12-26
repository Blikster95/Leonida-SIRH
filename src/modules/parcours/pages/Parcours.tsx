import type { Metadata } from "next";
import { Suspense } from "react";
import { DatabaseZap, LogOut, Sprout, UserCheck, UserPlus } from "lucide-react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { aujourdhuiParis, idPositif } from "@/core/outils";
import { droitsRechercheRecrutement, lienRecrutementProduction, lireListesEmbauche } from "@/workflows/embauche";
import { CandidatsAEmbaucher } from "../composants/CandidatsAEmbaucher";
import { ListeEmbauches } from "../composants/ListeEmbauches";
import { NouvelleEmbauche } from "../composants/NouvelleEmbauche";
import { PRINCIPAL, SECONDAIRE } from "../composants/styles";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { embauchesMigrees, exigerParcours, lireCandidatsAEmbaucher, lireEmbauches } from "../donnees/embauches";
import { construireVisite } from "../donnees/fichesUtilisation";
import { preremplir } from "../donnees/preremplissage";

export const metadata: Metadata = { title: "Parcours" };

const PARCOURS = "/parcours";
const ONGLETS = [
  { cle: "embauche", libelle: "Embauche", href: PARCOURS, icone: UserCheck },
  { cle: "sortie", libelle: "Sortie", href: `${PARCOURS}?onglet=sortie`, icone: LogOut },
  { cle: "integration", libelle: "Intégration", href: `${PARCOURS}?onglet=integration`, icone: Sprout },
];

/** Rubriques en attente : où faire ces démarches d'ici là. */
const EN_ATTENTE: Record<string, { texte: string; lien: { libelle: string; href: string } }> = {
  sortie: {
    texte: "Cette rubrique n'est pas encore disponible. D'ici là, enregistrez la date de sortie d'un salarié dans son contrat.",
    lien: { libelle: "Ouvrir les contrats", href: "/administration/contrats" },
  },
  integration: {
    texte: "Cette rubrique n'est pas encore disponible. D'ici là, remettez au nouveau salarié son lien d'activation depuis « Embauche ».",
    lien: { libelle: "Voir les embauches", href: PARCOURS },
  },
};

/**
 * Module « Parcours » (service RH et RH_ADMIN) : `/parcours` ouvre « Embauche » (`?vue=nouvelle` : formulaire, prérempli avec
 * `&candidature=<id>`), `?onglet=sortie` et `?onglet=integration` les deux autres, en attente. Un onglet inconnu ouvre « Embauche ».
 */
export default async function Parcours({ searchParams }: { searchParams: Promise<{ onglet?: string | string[]; vue?: string | string[]; candidature?: string | string[] }> }) {
  const u = await exigerParcours();
  const { onglet: demande, vue, candidature } = await searchParams;
  const { cle, libelle, icone } = ONGLETS.find((o) => o.cle === demande) ?? ONGLETS[0];
  const nouvelle = cle === "embauche" && vue === "nouvelle";
  return (
    <div className="max-w-6xl">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="mb-1 font-titre text-2xl font-semibold">Parcours</h1>
          <p className="text-sm text-texte-2">Embauche, sortie et intégration des salariés</p>
        </div>
        <VisiteGuidee etapes={construireVisite()} />
      </header>
      <div data-tour="parcours-onglets">
        <OngletsHorizontaux onglets={ONGLETS} actif={cle} libelle="Rubriques du module Parcours" />
      </div>
      <div className="pt-6">
        {cle === "embauche" ? (
          <Suspense key={nouvelle ? `nouvelle-${candidature ?? ""}` : "liste"} fallback={<ChargementContenu />}>
            <Embauche nouvelle={nouvelle} candidature={candidature} estAdmin={u.role === "RH_ADMIN"} />
          </Suspense>
        ) : (
          <Vide icone={icone} titre={libelle} {...EN_ATTENTE[cle]} />
        )}
      </div>
    </div>
  );
}

async function Embauche({ nouvelle, candidature, estAdmin }: { nouvelle: boolean; candidature?: string | string[]; estAdmin: boolean }) {
  if (!(await embauchesMigrees())) {
    return <Vide icone={DatabaseZap} titre="Embauche" texte="La base de données n'est pas encore à jour : cette section sera disponible après sa mise à jour." />;
  }
  const aujourdhui = aujourdhuiParis();
  if (nouvelle) {
    const [listes, candidats] = await Promise.all([lireListesEmbauche(), candidature ? lireCandidatsAEmbaucher() : []]);
    const candidat = candidats.find((k) => k.id === idPositif(candidature) && k.offre?.typeContrat !== "Freelance");
    // Même composant dans les deux cas : une fois la fiche créée, la page se rafraîchit sans effacer le message de réussite.
    return (
      <NouvelleEmbauche
        listes={listes}
        aujourdhui={aujourdhui}
        estAdmin={estAdmin}
        prefill={candidat && (await preremplir(candidat, listes))}
        indisponible={Boolean(candidature) && !candidat}
      />
    );
  }
  const [candidats, embauches, droits] = await Promise.all([lireCandidatsAEmbaucher(), lireEmbauches(), droitsRechercheRecrutement()]);
  const lienCandidature = droits.includes("recrutement:equipe") ? `${lienRecrutementProduction({ onglet: "candidatures" })}&candidature=` : null;
  return (
    <section aria-labelledby="titre-section">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 id="titre-section" className="font-titre text-xl font-semibold">Embauches</h2>
        <LienSurvol href={`${PARCOURS}?vue=nouvelle`} data-tour="parcours-nouvelle" className={PRINCIPAL}>
          <UserPlus size={16} aria-hidden="true" /> Nouvelle embauche
        </LienSurvol>
      </div>
      <ListeEmbauches embauches={embauches} aujourdhui={aujourdhui} estAdmin={estAdmin} lienCandidature={lienCandidature}>
        <CandidatsAEmbaucher candidats={candidats} />
      </ListeEmbauches>
    </section>
  );
}

function Vide({ icone: Icone, titre, texte, lien }: { icone: typeof LogOut; titre: string; texte: string; lien?: { libelle: string; href: string } }) {
  return (
    <section aria-labelledby="titre-section" className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-14 text-center">
      <Icone size={28} className="mx-auto mb-3 text-texte-2" aria-hidden="true" />
      <h2 id="titre-section" className="font-medium">{titre}</h2>
      <p className="mt-1 text-sm text-texte-2">{texte}</p>
      {lien && <LienSurvol href={lien.href} className={`${SECONDAIRE} mt-5`}>{lien.libelle}</LienSurvol>}
    </section>
  );
}
