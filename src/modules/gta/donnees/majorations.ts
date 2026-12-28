/**
 * Ventilation des heures supplémentaires d'après les tranches du Paramétrage (« GTA > Majorations heures sup »). Fonctions pures.
 * Les seuils n'existent que dans l'intitulé d'une tranche (« De la 36e à la 43e heure ») : ils y sont lus, jamais supposés. Des
 * tranches illisibles, à trou ou qui se chevauchent ne donnent aucune ventilation, avec une explication à afficher.
 */

/** Première heure supplémentaire de la semaine (durée légale de 35 h). Les heures déclarées se comptent à partir d'elle. */
const PREMIERE_HEURE = 36;

export type RegleMajoration = { tranche: string; taux: number };
/** Une colonne par taux. `detail` : intitulés des tranches concernées. */
export type Majoration = { cle: string; taux: number; detail: string };
/** Rangs d'heure dans la semaine, bornes comprises ; `fin` infinie pour la dernière tranche. */
type Plage = { cle: string; debut: number; fin: number };
export type Majorations = { colonnes: Majoration[]; plages: Plage[]; /** À afficher : ventilation impossible ou incomplète. */ alerte: string | null };

const ECRAN = "« Paramétrage > GTA > Majorations heures sup »";

/** Rangs lus dans un intitulé ; null s'il ne se lit pas, « hors semaine » s'il ne parle pas d'heures hebdomadaires (nuit, dimanche…). */
function lirePlage(intitule: string): { debut: number; fin: number } | "hors semaine" | null {
  const t = intitule
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\d+([.,]\d+)?\s*%/g, "");
  const nombres = (t.match(/\d+/g) ?? []).map(Number);
  if (!nombres.some((n) => n >= PREMIERE_HEURE - 1)) return "hors semaine";
  const [a, b] = nombres;
  // « Au-delà de la 43e heure » commence à la 44e ; « 44e heure et au-delà » à la 44e.
  const debut = /^\D*(au[- ]dela|plus de|apres)/.test(t) ? a + 1 : a;
  if (nombres.length === 2) return b >= debut ? { debut, fin: b } : null;
  if (nombres.length > 2) return null;
  if (/jusqu/.test(t)) return { debut: PREMIERE_HEURE, fin: a };
  return debut > a || /a partir|des la|et plus|et au[- ]dela|et suivantes/.test(t) ? { debut, fin: Infinity } : null;
}

const cleDuTaux = (taux: number) => `hs${taux}`;

export function lireTranches(regles: readonly RegleMajoration[]): Majorations {
  const refus = (raison: string): Majorations => ({
    colonnes: [],
    plages: [],
    alerte: `Heures supplémentaires non ventilées par taux : ${raison}. Corrigez les tranches dans ${ECRAN}.`,
  });
  const lues = regles.map((r) => ({ ...r, plage: lirePlage(r.tranche) }));
  const illisible = lues.find((l) => l.plage === null);
  if (illisible) return refus(`les seuils de la tranche « ${illisible.tranche} » ne se lisent pas`);
  const tranches = lues
    .flatMap((l) => (l.plage && l.plage !== "hors semaine" ? [{ tranche: l.tranche, taux: l.taux, ...l.plage }] : []))
    .sort((x, y) => x.debut - y.debut);
  if (!tranches.length) return refus("aucune tranche hebdomadaire n'est paramétrée");
  const attendu = (i: number) => (i === 0 ? PREMIERE_HEURE : tranches[i - 1].fin + 1);
  if (tranches.some((t, i) => t.debut !== attendu(i)) || tranches[tranches.length - 1].fin !== Infinity)
    return refus(`les tranches doivent se suivre sans trou ni chevauchement, de la ${PREMIERE_HEURE}e heure à la dernière`);

  const colonnes = new Map<number, Majoration>();
  for (const t of tranches) {
    const c = colonnes.get(t.taux);
    colonnes.set(t.taux, { cle: cleDuTaux(t.taux), taux: t.taux, detail: c ? `${c.detail} ; ${t.tranche}` : t.tranche });
  }
  const ecartees = lues.filter((l) => l.plage === "hors semaine").map((l) => `« ${l.tranche} »`);
  return {
    colonnes: [...colonnes.values()].sort((x, y) => x.taux - y.taux),
    plages: tranches.map((t) => ({ cle: cleDuTaux(t.taux), debut: t.debut, fin: t.fin })),
    alerte: ecartees.length ? `Majoration non reprise dans la ventilation, faute de seuil hebdomadaire : ${ecartees.join(", ")}.` : null,
  };
}

/** Heures supplémentaires d'une semaine, réparties par taux. */
export function ventiler(heures: number, plages: readonly Plage[]): Record<string, number> {
  const parTaux: Record<string, number> = {};
  for (const p of plages) {
    const part = Math.min(heures, p.fin - PREMIERE_HEURE + 1) - (p.debut - PREMIERE_HEURE);
    parTaux[p.cle] = (parTaux[p.cle] ?? 0) + Math.max(0, part);
  }
  return parTaux;
}
