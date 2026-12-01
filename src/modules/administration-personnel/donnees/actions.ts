"use server";

import { analyserId, lireSalaire } from "./collaborateurs";

/** Appelable directement par n'importe qui : les droits sont vérifiés dans lireSalaire. */
export async function revelerSalaire(id: unknown): Promise<number | null> {
  const valide = analyserId(String(id));
  return valide === null ? null : lireSalaire(valide);
}
