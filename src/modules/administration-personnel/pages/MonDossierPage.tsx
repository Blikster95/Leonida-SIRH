import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FolderOpen, UserRound } from "lucide-react";
import { exigerUtilisateur } from "@/core/auth/session";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { AncreDocuments } from "../composants/AncreDocuments";
import { DocumentsAdministratifs } from "../composants/DocumentsAdministratifs";
import { DossierVue } from "../composants/DossierVue";
import { MES_DOCUMENTS, MON_DOSSIER } from "../donnees/chemins";
import { lireDossier } from "../donnees/collaborateurs";
import { lireDocuments } from "../donnees/documents";
import { lireEquipe } from "../donnees/equipe";
import { lireCouvertureActive } from "../donnees/protection";
import { lireReferentiels } from "../donnees/referentiels";
import { resumeMutuelle, resumePrevoyance } from "../donnees/reglesProtection";

export const metadata: Metadata = { title: "Mon dossier" };

const ONGLETS = [
  { cle: "informations", libelle: "Informations", href: MON_DOSSIER, icone: UserRound },
  { cle: "documents", libelle: "Mes documents", href: MES_DOCUMENTS, icone: FolderOpen },
] as const;

/**
 * « Mon dossier » du salarié connecté, en 2 sous-onglets : `Informations` (fiche, contrat, équipe, protection sociale,
 * par défaut) et `Mes documents` (`?onglet=documents` : dépôt et suivi de ses propres justificatifs).
 */
export default async function MonDossierPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const u = await exigerUtilisateur();
  const onglet = (await searchParams).onglet === "documents" ? "documents" : "informations";
  // Lecture limitée au salarié connecté : seules les données de l'onglet affiché sont chargées.
  const refs = await lireReferentiels();
  const d = await lireDossier(u.id);
  if (!d) notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 font-titre text-2xl font-semibold">Mon dossier</h1>
      <p className="mb-5 text-sm text-texte-2">Vos informations administratives et vos pièces justificatives</p>
      <OngletsHorizontaux onglets={ONGLETS} actif={onglet} libelle="Rubriques de mon dossier" />
      {onglet === "informations" ? (
        <>
          <AncreDocuments />
          <OngletInformations id={u.id} d={d} refs={refs} />
        </>
      ) : (
        <div className="pt-6">
          <DocumentsAdministratifs matricule={u.id} idConnecte={u.id} espace="SALARIE" documentsInitiaux={await lireDocuments(u.id)} types={refs.documents} />
        </div>
      )}
    </div>
  );
}

async function OngletInformations({
  id,
  d,
  refs,
}: {
  id: number;
  d: NonNullable<Awaited<ReturnType<typeof lireDossier>>>;
  refs: Awaited<ReturnType<typeof lireReferentiels>>;
}) {
  const [couverture, equipe] = await Promise.all([lireCouvertureActive(id), lireEquipe(id)]);
  return (
    <div className="pt-2">
      <DossierVue
        d={d}
        equipe={equipe}
        libelleEquipe="Mon équipe"
        protection={couverture ? { mutuelle: resumeMutuelle(couverture, refs), prevoyance: resumePrevoyance(couverture, refs) } : null}
      />
    </div>
  );
}
