/** Mise en forme des chiffres par thème, sans accès base. */
import type { IndicateursGlobaux, ThemeGlobal } from "@/workflows/indicateurs-globaux";
import { nombre, pluriel, type Chiffre } from "./calculs";
import { THEMES, type KpiDe } from "./themes";

const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const mesure = (n: number, unite: string) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ${unite}`;
/** Part arrondie à l'unité ; null sans total. */
const part = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : null);
type Valeur = Omit<Chiffre, "libelle">;

const FORMATS: { [T in ThemeGlobal]: (i: IndicateursGlobaux[T]) => Record<KpiDe<T>, Valeur> } = {
  temps: (i) => {
    const parSalarie = (n: number, unite: string) => (i.salaries ? `${mesure(n / i.salaries, unite)} par salarié en moyenne` : undefined);
    return {
      absences: { valeur: mesure(i.absences, "j"), detail: parSalarie(i.absences, "j") },
      maladie: { valeur: mesure(i.maladie, "j"), detail: i.absences ? `${part(i.maladie, i.absences)} % des jours d'absence` : undefined },
      teletravail: { valeur: mesure(i.teletravail, "j"), detail: parSalarie(i.teletravail, "j") },
      heuresSup: { valeur: mesure(i.heuresSup, "h"), detail: parSalarie(i.heuresSup, "h") },
    };
  },
  recrutement: (i) => {
    const recues = i.sources.filter((s) => s.nombre > 0);
    return {
      postes: { valeur: nombre(i.postesOuverts), detail: "à ce jour" },
      delai: { valeur: i.delaiMoyenJours === null ? "—" : `${nombre(i.delaiMoyenJours)} j`, detail: i.delaiMoyenJours === null ? "Aucun recrutement finalisé" : "de la demande au recrutement finalisé" },
      sources: { valeur: recues[0]?.libelle ?? "—", detail: recues.length ? recues.map((s) => `${s.libelle} ${part(s.nombre, i.candidatures)} %`).join(" · ") : "Aucune candidature" },
      finalises: { valeur: nombre(i.finalises), detail: `sur ${pluriel(i.candidatures, "candidature")}` },
    };
  },
  formation: (i) => {
    const consomme = part(i.budget.consomme, i.budget.disponible);
    const engagees = i.aVenir + i.enCours + i.terminees;
    return {
      budget: { valeur: consomme === null ? "—" : `${nombre(consomme)} %`, detail: `${euros(i.budget.consomme)} sur ${euros(i.budget.disponible)} en ${i.annee}` },
      realisation: { valeur: i.tauxRealisation === null ? "—" : `${nombre(i.tauxRealisation)} %`, detail: engagees ? `${pluriel(i.terminees, "terminée")} sur ${nombre(engagees)} en ${i.annee}` : `Aucune formation planifiée en ${i.annee}` },
      heures: { valeur: mesure(i.heures, "h"), detail: `formations terminées en ${i.annee}` },
      planifiees: { valeur: nombre(i.aVenir + i.enCours), detail: `${pluriel(i.aVenir, "planifiée")} · ${nombre(i.enCours)} en cours` },
    };
  },
  entretiens: (i) => ({
    campagnes: { valeur: nombre(i.ouvertes), detail: i.enRetard ? `dont ${nombre(i.enRetard)} en retard` : undefined },
    avancement: { valeur: i.avancement === null ? "—" : `${nombre(i.avancement)} %`, detail: i.dossiers ? `${pluriel(i.signes, "entretien signé", "entretiens signés")} sur ${nombre(i.dossiers)}` : "Aucun entretien attendu" },
    restants: { valeur: nombre(i.dossiers - i.signes) },
  }),
};

/** Chiffres des indicateurs cochés d'un thème, dans l'ordre des thèmes. */
export function chiffresDuTheme<T extends ThemeGlobal>(theme: T, i: IndicateursGlobaux[T], coches: readonly string[]): Chiffre[] {
  const valeurs = FORMATS[theme](i);
  return (Object.entries(THEMES[theme].kpis) as [KpiDe<T>, string][]).filter(([cle]) => coches.includes(cle)).map(([cle, libelle]) => ({ libelle, ...valeurs[cle] }));
}
