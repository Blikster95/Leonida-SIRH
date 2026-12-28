import type { Metadata } from "next";
import { Suspense } from "react";
import { ChartColumn, FileDown, FileUp, TableProperties, type LucideIcon } from "lucide-react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { ChargementModule } from "@/core/navigation/ChargementModule";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { ExportMasseSection, ImportMasseSection } from "@/workflows/briques-adp";
import { Recapitulatif } from "../composants/Recapitulatif";
import { TableauBord } from "../composants/TableauBord";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { exigerAccesVueGlobale } from "../donnees/droits";
import { construireVisite, type EcranVisite } from "../donnees/fichesUtilisation";
import { VUE_GLOBALE, type Parametres } from "../donnees/filtres";
import { adresseRecapitulatif, ONGLET_RECAPITULATIF, type ParametresRecapitulatif } from "../donnees/selectionRecapitulatif";

export const metadata: Metadata = { title: "Vue globale" };

const ONGLETS: { cle: EcranVisite; libelle: string; href: string; icone: LucideIcon }[] = [
  { cle: "import", libelle: "Import en masse", href: VUE_GLOBALE, icone: FileUp },
  { cle: "export", libelle: "Export de données", href: `${VUE_GLOBALE}?onglet=export`, icone: FileDown },
  { cle: ONGLET_RECAPITULATIF, libelle: "Récapitulatif mensuel", href: adresseRecapitulatif({}), icone: TableProperties },
  { cle: "tableau", libelle: "Tableau de bord", href: `${VUE_GLOBALE}?onglet=tableau`, icone: ChartColumn },
];

const TITRE = "Vue globale";

/**
 * Squelette du module (`loading.tsx`), affiché avant la lecture des droits : les managers et les directeurs n'ont pas tous les onglets,
 * donc aucun n'y est nommé (surtout pas Import et Export). Le sous-titre dépend aussi du profil.
 */
export const ChargementVueGlobale = () => <ChargementModule titre={TITRE} onglets={4} />;

/**
 * Brique « Vue globale ». Service RH et RH_ADMIN : « Import en masse » par défaut, `?onglet=export` (tous deux servis par le module
 * ADP, avec la même configuration de colonnes), `?onglet=recapitulatif` (variables du mois, calculées par la GTA) et `?onglet=tableau` (tableau de bord RH, filtres et indicateurs cochés dans l'adresse).
 * Directeurs : tableau de bord de l'entreprise, ouvert par défaut. Managers d'une équipe (directeurs compris) : récapitulatif de leur équipe
 * directe, et tableau de bord limité à elle. Un onglet fermé au compte (toujours Import et Export hors RH) ouvre son onglet par défaut.
 */
export default async function VueGlobale({ searchParams }: { searchParams: Promise<Parametres & ParametresRecapitulatif & { onglet?: string; themes?: string | string[]; kpi?: string | string[] }> }) {
  const { complet, recapitulatif, tableau } = await exigerAccesVueGlobale();
  const { onglet: demande, ...parametres } = await searchParams;
  const onglets = ONGLETS.filter(({ cle }) => (cle === ONGLET_RECAPITULATIF ? recapitulatif !== null : cle === "tableau" ? tableau !== null : complet));
  const parDefaut = !complet && tableau?.equipe === null ? "tableau" : onglets[0].cle;
  const onglet = onglets.find((o) => o.cle === demande)?.cle ?? parDefaut;
  const sousTitre = complet
    ? "Mise à jour collective des fiches salariés, exports de données, récapitulatif mensuel et indicateurs RH"
    : tableau?.equipe !== null
      ? "Récapitulatif mensuel et indicateurs de votre équipe directe"
      : `Indicateurs RH de l'entreprise${recapitulatif ? ", récapitulatif mensuel de votre équipe directe" : ""}`;
  return (
    <div className="max-w-6xl">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="mb-1 font-titre text-2xl font-semibold">{TITRE}</h1>
          <p className="text-sm text-texte-2">{sousTitre}</p>
        </div>
        <VisiteGuidee etapes={construireVisite({ complet, recapitulatif: recapitulatif !== null, tableauEntreprise: tableau?.equipe === null })} ecran={onglet} />
      </header>
      <div data-tour="vue-globale-onglets">
        <OngletsHorizontaux onglets={onglets} actif={onglet} libelle="Rubriques de la vue globale" />
      </div>
      <div className="pt-6">
        <Suspense key={onglet} fallback={<ChargementContenu />}>
          {onglet === "import" && <ImportMasseSection />}
          {onglet === "export" && <ExportMasseSection />}
          {onglet === ONGLET_RECAPITULATIF && <Recapitulatif parametres={parametres} />}
          {onglet === "tableau" && <TableauBord parametres={parametres} complet={complet} />}
        </Suspense>
      </div>
    </div>
  );
}
