import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FolderOpen, UserRound } from "lucide-react";
import { exigerUtilisateur } from "@/core/auth/session";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { AcquitterLecture } from "../composants/AcquitterLecture";
import { AncreDocuments } from "../composants/AncreDocuments";
import { acquitterNotifications } from "@/core/alertes/actions";
import { DocumentsAdministratifs } from "../composants/DocumentsAdministratifs";
import { MesDemandesDocuments } from "../composants/MesDemandesDocuments";
import { DossierVue } from "../composants/DossierVue";
import { MES_DOCUMENTS, MON_DOSSIER } from "../donnees/chemins";
import { lireDossier } from "../donnees/collaborateurs";
import { lirePastillesMenu, totalPastilles } from "@/core/navigation/pastilles";
import { lireDemandesSalarie } from "../donnees/demandes";
import { lireDocuments } from "../donnees/documents";
import { lireEquipe } from "../donnees/equipe";
import { lireCouvertureActive } from "../donnees/protection";
import { lireReferentiels } from "../donnees/referentiels";
import { resumeMutuelle, resumePrevoyance } from "../donnees/reglesProtection";

export const metadata: Metadata = { title: "Mon dossier" };

/** `aRepondre` : demandes en attente de réponse et refus non consultés (pastille orange de « Mes documents », comme le menu). */
const onglets = (aRepondre: number) =>
  [
    { cle: "informations", libelle: "Informations", href: MON_DOSSIER, icone: UserRound },
    { cle: "documents", libelle: "Mes documents", href: MES_DOCUMENTS, icone: FolderOpen, pastille: aRepondre },
  ] as const;

/**
 * « Mon dossier » du salarié connecté, en 2 sous-onglets : `Informations` (fiche, contrat, équipe, protection sociale,
 * par défaut) et `Mes documents` (`?onglet=documents` : demandes du service RH, dépôt et suivi de ses propres justificatifs).
 */
export default async function MonDossierPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const u = await exigerUtilisateur();
  const onglet = (await searchParams).onglet === "documents" ? "documents" : "informations";
  // Lecture limitée au salarié connecté : seules les données de l'onglet affiché sont chargées.
  const [refs, d, aRepondre] = await Promise.all([lireReferentiels(), lireDossier(u.id), lirePastillesMenu(u.id).then((p) => totalPastilles(p, MON_DOSSIER))]);
  if (!d) notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 font-titre text-2xl font-semibold">Mon dossier</h1>
      <p className="mb-5 text-sm text-texte-2">Vos informations administratives et vos pièces justificatives</p>
      <OngletsHorizontaux onglets={onglets(aRepondre)} actif={onglet} libelle="Rubriques de mon dossier" />
      {onglet === "informations" ? (
        <>
          <AncreDocuments />
          <OngletInformations id={u.id} d={d} refs={refs} />
        </>
      ) : (
        <OngletDocuments id={u.id} refs={refs} />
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

/** « Mes documents » : demandes du service RH (en tête), puis ses justificatifs. */
async function OngletDocuments({ id, refs }: { id: number; refs: Awaited<ReturnType<typeof lireReferentiels>> }) {
  const [demandes, documents] = await Promise.all([lireDemandesSalarie(id), lireDocuments(id)]);
  return (
    <div className="pt-6">
      {/* Consultation de l'onglet : demandes et refus notifiés sont lus (bandeau, Mon dossier, Mes documents). */}
      <AcquitterLecture action={acquitterNotifications.bind(null, [MES_DOCUMENTS])} />
      <MesDemandesDocuments demandes={demandes} types={refs.documents} />
      {/* Clé : un dépôt en réponse à une demande ajoute un document, la liste locale est alors rechargée. */}
      <DocumentsAdministratifs
        key={documents.map((x) => `${x.id}-${x.statut}`).join()}
        matricule={id}
        idConnecte={id}
        espace="SALARIE"
        documentsInitiaux={documents}
        types={refs.documents}
      />
    </div>
  );
}
