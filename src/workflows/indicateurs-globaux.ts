import "server-only";
import { lireIndicateursEntretiens, type IndicateursEntretiens } from "@/modules/entretiens";
import { lireIndicateursFormation, type IndicateursFormation } from "@/modules/formation";
import { lireIndicateursAbsences, type IndicateursAbsences } from "@/modules/gta";
import { lireIndicateursRecrutement, type IndicateursRecrutement } from "@/modules/recrutement";

/*
 * Workflow « indicateurs globaux » : chiffres de toute l'entreprise que la GTA, le Recrutement, la Formation et les Entretiens fournissent
 * au tableau de bord de la Vue globale. Des totaux seulement, sans nom ni identifiant de salarié. Chaque module garde ses tables et ses
 * définitions, et revérifie lui-même le droit au tableau de bord (`verifierAccesIndicateursRh`). Un manager n'obtient que les absences de
 * son équipe directe (`equipe`, contrôlé par la GTA) ; les autres modules lui refusent leurs totaux.
 */

export type IndicateursGlobaux = {
  temps: IndicateursAbsences;
  recrutement: IndicateursRecrutement;
  formation: IndicateursFormation;
  entretiens: IndicateursEntretiens;
};
export type ThemeGlobal = keyof IndicateursGlobaux;
type Periode = { du: string; au: string };

const LECTURES: { [T in ThemeGlobal]: (p: Periode, equipe: number | null) => Promise<IndicateursGlobaux[T]> } = {
  temps: (p, equipe) => lireIndicateursAbsences(p, equipe),
  recrutement: (p) => lireIndicateursRecrutement(p),
  // Les enveloppes de formation sont annuelles : année civile de la date observée.
  formation: ({ au }) => lireIndicateursFormation(Number(au.slice(0, 4))),
  entretiens: () => lireIndicateursEntretiens(),
};

/** Chiffres des thèmes demandés, et d'eux seuls. `equipe` : subordonnés directs de ce manager, le compte connecté ; null, toute l'entreprise. Un module en erreur ne bloque pas les autres : son thème est absent du résultat. */
export async function lireIndicateursGlobaux(themes: readonly ThemeGlobal[], periode: Periode, equipe: number | null): Promise<Partial<IndicateursGlobaux>> {
  const lus = await Promise.allSettled(themes.map(async (t) => [t, await LECTURES[t](periode, equipe)] as const));
  return Object.fromEntries(
    lus.flatMap((r, i) => {
      if (r.status === "fulfilled") return [r.value];
      console.error(`Indicateurs « ${themes[i]} » illisibles :`, r.reason instanceof Error ? r.reason.message : r.reason);
      return [];
    }),
  );
}
