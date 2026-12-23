import type { Metadata } from "next";
import Link from "next/link";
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
import { SyntheseDocuments } from "../composants/SyntheseDocuments";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { MES_DEMANDES, MES_DEPOTS, MES_DOCUMENTS, MON_DOSSIER } from "../donnees/chemins";
import { construireVisite } from "../donnees/fichesUtilisation";
import { synthetiserDocuments } from "../donnees/syntheseDocuments";
import { Pastille } from "@/core/navigation/Pastille";
import { lireDossier } from "../donnees/collaborateurs";
import { aujourdhuiParis, idPositif } from "@/core/outils";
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

/** Vue de « Mes documents » : celle demandée, sinon celle de l'élément visé par une notification, sinon la Synthèse. */
const vueDocuments = (p: Params) =>
  p.vue === "demandes" || (!p.vue && idPositif(p.demande)) ? "demandes" : p.vue === "depots" || (!p.vue && idPositif(p.document)) ? "depots" : "synthese";

type Params = { onglet?: string; vue?: string; demande?: string; document?: string };

/**
 * « Mon dossier » du salarié connecté, en 2 sous-onglets : `Informations` (fiche, contrat, équipe, protection sociale,
 * par défaut) et `Mes documents` (`?onglet=documents`), lui-même en 3 vues (`&vue=`) : Synthèse par défaut, Demandes, Dépôts.
 */
export default async function MonDossierPage({ searchParams }: { searchParams: Promise<Params> }) {
  const u = await exigerUtilisateur();
  const p = await searchParams;
  const onglet = p.onglet === "documents" ? "documents" : "informations";
  // Lecture limitée au salarié connecté : seules les données de l'onglet affiché sont chargées.
  const [refs, d, aRepondre] = await Promise.all([lireReferentiels(), lireDossier(u.id), lirePastillesMenu(u.id).then((p) => totalPastilles(p, MON_DOSSIER))]);
  if (!d) notFound();
  return (
    <div className="max-w-3xl">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="mb-1 font-titre text-2xl font-semibold">Mon dossier</h1>
          <p className="text-sm text-texte-2">Vos informations administratives et vos pièces justificatives</p>
        </div>
        <VisiteGuidee
          etapes={construireVisite("mon-dossier", u.role, u.code_service)}
          page={onglet === "documents" ? vueDocuments(p) : "informations"}
          adresses={{ informations: MON_DOSSIER, synthese: MES_DOCUMENTS, demandes: MES_DEMANDES, depots: MES_DEPOTS }}
        />
      </header>
      <div data-tour="mon-dossier-onglets">
        <OngletsHorizontaux onglets={onglets(aRepondre)} actif={onglet} libelle="Rubriques de mon dossier" />
      </div>
      {onglet === "informations" ? (
        <>
          <AncreDocuments />
          <OngletInformations id={u.id} d={d} refs={refs} />
        </>
      ) : (
        <OngletDocuments id={u.id} refs={refs} vue={vueDocuments(p)} demande={idPositif(p.demande)} document={idPositif(p.document)} />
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

/** « Mes documents » : Synthèse, Demandes et Dépôts. Un lien de notification ouvre la vue de son élément. */
async function OngletDocuments({
  id,
  refs,
  vue,
  demande,
  document,
}: {
  vue: ReturnType<typeof vueDocuments>;
  id: number;
  refs: Awaited<ReturnType<typeof lireReferentiels>>;
  /** Élément visé par une notification (`&demande=` / `&document=`) : lu dès l'ouverture. */
  demande: number | null;
  document: number | null;
}) {
  const [demandes, documents, nonLus] = await Promise.all([lireDemandesSalarie(id), lireDocuments(id), lireLiensNonLus(id)]);
  const vues = [
    { cle: "synthese", libelle: "Synthèse", href: MES_DOCUMENTS, nonLus: 0 },
    { cle: "demandes", libelle: "Demandes", href: MES_DEMANDES, nonLus: demandes.filter((d) => nonLus.includes(lienDemandeSalarie(d.id))).length },
    { cle: "depots", libelle: "Dépôts", href: MES_DEPOTS, nonLus: documents.filter((d) => nonLus.includes(lienDocumentSalarie(d.id))).length },
  ];
  const lus = [MES_DOCUMENTS, ...(demande ? [lienDemandeSalarie(demande)] : []), ...(document ? [lienDocumentSalarie(document)] : [])];
  return (
    <div className="pt-4">
      <nav aria-label="Vues de mes documents" data-tour="mon-dossier-vues" className="mb-5 flex overflow-x-auto border-b border-bord [scrollbar-width:none]">
        {vues.map((v) => (
          <Link
            key={v.cle}
            href={v.href}
            aria-current={vue === v.cle ? "page" : undefined}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm whitespace-nowrap ${vue === v.cle ? "border-accent font-medium text-accent" : "border-transparent text-texte-2 hover:text-texte"}`}
          >
            {v.libelle}
            <Pastille nombre={v.nonLus} />
          </Link>
        ))}
      </nav>
      {/* Validations (vertes) et anciennes notifications sans élément précis : lues à l'ouverture de l'onglet. Une demande ou un
          refus ne l'est qu'à sa propre consultation, et reste mis en valeur jusque-là. */}
      <AcquitterLecture action={acquitterNotifications.bind(null, lus)} />
      {vue === "synthese" && <SyntheseDocuments lignes={synthetiserDocuments(refs.documents, documents, demandes, aujourdhuiParis())} />}
      {vue === "demandes" && <MesDemandesDocuments demandes={demandes} types={refs.documents} nonLus={nonLus} />}
      {/* Clé : un dépôt en réponse à une demande ajoute un document, la liste locale est alors rechargée. */}
      {vue === "depots" && <div data-tour="mon-dossier-depots"><DocumentsAdministratifs
        key={documents.map((x) => `${x.id}-${x.statut}`).join()}
        matricule={id}
        idConnecte={id}
        espace="SALARIE"
        documentsInitiaux={documents}
        types={refs.documents}
        nonLus={nonLus}
      /></div>}
    </div>
  );
}
