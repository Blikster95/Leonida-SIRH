import { STATUTS_ELEMENT } from "../donnees/reglesIntegration";
import type { Element, Journee } from "../donnees/integration";
import { dateFr } from "./styles";

/** Éléments validés, le plus récent en tête : le même tableau pour le service RH et le salarié. */
export function IntegrationHistorique({ elements, journee }: { elements: Element[]; journee: Journee | null }) {
  const lignes = [
    ...elements.filter((e) => e.statut === "REMIS").map((e) => ({ cle: e.code, libelle: e.libelle, statut: STATUTS_ELEMENT.REMIS as string, date: e.dateRemise, valideLe: e.valideLe, par: e.validePar, salarie: e.parSalarie })),
    ...(journee?.valideLe ? [{ cle: "JOURNEE", libelle: "Journée d'intégration", statut: "Réalisée", date: journee.date, valideLe: journee.valideLe, par: journee.validePar, salarie: journee.parSalarie }] : []),
  ].sort((a, b) => (b.valideLe ?? "").localeCompare(a.valideLe ?? ""));
  return (
    <section aria-labelledby="titre-historique" data-tour="integration-historique">
      <h3 id="titre-historique" className="mb-3 font-titre text-lg font-semibold">Historique des validations</h3>
      {lignes.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-8 text-center text-sm text-texte-2">Aucun élément validé pour le moment.</p>
      ) : (
        <div className="tableau-fige rounded-2xl border border-bord bg-surface">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <caption className="sr-only">Éléments validés</caption>
            <thead className="text-xs text-texte-2">
              <tr>{["Élément", "Statut", "Date de remise", "Validé le", "Validé par"].map((t) => <th key={t} scope="col" className="bg-surface px-4 py-3 font-medium">{t}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-bord">
              {lignes.map((l) => (
                <tr key={l.cle}>
                  <th scope="row" className="px-4 py-3 font-medium">{l.libelle}</th>
                  <td className="px-4 py-3 font-medium text-succes">{l.statut}</td>
                  <td className="px-4 py-3 tabular-nums">{l.date ? dateFr(l.date) : ""}</td>
                  <td className="px-4 py-3 tabular-nums">{l.valideLe ? dateFr(l.valideLe) : ""}</td>
                  <td className="px-4 py-3">{l.par ?? "Ancien salarié"}<span className="block text-xs text-texte-2">{l.salarie ? "Salarié" : "Service RH"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
