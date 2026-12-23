import { Info } from "lucide-react";
import { aujourdhuiParis } from "@/core/outils";
import { exporterBudget, exporterRealisations } from "../../donnees/actionsSuivi";
import type { AccesFormation } from "../../donnees/droits";
import type { ParamsFormation } from "../../donnees/liens";
import { lireParametresFormation } from "../../donnees/parametres";
import { lireListes } from "../../donnees/catalogue";
import { lireConsolidation, lireEnveloppes, lireServicesEquipe } from "../../donnees/suivi";
import { BadgeJauge } from "../BadgesSuivi";
import { BoutonFichier } from "../Telechargement";
import { CARTE, euros } from "../styles";
import { FormulaireEnveloppe } from "./FormulaireEnveloppe";
import { Barres, Jauge } from "./Graphiques";
import { FiltresGet } from "./FiltresGet";
import { Filtre } from "./SousNav";

const dateFiltre = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

/*
 * Onglet « Budget » (Lot 2, F2-20 à F2-27) : une enveloppe annuelle par équipe (service), jauge Normal / Attention /
 * Dépassé (non bloquante), report du solde positif, consolidation. Manager : ses équipes ; RH, paie et comptabilité :
 * toutes les équipes en lecture détaillée ; Responsable RH et chargé SIRH : modification des enveloppes.
 */
