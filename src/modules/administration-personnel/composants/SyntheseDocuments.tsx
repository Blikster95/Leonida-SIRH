import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ArrowRight, FilePlus2 } from "lucide-react";
import { MES_DEMANDES, MES_DEPOTS } from "../donnees/chemins";
import { formaterHorodatage } from "../donnees/reglesDocuments";
import { STATUTS_SYNTHESE, type LigneSynthese, type StatutSynthese } from "../donnees/syntheseDocuments";

const BADGES: Record<StatutSynthese, string> = {
  REFUSE: "bg-erreur/15 text-erreur",
  EXPIRE: "bg-erreur/15 text-erreur",
  EN_ATTENTE: "bg-orange-400/15 text-orange-400",
  A_FOURNIR: "bg-orange-400/15 text-orange-400",
  A_JOUR: "bg-emerald-500/15 text-emerald-500",
  NON_DEPOSE: "bg-surface-2 text-texte-2",
};

/** « Synthèse » de Mes documents : le statut de chaque type de document, avec un accès au sous-onglet concerné. */
export function SyntheseDocuments({ lignes }: { lignes: LigneSynthese[] }) {
  return (
    <section aria-labelledby="titre-synthese" data-tour="mon-dossier-synthese" className="rounded-2xl border border-bord bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="titre-synthese" className="font-titre text-base font-medium">Suivi de mes documents</h2>
          <p className="text-xs text-texte-2">Un statut par type de document, d&apos;après votre dernier dépôt ou la dernière demande du service RH.</p>
        </div>
        <Link href={MES_DEPOTS} className="inline-flex h-9 items-center gap-2 rounded-lg border border-accent/60 px-3 text-sm font-medium text-accent hover:bg-accent/10">
          <FilePlus2 size={16} aria-hidden="true" /> Déposer un document
        </Link>
      </div>
      {lignes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-bord p-6 text-center text-sm text-texte-2">Aucun type de document à suivre.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-bord">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-bord text-xs text-texte-2">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Document</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Statut</th>
                <th scope="col" className="hidden px-3 py-2.5 font-medium sm:table-cell">Dernier mouvement</th>
                <th scope="col" className="px-3 py-2.5 font-medium"><span className="sr-only">Accès</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-bord">
              {lignes.map((l) => (
                <tr key={l.cle} className="align-top">
                  <th scope="row" className="px-4 py-3 text-left font-medium">
                    {l.libelle}
                    {l.obligatoire && <span className="ml-2 inline-block rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">Obligatoire</span>}
                    <span className="block text-xs font-normal text-texte-2">{l.detail}</span>
                  </th>
                  <td className="px-3 py-3">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${BADGES[l.statut]}`}>{STATUTS_SYNTHESE[l.statut]}</span>
                  </td>
                  <td className="hidden px-3 py-3 text-xs whitespace-nowrap text-texte-2 tabular-nums sm:table-cell">{l.date ? formaterHorodatage(l.date) : "—"}</td>
                  <td className="px-3 py-3 text-right">
                    <Link href={l.vue === "demandes" ? MES_DEMANDES : MES_DEPOTS} className="inline-flex items-center gap-1 text-xs whitespace-nowrap text-accent hover:underline" aria-label={`${l.vue === "demandes" ? "Voir la demande" : "Voir les dépôts"} : ${l.libelle}`}>
                      {l.vue === "demandes" ? "Demandes" : "Dépôts"} <ArrowRight size={12} aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
