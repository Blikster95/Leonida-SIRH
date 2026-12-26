import type { Metadata } from "next";
import { Suspense } from "react";
import { DatabaseZap, LogOut, Sprout, UserCheck, UserPlus } from "lucide-react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { aujourdhuiParis } from "@/core/outils";
import { lireListesEmbauche } from "@/workflows/embauche";
import { ListeEmbauches } from "../composants/ListeEmbauches";
import { NouvelleEmbauche } from "../composants/NouvelleEmbauche";
import { PRINCIPAL } from "../composants/styles";
import { embauchesMigrees, exigerParcours, lireEmbauches } from "../donnees/embauches";

export const metadata: Metadata = { title: "Parcours" };

const PARCOURS = "/parcours";
const ONGLETS = [
  { cle: "embauche", libelle: "Embauche", href: PARCOURS, icone: UserCheck },
  { cle: "sortie", libelle: "Sortie", href: `${PARCOURS}?onglet=sortie`, icone: LogOut },
  { cle: "integration", libelle: "Intégration", href: `${PARCOURS}?onglet=integration`, icone: Sprout },
];

/**
 * Module « Parcours » (service RH et RH_ADMIN) : `/parcours` ouvre « Embauche » (`?vue=nouvelle` : formulaire), `?onglet=sortie` et
 * `?onglet=integration` les deux autres, encore vides. Un onglet inconnu ouvre « Embauche ».
 */
export default async function Parcours({ searchParams }: { searchParams: Promise<{ onglet?: string | string[]; vue?: string | string[] }> }) {
  const u = await exigerParcours();
  const { onglet: demande, vue } = await searchParams;
  const { cle, libelle, icone } = ONGLETS.find((o) => o.cle === demande) ?? ONGLETS[0];
  const nouvelle = cle === "embauche" && vue === "nouvelle";
  return (
    <div className="max-w-6xl">
      <h1 className="mb-1 font-titre text-2xl font-semibold">Parcours</h1>
      <p className="mb-5 text-sm text-texte-2">Embauche, sortie et intégration des salariés</p>
      <OngletsHorizontaux onglets={ONGLETS} actif={cle} libelle="Rubriques du module Parcours" />
      <div className="pt-6">
        {cle === "embauche" ? (
          <Suspense key={nouvelle ? "nouvelle" : "liste"} fallback={<ChargementContenu />}>
            <Embauche nouvelle={nouvelle} estAdmin={u.role === "RH_ADMIN"} />
          </Suspense>
        ) : (
          <Vide icone={icone} titre={libelle} texte="Cette section est vide pour l'instant." />
        )}
      </div>
    </div>
  );
}

async function Embauche({ nouvelle, estAdmin }: { nouvelle: boolean; estAdmin: boolean }) {
  if (!(await embauchesMigrees())) {
    return <Vide icone={DatabaseZap} titre="Embauche" texte="La base de données n'est pas encore à jour : cette section sera disponible après sa mise à jour." />;
  }
  const aujourdhui = aujourdhuiParis();
  if (nouvelle) return <NouvelleEmbauche listes={await lireListesEmbauche()} aujourdhui={aujourdhui} estAdmin={estAdmin} />;
  return (
    <section aria-labelledby="titre-section">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 id="titre-section" className="font-titre text-xl font-semibold">Embauches</h2>
        <LienSurvol href={`${PARCOURS}?vue=nouvelle`} className={PRINCIPAL}>
          <UserPlus size={16} aria-hidden="true" /> Nouvelle embauche
        </LienSurvol>
      </div>
      <ListeEmbauches embauches={await lireEmbauches()} aujourdhui={aujourdhui} />
    </section>
  );
}

function Vide({ icone: Icone, titre, texte }: { icone: typeof LogOut; titre: string; texte: string }) {
  return (
    <section aria-labelledby="titre-section" className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-14 text-center">
      <Icone size={28} className="mx-auto mb-3 text-texte-2" aria-hidden="true" />
      <h2 id="titre-section" className="font-medium">{titre}</h2>
      <p className="mt-1 text-sm text-texte-2">{texte}</p>
    </section>
  );
}
