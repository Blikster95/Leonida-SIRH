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
import { idPositif } from "@/core/outils";
import { lireLiensNonLus, lirePastillesMenu, totalPastilles } from "@/core/navigation/pastilles";
import { lireDemandesSalarie } from "../donnees/demandes";
import { lienDemandeSalarie, lienDocumentSalarie } from "../donnees/reglesDocuments";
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
export default async function MonDossierPage({ searchParams }: { searchParams: Promise<{ onglet?: string; demande?: string; document?: string }> }) {
  const u = await exigerUtilisateur();
  const p = await searchParams;
  const onglet = p.onglet === "documents" ? "documents" : "informations";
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
        <OngletDocuments id={u.id} refs={refs} demande={idPositif(p.demande)} document={idPositif(p.document)} />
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
async function OngletDocuments({
  id,
  refs,
  demande,
  document,
}: {
  id: number;
  refs: Awaited<ReturnType<typeof lireReferentiels>>;
  /** Élément visé par une notification (`&demande=` / `&document=`) : lu dès l'ouverture. */
  demande: number | null;
  document: number | null;
}) {
  const [demandes, documents, nonLus] = await Promise.all([lireDemandesSalarie(id), lireDocuments(id), lireLiensNonLus(id)]);
  const lus = [MES_DOCUMENTS, ...(demande ? [lienDemandeSalarie(demande)] : []), ...(document ? [lienDocumentSalarie(document)] : [])];
  return (
    <div className="pt-6">
      {/* Validations (vertes) et anciennes notifications sans élément précis : lues à l'ouverture de l'onglet. Une demande ou un
          refus ne l'est qu'à sa propre consultation, et reste mis en valeur jusque-là. */}
      <AcquitterLecture action={acquitterNotifications.bind(null, lus)} />
      <MesDemandesDocuments demandes={demandes} types={refs.documents} nonLus={nonLus} />
      {/* Clé : un dépôt en réponse à une demande ajoute un document, la liste locale est alors rechargée. */}
      <DocumentsAdministratifs
        key={documents.map((x) => `${x.id}-${x.statut}`).join()}
        matricule={id}
        idConnecte={id}
        espace="SALARIE"
        documentsInitiaux={documents}
        types={refs.documents}
        nonLus={nonLus}
      />
    </div>
  );
}
