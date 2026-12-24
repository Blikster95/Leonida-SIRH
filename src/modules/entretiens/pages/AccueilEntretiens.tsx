import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ClipboardList, Grid3x3, Megaphone, Users } from "lucide-react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { OngletsHorizontaux, type OngletHorizontal } from "@/core/navigation/OngletsHorizontaux";
import { idPositif } from "@/core/outils";
import { Campagnes } from "../composants/Campagnes";
import { MesEntretiens } from "../composants/MesEntretiens";
import { MonEquipe } from "../composants/MonEquipe";
import { Talents } from "../composants/Talents";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { entretiensMigres, lireAcces } from "../donnees/droits";
import { construireVisite } from "../donnees/fichesUtilisation";

export const metadata: Metadata = { title: "Entretiens & Performance" };

const CHEMIN = "/entretiens";

/**
 * Accueil du module : onglets filtrés côté serveur selon le profil (`lireAcces`). « Mes entretiens » par défaut,
 * « Campagnes » pour RH_ADMIN, seul à voir aussi « 9-box & Talents ». Un onglet interdit ou inconnu dans l'URL renvoie vers l'onglet par défaut.
 */
export default async function AccueilEntretiens({ searchParams }: { searchParams: Promise<{ onglet?: string; campagne?: string; service?: string }> }) {
  const acces = await lireAcces();
  const { onglet: demande, campagne, service } = await searchParams;
  const onglets: OngletHorizontal[] = [
    { cle: "mes-entretiens", libelle: "Mes entretiens", href: `${CHEMIN}?onglet=mes-entretiens`, icone: ClipboardList },
    ...(acces.equipe ? [{ cle: "equipe", libelle: "Mon équipe", href: `${CHEMIN}?onglet=equipe`, icone: Users }] : []),
    ...(acces.campagnes
      ? [
          { cle: "campagnes", libelle: "Campagnes", href: `${CHEMIN}?onglet=campagnes`, icone: Megaphone },
          { cle: "9box", libelle: "9-box & Talents", href: `${CHEMIN}?onglet=9box`, icone: Grid3x3 },
        ]
      : []),
  ];
  if (demande !== undefined && !onglets.some((o) => o.cle === demande)) redirect(CHEMIN);
  const parDefaut = acces.campagnes ? "campagnes" : "mes-entretiens";
  const onglet = demande ?? parDefaut;
  const migres = await entretiensMigres();

  return (
    <div className="max-w-6xl">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="mb-1 font-titre text-2xl font-semibold">Entretiens & Performance</h1>
          <p className="text-sm text-texte-2">Entretiens annuels, points de mi-année et entretiens de parcours professionnel</p>
        </div>
        {migres && <VisiteGuidee etapes={construireVisite(onglets.map((o) => o.cle))} ongletParDefaut={parDefaut} />}
      </div>
      <div data-tour="onglets" className="scroll-mt-6">
        <OngletsHorizontaux onglets={onglets} actif={onglet} libelle="Rubriques des entretiens" />
      </div>
      <div className="pt-6">
        <Suspense key={onglet} fallback={<ChargementContenu />}>
          {!migres ? (
            <p className="text-sm text-texte-2">Données introuvables : appliquez la migration 0043 (`npm run db:migrate`).</p>
          ) : onglet === "mes-entretiens" ? (
            <div data-tour="mes-entretiens" className="scroll-mt-6">
              <MesEntretiens />
            </div>
          ) : onglet === "equipe" ? (
            <div data-tour="equipe" className="scroll-mt-6">
              <MonEquipe />
            </div>
          ) : onglet === "9box" ? (
            <Talents service={service} campagne={campagne} />
          ) : (
            <Campagnes choisie={idPositif(campagne)} />
          )}
        </Suspense>
      </div>
    </div>
  );
}
