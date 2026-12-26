import { FileCode2 } from "lucide-react";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { exigerRhAdmin } from "../donnees/droits";
import { LIBELLES_TYPE, TYPES_DECLARATION } from "../donnees/dsn";
import { lirePeriodes, paieMigree } from "../donnees/lecture";
import { compter, lireExportsDsn, MAX_EXPORTS, preparerDsn, type ExportDsn } from "../donnees/lectureDsn";
import { bornesMois, cleMois, formaterEuros, formaterNombre, libelleMois, type PeriodePaie } from "../donnees/types";
import { AVenir } from "./AVenir";
import { BOUTON, BOUTON_PRINCIPAL, CarteVerre, CHAMP } from "./commun";
import { GenererDsn } from "./GenererDsn";
import { ListeControles } from "./ListeControles";
import { TelechargerDsn } from "./TelechargerDsn";

const majuscule = (t: string) => t.charAt(0).toLocaleUpperCase("fr") + t.slice(1);

/** Échéance théorique : le jour réglé, dans le mois qui suit (au plus tard son dernier jour). */
function echeance({ annee, mois }: PeriodePaie, jour: number) {
  const suivant = mois === 12 ? { annee: annee + 1, mois: 1 } : { annee, mois: mois + 1 };
  return `${Math.min(jour, Number(bornesMois(suivant).fin.slice(8)))} ${libelleMois(suivant)}`;
}

/** Onglet « DSN » : contrôles, génération d'essai et historique. Réservé aux RH / Admin (rôle revérifié à chaque lecture). */
export async function Dsn({ periode: demandee }: { periode?: string }) {
  await exigerRhAdmin();
  if (!(await paieMigree())) return <p className="text-sm text-texte-2">Module Paie non initialisé.</p>;
  const periodes = (await lirePeriodes()).filter((p) => p.statut === "VALIDEE");
  const periode = periodes.find((p) => cleMois(p) === demandee) ?? periodes[0];
  if (!periode)
    return (
      <AVenir
        tour="paie-dsn-vide"
        icone={FileCode2}
        titre="Aucune période validée pour l'instant"
        texte="La DSN d'essai se construit à partir des bulletins définitifs. Ouvrez un mois, contrôlez ses variables, puis validez la période."
      >
        <Link href="/paie" className={`${BOUTON_PRINCIPAL} mt-5`}>Aller à Préparation & Variables</Link>
      </AVenir>
    );

  const [{ declarations, jourEcheance }, historique] = await Promise.all([preparerDsn(periode, TYPES_DECLARATION), lireExportsDsn()]);
  const { individus, fichier } = declarations[0];
  const chiffres = [
    ["Individus", formaterNombre(individus.length)],
    ["Total brut", formaterEuros(fichier.totalBrut)],
    ["Total cotisations", formaterEuros(fichier.totalCotisations)],
    ...(jourEcheance ? [["Échéance théorique", echeance(periode, jourEcheance)]] : []),
  ];

  return (
    <div className="space-y-5">
      <CarteVerre tour="paie-dsn-periode" className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 p-4">
        <form key={cleMois(periode)} action="/paie" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="onglet" value="dsn" />
          <label className="text-xs font-medium text-texte-2">
            Période validée
            <select name="periode" defaultValue={cleMois(periode)} className={`${CHAMP} mt-1 block`}>
              {periodes.map((p) => (
                <option key={p.id} value={cleMois(p)}>{majuscule(libelleMois(p))}</option>
              ))}
            </select>
          </label>
          <button type="submit" className={BOUTON}>Afficher</button>
        </form>
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {chiffres.map(([libelle, valeur]) => (
            <div key={libelle}>
              <dt className="text-xs font-medium text-texte-2">{libelle}</dt>
              <dd className="mt-1 font-titre text-lg font-semibold whitespace-nowrap">{valeur}</dd>
            </div>
          ))}
        </dl>
      </CarteVerre>

      <GenererDsn
        key={periode.id}
        idPeriode={periode.id}
        mois={libelleMois(periode)}
        dejaGenere={declarations[1].entete.remplace !== null}
        controles={{ NORMALE: declarations[0].controles, ANNULE_REMPLACE: declarations[1].controles }}
      />

      <CarteVerre tour="paie-dsn-historique" className="p-4 sm:p-5">
        <h2 className="font-titre text-xl font-semibold">Historique des exports DSN</h2>
        <p className="mt-1 mb-3 text-sm text-texte-2">
          Un fichier .dsn est un fichier texte brut : ouvrez-le avec un éditeur de texte, comme le Bloc-notes. Windows ne l&apos;associe à aucun logiciel ; la version .txt, au contenu identique, s&apos;ouvre d&apos;un double-clic.
        </p>
        {historique.exports.length === 0 ? (
          <p className="text-sm text-texte-2">Aucun export pour l&apos;instant.</p>
        ) : (
          <Historique exports={historique.exports} />
        )}
        {historique.tronque && <p className="mt-3 text-xs text-texte-2">Seuls les {MAX_EXPORTS} derniers exports sont affichés.</p>}
      </CarteVerre>
    </div>
  );
}

