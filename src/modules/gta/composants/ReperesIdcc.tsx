import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { FlaskConical, Scale } from "lucide-react";
import { NOTE_HYPOTHESES, type HypothesesIdcc } from "../donnees/idcc1513";
import { formaterNombre } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";

/** Encart « Hypothèses de simulation IDCC 1513 » : volumes du mois, séparés des compteurs et sans taux. */
export function HypothesesIdcc1513({ valeurs, periode }: { valeurs: HypothesesIdcc; periode: string }) {
  const lignes = [
    { libelle: "Heures de nuit", valeur: "Non suivi", detail: "À saisir dans la simulation Paie." },
    {
      libelle: "Dimanche / férié occasionnel",
      valeur: `${formaterNombre(valeurs.dimancheFerie)} h`,
      detail:
        valeurs.aVerifier > 0
          ? `+ ${formaterNombre(valeurs.aVerifier)} h à vérifier : déclarées sur plusieurs jours, dont un dimanche ou un férié.`
          : "Heures sup validées un dimanche ou un jour férié légal.",
    },
    {
      libelle: "Option repos compensateur",
      valeur: `${formaterNombre(valeurs.reposCompensateur)} j`,
      detail: "Repos compensateur et RCE pris, si le repos remplace le paiement.",
    },
  ];
  return (
    <CarteVerre as="section" data-tour="hypotheses-idcc" aria-label="Hypothèses de simulation IDCC 1513" className="scroll-mt-6 border-dashed p-4">
      <h3 className="flex flex-wrap items-center gap-x-2 text-sm font-medium">
        <FlaskConical size={16} aria-hidden="true" className="text-accent" />
        Hypothèses de simulation IDCC 1513
        <span className="text-xs font-normal text-texte-2">· {periode}</span>
      </h3>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        {lignes.map((l) => (
          <div key={l.libelle} className="rounded-xl border border-bord bg-surface-2/50 p-3">
            <dt className="text-xs text-texte-2">{l.libelle}</dt>
            <dd>
              <span className="block font-medium tabular-nums">{l.valeur}</span>
              <span className="block text-xs text-texte-2">{l.detail}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-texte-2">{NOTE_HYPOTHESES}</p>
    </CarteVerre>
  );
}

const PASTILLE = "rounded-full border border-accent/50 bg-accent/10 px-2 py-0.5 font-semibold whitespace-nowrap text-accent";

/**
 * Bandeau « Loi > CCN » : congés acquis pendant un arrêt maladie. Complet dans « Infos utiles » ; `court` : une ligne
 * au-dessus de la file de validation, avec un lien vers la règle.
 */
export function BandeauLoiCcn({ court = false }: { court?: boolean }) {
  if (court)
    return (
      <p role="note" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-texte-2">
        <span className={PASTILLE}>Loi &gt; CCN</span>
        Un arrêt maladie ouvre droit à des congés payés.
        <Link href="/gta?onglet=infos#rubrique-arret" className="text-accent hover:underline">
          Voir la règle
        </Link>
      </p>
    );
  return (
    <div role="note" className="flex items-start gap-3 rounded-xl border border-bord bg-surface/70 px-4 py-3 text-xs text-texte-2 backdrop-blur-md">
      <Scale size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
      <p>
        <span className={`mr-2 ${PASTILLE}`}>Loi &gt; CCN</span>
        Un arrêt maladie ouvre droit à des congés payés (loi du 22 avril 2024), même si une ancienne clause conventionnelle l’exclut. Une clause
        plus favorable au salarié reste applicable. La GTA ne calcule pas ces droits : les RH les ajoutent par régularisation.
      </p>
    </div>
  );
}
