import "server-only";
import type { PoolClient } from "pg";
import { journaliserAction } from "@/core/auth/session";
import type { Metadonnees } from "@/core/securite";
import { cleMois, type PeriodePaie, type Variables } from "./types";

export type Changement = { matricule: number; avant: Variables; apres: Variables };

/** Salariés par événement : garde les métadonnées loin de leur limite SQL (8 Ko). */
const PAR_EVENEMENT = 20;

/** Anciennes et nouvelles valeurs, champ par champ. Le libellé de prime, texte libre, est seulement signalé. */
function differences({ matricule, avant, apres }: Changement): Metadonnees {
  const m: Metadonnees = { matricule };
  for (const cle of ["heuresSup", "tauxHeuresSup", "prime", "absences"] as const) if (avant[cle] !== apres[cle]) m[cle] = [avant[cle], apres[cle]];
  if (avant.libellePrime !== apres.libellePrime) m.libellePrimeModifie = true;
  if (avant.sourceGta !== apres.sourceGta) m.sourceGta = [avant.sourceGta, apres.sourceGta];
  return m;
}

/** Trace les variables modifiées, dans la transaction de l'action : une trace impossible annule la modification. */
export async function tracerVariables(client: PoolClient, periode: PeriodePaie, origine: "SAISIE" | "IMPORT_GTA", changements: Changement[]) {
  for (let i = 0; i < changements.length; i += PAR_EVENEMENT)
    await journaliserAction(
      {
        action: "PAYROLL_VARIABLES_CHANGED",
        ressource: { type: "paie_variables", id: cleMois(periode) },
        metadata: { origine, salaries: changements.slice(i, i + PAR_EVENEMENT).map(differences) },
      },
      client,
    );
}