const ENTETE = "px-2 py-2 text-xs font-medium whitespace-nowrap text-texte-2";
const CELLULE = "px-2 py-2.5 whitespace-nowrap";

function Historique({ exports }: { exports: ExportDsn[] }) {
  return (
    <div className="tableau-fige">
      <table className="w-full text-sm">
        <caption className="sr-only">Historique des exports DSN</caption>
        <thead>
          <tr className="text-left">
            {["Date", "Période", "Type", "Mode", "Statut"].map((e) => (
              <th key={e} scope="col" className={ENTETE}>{e}</th>
            ))}
            {["Effectif", "Total brut", "Total cotisations"].map((e) => (
              <th key={e} scope="col" className={`${ENTETE} text-right`}>{e}</th>
            ))}
            <th scope="col" className={ENTETE}>Contrôles</th>
            <th scope="col" className={ENTETE}>Fichier</th>
          </tr>
        </thead>
        <tbody>
          {exports.map((e) => {
            const [alertes, erreurs] = [compter(e.controles, "ALERTE"), compter(e.controles, "ERREUR")];
            const resume = [`${compter(e.controles, "OK")} OK`, alertes && `${alertes} alerte${alertes > 1 ? "s" : ""}`, erreurs && `${erreurs} erreur${erreurs > 1 ? "s" : ""}`];
            return (
              <tr key={e.id} className="border-t border-bord align-top">
                <th scope="row" className={`${CELLULE} text-left font-normal tabular-nums`}>
                  {e.creeLe.slice(0, 10)}
                  <span className="block text-xs text-texte-2">{e.creeLe.slice(11)}</span>
                </th>
                <td className={CELLULE}>{majuscule(libelleMois(e))}</td>
                <td className={CELLULE}>{LIBELLES_TYPE[e.type]}</td>
                <td className={CELLULE}><span className="rounded-full border border-alerte px-2 py-0.5 text-xs font-medium text-alerte">{e.mode}</span></td>
                <td className={`${CELLULE} font-medium ${e.statut === "ERREUR" ? "text-erreur" : ""}`}>{e.statut === "ERREUR" ? "Erreur" : "Généré"}</td>
                <td className={`${CELLULE} text-right tabular-nums`}>{formaterNombre(e.nbIndividus)}</td>
                <td className={`${CELLULE} text-right tabular-nums`}>{formaterEuros(e.totalBrut)}</td>
                <td className={`${CELLULE} text-right tabular-nums`}>{formaterEuros(e.totalCotisations)}</td>
                <td className={CELLULE}>
                  <button type="button" popoverTarget={`controles-${e.id}`} className="w-24 text-left whitespace-normal text-accent hover:underline">{resume.filter(Boolean).join(", ")}</button>
                  <div
                    id={`controles-${e.id}`}
                    popover="auto"
                    role="dialog"
                    aria-label={`Contrôles de ${e.nomFichier}`}
                    className="m-auto max-h-[80vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-bord bg-surface p-5 whitespace-normal text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)]"
                  >
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <p className="min-w-0 font-semibold break-words">{e.nomFichier}</p>
                      <button type="button" popoverTarget={`controles-${e.id}`} popoverTargetAction="hide" className={BOUTON}>Fermer</button>
                    </div>
                    <ListeControles controles={e.controles} />
                  </div>
                </td>
                <td className={CELLULE}>
                  {e.statut === "GENERE" ? (
                    <TelechargerDsn id={e.id} nomFichier={e.nomFichier} />
                  ) : (
                    <span className="text-texte-2">Aucun fichier</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
