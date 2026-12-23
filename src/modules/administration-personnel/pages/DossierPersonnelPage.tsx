import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nomPropre } from "@/core/auth/identite";
import { DOSSIERS_PERSONNELS } from "../donnees/chemins";
import { CadreAdp } from "./CadreAdp";
import { DocumentsAdministratifs } from "../composants/DocumentsAdministratifs";
import { lireReferentiels } from "../donnees/referentiels";
import { GestionDossier } from "../composants/GestionDossier";
import { lireDocuments } from "../donnees/documents";
import { analyserId } from "../donnees/collaborateurs";
import { exigerAccesContrats } from "../donnees/contrats";
import { lireDossier, purgerDossiersExpires } from "../donnees/dossiers";
import { aujourdhuiParis } from "@/core/outils";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ periode?: string | string[] }> };

async function charger(params: Props["params"]) {
  await exigerAccesContrats();
  const id = analyserId((await params).id);
  if (id === null) return null;
  // Un dossier arrivé au terme de sa rétention de 3 ans n'est plus consultable.
  await purgerDossiersExpires();
  return lireDossier(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await charger(params);
  return { title: d ? `Dossier personnel · ${d.valeurs.prenom} ${nomPropre(d.valeurs.nom)}` : "Dossier introuvable" };
}

/**
 * Dossier personnel unique d'un salarié (service RH et RH_ADMIN uniquement). `?periode=` ne filtre rien ici : la période choisie
 * est seulement conservée pour les autres onglets.
 */
export default async function DossierPersonnelPage({ params, searchParams }: Props) {
  const dossier = await charger(params);
  if (!dossier) notFound();
  const u = await exigerAccesContrats();
  const id = dossier.salarie.id_collaborateur;
  const documents = await lireDocuments(id);
  return (
    <CadreAdp actif={DOSSIERS_PERSONNELS} id={id} periode={(await searchParams).periode}>
      <div className="space-y-5">
        <GestionDossier
          key={id}
          salarie={dossier.salarie}
          valeursInitiales={dossier.valeurs}
          personnesInitiales={dossier.personnes}
          aujourdhui={aujourdhuiParis()}
        />
        {/* data-gestion-dossier : les actions sur les documents ne déclenchent pas la garde de sortie du dossier. */}
        <div data-gestion-dossier data-tour="adp-dossier-documents" className="max-w-6xl">
          <DocumentsAdministratifs key={id} matricule={id} idConnecte={u.id} espace="RH" documentsInitiaux={documents} types={(await lireReferentiels()).documents} />
        </div>
      </div>
    </CadreAdp>
  );
}
