import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogOut, Sprout, UserCheck } from "lucide-react";
import { exigerUtilisateur } from "@/core/auth/session";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";

export const metadata: Metadata = { title: "Parcour" };

const PARCOUR = "/parcour";
const ONGLETS = [
  { cle: "embauche", libelle: "Embauche", href: PARCOUR, icone: UserCheck },
  { cle: "sortie", libelle: "Sortie", href: `${PARCOUR}?onglet=sortie`, icone: LogOut },
  { cle: "integration", libelle: "Intégration", href: `${PARCOUR}?onglet=integration`, icone: Sprout },
];

/**
 * Module « Parcour » (service RH et RH_ADMIN) : `/parcour` ouvre « Embauche », `?onglet=sortie` et `?onglet=integration` les deux
 * autres. Un onglet inconnu ouvre « Embauche ». Sections vides en attendant l'onboarding et l'offboarding.
 */
export default async function Parcour({ searchParams }: { searchParams: Promise<{ onglet?: string | string[] }> }) {
  const u = await exigerUtilisateur();
  if (u.role !== "RH_ADMIN" && u.code_service !== "RH") redirect("/accueil");
  const { onglet: demande } = await searchParams;
  const { cle, libelle, icone: Icone } = ONGLETS.find((o) => o.cle === demande) ?? ONGLETS[0];
  return (
    <div className="max-w-6xl">
      <h1 className="mb-1 font-titre text-2xl font-semibold">Parcour</h1>
      <p className="mb-5 text-sm text-texte-2">Embauche, sortie et intégration des salariés</p>
      <OngletsHorizontaux onglets={ONGLETS} actif={cle} libelle="Rubriques du module Parcour" />
      <div className="pt-6">
        <section aria-labelledby="titre-section" className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-14 text-center">
          <Icone size={28} className="mx-auto mb-3 text-texte-2" aria-hidden="true" />
          <h2 id="titre-section" className="font-medium">{libelle}</h2>
          <p className="mt-1 text-sm text-texte-2">Cette section est vide pour l&apos;instant.</p>
        </section>
      </div>
    </div>
  );
}
