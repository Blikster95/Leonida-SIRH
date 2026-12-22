/** Bornes d'une période de contrat (« AAAA-MM-JJ ») ; `date_fin` null : contrat sans terme. */
export type BornesPeriode = { date_debut: string; date_fin: string | null };

const lendemain = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/**
 * Emploi continu actuel d'un salarié : `debut` = date d'embauche sans coupure, `fin` = date de fin, ou null s'il n'y en a pas.
 *
 * 1. Les périodes sont enchaînées par date de début. Une période prolonge la séquence si elle commence au plus tard le
 *    lendemain de la fin de la précédente (CDD puis CDI, avenant…) ; un seul jour d'écart ouvre une nouvelle séquence.
 * 2. Séquence retenue : la dernière déjà commencée ; à défaut (embauche à venir), la première.
 * 3. `fin` : celle de la séquence, seulement si aucune de ses périodes n'est sans terme.
 *
 * `dateSortie` (fiche centrale) termine une période sans terme pendant laquelle elle tombe. Sans période de contrat,
 * les dates de la fiche centrale font foi.
 */
export function emploiContinu(periodes: readonly BornesPeriode[], dateEmbauche: string, dateSortie: string | null, aujourdhui: string): { debut: string; fin: string | null } {
  if (!periodes.length) return { debut: dateEmbauche, fin: dateSortie };
  const triees = [...periodes].sort((a, b) => a.date_debut.localeCompare(b.date_debut));
  const sequences: { debut: string; fin: string | null }[] = [];
  triees.forEach((p, i) => {
    const suivante = triees[i + 1];
    const sortieDans = dateSortie !== null && dateSortie >= p.date_debut && (!suivante || dateSortie < suivante.date_debut);
    const fin = p.date_fin ?? (sortieDans ? dateSortie : null);
    const courante = sequences.at(-1);
    if (courante && (courante.fin === null || p.date_debut <= lendemain(courante.fin))) {
      courante.fin = courante.fin === null || fin === null ? null : fin > courante.fin ? fin : courante.fin;
    } else sequences.push({ debut: p.date_debut, fin });
  });
  return sequences.findLast((s) => s.debut <= aujourdhui) ?? sequences[0];
}
