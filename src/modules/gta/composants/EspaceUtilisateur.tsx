import { disponible, lireDemandes, lireSoldes } from "../donnees/lecture";
import { lireFermetures } from "../donnees/parametrage";
import { formaterNombre } from "../donnees/types";
import { Historique } from "./Historique";
import { Jauges } from "./Jauges";
import { NouvelleDemande } from "./NouvelleDemande";

/** Onglet par défaut : soldes du salarié connecté, nouvelle demande et historique personnel. */
export async function EspaceUtilisateur({ idCollaborateur }: { idCollaborateur: number }) {
  const [soldes, demandes, fermetures] = await Promise.all([
    lireSoldes(idCollaborateur),
    lireDemandes(idCollaborateur),
    lireFermetures(),
  ]);
  if (!soldes) return <p className="text-sm text-texte-2">Votre fiche salarié est introuvable.</p>;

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
            </p>
          </div>
          <NouvelleDemande disponible={disponible(soldes)} existantes={actives} fermetures={fermetures} />
        </div>
        <Jauges soldes={soldes} />
      </section>

      <section aria-labelledby="titre-historique">
        <h2 id="titre-historique" className="mb-3 font-titre text-xl font-semibold">
          Mes demandes
        </h2>
        <Historique demandes={demandes} />
      </section>
    </div>
  );
}
