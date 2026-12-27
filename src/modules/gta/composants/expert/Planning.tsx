import { nomPropre, SERVICES } from "@/core/auth/identite";
import { creneaux, joursOuvresDuMois, libelleMois, versFermetures } from "../../donnees/calendrier";
import { lireDemandesDuMois, lireEquipe } from "../../donnees/expert";
import { lireFermetures } from "../../donnees/parametrage";
import { COULEURS_TYPE, LIBELLES_STATUT, LIBELLES_TYPE, couleurDemande, preavisEnDernier, type DemandeEquipe } from "../../donnees/types";
import { CarteVerre } from "../CarteVerre";
import { Filtres } from "./Filtres";
import type { Filtres as TFiltres } from "./liens";

type TypePlanning = keyof typeof COULEURS_TYPE;
type DemandePlanning = DemandeEquipe & { type: TypePlanning };

const LIBELLES_SERVICES = Object.fromEntries(Object.entries(SERVICES).map(([k, v]) => [k, v.libelle]));
const JOUR = new Intl.DateTimeFormat("fr-FR", { weekday: "narrow", timeZone: "UTC" });
const JOUR_LONG = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const date = (n: number) => new Date(n * 86_400_000);

/** Fond d'une demi-case : plein si validée, hachuré si en attente (repris par l'encart « Cette semaine »). */
export const fond = (d: Pick<DemandeEquipe, "type" | "statut">) => {
  const c = couleurDemande(d.type);
  return d.statut === "VALIDEE"
    ? { backgroundColor: c }
    : { backgroundImage: `repeating-linear-gradient(135deg, ${c} 0 3px, ${c}40 3px 6px)`, boxShadow: `inset 0 0 0 1px ${c}` };
};

/**
 * Planning mensuel : salariés présents en lignes, jours ouvrés en colonnes, une pastille par demi-journée
 * (matin à gauche, après-midi à droite) pour les demandes VALIDEE ou EN_ATTENTE.
 */
export async function Planning({ filtres, services, idManager }: { filtres: TFiltres; services: string[]; idManager: number | null }) {
  const [equipe, demandes, fermetures] = await Promise.all([
    lireEquipe(filtres.service, idManager),
    lireDemandesDuMois(filtres.mois, ["VALIDEE", "EN_ATTENTE"], filtres.service, idManager),
    lireFermetures(),
  ]);
  const jours = joursOuvresDuMois(filtres.mois, versFermetures(fermetures));

  // Créneaux (demi-journées) occupés, par salarié. Les heures supplémentaires n'apparaissent pas au planning.
  const parSalarie = new Map<number, { d: DemandePlanning; de: number; a: number }[]>();
  for (const d of preavisEnDernier(demandes, (d) => d.type)) {
    if (d.type === "HEURES_SUP") continue;
    const c = creneaux(d);
    if (!c) continue;
    const liste = parSalarie.get(d.idCollaborateur) ?? [];
    liste.push({ d: d as DemandePlanning, de: c[0], a: c[1] });
    parSalarie.set(d.idCollaborateur, liste);
  }
  const occupant = (id: number, creneau: number) => parSalarie.get(id)?.find((x) => x.de <= creneau && creneau <= x.a)?.d;

  return (
    <section data-tour="expert-planning" aria-labelledby="titre-planning" className="scroll-mt-6 space-y-4">
      <h2 id="titre-planning" className="font-titre text-xl font-semibold">
        Planning d’équipe
      </h2>
      <Filtres vue="planning" filtres={filtres} services={services} libelles={LIBELLES_SERVICES} />
      <Legende />

      {equipe.length === 0 ? (
        <CarteVerre className="p-6 text-sm text-texte-2">Aucun salarié présent pour ce filtre.</CarteVerre>
      ) : (
        <CarteVerre className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <caption className="sr-only">
              Planning des absences et du télétravail, {libelleMois(filtres.mois)} : {equipe.length} salariés, {jours.length} jours ouvrés
            </caption>
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 min-w-44 border-b border-bord bg-surface px-4 py-2 text-left text-xs font-medium text-texte-2">
                  Salarié
                </th>
                {jours.map((n) => (
                  <th key={n} scope="col" className="min-w-8 border-b border-bord px-0.5 py-2 text-center text-xs font-medium text-texte-2">
                    <abbr title={JOUR_LONG.format(date(n))} className="block no-underline">
                      <span className="block uppercase">{JOUR.format(date(n))}</span>
                      <span className="block text-texte">{date(n).getUTCDate()}</span>
                    </abbr>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {equipe.map((s) => {
                const nom = `${s.prenom} ${nomPropre(s.nom)}`;
                return (
                  <tr key={s.id} className="group">
                    <th
                      scope="row"
                      className="sticky left-0 z-10 border-b border-bord bg-surface px-4 py-1.5 text-left font-normal whitespace-nowrap group-hover:bg-surface-2"
                    >
                      {nom}
                      <span className="ml-2 text-xs text-texte-2">{s.codeService}</span>
                    </th>
                    {jours.map((n) => {
                      const matin = occupant(s.id, n * 2);
                      const apresMidi = occupant(s.id, n * 2 + 1);
                      const titre = [matin, apresMidi]
                        .map((d, i) =>
                          d ? `${i === 0 ? "Matin" : "Après-midi"} : ${LIBELLES_TYPE[d.type]} (${LIBELLES_STATUT[d.statut].toLowerCase()})` : null,
                        )
                        .filter(Boolean);
                      const libelle =
                        matin && matin === apresMidi
                          ? `${LIBELLES_TYPE[matin.type]} (${LIBELLES_STATUT[matin.statut].toLowerCase()})`
                          : titre.join(", ");
                      return (
                        <td key={n} className="border-b border-bord px-0.5 py-1.5 text-center group-hover:bg-surface-2/60">
                          {matin || apresMidi ? (
                            <span
                              role="img"
                              aria-label={`${nom}, ${JOUR_LONG.format(date(n))} : ${libelle}`}
                              title={`${JOUR_LONG.format(date(n))} — ${libelle}`}
                              className="mx-auto flex h-6 w-7 overflow-hidden rounded-md"
                            >
                              {matin === apresMidi ? (
                                <span className="h-full w-full" style={fond(matin!)} />
                              ) : (
                                <>
                                  <span className="h-full w-1/2" style={matin ? fond(matin) : undefined} />
                                  <span className="h-full w-1/2" style={apresMidi ? fond(apresMidi) : undefined} />
                                </>
                              )}
                            </span>
                          ) : (
                            <span aria-hidden="true" className="mx-auto block h-6 w-7 rounded-md bg-surface-2/50" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CarteVerre>
      )}
      <p className="text-xs text-texte-2">
        Jours ouvrés uniquement : les week-ends, les jours fériés, les ponts et les fermetures sont masqués. Une case coupée en deux indique une
        demi-journée : matin à gauche, après-midi à droite.
      </p>
    </section>
  );
}

function Legende() {
  return (
    <ul aria-label="Légende" className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-texte-2">
      {(Object.keys(COULEURS_TYPE) as TypePlanning[]).map((t) => (
        <li key={t} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm" style={{ backgroundColor: COULEURS_TYPE[t] }} />
          {LIBELLES_TYPE[t]}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="size-3 rounded-sm"
          style={{ backgroundImage: "repeating-linear-gradient(135deg, #a3abcd 0 2px, transparent 2px 4px)", boxShadow: "inset 0 0 0 1px #a3abcd" }}
        />
        Hachuré : en attente de validation
      </li>
    </ul>
  );
}
