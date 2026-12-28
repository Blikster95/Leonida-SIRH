import { LIBELLES_STATUT, LIBELLES_TYPE, couleurDemande, type DemandeEquipe } from "../../donnees/types";
import { BoutonTraiter } from "./DemandesATraiter";

/** Fond d'une demi-case : plein si validée, hachuré si en attente. */
const fond = (d: Pick<DemandeEquipe, "type" | "statut">) => {
  const c = couleurDemande(d.type);
  return d.statut === "VALIDEE"
    ? { backgroundColor: c }
    : { backgroundImage: `repeating-linear-gradient(135deg, ${c} 0 3px, ${c}40 3px 6px)`, boxShadow: `inset 0 0 0 1px ${c}` };
};

/**
 * Jour d'un salarié (« Qui est absent cette semaine ? » et planning) : matin à gauche, après-midi à droite. Une demande de la
 * file (`aTraiter`) est un bouton qui ouvre sa modale ; une annulation à traiter est cerclée d'orange. `premierJour` : premier
 * jour affiché de la demande, seul atteint au clavier, pour ne pas répéter le même arrêt à chaque case.
 */
export function CaseEquipe({
  matin,
  apresMidi,
  nom,
  jour,
  aTraiter,
  premierJour,
}: {
  matin?: DemandeEquipe;
  apresMidi?: DemandeEquipe;
  nom: string;
  jour: string;
  aTraiter: ReadonlySet<number>;
  premierJour: (d: DemandeEquipe) => boolean;
}) {
  if (!matin && !apresMidi) return <span aria-hidden="true" className="mx-auto block h-6 w-7 rounded-md bg-surface-2/50" />;

  const entier = matin === apresMidi;
  const partie = (d: DemandeEquipe | undefined, moment: string) => {
    const largeur = entier ? "w-full" : "w-1/2";
    if (!d) return <span key={moment} className={`h-full ${largeur}`} />;
    const annulation = d.statut === "VALIDEE" && aTraiter.has(d.id);
    const libelle = `${entier ? "" : `${moment} : `}${LIBELLES_TYPE[d.type]} (${LIBELLES_STATUT[d.statut].toLowerCase()}${annulation ? ", annulation à traiter" : ""})`;
    if (!aTraiter.has(d.id))
      return <span key={moment} role="img" aria-label={`${nom}, ${jour} : ${libelle}`} title={`${jour} — ${libelle}`} className={`h-full ${largeur}`} style={fond(d)} />;
    return (
      <BoutonTraiter
        key={moment}
        id={d.id}
        tabIndex={premierJour(d) ? undefined : -1}
        aria-label={`Traiter : ${nom}, ${jour}, ${libelle}`}
        title={`${jour} — ${libelle} · Cliquer pour traiter`}
        className={`h-full ${largeur} cursor-pointer hover:brightness-125 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-texte`}
        style={annulation ? { ...fond(d), boxShadow: "inset 0 0 0 2px #ff7a59" } : fond(d)}
      />
    );
  };
  return (
    <span className="mx-auto flex h-6 w-7 overflow-hidden rounded-md">
      {entier ? partie(matin, "Journée") : [partie(matin, "Matin"), partie(apresMidi, "Après-midi")]}
    </span>
  );
}
