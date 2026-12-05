import { utilisateurCourant } from "@/core/auth/session";
import { FormulaireCycle } from "./FormulaireCycle";
import { lireCyclesDisponibles } from "../donnees/cycles";
import { libelleCycle } from "../donnees/libellesCycles";
import type { Dossier } from "../donnees/types";

/** Cycle de travail : modifiable par un administrateur RH, en lecture seule pour les autres profils. */
export async function CycleTravail({ d }: { d: Dossier }) {
  const u = await utilisateurCourant();
  if (u?.role === "RH_ADMIN") {
    const options = await lireCyclesDisponibles(d.cycle_travail);
    // key : le choix en cours ne doit jamais suivre vers le dossier d'un autre salarié.
    return <FormulaireCycle key={d.id_collaborateur} id={d.id_collaborateur} actuel={d.cycle_travail} options={options} />;
  }
  return (
    <div>
      <p className="text-xs text-texte-2">Cycle de travail</p>
      <p className="mt-0.5 text-sm">{libelleCycle(d.cycle_travail, d.cycle_libelle, d.cycle_rtt_annuels)}</p>
    </div>
  );
}
