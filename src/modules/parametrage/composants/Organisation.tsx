import { Briefcase, Network, Receipt, UsersRound } from "lucide-react";
import { CarteVerre } from "./CarteVerre";
import { TitreBloc } from "./commun";

const CHANTIERS = [
  { icone: Network, titre: "Services", texte: "Création et gestion des services de l'entreprise, avec leur responsable." },
  { icone: Briefcase, titre: "Référentiel des postes", texte: "Intitulés de postes, classifications et coefficients de la convention collective." },
  { icone: UsersRound, titre: "Rattachement des équipes", texte: "Affectation des salariés à leur service et à leur manager." },
  { icone: Receipt, titre: "Règles de paie", texte: "Éléments variables, primes et paramètres transmis à la paie." },
];

/** Onglet Organisation & ADP : vue préparatoire des futurs paramétrages transverses (aucune logique métier). */
export function Organisation() {
  return (
    <section aria-labelledby="organisation-titre">
      <TitreBloc
        id="organisation-titre"
        icone={<Network size={20} aria-hidden="true" />}
        titre="Organisation & ADP"
        sousTitre="Paramétrages transverses à venir, partagés par l'Administration du personnel, le Recrutement et la GTA."
      />
      <ul className="grid gap-4 sm:grid-cols-2">
        {CHANTIERS.map(({ icone: Icone, titre, texte }) => (
          <li key={titre}>
            <CarteVerre className="flex h-full gap-4 p-5">
              <span aria-hidden="true" className="degrade-action grid size-10 shrink-0 place-items-center rounded-xl text-white">
                <Icone size={20} />
              </span>
              <div className="min-w-0">
                <h3 className="flex flex-wrap items-center gap-2 font-titre text-base font-semibold">
                  {titre}
                  <span className="rounded-full border border-bord bg-surface-2 px-2 py-0.5 text-xs font-normal text-texte-2">
                    Bientôt disponible
                  </span>
                </h3>
                <p className="mt-1 text-sm text-texte-2">{texte}</p>
              </div>
            </CarteVerre>
          </li>
        ))}
      </ul>
    </section>
  );
}
