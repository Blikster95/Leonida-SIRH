import type { Metadata } from "next";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FolderOpen, Sprout, UserRound } from "lucide-react";
import { exigerUtilisateur } from "@/core/auth/session";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { AcquitterLecture } from "../composants/AcquitterLecture";
import { AncreDocuments } from "../composants/AncreDocuments";
import { acquitterNotifications } from "@/core/alertes/actions";
import { DocumentsAdministratifs, MesDemandesDocuments } from "../composants/aLaDemande";
import { DossierVue } from "../composants/DossierVue";
import { SyntheseDocuments } from "../composants/SyntheseDocuments";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { MES_DEMANDES, MES_DEPOTS, MES_DOCUMENTS, MON_DOSSIER, MON_ESPACE } from "../donnees/chemins";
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
    { cle: "espace", libelle: "Mon espace", href: MON_ESPACE, icone: Sprout },
  ] as const;

/** Vue de « Mes documents » : celle demandée, sinon celle de l'élément visé par une notification, sinon la Synthèse. */
const vueDocuments = (p: Params) =>
  p.vue === "demandes" || (!p.vue && idPositif(p.demande)) ? "demandes" : p.vue === "depots" || (!p.vue && idPositif(p.document)) ? "depots" : "synthese";

type Params = { onglet?: string; vue?: string; demande?: string; document?: string };

/**
 * « Mon dossier » du salarié connecté, en 3 sous-onglets : `Informations` (fiche, contrat, équipe, protection sociale,
 * par défaut) et `Mes documents` (`?onglet=documents`), lui-même en 3 vues (`&vue=`) : Synthèse par défaut, Demandes, Dépôts ;
 * `Mon espace` (`?onglet=espace`), la checklist d'intégration, lue et écrite par le module Parcours.
 */
export default async function MonDossierPage({ searchParams }: { searchParams: Promise<Params> }) {
  const u = await exigerUtilisateur();
  const p = await searchParams;
  const onglet = p.onglet === "documents" || p.onglet === "espace" ? p.onglet : "informations";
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
          page={onglet === "documents" ? vueDocuments(p) : onglet}
          adresses={{ informations: MON_DOSSIER, synthese: MES_DOCUMENTS, demandes: MES_DEMANDES, depots: MES_DEPOTS, espace: MON_ESPACE }}
        />
      </header>
      <div data-tour="mon-dossier-onglets">
        <OngletsHorizontaux onglets={onglets(aRepondre)} actif={onglet} libelle="Rubriques de mon dossier" />
      </div>
      {onglet === "informations" ? (
        <>
          <AncreDocuments />
          <Suspense key="informations" fallback={<div className="pt-4"><ChargementContenu /></div>}>
            <OngletInformations id={u.id} d={d} refs={refs} />
          </Suspense>
        </>
      ) : onglet === "espace" ? (
        <>
          <AcquitterLecture action={acquitterNotifications.bind(null, [MON_ESPACE])} />
          <Suspense key="espace" fallback={<div className="pt-4"><ChargementContenu /></div>}>
            <OngletEspace />
          </Suspense>
        </>
      ) : (
        <OngletDocuments id={u.id} refs={refs} vue={vueDocuments(p)} demande={idPositif(p.demande)} document={idPositif(p.document)} />
      )}
    </div>
  );
}

/** Chargé à la demande : le module Parcours dépend lui-même de l'ADP. */
async function OngletEspace() {
  const { MonEspace } = await import("@/workflows/mon-espace");
  return <div className="pt-6"><MonEspace /></div>;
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
function OngletDocuments({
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
  // Lecture lancée une fois, attendue par les pastilles et par la vue : la barre des vues, elle, s'affiche tout de suite.
  const lecture = Promise.all([lireDemandesSalarie(id), lireDocuments(id), lireLiensNonLus(id)]);
  const vues = [
    { cle: "synthese", libelle: "Synthèse", href: MES_DOCUMENTS },
    { cle: "demandes", libelle: "Demandes", href: MES_DEMANDES },
    { cle: "depots", libelle: "Dépôts", href: MES_DEPOTS },
  ] as const;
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
            {v.cle !== "synthese" && (
              <Suspense key={vue} fallback={null}>
                <PastilleVue vue={v.cle} lecture={lecture} />
              </Suspense>
            )}
          </Link>
        ))}
      </nav>
      {/* Validations (vertes) et anciennes notifications sans élément précis : lues à l'ouverture de l'onglet. Une demande ou un
          refus ne l'est qu'à sa propre consultation, et reste mis en valeur jusque-là. */}
      <AcquitterLecture action={acquitterNotifications.bind(null, lus)} />
      <Suspense key={vue} fallback={<ChargementContenu />}>
        <ContenuVue id={id} vue={vue} refs={refs} lecture={lecture} />
      </Suspense>
    </div>
  );
}

type LectureDocuments = Promise<
  [Awaited<ReturnType<typeof lireDemandesSalarie>>, Awaited<ReturnType<typeof lireDocuments>>, Awaited<ReturnType<typeof lireLiensNonLus>>]
>;

/** Éléments non consultés d'une vue de « Mes documents ». */
async function PastilleVue({ vue, lecture }: { vue: "demandes" | "depots"; lecture: LectureDocuments }) {
  const [demandes, documents, nonLus] = await lecture;
  const liens = vue === "demandes" ? demandes.map((d) => lienDemandeSalarie(d.id)) : documents.map((d) => lienDocumentSalarie(d.id));
  return <Pastille nombre={liens.filter((l) => nonLus.includes(l)).length} />;
}

async function ContenuVue({
  id,
  vue,
  refs,
  lecture,
}: {
  id: number;
  vue: ReturnType<typeof vueDocuments>;
  refs: Awaited<ReturnType<typeof lireReferentiels>>;
  lecture: LectureDocuments;
}) {
  const [demandes, documents, nonLus] = await lecture;
  return (
    <>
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
    </>
  );
}
