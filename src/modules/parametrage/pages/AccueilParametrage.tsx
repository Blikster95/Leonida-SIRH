import type { Metadata } from "next";
import { Cycles } from "../composants/Cycles";
import { Entreprise } from "../composants/Entreprise";
import { ONGLETS, Onglets, type CleOnglet } from "../composants/Onglets";
import { Organisation } from "../composants/Organisation";
import { exigerRhAdmin } from "../donnees/droits";
import { lireCycles, lireEntreprise } from "../donnees/lecture";

export const metadata: Metadata = { title: "Paramétrage" };

/**
 * Accueil du module Paramétrage, réservé aux RH / Admin (tout autre profil est renvoyé vers `/accueil`).
 * 3 onglets internes : `?onglet=entreprise` (par défaut), `?onglet=cycles`, `?onglet=organisation`.
 */
export default async function AccueilParametrage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  await exigerRhAdmin();
  const { onglet: demande } = await searchParams;
  const onglet: CleOnglet = ONGLETS.find((o) => o.cle === demande)?.cle ?? "entreprise";

  return (
    <div className="max-w-6xl">
      <h1 className="mb-1 font-titre text-2xl font-semibold">Paramétrage</h1>
      <p className="mb-5 text-sm text-texte-2">Référentiels transverses de l&apos;entreprise, communs à tous les modules</p>
      <Onglets actif={onglet} />
      <div className="pt-6">
        {onglet === "entreprise" && <OngletEntreprise />}
        {onglet === "cycles" && <Cycles cycles={await lireCycles()} />}
        {onglet === "organisation" && <Organisation />}
      </div>
    </div>
  );
}

async function OngletEntreprise() {
  const fiche = await lireEntreprise();
  if (!fiche)
    return <p className="text-sm text-texte-2">Fiche entreprise introuvable : appliquez la migration 0034 (`npm run db:migrate`).</p>;
  return <Entreprise fiche={fiche} />;
}
