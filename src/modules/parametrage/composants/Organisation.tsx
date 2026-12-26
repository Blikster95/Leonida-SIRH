import { DefilementOnglets } from "@/core/navigation/DefilementOnglets";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { Suspense } from "react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { FolderLock, Info } from "lucide-react";
import { lireDonneesAdp } from "../donnees/lecture";
import { SOUS_ONGLETS_ADP, type DonneesAdp, type SousOngletAdp } from "../donnees/typesAdp";
import { TitreBloc } from "./commun";
import { Referentiel } from "./Referentiel";

/**
 * Onglet « Administration du personnel » : 6 sous-onglets horizontaux (`?onglet=organisation&sous=…`),
 * chacun gérant un référentiel lu par les formulaires de l'ADP. Aucune suppression : activation / désactivation.
 */
export function Organisation({ sous }: { sous: SousOngletAdp }) {
  return (
    <section aria-labelledby="adp-titre">
      <TitreBloc
        id="adp-titre"
        icone={<FolderLock size={20} aria-hidden="true" />}
        titre="Administration du personnel"
        sousTitre="Référentiels proposés dans les formulaires de l'Administration du personnel."
      />
      <DefilementOnglets data-tour="param-adp-rubriques" aria-label="Référentiels de l'Administration du personnel" className="mb-4">
        <ul className="flex min-w-max gap-1.5">
          {SOUS_ONGLETS_ADP.map(({ cle, libelle }) => {
            const actif = cle === sous;
            return (
              <li key={cle}>
                <Link
                  href={`/parametrage?onglet=organisation&sous=${cle}`}
                  aria-current={actif ? "page" : undefined}
                  scroll={false}
                  className={`block rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap ${
                    actif ? "border-transparent bg-(image:--degrade) font-medium text-white" : "border-bord text-texte-2 hover:bg-surface-2 hover:text-texte"
                  }`}
                >
                  {libelle}
                </Link>
              </li>
            );
          })}
        </ul>
      </DefilementOnglets>
      <p className="mb-5 flex items-start gap-2 rounded-xl border border-bord bg-surface-2/50 px-3 py-2 text-xs text-texte-2">
        <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
        Aucune suppression : un élément désactivé n&apos;est plus proposé à la saisie, mais reste affiché sur les fiches
        salariés qui l&apos;utilisent déjà.
      </p>
      <Suspense key={sous} fallback={<ChargementContenu />}>
        <Rubrique sous={sous} />
      </Suspense>
    </section>
  );
}

async function Rubrique({ sous }: { sous: SousOngletAdp }) {
  const donnees = await lireDonneesAdp();
  if (!donnees)
    return <p className="text-sm text-texte-2">Référentiels introuvables : appliquez la migration `supabase/migrations/0035_parametrage_adp.sql`.</p>;
  return <Contenu sous={sous} d={donnees} />;
}

function Contenu({ sous, d }: { sous: SousOngletAdp; d: DonneesAdp }) {
  switch (sous) {
    case "services":
      return (
        <Referentiel
          ref_="services"
          titre="Services"
          unElement="un service"
          aide="Services et départements proposés sur les contrats. Le code est repris dans la fiche du salarié ; il reste modifiable (sauf RH)."
          elements={d.services}
          options={{ code: true }}
        />
      );
    case "postes":
      return (
        <Referentiel
          ref_="postes"
          titre="Postes"
          unElement="un poste"
          aide="Intitulés proposés selon le service choisi. Un renommage est reporté sur les contrats qui portent ce poste."
          elements={d.postes}
          options={{ services: d.services }}
        />
      );
    case "sites":
      return (
        <Referentiel
          ref_="sites"
          titre="Sites"
          unElement="un site"
          aide="Lieux de travail proposés sur les contrats et avenants. Un renommage est reporté sur les contrats."
          elements={d.sites}
          options={{ adresse: true }}
        />
      );
    case "documents":
      return (
        <Referentiel
          ref_="documents"
          titre="Types de documents"
          unElement="un type de document"
          aide="Pièces justificatives demandées aux salariés dans « Mon dossier », avec le badge Obligatoire."
          elements={d.documents}
          options={{ obligatoire: true }}
        />
      );
    case "tickets":
      return (
        <Referentiel
          ref_="tickets"
          titre="Catégories de tickets"
          unElement="une catégorie"
          aide="Thèmes proposés à l'ouverture d'un ticket RH."
          elements={d.tickets}
        />
      );
    case "protection":
      return (
        <div className="space-y-10">
          <Referentiel
            ref_="mutuelle"
            titre="Régimes de mutuelle"
            unElement="un régime de mutuelle"
            aide="Contrats proposés aux salariés adhérents de la mutuelle."
            elements={d.mutuelle}
            options={{ indicateursMutuelle: true }}
          />
          <Referentiel
            ref_="prevoyance"
            titre="Régimes de prévoyance"
            unElement="un régime de prévoyance"
            aide="Formules proposées aux salariés adhérents de la prévoyance."
            elements={d.prevoyance}
          />
          <Referentiel
            ref_="motifs"
            titre="Motifs"
            unElement="un motif"
            aide="Motifs de dispense d'adhésion (proposés pour un salarié non adhérent), de modification et de résiliation."
            elements={d.motifs}
            options={{ typeMotif: true }}
          />
        </div>
      );
  }
}
