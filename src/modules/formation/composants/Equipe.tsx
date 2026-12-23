import { lireDemandesEquipe } from "../donnees/catalogue";
import { lireEquipe, type AccesFormation } from "../donnees/droits";
import { tracerConsultation } from "../donnees/historique";
import { TableDemandes } from "./MesDemandes";
import { CARTE } from "./styles";

/**
 * Manager : demandes d'inscription de ses collaborateurs directs (périmètre N-1). Le traitement (validation,
 * arbitrage budgétaire) relève du Lot 2 – Besoins et suivi ; le Lot 1 en assure la transmission et la visibilité.
 */
export async function Equipe({ acces }: { acces: AccesFormation }) {
  const [demandes, equipe] = await Promise.all([lireDemandesEquipe(acces.utilisateur.id), lireEquipe(acces.utilisateur.id)]);
  await tracerConsultation({ auteur: acces.utilisateur.id, idSalaries: equipe.map((x) => x.id), action: "CONSULTATION_FORMATIONS", detail: "Demandes d’inscription de mon équipe" });
  return (
    <section aria-labelledby="titre-equipe" data-tour="formation-equipe-demandes" className="space-y-3">
      <h2 id="titre-equipe" className="font-titre text-lg font-semibold">
        Demandes de mon équipe
      </h2>
      <p className={`${CARTE} text-sm text-texte-2`}>
        Les demandes de vos collaborateurs directs arrivent ici. Leur validation et le suivi budgétaire seront traités dans le Lot 2 (Besoins et suivi).
      </p>
      <TableDemandes demandes={demandes} salarie vide="Aucune demande de votre équipe pour le moment." />
    </section>
  );
}
