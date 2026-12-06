"use server";

import { exigerAccesContrats, lirePeriodes } from "./contrats";

export type PeriodeChoix = { numero: number; type_contrat: string; date_debut: string; date_fin: string | null };

/** Périodes contractuelles du salarié, numérotées dans l'ordre chronologique (modale de recherche Contrat / Événement). */
export async function chercherPeriodes(idCollaborateur: number): Promise<PeriodeChoix[]> {
  await exigerAccesContrats();
  if (!Number.isSafeInteger(idCollaborateur) || idCollaborateur <= 0) return [];
  return (await lirePeriodes(idCollaborateur)).map((p, i) => ({
    numero: i + 1,
    type_contrat: p.type_contrat,
    date_debut: p.date_debut,
    date_fin: p.date_fin,
  }));
}
