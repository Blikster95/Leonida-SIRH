import { integrationMigree, lireMonIntegration } from "../donnees/integration";
import { IntegrationIndisponible } from "./Integration";
import { IntegrationActualisation } from "./IntegrationActualisation";
import { IntegrationHistorique } from "./IntegrationHistorique";
import { IntegrationMaChecklist } from "./IntegrationMaChecklist";

/** « Mon dossier > Mon espace » : checklist d'intégration du salarié connecté et historique de ses validations. */
export async function MonEspace() {
  if (!(await integrationMigree())) return <IntegrationIndisponible />;
  const { elements, journee, aujourdhui } = await lireMonIntegration();
  return (
    <div className="space-y-6">
      <IntegrationActualisation />
      <IntegrationMaChecklist elements={elements} journee={journee} aujourdhui={aujourdhui} />
      <IntegrationHistorique elements={elements} journee={journee} />
    </div>
  );
}
