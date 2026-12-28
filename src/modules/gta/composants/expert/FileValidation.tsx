import { Inbox } from "lucide-react";
import { versFermetures, type JourFerme } from "../../donnees/calendrier";
import type { DemandeAValider } from "../../donnees/types";
import { CarteVerre } from "../CarteVerre";
import { ActionsDemande, DetailDemande } from "./DetailDemande";

/** File des demandes EN_ATTENTE et des demandes d'annulation (totales ou partielles), les plus anciennes d'abord. */
export function FileValidation({ demandes, fermetures }: { demandes: DemandeAValider[]; fermetures: JourFerme[] }) {
  if (demandes.length === 0)
    return (
      <CarteVerre className="flex items-center gap-3 p-6 text-sm text-texte-2">
        <Inbox size={20} aria-hidden="true" />
        Aucune demande en attente de validation.
      </CarteVerre>
    );

  const fermes = versFermetures(fermetures);
  return (
    <section aria-labelledby="titre-file">
      <h2 id="titre-file" className="mb-1 font-titre text-xl font-semibold">
        Demandes en attente
      </h2>
      <p className="mb-3 text-sm text-texte-2">
        Nouvelles demandes à valider et demandes d’annulation d’absences déjà validées, les plus anciennes d’abord.
      </p>
      <CarteVerre className="overflow-hidden">
        <ul className="divide-y divide-bord">
          {demandes.map((d) => (
            <li key={d.id} className="flex flex-wrap items-start gap-x-6 gap-y-3 px-5 py-4">
              <DetailDemande demande={d} fermes={fermes} />
              <ActionsDemande demande={d} fermes={fermes} />
            </li>
          ))}
        </ul>
      </CarteVerre>
    </section>
  );
}
