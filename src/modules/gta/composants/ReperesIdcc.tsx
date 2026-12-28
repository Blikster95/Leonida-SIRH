import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { Scale } from "lucide-react";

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
