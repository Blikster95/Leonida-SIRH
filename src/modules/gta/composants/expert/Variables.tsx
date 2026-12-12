import { History } from "lucide-react";
import { nomPropre, SERVICES } from "@/core/auth/identite";
import { bornesMois, joursOuvresDansMois, libelleMois, versFermetures } from "../../donnees/calendrier";
import { lireDemandesDuMois, lireEquipe, lireRegularisations } from "../../donnees/expert";
import { lireFermetures } from "../../donnees/parametrage";
import { formaterNombre, LIBELLES_COMPTEUR, type TypeDemande } from "../../donnees/types";
import { CarteVerre } from "../CarteVerre";
import { ExportCsv, type LigneRecap } from "./ExportCsv";
import { Filtres } from "./Filtres";
import type { Filtres as TFiltres } from "./liens";
import { Regularisation } from "./Regularisation";
import { Repartition, type FamilleRepartition } from "./Repartition";

const LIBELLES_SERVICES = Object.fromEntries(Object.entries(SERVICES).map(([k, v]) => [k, v.libelle]));
const COLONNES = [
  { cle: "cp", libelle: "CP", unite: "j" },
  { cle: "rtt", libelle: "RTT", unite: "j" },
  { cle: "maladie", libelle: "Maladie", unite: "j" },
  { cle: "anr", libelle: "Abs. non rém.", unite: "j" },
  { cle: "teletravail", libelle: "Télétravail", unite: "j" },
  { cle: "heuresSup", libelle: "Heures sup", unite: "h" },
] as const;
const COLONNE_DU_TYPE: Partial<Record<TypeDemande, "cp" | "rtt" | "maladie" | "anr" | "teletravail">> = {
  CP: "cp",
  RTT: "rtt",
  MALADIE: "maladie",
  ABSENCE_NON_REMUNEREE: "anr",
  TELETRAVAIL: "teletravail",
};
const LE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * Variables du mois (demandes VALIDEE uniquement, coupées aux bornes du mois) et soldes :
 * récapitulatif par salarié avec export CSV, régularisation manuelle journalisée.
 */
