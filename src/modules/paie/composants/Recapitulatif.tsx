import { AlertTriangle, FileText } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { formaterEuros, type LigneRecapitulatif } from "../donnees/types";
import { CarteVerre } from "./commun";

const COLONNES = [
  ["brutTotal", "Brut"],
  ["cotisationsSalariales", "Cotis. salariales"],
  ["cotisationsPatronales", "Cotis. patronales"],
  ["netAPayer", "Net à payer"],
  ["coutEmployeur", "Coût employeur"],
] as const;
const ENTETE = "sticky top-0 z-10 border-b border-bord bg-surface px-3 py-2.5 text-xs font-medium whitespace-nowrap text-texte-2";
const CELLULE = "border-b border-bord px-3 py-2 whitespace-nowrap";
const PIED = "sticky bottom-0 bg-surface-2 px-3 py-2.5 font-semibold whitespace-nowrap";

/** Montants par salarié et total de la période : prévisualisation, ou bulletins enregistrés (avec un lien vers chacun). */
export function Recapitulatif({ lignes, titre }: { lignes: LigneRecapitulatif[]; titre: string }) {
  // Additionné en centimes : aucun écart de virgule flottante sur le total.
  const total = (cle: (typeof COLONNES)[number][0]) => lignes.reduce((t, l) => t + Math.round(l[cle] * 100), 0) / 100;
  return (
    <CarteVerre className="max-h-[36rem] overflow-auto">
      <table className="w-full border-separate border-spacing-0 text-sm">
        <caption className="sr-only">{titre}</caption>
        <thead>
          <tr>
            <th scope="col" className={`${ENTETE} left-0 z-20 text-left`}>Collaborateur</th>
            {COLONNES.map(([cle, libelle]) => (
              <th key={cle} scope="col" className={`${ENTETE} text-right`}>{libelle}</th>
            ))}
            <th scope="col" className={`${ENTETE} text-left`}>À vérifier</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => {
            const nom = `${l.prenom} ${nomPropre(l.nom)}`;
            return (
              <tr key={l.matricule}>
                <th scope="row" className="sticky left-0 z-1 border-b border-bord bg-surface px-3 py-2 text-left font-normal whitespace-nowrap">
                  {l.idBulletin ? (
                    <Link href={`/paie/bulletins/${l.idBulletin}`} className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline">
                      <FileText size={14} aria-hidden="true" />
                      {nom}
                    </Link>
                  ) : (
                    <span className="font-medium">{nom}</span>
                  )}
                  <span className="block text-xs text-texte-2 tabular-nums">{l.matricule}</span>
                </th>
                {COLONNES.map(([cle]) => (
                  <td key={cle} className={`${CELLULE} text-right tabular-nums ${cle === "netAPayer" ? "font-semibold" : ""} ${l[cle] < 0 ? "text-erreur" : ""}`}>
                    {formaterEuros(l[cle])}
                  </td>
                ))}
                <td className={CELLULE}>
                  {l.points.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-alerte">
                      <AlertTriangle size={14} aria-hidden="true" />
                      {l.points.join(" · ")}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className={`${PIED} left-0 z-20 text-left`}>
              Total, {lignes.length} bulletin{lignes.length > 1 ? "s" : ""}
            </th>
            {COLONNES.map(([cle]) => (
              <td key={cle} className={`${PIED} text-right tabular-nums`}>{formaterEuros(total(cle))}</td>
            ))}
            <td className={PIED} />
          </tr>
        </tfoot>
      </table>
    </CarteVerre>
  );
}
