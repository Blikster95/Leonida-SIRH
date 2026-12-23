import type { LucideIcon } from "lucide-react";
import { Banknote, Building2, ChartColumn, Download, HandCoins, Landmark, Scale, Users, Wallet } from "lucide-react";
import { service } from "@/core/auth/identite";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { paieMigree } from "../donnees/lecture";
import { clePeriode, libellePeriode, lireChoixMasse, lireMasseSalariale, parametresAdresse, resoudreFiltres, type MasseSalariale as Donnees, type ParametresMasse } from "../donnees/masseSalariale";
import { cleMois, formaterEuros, formaterNombre, libelleMois } from "../donnees/types";
import { AVenir } from "./AVenir";
import { BOUTON, BOUTON_PRINCIPAL, CarteVerre, CHAMP } from "./commun";
import { EvolutionMasse } from "./EvolutionMasse";

const POURCENT = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = (n: number) => `${POURCENT.format(n)} %`;
const signe = (n: number, texte: string) => (n > 0 ? `+${texte}` : texte);
const pluriel = (n: number, mot: string) => `${formaterNombre(n)} ${mot}${n > 1 ? "s" : ""}`;
const majuscule = (t: string) => t.charAt(0).toLocaleUpperCase("fr") + t.slice(1);

/** Onglet « Masse salariale » : agrégats des périodes validées. Réservé aux RH / Admin (rôle revérifié à chaque lecture). */
export async function MasseSalariale(params: ParametresMasse) {
  if (!(await paieMigree())) return <p className="text-sm text-texte-2">Module Paie non initialisé.</p>;
  const choix = await lireChoixMasse();
  const r = resoudreFiltres(params, choix);
  if (!r)
    return (
      <AVenir
        tour="paie-masse-vide"
        icone={ChartColumn}
        titre="Aucune période validée pour l'instant"
        texte="La masse salariale se calcule à partir des bulletins définitifs. Ouvrez un mois, contrôlez ses variables, puis validez la période : les indicateurs s'afficheront ici."
      >
        <Link href="/paie" className={`${BOUTON_PRINCIPAL} mt-5`}>Aller à Préparation & Variables</Link>
      </AVenir>
    );

  const { filtres: f, invalide } = r;
  const m = await lireMasseSalariale(f, choix.periodes);
  const annees = [...new Set(choix.periodes.map((p) => p.annee))];
  const adresse = parametresAdresse(f);
  const filtree = f.service !== null || f.contrat !== null;

  return (
    <div className="space-y-5">
      <CarteVerre className="flex flex-wrap items-end justify-between gap-3 p-4">
        <form key={adresse.toString()} data-tour="paie-masse-filtres" action="/paie" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="onglet" value="masse-salariale" />
          <label className="text-xs font-medium text-texte-2">
            Période validée
            <select name="periode" defaultValue={clePeriode(f)} className={`${CHAMP} mt-1 block`}>
              {annees.map((a) => (
                <optgroup key={a} label={String(a)}>
                  <option value={a}>Année {a} (cumul)</option>
                  {choix.periodes
                    .filter((p) => p.annee === a)
                    .map((p) => (
                      <option key={cleMois(p)} value={cleMois(p)}>{majuscule(libelleMois(p))}</option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-texte-2">
            Service
            <select name="service" defaultValue={f.service ?? ""} className={`${CHAMP} mt-1 block`}>
              <option value="">Tous</option>
              {choix.services.map((s) => (
                <option key={s} value={s}>{service(s).libelle}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-texte-2">
            Type de contrat
            <select name="contrat" defaultValue={f.contrat ?? ""} className={`${CHAMP} mt-1 block`}>
              <option value="">Tous</option>
              {choix.contrats.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <button type="submit" className={BOUTON}>Afficher</button>
          {filtree && (
            <Link href={`/paie?onglet=masse-salariale&periode=${clePeriode(f)}`} className="inline-flex h-10 items-center text-sm text-accent hover:underline">
              Effacer les filtres
            </Link>
          )}
        </form>
        <a href={`/api/paie/masse-salariale?${adresse}`} download data-tour="paie-masse-export" className={BOUTON_PRINCIPAL}>
          <Download size={16} aria-hidden="true" />
          Exporter la masse salariale (CSV)
        </a>
      </CarteVerre>
      {invalide && <p role="status" className="text-sm text-alerte">Un filtre de l&apos;adresse n&apos;existe pas dans les périodes validées : il a été ignoré.</p>}

      {m.total.bulletins === 0 ? (
        <AVenir icone={ChartColumn} titre="Aucun bulletin pour ces filtres" texte={`Aucun salarié payé ne correspond à ce service et à ce type de contrat (${libellePeriode(f)}).`} />
      ) : (
        <Analyse m={m} annuel={f.mois === null} />
      )}

      <CarteVerre className="p-4 sm:p-5">
        <h2 className="mb-4 font-titre text-xl font-semibold">Évolution mensuelle {f.annee}</h2>
        <EvolutionMasse evolution={m.evolution} moisActif={f.mois} />
        <Tableau
          titre={`Évolution mensuelle ${f.annee}`}
          entetes={["Période", "Effectif", "Brut", "Net à payer", "Coût employeur"]}
          lignes={m.evolution.map((e) => [majuscule(libelleMois(e)), formaterNombre(e.effectif), formaterEuros(e.brut), formaterEuros(e.net), formaterEuros(e.coutEmployeur)])}
        />
      </CarteVerre>
    </div>
  );
}

function Analyse({ m, annuel }: { m: Donnees; annuel: boolean }) {
  const { total: t, ecart } = m;
  const maxService = Math.max(...m.services.map((s) => s.coutEmployeur));
  return (
    <>
      <dl data-tour="paie-masse-indicateurs" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicateur icone={Users} libelle="Effectif payé" valeur={formaterNombre(t.effectif)} detail={annuel ? `${pluriel(t.bulletins, "bulletin")} sur l'année` : undefined} />
        <Indicateur icone={Banknote} libelle="Masse salariale brute" valeur={formaterEuros(t.brut)} />
        <Indicateur icone={Landmark} libelle="Cotisations salariales" valeur={formaterEuros(t.cotisationsSalariales)} />
        <Indicateur icone={Building2} libelle="Cotisations patronales" valeur={formaterEuros(t.cotisationsPatronales)} />
        <Indicateur icone={Wallet} libelle="Net à payer" valeur={formaterEuros(t.net)} />
        <Indicateur icone={HandCoins} libelle="Coût employeur" valeur={formaterEuros(t.coutEmployeur)} detail="Brut, cotisations patronales, titres restaurant et transport" />
        <Indicateur
          large
          icone={Scale}
          libelle={annuel ? "Salaire brut moyen mensuel" : "Salaire brut moyen"}
          valeur={formaterEuros(t.brutMoyen)}
          detail={
            ecart
              ? `${signe(ecart.montant, formaterEuros(ecart.montant))}${ecart.pct === null ? "" : ` (${signe(ecart.pct, pct(ecart.pct))})`} par rapport à ${ecart.libelle}`
              : "Pas de période validée précédente à comparer"
          }
        />
      </dl>

      <CarteVerre tour="paie-masse-services" className="p-4 sm:p-5">
        <h2 className="mb-4 font-titre text-xl font-semibold">Répartition par service</h2>
        <h3 className="mb-2 text-xs font-medium text-texte-2">Coût employeur</h3>
        <ul className="mb-5 space-y-2">
          {m.services.map((s) => (
            <li key={s.service} className="grid grid-cols-[7rem_1fr] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr]">
              <span className="truncate" title={service(s.service).libelle}>{service(s.service).libelle}</span>
              <span className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 flex-1">
                  <span
                    aria-hidden="true"
                    className="degrade-action block h-4 min-w-0.5 rounded-r-sm"
                    style={{ width: `${maxService > 0 ? (Math.max(0, s.coutEmployeur) / maxService) * 100 : 0}%` }}
                  />
                </span>
                <span className="w-28 shrink-0 text-right whitespace-nowrap tabular-nums">{formaterEuros(s.coutEmployeur)}</span>
              </span>
            </li>
          ))}
        </ul>
        <Tableau
          titre="Répartition par service"
          entetes={["Service", "Effectif", "Brut total", "Charges patronales", "Coût employeur", "% du coût total"]}
          lignes={m.services.map((s) => [
            service(s.service).libelle, formaterNombre(s.effectif), formaterEuros(s.brut), formaterEuros(s.cotisationsPatronales), formaterEuros(s.coutEmployeur), pct(s.part),
          ])}
          pied={["Total", formaterNombre(t.effectif), formaterEuros(t.brut), formaterEuros(t.cotisationsPatronales), formaterEuros(t.coutEmployeur), pct(t.coutEmployeur > 0 ? 100 : 0)]}
        />
        {annuel && <p className="mt-3 text-xs text-texte-2">Un salarié qui a changé de service ou de contrat dans l&apos;année compte dans chacun, mais une seule fois dans le total.</p>}
      </CarteVerre>

      <CarteVerre className="p-4 sm:p-5">
        <h2 className="mb-4 font-titre text-xl font-semibold">Répartition par type de contrat</h2>
        <Tableau
          titre="Répartition par type de contrat"
          entetes={["Contrat", "Effectif", annuel ? "Brut moyen mensuel" : "Brut moyen", "Coût employeur"]}
          lignes={m.contrats.map((c) => [c.contrat, formaterNombre(c.effectif), formaterEuros(c.brutMoyen), formaterEuros(c.coutEmployeur)])}
          pied={["Total", formaterNombre(t.effectif), formaterEuros(t.brutMoyen), formaterEuros(t.coutEmployeur)]}
        />
      </CarteVerre>
    </>
  );
}

function Indicateur({ icone: Icone, libelle, valeur, detail, large }: { icone: LucideIcon; libelle: string; valeur: string; detail?: string; large?: boolean }) {
  return (
    <CarteVerre className={`relative overflow-hidden p-4 ${large ? "sm:col-span-2" : ""}`}>
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-(image:--degrade)" />
      <dt className="flex items-center gap-1.5 text-xs font-medium text-texte-2">
        <Icone size={16} aria-hidden="true" className="shrink-0 text-accent" />
        {libelle}
      </dt>
      <dd className="mt-1.5 font-titre text-xl font-semibold whitespace-nowrap">{valeur}</dd>
      {detail && <dd className="mt-0.5 text-xs text-texte-2">{detail}</dd>}
    </CarteVerre>
  );
}

/** Première colonne : libellé de la ligne ; les autres : nombres alignés à droite. */
function Tableau({ titre, entetes, lignes, pied }: { titre: string; entetes: string[]; lignes: string[][]; pied?: string[] }) {
  const cote = (i: number) => (i === 0 ? "text-left" : "text-right tabular-nums");
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{titre}</caption>
        <thead>
          <tr>
            {entetes.map((e, i) => (
              <th key={e} scope="col" className={`px-3 py-2 text-xs font-medium whitespace-nowrap text-texte-2 ${cote(i)}`}>{e}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map(([libelle, ...valeurs]) => (
            <tr key={libelle} className="border-t border-bord">
              <th scope="row" className="px-3 py-2 text-left font-normal whitespace-nowrap">{libelle}</th>
              {valeurs.map((v, i) => (
                <td key={i} className="px-3 py-2 text-right whitespace-nowrap tabular-nums">{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
        {pied && (
          <tfoot>
            <tr className="bg-surface-2 font-semibold">
              {pied.map((v, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="rounded-l-lg px-3 py-2.5 text-left">{v}</th>
                ) : (
                  <td key={i} className={`px-3 py-2.5 text-right whitespace-nowrap tabular-nums ${i === pied.length - 1 ? "rounded-r-lg" : ""}`}>{v}</td>
                ),
              )}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
