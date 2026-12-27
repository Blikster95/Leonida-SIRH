import { CalendarDays, Gauge } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { aujourdhui, creneaux, estOuvre, nomJourFerme, rangSemaine, versFermetures, versIso } from "../../donnees/calendrier";
import { sansCompteursCpRtt } from "../../donnees/eligibilite";
import { lireDemandesPeriode, lireEquipe } from "../../donnees/expert";
import { lireFermetures } from "../../donnees/parametrage";
import {
  LIBELLES_COURTS,
  LIBELLES_STATUT,
  LIBELLES_TYPE,
  formaterNombre,
  type DemandeEquipe,
  type SalarieEquipe,
} from "../../donnees/types";
import { CarteVerre } from "../CarteVerre";
import { fond } from "./Planning";

const date = (n: number) => new Date(n * 86_400_000);
const JOUR_COURT = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", timeZone: "UTC" });
const JOUR_LONG = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const JOUR_MOIS = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

/**
 * Lundi à vendredi de la semaine en cours (heure de Paris). Le samedi et le dimanche, la semaine qui commence
 * le lundi suivant : c'est elle que le manager prépare.
 */
function semaineAffichee(): number[] {
  const auj = aujourdhui();
  const rang = rangSemaine(auj);
  const lundi = rang >= 5 ? auj + (7 - rang) : auj - rang;
  return [0, 1, 2, 3, 4].map((i) => lundi + i);
}

/**
 * Soldes moyens CP et RTT / JDR du périmètre, lus dans la table centrale. Stagiaires et freelances n'ont pas de
 * compteurs CP / RTT : ils sont exclus. La moyenne RTT ne porte que sur les salariés qui ont des droits RTT / JDR
 * (un salarié à 35 h, à 0 par construction, fausserait la moyenne).
 */
function soldesMoyens(equipe: SalarieEquipe[]) {
  const salaries = equipe.filter((s) => !sansCompteursCpRtt(s));
  const avecRtt = salaries.filter((s) => s.repos);
  const moyenne = (v: number[]) => (v.length > 0 ? v.reduce((t, x) => t + x, 0) / v.length : null);
  return {
    cp: moyenne(salaries.map((s) => s.cp)),
    nbCp: salaries.length,
    rtt: moyenne(avecRtt.map((s) => s.rtt)),
    nbRtt: avecRtt.length,
  };
}

type Ligne = { id: number; nom: string; service: string; occupations: { d: DemandeEquipe; de: number; a: number }[] };

/**
 * En-tête de l'Espace Expert : « Qui est absent cette semaine ? » (absences et télétravail VALIDEE ou EN_ATTENTE,
 * du lundi au vendredi) et soldes moyens CP / RTT. Même périmètre que le reste de l'espace : subordonnés directs
 * présents du manager, toute l'entreprise pour RH / Admin (`idManager` null).
 */
