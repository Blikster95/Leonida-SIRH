import { nomPropre, PROFILS, SERVICES } from "@/core/auth/identite";
import { utilisateurCourant } from "@/core/auth/session";
import { libelleMois } from "../../donnees/calendrier";
import { lireRecapitulatifMensuel } from "../../donnees/recapitulatif";
import { formaterNombre, type Perimetre } from "../../donnees/types";
import { CarteVerre } from "../CarteVerre";
import { ExportCsv } from "./ExportCsv";
import { ExportPdf } from "./ExportPdf";
import { Filtres } from "./Filtres";
import type { Filtres as TFiltres } from "./liens";
import { Repartition, type FamilleRepartition } from "./Repartition";
import { ListeSoldes } from "./Soldes";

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
/**
 * « Variables & soldes » de l'équipe directe (Espace Manager) : récapitulatif du mois calculé par `lireRecapitulatifMensuel`, exports,
 * puis soldes et régularisations. Le récapitulatif de toute l'entreprise est dans la Vue globale.
 */
export async function Variables({ filtres, services, perimetre }: { filtres: TFiltres; services: string[]; perimetre: Perimetre }) {
  const [{ lignes: recap, majorations, alerte }, moi] = await Promise.all([
    lireRecapitulatifMensuel(filtres.mois, { equipe: perimetre.idManager, service: filtres.service }),
    utilisateurCourant(),
  ]);
  // Auteur et périmètre imprimés dans l'export PDF (identité relue en base, jamais fournie par le navigateur).
  const auteur = moi ? `${moi.prenom} ${nomPropre(moi.nom)} (${PROFILS[moi.role] ?? moi.role})` : "Utilisateur inconnu";
  const libellePerimetre = `Mon équipe (subordonnés directs) · ${
    filtres.service ? `Service : ${LIBELLES_SERVICES[filtres.service] ?? filtres.service}` : "Tous les services"
  } · Salariés sous contrat pendant le mois (hors freelances)`;
  const totaux = Object.fromEntries(COLONNES.map((c) => [c.cle, recap.reduce((t, l) => t + l[c.cle], 0)])) as Record<
    (typeof COLONNES)[number]["cle"],
    number
  >;
  const avecVariables = recap.filter((l) => COLONNES.some((c) => l[c.cle] > 0)).length;
  // Répartition par grande famille : tous les motifs d'absence comptent, y compris ceux sans colonne ci-dessous.
  const familles: FamilleRepartition[] = [
    { cle: "cp", libelle: "Congés payés", jours: totaux.cp },
    { cle: "rtt", libelle: "RTT / JDR", jours: totaux.rtt },
    { cle: "teletravail", libelle: "Télétravail", jours: totaux.teletravail },
    { cle: "absences", libelle: "Arrêts maladie / autres absences", jours: totaux.totalAbsences - totaux.cp - totaux.rtt },
  ];

  return (
    <div className="space-y-8">
      <section aria-labelledby="titre-recap" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="titre-recap" className="font-titre text-xl font-semibold">
              Récapitulatif mensuel des variables
            </h2>
            <p className="text-sm text-texte-2">Salariés sous contrat pendant le mois, y compris ceux partis depuis (hors freelances).</p>
            <p className="text-sm text-texte-2">
              Demandes validées uniquement, en jours ouvrés comptés dans le mois. {avecVariables} salarié
              {avecVariables > 1 ? "s" : ""} sur {recap.length} avec des variables.
            </p>
            {alerte && <p className="text-sm text-alerte">{alerte}</p>}
          </div>
          <div data-tour="equipe-exports" className="flex flex-wrap items-center gap-2">
            <ExportPdf lignes={recap} majorations={majorations} familles={familles} mois={filtres.mois} perimetre={libellePerimetre} auteur={auteur} />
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
      </section>

      <ListeSoldes service={filtres.service} perimetre={perimetre} />
    </div>
  );
}
