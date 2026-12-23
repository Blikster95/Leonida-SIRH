import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { Controle, StatutControle } from "../donnees/dsn";

const ASPECTS: Record<StatutControle, { icone: typeof CheckCircle2; couleur: string }> = {
  OK: { icone: CheckCircle2, couleur: "text-accent" },
  ALERTE: { icone: AlertTriangle, couleur: "text-alerte" },
  ERREUR: { icone: XCircle, couleur: "text-erreur" },
};

/** Contrôles de cohérence d'une DSN : statut toujours écrit, jamais porté par la seule couleur. */
export function ListeControles({ controles, colonnes = false }: { controles: Controle[]; colonnes?: boolean }) {
  return (
    <ul className={`grid gap-x-8 text-sm ${colonnes ? "lg:grid-cols-2" : ""}`}>
      {controles.map((c) => {
        const { icone: Icone, couleur } = ASPECTS[c.statut];
        return (
          <li key={c.cle} className="flex items-start gap-2.5 border-t border-bord py-2.5">
            <Icone size={18} aria-hidden="true" className={`mt-0.5 shrink-0 ${couleur}`} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{c.libelle}</p>
              <p className="text-xs break-words whitespace-normal text-texte-2">{c.detail}</p>
            </div>
            <span className={`shrink-0 text-xs font-semibold ${couleur}`}>{c.statut}</span>
          </li>
        );
      })}
    </ul>
  );
}
