import { DatabaseZap, UserX } from "lucide-react";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { DocumentsContractuels, SignaturesEnCours } from "@/workflows/suivi-signature";
import { integrationMigree, lireSuivi, lireSuivis } from "../donnees/integration";
import { INTEGRATION } from "../donnees/reglesIntegration";
import { IntegrationActualisation } from "./IntegrationActualisation";
import { IntegrationFiche } from "./IntegrationFiche";
import { IntegrationListe } from "./IntegrationListe";
import { SECONDAIRE } from "./styles";

/** « Intégration » : liste des périodes d'essai en cours, ou fiche de suivi d'un salarié (`&salarie=<matricule>`). */
export async function Integration({ salarie }: { salarie: number | null }) {
  if (!(await integrationMigree())) return <IntegrationIndisponible />;
  if (salarie === null) {
    return (
      <>
        <IntegrationActualisation />
        <SignaturesEnCours />
        <IntegrationListe suivis={await lireSuivis()} />
      </>
    );
  }
  const suivi = await lireSuivi(salarie);
  if (!suivi) {
    return (
      <section aria-labelledby="titre-section" className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-14 text-center">
        <UserX size={28} className="mx-auto mb-3 text-texte-2" aria-hidden="true" />
        <h2 id="titre-section" className="font-medium">Salarié introuvable</h2>
        <p className="mt-1 text-sm text-texte-2">Il est peut-être déjà sorti, ou n&apos;a pas de contrat enregistré.</p>
        <LienSurvol href={INTEGRATION} className={`${SECONDAIRE} mt-5`}>Voir le suivi d&apos;intégration</LienSurvol>
      </section>
    );
  }
  return (
    <>
      <IntegrationActualisation />
      <IntegrationFiche suivi={suivi} contrats={<DocumentsContractuels salarie={suivi.id} />} />
    </>
  );
}

export function IntegrationIndisponible() {
  return (
    <section aria-labelledby="titre-section" className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-14 text-center">
      <DatabaseZap size={28} className="mx-auto mb-3 text-texte-2" aria-hidden="true" />
      <h2 id="titre-section" className="font-medium">Intégration</h2>
      <p className="mt-1 text-sm text-texte-2">La base de données n&apos;est pas encore à jour : cette section sera disponible après sa mise à jour.</p>
    </section>
  );
}
