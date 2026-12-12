import { eligibilites } from "../donnees/eligibilite";
import { disponible, lireDemandes, lireFavoris, lireProfilEligibilite, lireSoldes } from "../donnees/lecture";
import { lireFermetures } from "../donnees/parametrage";
import { lireRepos, synchroniserReposSeul } from "../donnees/repos";
import { formaterNombre } from "../donnees/types";
import { Historique } from "./Historique";
import { Jauges } from "./Jauges";
import { NouvelleDemande } from "./NouvelleDemande";
import { PlanningUtilisateur, type ParamsPlanning } from "./PlanningUtilisateur";

/** Onglet par défaut : soldes du salarié connecté, nouvelle demande, historique personnel et planning. */
export async function EspaceUtilisateur({ idCollaborateur, params }: { idCollaborateur: number; params: ParamsPlanning }) {
  // Compteurs RTT / JDR recalculés d'après les périodes de contrat ADP (acquisitions, bascule, péremption).
  await synchroniserReposSeul({ ids: [idCollaborateur] });
  const [soldes, demandes, fermetures, profil, repos] = await Promise.all([
    lireSoldes(idCollaborateur),
    lireDemandes(idCollaborateur),
    lireFermetures(),
    lireProfilEligibilite(idCollaborateur),
    lireRepos(idCollaborateur),
  ]);
  if (!soldes || !profil) return <p className="text-sm text-texte-2">Votre fiche salarié est introuvable.</p>;
  // Favoris par défaut et motifs proposés adaptés au contrat, à l'ancienneté et au solde CET.
  const favoris = await lireFavoris(idCollaborateur, profil);

  const actives = demandes
    .filter((d) => d.statut === "EN_ATTENTE" || d.statut === "VALIDEE")
    .map(({ id, type, dateDebut, demiJourneeDebut, dateFin, demiJourneeFin }) => ({
      id,
      type,
      dateDebut,
      demiJourneeDebut,
      dateFin,
      demiJourneeFin,
    }));

  return (
    <div className="space-y-8">
      <section aria-labelledby="titre-soldes">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="titre-soldes" className="font-titre text-xl font-semibold">
              Mes compteurs
            </h2>
            <p className="text-sm text-texte-2">
              Temps de travail : {formaterNombre(soldes.tauxTempsTravail * 100)} %
              {repos.libelleCycle && <> · Cycle : {repos.libelleCycle}</>}
            </p>
          </div>
          <NouvelleDemande
            disponible={disponible(soldes)}
            existantes={actives}
            fermetures={fermetures}
            favoris={favoris}
            eligibilites={eligibilites(profil)}
          />
        </div>
        <Jauges soldes={soldes} repos={repos} demandes={demandes} fermetures={fermetures} />
      </section>

      <section aria-labelledby="titre-historique">
        {/* Titre « Mes demandes » et interrupteur des demandes annulées : voir FiltreHistorique. */}
        <Historique demandes={demandes} />
      </section>

      <PlanningUtilisateur idCollaborateur={idCollaborateur} params={params} />
    </div>
  );
}