export async function SyntheseEquipe({ idManager }: { idManager: number | null }) {
  const jours = semaineAffichee();
  const [equipe, demandes, listeFermetures] = await Promise.all([
    lireEquipe(null, idManager),
    lireDemandesPeriode(versIso(jours[0]), versIso(jours[4]), ["VALIDEE", "EN_ATTENTE"], null, idManager),
    lireFermetures(),
  ]);
  const fermetures = versFermetures(listeFermetures);
  const ouvres = jours.filter((n) => estOuvre(n, fermetures));

  const parId = new Map(equipe.map((s) => [s.id, s]));
  const lignes = new Map<number, Ligne>();
  for (const d of demandes) {
    // Heures supplémentaires et préavis : le salarié est présent, ils n'apparaissent pas ici.
    if (d.type === "HEURES_SUP" || d.type === "PREAVIS") continue;
    const s = parId.get(d.idCollaborateur);
    const c = creneaux(d);
    if (!s || !c) continue;
    // Seuls comptent les créneaux posés sur un jour ouvré de la semaine.
    if (!ouvres.some((n) => c[0] <= n * 2 + 1 && n * 2 <= c[1])) continue;
    const l = lignes.get(s.id) ?? { id: s.id, nom: `${s.prenom} ${nomPropre(s.nom)}`, service: s.codeService, occupations: [] };
    l.occupations.push({ d, de: c[0], a: c[1] });
    lignes.set(s.id, l);
  }
  const absents = [...lignes.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const moyennes = soldesMoyens(equipe);
  const toutes = idManager === null;

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <CarteVerre as="section" aria-labelledby="titre-semaine" className="p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titre-semaine" className="flex items-center gap-2 font-titre text-lg font-semibold">
            <CalendarDays size={18} aria-hidden="true" />
            Qui est absent cette semaine ?
          </h2>
          <p className="text-xs text-texte-2">
            Du lundi {JOUR_MOIS.format(date(jours[0]))} au vendredi {JOUR_MOIS.format(date(jours[4]))}
          </p>
        </div>

        {absents.length === 0 ? (
          <p className="rounded-xl bg-surface-2/50 px-4 py-6 text-center text-sm text-texte-2">
            Aucun absent cette semaine : toute {toutes ? "l’entreprise est présente" : "l’équipe est présente"}.
          </p>
        ) : (
          <div className="max-h-80 overflow-auto">
            <table className="w-full border-separate border-spacing-0 text-sm">
              <caption className="sr-only">
                Absences et télétravail de la semaine, validés ou en attente : {absents.length} salarié{absents.length > 1 ? "s" : ""}
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="sticky top-0 z-10 border-b border-bord bg-surface px-2 py-2 text-left text-xs font-medium text-texte-2">
                    Salarié
                  </th>
                  {jours.map((n) => (
                    <th
                      key={n}
                      scope="col"
                      className="sticky top-0 z-10 w-12 border-b border-bord bg-surface px-0.5 py-2 text-center text-xs font-medium text-texte-2"
                    >
                      <abbr title={JOUR_LONG.format(date(n))} className="no-underline">
                        {JOUR_COURT.format(date(n))}
                      </abbr>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {absents.map((l) => (
                  <LigneAbsent key={l.id} l={l} jours={jours} ouvres={ouvres} fermetures={fermetures} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-texte-2">Case pleine : validée ; hachurée : en attente de validation. Matin à gauche, après-midi à droite.</p>
      </CarteVerre>

      <CarteVerre as="section" aria-labelledby="titre-soldes-moyens" className="p-5">
        <h2 id="titre-soldes-moyens" className="mb-4 flex items-center gap-2 font-titre text-lg font-semibold">
          <Gauge size={18} aria-hidden="true" />
          Soldes moyens {toutes ? "de l’entreprise" : "de l’équipe"}
        </h2>
        <dl className="grid grid-cols-2 gap-3">
          <SoldeMoyen libelle="Congés payés" valeur={moyennes.cp} effectif={moyennes.nbCp} />
          <SoldeMoyen libelle="RTT / JDR" valeur={moyennes.rtt} effectif={moyennes.nbRtt} />
        </dl>
        <p className="mt-3 text-xs text-texte-2">
          Soldes actuels, en jours ouvrés, des salariés présents (hors stagiaires et freelances). RTT : salariés ayant des droits RTT / JDR.
        </p>
      </CarteVerre>
    </div>
  );
}

function SoldeMoyen({ libelle, valeur, effectif }: { libelle: string; valeur: number | null; effectif: number }) {
  return (
    <div className="rounded-xl bg-surface-2/50 px-4 py-3">
      <dt className="text-xs text-texte-2">{libelle}</dt>
      <dd className="mt-1 font-titre text-2xl font-semibold whitespace-nowrap tabular-nums">
        {valeur === null ? "—" : `${formaterNombre(Math.round(valeur * 10) / 10)} j`}
      </dd>
      <dd className="text-xs text-texte-2">
        moyenne sur {effectif} salarié{effectif > 1 ? "s" : ""}
      </dd>
    </div>
  );
}

function LigneAbsent({
  l,
  jours,
  ouvres,
  fermetures,
}: {
  l: Ligne;
  jours: number[];
  ouvres: number[];
  fermetures: ReturnType<typeof versFermetures>;
}) {
  const occupant = (creneau: number) => l.occupations.find((o) => o.de <= creneau && creneau <= o.a)?.d;
  // Résumé texte par demande : motif, statut et jours ou demi-journées concernés (« CP : lun. 14, mar. 15 (matin) »).
  const resumes = l.occupations.map(({ d }) => {
    const jj = ouvres
      .map((n) => {
        const matin = occupant(n * 2) === d;
        const apresMidi = occupant(n * 2 + 1) === d;
        if (!matin && !apresMidi) return null;
        return JOUR_COURT.format(date(n)) + (matin && apresMidi ? "" : matin ? " (matin)" : " (après-midi)");
      })
      .filter(Boolean);
    return { id: d.id, texte: `${LIBELLES_COURTS[d.type]}${d.statut === "EN_ATTENTE" ? " (en attente)" : ""} : ${jj.join(", ")}` };
  });

  return (
    <tr className="hover:bg-surface-2/60">
      <th scope="row" className="border-b border-bord px-2 py-1.5 text-left font-normal">
        <span className="block font-medium">
          {l.nom}
          <span className="ml-2 text-xs font-normal text-texte-2">{l.service}</span>
        </span>
        {resumes.map((r) => (
          <span key={r.id} className="block text-xs text-texte-2">
            {r.texte}
          </span>
        ))}
      </th>
      {jours.map((n) => {
        if (!ouvres.includes(n)) {
          const ferme = nomJourFerme(n, fermetures) ?? "Jour non travaillé";
          return (
            <td key={n} className="border-b border-bord px-0.5 py-1.5 text-center">
              <span title={ferme} className="mx-auto block h-6 w-7 rounded-md border border-dashed border-bord-champ" />
              <span className="sr-only">{ferme}</span>
            </td>
          );
        }
        const matin = occupant(n * 2);
        const apresMidi = occupant(n * 2 + 1);
        const libelle = (d: DemandeEquipe) => `${LIBELLES_TYPE[d.type]} (${LIBELLES_STATUT[d.statut].toLowerCase()})`;
        const titre =
          matin && matin === apresMidi
            ? libelle(matin)
            : [matin && `Matin : ${libelle(matin)}`, apresMidi && `Après-midi : ${libelle(apresMidi)}`].filter(Boolean).join(", ");
        return (
          <td key={n} className="border-b border-bord px-0.5 py-1.5 text-center">
            {matin || apresMidi ? (
              <span
                role="img"
                aria-label={`${l.nom}, ${JOUR_LONG.format(date(n))} : ${titre}`}
                title={`${JOUR_LONG.format(date(n))} — ${titre}`}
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
}