export async function Variables({ filtres, services, idManager }: { filtres: TFiltres; services: string[]; idManager: number | null }) {
  const [equipe, demandes, regularisations, jours] = await Promise.all([
    lireEquipe(filtres.service, idManager),
    lireDemandesDuMois(filtres.mois, ["VALIDEE"], filtres.service, idManager),
    lireRegularisations(idManager),
    lireFermetures(),
  ]);
  const fermetures = versFermetures(jours);
  const { debut, fin } = bornesMois(filtres.mois);

  const lignes = new Map<number, LigneRecap>(
    equipe.map((s) => [
      s.id,
      { id: s.id, nom: nomPropre(s.nom), prenom: s.prenom, service: s.codeService, cp: 0, rtt: 0, maladie: 0, anr: 0, teletravail: 0, heuresSup: 0 },
    ]),
  );
  for (const d of demandes) {
    const l = lignes.get(d.idCollaborateur);
    if (!l) continue;
    // Heures supplémentaires : rattachées au mois de leur date de début.
    if (d.type === "HEURES_SUP") {
      if (d.dateDebut >= debut && d.dateDebut <= fin) l.heuresSup += d.nbHeures ?? 0;
      continue;
    }
    const cle = COLONNE_DU_TYPE[d.type];
    // Motifs sans colonne dans ce récapitulatif (événements familiaux, formation…) : non repris pour l’instant.
    if (!cle) continue;
    l[cle] += joursOuvresDansMois(d, filtres.mois, fermetures);
  }
  const recap = [...lignes.values()];
  const totaux = Object.fromEntries(COLONNES.map((c) => [c.cle, recap.reduce((t, l) => t + l[c.cle], 0)])) as Record<
    (typeof COLONNES)[number]["cle"],
    number
  >;
  const avecVariables = recap.filter((l) => COLONNES.some((c) => l[c.cle] > 0)).length;

  // Répartition par grande famille : tous les motifs d'absence comptent (y compris ceux sans colonne ci-dessous).
  const parFamille = { cp: 0, rtt: 0, teletravail: 0, absences: 0 };
  for (const d of demandes) {
    if (!lignes.has(d.idCollaborateur) || d.type === "HEURES_SUP") continue;
    const famille = d.type === "CP" ? "cp" : d.type === "RTT" ? "rtt" : d.type === "TELETRAVAIL" ? "teletravail" : "absences";
    parFamille[famille] += joursOuvresDansMois(d, filtres.mois, fermetures);
  }
  const familles: FamilleRepartition[] = [
    { cle: "cp", libelle: "Congés payés", jours: parFamille.cp },
    { cle: "rtt", libelle: "RTT / JDR", jours: parFamille.rtt },
    { cle: "teletravail", libelle: "Télétravail", jours: parFamille.teletravail },
    { cle: "absences", libelle: "Arrêts maladie / autres absences", jours: parFamille.absences },
  ];

  return (
    <div className="space-y-8">
      <section aria-labelledby="titre-recap" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="titre-recap" className="font-titre text-xl font-semibold">
              Récapitulatif mensuel des variables
            </h2>
            <p className="text-sm text-texte-2">
              Demandes validées uniquement, en jours ouvrés comptés dans le mois. {avecVariables} salarié
              {avecVariables > 1 ? "s" : ""} sur {recap.length} avec des variables.
            </p>
          </div>
          <ExportCsv lignes={recap} mois={filtres.mois} service={filtres.service} />
        </div>
        <Filtres vue="variables" filtres={filtres} services={services} libelles={LIBELLES_SERVICES} />

        <Repartition familles={familles} heuresSup={totaux.heuresSup} mois={libelleMois(filtres.mois)} />

        <CarteVerre className="max-h-[32rem] overflow-auto">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <caption className="sr-only">Variables de paie, {libelleMois(filtres.mois)}</caption>
            <thead>
              <tr>
                <th scope="col" className="sticky top-0 left-0 z-20 border-b border-bord bg-surface px-4 py-2.5 text-left text-xs font-medium text-texte-2">
                  Salarié
                </th>
                {COLONNES.map((c) => (
                  <th key={c.cle} scope="col" className="sticky top-0 z-10 border-b border-bord bg-surface px-3 py-2.5 text-right text-xs font-medium whitespace-nowrap text-texte-2">
                    {c.libelle} ({c.unite})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recap.map((l) => (
                <tr key={l.id} className="hover:bg-surface-2/60">
                  <th scope="row" className="sticky left-0 border-b border-bord bg-surface px-4 py-2 text-left font-normal whitespace-nowrap">
                    {l.prenom} {l.nom}
                    <span className="ml-2 text-xs text-texte-2">{l.service}</span>
                  </th>
                  {COLONNES.map((c) => (
                    <td key={c.cle} className="border-b border-bord px-3 py-2 text-right tabular-nums">
                      {l[c.cle] > 0 ? formaterNombre(l[c.cle]) : <span className="text-texte-2">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-medium">
                <th scope="row" className="sticky bottom-0 left-0 z-20 bg-surface-2 px-4 py-2.5 text-left">
                  Total
                </th>
                {COLONNES.map((c) => (
                  <td key={c.cle} className="sticky bottom-0 z-10 bg-surface-2 px-3 py-2.5 text-right tabular-nums">
                    {formaterNombre(totaux[c.cle])}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </CarteVerre>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Regularisation
          salaries={equipe.map((s) => ({ id: s.id, nom: `${nomPropre(s.nom)} ${s.prenom}`, cp: s.cp, rtt: s.rtt, recup: s.recup, repos: s.repos }))}
        />

        <section aria-labelledby="titre-journal">
          <h2 id="titre-journal" className="mb-3 flex items-center gap-2 font-titre text-xl font-semibold">
            <History size={20} aria-hidden="true" />
            Dernières régularisations
          </h2>
          {regularisations.length === 0 ? (
            <CarteVerre className="p-5 text-sm text-texte-2">Aucune régularisation enregistrée.</CarteVerre>
          ) : (
            <CarteVerre className="overflow-hidden">
              <ul className="divide-y divide-bord">
                {regularisations.map((r) => {
                  const ecart = r.nouvelle - r.ancienne;
                  return (
                    <li key={r.id} className="px-5 py-3 text-sm">
                      <p className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-medium">{r.salarie}</span>
                        <span className="text-xs text-texte-2">{LE.format(new Date(r.le))}</span>
                      </p>
                      <p className="mt-0.5 text-texte-2">
                        {LIBELLES_COMPTEUR[r.compteur]} : {formaterNombre(r.ancienne)} → {formaterNombre(r.nouvelle)}{" "}
                        <span className={ecart > 0 ? "text-[#2ee6a6]" : "text-erreur"}>
                          ({ecart > 0 ? "+" : ""}
                          {formaterNombre(ecart)})
                        </span>
                      </p>
                      <p className="mt-0.5 break-words">{r.motif}</p>
                      <p className="mt-0.5 text-xs text-texte-2">Par {r.auteur ?? "un compte supprimé"}</p>
                    </li>
                  );
                })}
              </ul>
            </CarteVerre>
          )}
        </section>
      </div>
    </div>
  );
}
