import type { Metadata } from "next";
import { DOSSIERS_PERSONNELS } from "../donnees/chemins";
import { exigerAccesContrats } from "../donnees/contrats";
import { planifierPurgeDossiers, prochainMatricule } from "../donnees/dossiers";
import { CadreAdp } from "./CadreAdp";

export const metadata: Metadata = { title: "Dossier personnel" };

/**
 * Onglet « Dossier personnel » (service RH et RH_ADMIN), ouvert par défaut : la recherche commune est en haut du module.
 * Les dossiers sortis depuis plus de 3 ans, déjà exclus de toute lecture, sont supprimés après l'envoi de la page (une fois par jour
 * et par instance), sauf avec `?visite=1` : retour d'une visite guidée sur cet écran, en lecture seule.
 */
export default async function DossiersPersonnelsRecherchePage({ searchParams }: { searchParams: Promise<{ visite?: string | string[] }> }) {
  await exigerAccesContrats();
  if ((await searchParams).visite !== "1") planifierPurgeDossiers();
  const matricule = await prochainMatricule();
  return (
    <CadreAdp actif={DOSSIERS_PERSONNELS}>
      <div data-tour="adp-dossier-accueil">
        <h2 className="font-titre text-xl font-semibold">Dossier personnel</h2>
        <p className="mt-1 text-sm text-texte-2">
          Identité, coordonnées, contact d&apos;urgence, rémunération et personnes à charge. Les salariés sortis restent
          consultables 3 ans après leur sortie, puis leur dossier est supprimé et leur matricule libéré.
        </p>
        {matricule !== null && (
          <p className="mt-2 text-sm">
            Prochain matricule attribuable : <span className="font-medium tabular-nums">{matricule}</span>
          </p>
        )}
      </div>
    </CadreAdp>
  );
}
