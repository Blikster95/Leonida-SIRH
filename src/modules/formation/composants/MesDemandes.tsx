import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { lireMesDemandes, lireSouhaits } from "../donnees/catalogue";
import type { AccesFormation } from "../donnees/droits";
import type { DemandeInscription } from "../donnees/types";
import { AnnulerDemande } from "./ActionsFiche";
import { BadgeInscription } from "./Badges";
import { CarteFormation } from "./Catalogue";
import { CARTE, date } from "./styles";

/** « Mes demandes » : demandes d'inscription transmises (suivies par le Lot 2) et souhaits (F1-09). */
export async function MesDemandes({ acces }: { acces: AccesFormation }) {
  const [demandes, souhaits] = await Promise.all([lireMesDemandes(acces.utilisateur.id), lireSouhaits(acces)]);
  return (
    <div className="space-y-6">
      <section aria-labelledby="titre-mes-demandes" data-tour="formation-demandes-liste">
        <h2 id="titre-mes-demandes" className="mb-2 font-titre text-lg font-semibold">
          Mes demandes d’inscription
        </h2>
        <TableDemandes demandes={demandes} annulable vide="Aucune demande pour le moment. Parcourez le catalogue et cliquez sur « Demander à m’inscrire »." />
      </section>
      <section aria-labelledby="titre-souhaits" data-tour="formation-demandes-souhaits">
        <h2 id="titre-souhaits" className="mb-2 font-titre text-lg font-semibold">
          Mes souhaits
        </h2>
        {souhaits.length === 0 ? (
          <p className={`${CARTE} text-sm text-texte-2`}>Ajoutez des formations à vos souhaits depuis leur fiche pour les retrouver ici.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {souhaits.map((c) => (
              <li key={c.id}>
                <CarteFormation c={c} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function TableDemandes({ demandes, annulable = false, salarie = false, vide }: { demandes: DemandeInscription[]; annulable?: boolean; salarie?: boolean; vide: string }) {
  if (!demandes.length) return <p className={`${CARTE} text-sm text-texte-2`}>{vide}</p>;
  return (
    <ul className="space-y-2">
      {demandes.map((d) => (
        <li key={d.id} className={`${CARTE} flex flex-wrap items-center justify-between gap-3`}>
          <div>
            {salarie && <p className="text-sm font-medium">{d.salarie}</p>}
            <Link href={`/formation?formation=${d.idFormation}`} className={salarie ? "text-sm underline" : "font-medium hover:underline"}>
              {d.formation}
            </Link>
            <p className="text-xs text-texte-2">
              {d.dateSession ? `Session du ${date(d.dateSession)}` : "Sans session (besoin exprimé)"} · demandé le {date(d.creeLe)}
            </p>
            {d.commentaire && <p className="mt-1 text-xs text-texte-2">« {d.commentaire} »</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <BadgeInscription s={d.statut} />
            {annulable && d.statut === "TRANSMISE" && <AnnulerDemande id={d.id} />}
          </div>
        </li>
      ))}
    </ul>
  );
}
