import { History } from "lucide-react";
import type { PageHistorique } from "../donnees/historique";
import { ACTIONS_HISTORIQUE, type ActionHistorique } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";
import { FiltresHistorique } from "./FiltresHistorique";
import { Pagination } from "./Pagination";
import { TitreBloc } from "./commun";

const COULEURS: Record<ActionHistorique, string> = {
  AJOUT: "border-[#2ee6a6]/40 text-[#2ee6a6]",
  MODIFICATION: "border-accent/40 text-accent",
  DESACTIVATION: "border-erreur/40 text-erreur",
  REACTIVATION: "border-[#2ee6a6]/40 text-[#2ee6a6]",
  SUPPRESSION: "border-erreur/40 text-erreur",
};

/** Onglet Historique : journal des actions du Paramétrage, du plus récent au plus ancien. */
export function Historique({ donnees, section, q }: { donnees: PageHistorique | null; section: string; q: string }) {
  const lien = (page: number) => {
    const p = new URLSearchParams({ onglet: "historique" });
    if (section) p.set("section", section);
    if (q) p.set("q", q);
    if (page > 1) p.set("page", String(page));
    return `/parametrage?${p}`;
  };
  return (
    <section aria-labelledby="historique-titre">
      <TitreBloc
        id="historique-titre"
        icone={<History size={20} aria-hidden="true" />}
        titre="Historique"
        sousTitre="Journal des ajouts, modifications, désactivations et réactivations effectués dans le Paramétrage."
      />
      {!donnees ? (
        <p className="text-sm text-texte-2">Journal introuvable : appliquez la migration `supabase/migrations/0036_parametrage_historique.sql`.</p>
      ) : (
        <>
          <FiltresHistorique section={section} q={q} />
          <CarteVerre data-tour="param-historique-liste" className="scroll-mt-20 overflow-hidden">
            <ol className="divide-y divide-bord">
              {donnees.lignes.map((l) => (
                <li key={l.id} className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-start sm:gap-3">
                  <span className="flex shrink-0 gap-1.5 sm:w-56 sm:flex-col sm:items-start">
                    <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${COULEURS[l.action]}`}>{ACTIONS_HISTORIQUE[l.action]}</span>
                    <span className="rounded-full border border-bord bg-surface-2 px-2 py-0.5 text-xs text-texte-2">{l.section}</span>
                  </span>
                  <p className="min-w-0 text-sm break-words">{l.message}</p>
                </li>
              ))}
              {donnees.lignes.length === 0 && (
                <li className="px-4 py-6 text-sm text-texte-2">
                  {section || q ? "Aucune action ne correspond à ce filtre." : "Aucune action enregistrée pour le moment."}
                </li>
              )}
            </ol>
          </CarteVerre>
          <Pagination page={donnees.page} pages={donnees.pages} total={donnees.total} unite={["action", "actions"]} lien={lien} />
        </>
      )}
    </section>
  );
}
