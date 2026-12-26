import { ChargementModule } from "@/core/navigation/ChargementModule";

/** Squelette du module (`loading.tsx`) : titre réel, onglets en attente des droits. */
export const ChargementFormation = () => <ChargementModule className="max-w-7xl" titre="Formation" sousTitre="Catalogue, besoins et suivi des formations, budget et référentiel de compétences" onglets={6} />;
