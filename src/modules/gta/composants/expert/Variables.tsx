import { History } from "lucide-react";
import { nomPropre, PROFILS, SERVICES } from "@/core/auth/identite";
import { utilisateurCourant } from "@/core/auth/session";
import { bornesMois, joursOuvresDansMois, libelleMois, versFermetures } from "../../donnees/calendrier";
import { estFreelance } from "../../donnees/eligibilite";
import { lireDemandesDuMois, lireEquipe, lireRegularisations } from "../../donnees/expert";
import { calculerHypotheses, hypothesesVides, type HypothesesIdcc } from "../../donnees/idcc1513";
import { lireFermetures } from "../../donnees/parametrage";
import { formaterNombre, LIBELLES_COMPTEUR, type TypeDemande } from "../../donnees/types";
import { CarteVerre } from "../CarteVerre";
import { HypothesesIdcc1513 } from "../ReperesIdcc";
import { ExportCsv, type LigneRecap } from "./ExportCsv";
import { ExportPdf } from "./ExportPdf";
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
  // Synthèse : tous les motifs d'absence validés (y compris ceux sans colonne), hors télétravail et heures sup.
  { cle: "totalAbsences", libelle: "Total absences", unite: "j" },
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
/** Lundi de la semaine d'une date « AAAA-MM-JJ » (même format). */
function lundiDe(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

const LE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * Variables du mois (demandes VALIDEE uniquement, coupées aux bornes du mois) et soldes :
 * récapitulatif par salarié avec export CSV, régularisation manuelle journalisée.
 */
export async function Variables({ filtres, services, idManager }: { filtres: TFiltres; services: string[]; idManager: number | null }) {
  const [equipe, demandes, regularisations, jours, moi] = await Promise.all([
    lireEquipe(filtres.service, idManager),
    lireDemandesDuMois(filtres.mois, ["VALIDEE"], filtres.service, idManager),
    lireRegularisations(idManager),
    lireFermetures(),
    utilisateurCourant(),
  ]);
  // Auteur et périmètre imprimés dans l'export PDF (identité relue en base, jamais fournie par le navigateur).
  const auteur = moi ? `${moi.prenom} ${nomPropre(moi.nom)} (${PROFILS[moi.role] ?? moi.role})` : "Utilisateur inconnu";
  const perimetre = `${idManager === null ? "Toute l'entreprise" : "Mon équipe (subordonnés directs)"} · ${
    filtres.service ? `Service : ${LIBELLES_SERVICES[filtres.service] ?? filtres.service}` : "Tous les services"
  } · Salariés actifs éligibles (hors contrats terminés et freelances)`;
  const fermetures = versFermetures(jours);
  const { debut, fin } = bornesMois(filtres.mois);
  // Périmètre des variables de paie (écran, PDF, CSV) : salariés actifs éligibles, hors contrats terminés avant le
  // mois affiché et hors freelances (indépendants, hors salariat). Les demandes des exclus sont ignorées.
  const eligibles = equipe.filter((s) => !estFreelance(s) && (s.finContrat === null || s.finContrat >= debut));

  const parSalarie = new Map<number, typeof demandes>();
  for (const d of demandes) parSalarie.set(d.idCollaborateur, [...(parSalarie.get(d.idCollaborateur) ?? []), d]);

  const lignes = new Map<number, LigneRecap>(
    eligibles.map((s) => [
      s.id,
      {
        id: s.id,
        nom: nomPropre(s.nom),
        prenom: s.prenom,
        service: s.codeService,
        cp: 0,
        rtt: 0,
        maladie: 0,
        anr: 0,
        teletravail: 0,
        heuresSup: 0,
        autres: 0,
        totalAbsences: 0,
        hs25: 0,
        hs50: 0,
        hypotheses: calculerHypotheses(parSalarie.get(s.id) ?? [], filtres.mois, fermetures),
      },
    ]),
  );
  // Heures sup par salarié et par semaine (lundi), pour la ventilation 25 % / 50 %.
  const hsParSemaine = new Map<string, number>();
  for (const d of demandes) {
    const l = lignes.get(d.idCollaborateur);
    if (!l) continue;
    // Heures supplémentaires : rattachées au mois de leur date de début.
    if (d.type === "HEURES_SUP") {
      if (d.dateDebut >= debut && d.dateDebut <= fin) {
        l.heuresSup += d.nbHeures ?? 0;
        const cleSemaine = `${d.idCollaborateur}|${lundiDe(d.dateDebut)}`;
        hsParSemaine.set(cleSemaine, (hsParSemaine.get(cleSemaine) ?? 0) + (d.nbHeures ?? 0));
      }
      continue;
    }
    // Préavis : présence sans effet sur les variables de paie.
    if (d.type === "PREAVIS") continue;
    const cle = COLONNE_DU_TYPE[d.type];
    // Motifs sans colonne dans ce tableau (événements familiaux, formation…) : repris dans « autres » (export PDF).
    if (!cle) l.autres += joursOuvresDansMois(d, filtres.mois, fermetures);
    else l[cle] += joursOuvresDansMois(d, filtres.mois, fermetures);
  }
  // Paramétrage par défaut (module Paramétrage) : 25 % de la 36e à la 43e heure, soit les 8 premières heures sup
  // de la semaine ; 50 % à partir de la 44e.
  for (const [cleSemaine, heures] of hsParSemaine) {
    const l = lignes.get(Number(cleSemaine.split("|")[0]))!;
    l.hs25 += Math.min(heures, 8);
    l.hs50 += Math.max(0, heures - 8);
  }
  // Total des absences du mois : CP, RTT, maladie, absence non rémunérée et autres motifs d'absence (hors télétravail).
  for (const l of lignes.values()) l.totalAbsences = l.cp + l.rtt + l.maladie + l.anr + l.autres;
  const recap = [...lignes.values()];
  const totaux = Object.fromEntries(COLONNES.map((c) => [c.cle, recap.reduce((t, l) => t + l[c.cle], 0)])) as Record<
    (typeof COLONNES)[number]["cle"],
    number
  >;
  // Hypothèses IDCC 1513 : cumul affiché à part, jamais ajouté aux totaux ci-dessus.
  const hypotheses = hypothesesVides();
  for (const l of recap) for (const cle of Object.keys(hypotheses) as (keyof HypothesesIdcc)[]) hypotheses[cle] += l.hypotheses[cle];
  const avecVariables = recap.filter((l) => COLONNES.some((c) => l[c.cle] > 0)).length;

  // Répartition par grande famille : tous les motifs d'absence comptent (y compris ceux sans colonne ci-dessous).
  const parFamille = { cp: 0, rtt: 0, teletravail: 0, absences: 0 };
  for (const d of demandes) {
    if (!lignes.has(d.idCollaborateur) || d.type === "HEURES_SUP" || d.type === "PREAVIS") continue;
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
            <p className="text-sm text-texte-2">Salariés actifs éligibles (hors contrats terminés et freelances).</p>
            <p className="text-sm text-texte-2">
              Demandes validées uniquement, en jours ouvrés comptés dans le mois. {avecVariables} salarié
              {avecVariables > 1 ? "s" : ""} sur {recap.length} avec des variables.
            </p>
          </div>
          <div data-tour="expert-exports" className="flex flex-wrap items-center gap-2">
            <ExportPdf lignes={recap} familles={familles} mois={filtres.mois} perimetre={perimetre} auteur={auteur} />
            <ExportCsv lignes={recap} mois={filtres.mois} service={filtres.service} />
          </div>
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
                    <td
                      key={c.cle}
                      className={`border-b border-bord px-3 py-2 text-right tabular-nums ${c.cle === "totalAbsences" ? "bg-surface-2/40 font-semibold" : ""}`}
                    >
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

        <HypothesesIdcc1513 valeurs={hypotheses} periode={libelleMois(filtres.mois)} />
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