export async function Budget({ acces, params }: { acces: AccesFormation; params: ParamsFormation }) {
  const courante = Number(aujourdhuiParis().slice(0, 4));
  const annee = Number(params.annee) >= 2020 && Number(params.annee) <= 2100 ? Number(params.annee) : courante;
  const services = acces.budget ? undefined : await lireServicesEquipe(acces.utilisateur.id);
  // BS-36 : consolidation filtrable par équipe (service), thème et période ; les jauges suivent le filtre d'équipe.
  const fb = { service: params.service || null, theme: Number(params.theme) > 0 ? Number(params.theme) : null, du: dateFiltre(params.du), au: dateFiltre(params.au) };
  const [toutesEnveloppes, conso, p, listes] = await Promise.all([lireEnveloppes(annee, services), acces.budget ? lireConsolidation(annee, fb) : null, lireParametresFormation(), acces.budget ? lireListes() : null]);
  const enveloppes = fb.service ? toutesEnveloppes.filter((e) => e.codeService === fb.service) : toutesEnveloppes;
  const total = enveloppes.reduce(
    (s, e) => ({ disponible: s.disponible + e.disponible, consomme: s.consomme + e.consomme, hors: s.hors + e.horsEnveloppe }),
    { disponible: 0, consomme: 0, hors: 0 },
  );
  return (
    <div className="space-y-6">
      <div data-tour="formation-budget-annee" className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Année budgétaire">
          {[courante - 1, courante, courante + 1].map((a) => (
            <Filtre key={a} href={`/formation?onglet=budget&annee=${a}${fb.service ? `&service=${encodeURIComponent(fb.service)}` : ""}`} actif={a === annee} libelle={String(a)} />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <BoutonFichier charger={exporterBudget.bind(null, "xlsx", annee)} libelle="Budget Excel" />
          <BoutonFichier charger={exporterBudget.bind(null, "csv", annee)} libelle="Budget CSV" />
          {acces.budget && <BoutonFichier charger={exporterRealisations.bind(null, "xlsx", "budget", annee, { service: fb.service, theme: fb.theme, du: fb.du, au: fb.au })} libelle="Détail Excel" />}
          {acces.budget && <BoutonFichier charger={exporterRealisations.bind(null, "csv", "budget", annee, { service: fb.service, theme: fb.theme, du: fb.du, au: fb.au })} libelle="Détail CSV" />}
        </div>
      </div>
      {acces.budget && listes && (
        <FiltresGet
          libelle="Filtres du budget"
          fixes={{ onglet: "budget", annee }}
          champs={[
            { type: "select", nom: "service", libelle: "Équipe (service)", valeur: fb.service, options: toutesEnveloppes.map((e) => [e.codeService, e.service]), tous: "Toutes" },
            { type: "select", nom: "theme", libelle: "Thème (consolidation)", valeur: fb.theme ? String(fb.theme) : null, options: listes.THEME.map((t) => [String(t.id), t.libelle]) },
            { type: "date", nom: "du", libelle: "Début à partir du", valeur: fb.du },
            { type: "date", nom: "au", libelle: "Début jusqu’au", valeur: fb.au },
          ]}
        />
      )}
      <p className="flex items-start gap-2 text-sm text-texte-2">
        <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        Année civile. Consommé = planifié + en cours + réalisé (coût réel si connu). Attention à partir de {p.budgetSeuilAlerte} % (notification aux managers et RH) ; au-delà de 100 %, {p.budgetDerogation ? "toute nouvelle acceptation exige une dérogation RH motivée" : "alerte non bloquante"} (paramètre à valider).
        {p.budgetReportSolde ? " Le solde positif de l’année précédente est reporté." : ""}
      </p>
      <ul data-tour="formation-budget-synthese" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tuile t={acces.budget ? "Enveloppes (toutes équipes)" : "Mes enveloppes"} v={euros(total.disponible)} />
        <Tuile t="Consommé" v={euros(total.consomme)} />
        <Tuile t="Solde" v={euros(total.disponible - total.consomme)} />
        <Tuile t="Hors enveloppe" v={euros(total.hors)} />
      </ul>
      {enveloppes.length === 0 ? (
        <p className={`${CARTE} text-sm text-texte-2`}>Aucune équipe dans votre périmètre budgétaire.</p>
      ) : (
        <section aria-labelledby="titre-jauges" data-tour="formation-budget-jauges" className={CARTE}>
          <h2 id="titre-jauges" className="mb-3 font-medium">
            Consommation par équipe – {annee}
          </h2>
          <ul className="grid gap-5 md:grid-cols-2">
            {enveloppes.map((e) => (
              <li key={e.codeService}>
                <Jauge e={e} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="titre-detail-budget" data-tour="formation-budget-detail" className="space-y-2">
        <h2 id="titre-detail-budget" className="font-titre text-lg font-semibold">
          Détail par équipe
        </h2>
        <div className="relative overflow-x-auto rounded-2xl border border-bord">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Enveloppes budgétaires {annee}</caption>
            <thead className="bg-surface text-texte-2">
              <tr>
                {["Équipe", "Enveloppe", "Report N-1", "Planifié", "En cours", "Réalisé", "Solde", "Jauge", ...(acces.enveloppes ? ["Modifier"] : [])].map((t) => (
                  <th key={t} scope="col" className="px-3 py-2 font-medium">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {enveloppes.map((e) => (
                <tr key={e.codeService} className="border-t border-bord">
                  <th scope="row" className="px-3 py-2 font-normal">
                    {e.service}
                  </th>
                  <td className="px-3 py-2 tabular-nums">{euros(e.montant)}</td>
                  <td className="px-3 py-2 tabular-nums">{euros(e.report)}</td>
                  <td className="px-3 py-2 tabular-nums">{euros(e.prevu)}</td>
                  <td className="px-3 py-2 tabular-nums">{euros(e.enCours)}</td>
                  <td className="px-3 py-2 tabular-nums">{euros(e.realise)}</td>
                  <td className={`px-3 py-2 tabular-nums ${e.solde < 0 ? "text-erreur" : ""}`}>{euros(e.solde)}</td>
                  <td className="px-3 py-2">
                    <BadgeJauge e={e.etat} />
                  </td>
                  {acces.enveloppes && (
                    <td className="px-3 py-2">
                      <FormulaireEnveloppe service={e.codeService} libelle={e.service} annee={annee} montant={e.montant} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {conso && (
        <section aria-labelledby="titre-conso" data-tour="formation-budget-consolidation" className="grid gap-4 lg:grid-cols-2">
          <h2 id="titre-conso" className="font-titre text-lg font-semibold lg:col-span-2">
            Consolidation {annee}
          </h2>
          <div className={CARTE}>
            <Barres id="graph-conso-equipe" titre={fb.theme || fb.du || fb.au ? "Consommé par équipe (filtres appliqués)" : "Consommé par équipe"} donnees={fb.theme || fb.du || fb.au ? conso.parService.map((d) => ({ cle: d.cle, valeur: d.montant })) : enveloppes.map((e) => ({ cle: e.service, valeur: e.consomme }))} format={(v) => euros(v)} />
          </div>
          <div className={CARTE}>
            <Barres id="graph-conso-theme" titre="Consommé par thème" donnees={conso.parTheme.map((d) => ({ cle: d.cle, valeur: d.montant }))} format={(v) => euros(v)} />
          </div>
          <div className={CARTE}>
            <Barres id="graph-conso-origine" titre="Consommé par origine" donnees={conso.parOrigine.map((d) => ({ cle: d.cle, valeur: d.montant }))} format={(v) => euros(v)} />
          </div>
          <div className={CARTE}>
            <Barres id="graph-conso-mois" titre="Consommé par mois de début" donnees={conso.parMois.map((d) => ({ cle: d.cle ?? "Sans date", valeur: d.montant }))} format={(v) => euros(v)} />
          </div>
        </section>
      )}
      <p className="text-xs text-texte-2">
        Repère de cadrage Leonida : 1 % de la masse salariale annuelle, soit environ 5 000 € par équipe et par an. Enveloppe initiale paramétrée : {euros(p.budgetDefaut)} par équipe (paramètre « budget_defaut », à valider).
      </p>
    </div>
  );
}

function Tuile({ t, v }: { t: string; v: string }) {
  return (
    <li className={CARTE}>
      <p className="text-xs text-texte-2">{t}</p>
      <p className="font-titre text-xl font-semibold tabular-nums">{v}</p>
    </li>
  );
}
