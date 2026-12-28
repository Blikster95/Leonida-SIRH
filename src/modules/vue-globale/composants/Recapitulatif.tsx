import { TableProperties } from "lucide-react";
import { BoutonClasseur } from "@/workflows/briques-adp";
import { preparerCsvRecapitulatif, preparerExcelRecapitulatif, preparerPdfRecapitulatif } from "../donnees/actionsRecapitulatif";
import { afficherCellule } from "../donnees/calculs";
import { formaterDate } from "../donnees/filtres";
import { lireRecapitulatif } from "../donnees/recapitulatif";
import { libelleMois, versParametresRecapitulatif, type ParametresRecapitulatif } from "../donnees/selectionRecapitulatif";
import { BoutonsExport } from "./BoutonsExport";
import { CommandesRecapitulatif } from "./CommandesRecapitulatif";
import { BOUTON_EXPORT_PRINCIPAL } from "./styles";

/** Onglet « Récapitulatif mensuel » : variables calculées par la GTA, de toute l'entreprise (service RH, RH / Admin) ou de l'équipe directe (manager). */
export async function Recapitulatif({ parametres }: { parametres: ParametresRecapitulatif }) {
  const r = await lireRecapitulatif(parametres);
  const exports = versParametresRecapitulatif(r.selection, r.services.map((s) => s.valeur), r.colonnes.map((c) => c.cle));
  const libelles = new Map(r.services.map((s) => [s.valeur, s.libelle]));
  const vide = !r.affichees.length ? "Aucune colonne cochée" : !r.lignes.length ? "Aucun salarié pour ce choix" : null;
  return (
    <div className="space-y-4">
      {r.equipe !== null && <p className="text-sm text-texte-2">Votre équipe directe uniquement : les salariés dont vous êtes le manager.</p>}
      <CommandesRecapitulatif selection={r.selection} services={r.services} colonnes={r.colonnes}>
        {r.ignores.length > 0 && (
          <p role="status" className="text-sm text-alerte">Valeur inconnue dans l&apos;adresse, ignorée : {r.ignores.join(", ")}.</p>
        )}
        {r.alerte && <p className="text-sm text-alerte">{r.alerte}</p>}
        {vide ? (
          <div className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-14 text-center">
            <TableProperties size={28} className="mx-auto mb-3 text-texte-2" aria-hidden="true" />
            <p className="font-medium">{vide}</p>
            <p className="mt-1 text-sm text-texte-2">Cochez au moins un service et une colonne, ou changez de mois.</p>
          </div>
        ) : (
          <section aria-labelledby="titre-recapitulatif" className="rounded-2xl border border-bord bg-surface p-5">
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <div className="min-w-60 flex-1">
                <h2 id="titre-recapitulatif" className="font-titre text-xl font-semibold">Variables de {libelleMois(r.selection.mois)}</h2>
                <p className="mt-1 text-xs text-texte-2">
                  {r.avecVariables} salarié{r.avecVariables > 1 ? "s" : ""} sur {r.lignes.length} avec des variables. Demandes validées, en jours ouvrés comptés dans le
                  mois. Salariés sous contrat pendant le mois, y compris ceux partis depuis ; hors freelances.
                </p>
              </div>
              <div data-tour="vue-globale-recapitulatif-exports" className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-texte-2">Exporter</span>
                <BoutonClasseur preparer={preparerExcelRecapitulatif.bind(null, exports)} className={BOUTON_EXPORT_PRINCIPAL} />
                <BoutonsExport csv={preparerCsvRecapitulatif.bind(null, exports)} pdf={preparerPdfRecapitulatif.bind(null, exports)} />
              </div>
            </div>
            <div data-tour="vue-globale-recapitulatif-tableau" className="tableau-fige rounded-xl border border-bord">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Variables par salarié, {libelleMois(r.selection.mois)}</caption>
                <thead className="text-xs text-texte-2">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">Salarié</th>
                    {r.affichees.map((c) => (
                      <th key={c.cle} scope="col" title={c.detail} className="px-3 py-2.5 text-right font-medium whitespace-nowrap">{c.libelle} ({c.unite})</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-bord">
                  {r.lignes.map((l) => (
                    <tr key={l.id} className="hover:bg-surface-2/60">
                      <th scope="row" className="px-4 py-2 font-normal">
                        <span className="whitespace-nowrap">{l.prenom} {l.nom}</span>
                        <span className="block text-xs text-texte-2">
                          {libelles.get(l.service) ?? l.service}
                          {l.finContrat && ` · fin de contrat le ${formaterDate(l.finContrat)}`}
                        </span>
                      </th>
                      {l.valeurs.map((v, i) => (
                        <td key={r.affichees[i].cle} className={`px-3 py-2 text-right tabular-nums ${r.affichees[i].cle === "totalAbsences" ? "font-medium" : ""}`}>
                          {v > 0 ? afficherCellule(v, "mesure") : <span className="text-texte-2">—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-bord font-medium">
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-[inherit]">Total</th>
                    {r.totaux.map((v, i) => (
                      <td key={r.affichees[i].cle} className="px-3 py-2.5 text-right tabular-nums">{afficherCellule(v, "mesure")}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        )}
      </CommandesRecapitulatif>
    </div>
  );
}
