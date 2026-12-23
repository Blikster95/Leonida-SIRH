import { History } from "lucide-react";
import { LIBELLES_ACTION } from "../donnees/historique";
import type { EvenementHistorique } from "../donnees/types";
import { CARTE, dateHeure } from "./styles";

/** Historique des actions clés : auteur, date, ancienne et nouvelle valeur, commentaire. */
export function Historique({ evenements, titre = "Historique" }: { evenements: EvenementHistorique[]; titre?: string }) {
  return (
    <section className={CARTE} aria-label={titre} data-tour="formation-historique">
      <details>
        <summary className="inline-flex min-h-10 cursor-pointer items-center gap-2 font-medium">
          <History size={16} aria-hidden="true" />
          {titre} ({evenements.length})
        </summary>
        {evenements.length === 0 ? (
          <p className="mt-2 text-sm text-texte-2">Aucune action enregistrée.</p>
        ) : (
          <ol className="mt-2 space-y-2">
            {evenements.map((e) => (
              <li key={e.id} className="border-l-2 border-bord pl-3 text-sm">
                <p>
                  <span className="font-medium">{LIBELLES_ACTION[e.action] ?? e.action}</span>
                  <span className="text-texte-2">
                    {" "}
                    · {e.auteur} · {dateHeure(e.creeLe)}
                  </span>
                </p>
                {(e.ancienne || e.nouvelle) && (
                  <p className="text-texte-2">
                    {e.ancienne && <span>{e.ancienne}</span>}
                    {e.ancienne && e.nouvelle && <span aria-hidden="true"> → </span>}
                    {e.ancienne && e.nouvelle && <span className="sr-only"> devient </span>}
                    {e.nouvelle && <span className="text-texte">{e.nouvelle}</span>}
                  </p>
                )}
                {e.commentaire && <p className="text-texte-2">« {e.commentaire} »</p>}
              </li>
            ))}
          </ol>
        )}
      </details>
    </section>
  );
}
