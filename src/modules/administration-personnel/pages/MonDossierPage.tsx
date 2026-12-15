import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocumentsAdministratifs } from "../composants/DocumentsAdministratifs";
import { lireReferentiels } from "../donnees/referentiels";
import { DossierVue } from "../composants/DossierVue";
import { lireDocuments } from "../donnees/documents";
import { exigerUtilisateur } from "@/core/auth/session";
import { lireDossier } from "../donnees/collaborateurs";
import { lireEquipe } from "../donnees/equipe";
import { lireCouvertureActive } from "../donnees/protection";
import { resumeMutuelle, resumePrevoyance } from "../donnees/reglesProtection";

export const metadata: Metadata = { title: "Mon dossier" };

export default async function MonDossierPage() {
  const u = await exigerUtilisateur();
  // Lecture limitée au salarié connecté : sa propre couverture, en lecture seule.
  const refs = await lireReferentiels();
  const [d, couverture, equipe, documents] = await Promise.all([
    lireDossier(u.id),
    lireCouvertureActive(u.id),
    lireEquipe(u.id),
    lireDocuments(u.id),
  ]);
  if (!d) notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-2 font-titre text-2xl font-semibold">Mon dossier</h1>
      <DossierVue
        d={d}
        equipe={equipe}
        libelleEquipe="Mon équipe"
        protection={couverture ? { mutuelle: resumeMutuelle(couverture, refs), prevoyance: resumePrevoyance(couverture, refs) } : null}
      />
      {/* Espace administratif : dépôt et suivi de ses propres justificatifs. */}
      <div className="px-4 pb-6 sm:px-6">
        <DocumentsAdministratifs matricule={u.id} idConnecte={u.id} espace="SALARIE" documentsInitiaux={documents} types={refs.documents} />
      </div>
    </div>
  );
}
