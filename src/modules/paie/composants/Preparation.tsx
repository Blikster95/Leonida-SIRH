import { CalendarRange, Lock } from "lucide-react";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { aujourdhuiParis } from "@/core/outils";
import { lireRecapitulatif } from "../donnees/bulletins";
import { lirePeriodes, lireTableau, paieMigree } from "../donnees/lecture";
import { cleMois, libelleMois, LIBELLES_STATUT, type PeriodePaie } from "../donnees/types";
import { AVenir } from "./AVenir";
import { CarteVerre } from "./commun";
import { OuvrirPeriode } from "./OuvrirPeriode";
import { TableauVariables } from "./TableauVariables";

/** Mois proposé à l'ouverture : le mois en cours, ou celui qui suit la dernière période s'il est déjà ouvert. */
function moisPropose(periodes: PeriodePaie[]): { annee: number; mois: number } {
  const [annee, mois] = aujourdhuiParis().split("-").map(Number);
  if (!periodes.some((p) => p.annee === annee && p.mois === mois)) return { annee, mois };
  const d = periodes[0];
  return d.mois === 12 ? { annee: d.annee + 1, mois: 1 } : { annee: d.annee, mois: d.mois + 1 };
}

/** Onglet « Préparation & Variables » : ouverture d'une période, choix de la période et saisie des variables du mois. */
export async function Preparation({ periode: demandee }: { periode?: string }) {
  if (!(await paieMigree()))
    return <p className="text-sm text-texte-2">Tables de la paie introuvables : appliquez la migration `supabase/migrations/0054_paie_socle.sql`.</p>;
  const periodes = await lirePeriodes();
  const periode = periodes.find((p) => cleMois(p) === demandee) ?? periodes[0];
  const propose = moisPropose(periodes);

  return (
    <div className="space-y-5">
      <CarteVerre tour="paie-periodes" className="flex flex-wrap items-end justify-between gap-4 p-4">
        <div className="min-w-0">
          <h2 className="mb-2 text-xs font-medium text-texte-2">Périodes de paie</h2>
          {periodes.length === 0 ? (
            <p className="text-sm">Aucune période ouverte.</p>
          ) : (
            <ul className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
              {periodes.map((p) => {
                const active = p.id === periode?.id;
                return (
                  <li key={p.id}>
                    <Link
                      href={`/paie?periode=${cleMois(p)}`}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap ${
                        active ? "degrade-action border-transparent font-medium text-white" : "border-bord text-texte-2 hover:bg-surface-2 hover:text-texte"
                      }`}
                    >
                      {p.statut === "VALIDEE" && <Lock size={14} aria-hidden="true" />}
                      <span className="first-letter:uppercase">{libelleMois(p)}</span>
                      <span className="sr-only">, {LIBELLES_STATUT[p.statut].toLowerCase()}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <OuvrirPeriode key={cleMois(propose)} propose={propose} />
      </CarteVerre>

      {!periode ? (
        <AVenir icone={CalendarRange} titre="Ouvrez une période pour commencer" texte="Choisissez un mois et une année : le tableau des variables s'affiche avec les salariés à payer sur ce mois." />
      ) : (
        <TableauVariables
          key={periode.id}
          periode={periode}
          lignes={await lireTableau(periode)}
          bulletins={periode.statut === "VALIDEE" ? await lireRecapitulatif(periode) : null}
        />
      )}
    </div>
  );
}
