"use server";

import { analyserId, lireSalaire } from "@/lib/collaborateurs";

// À FAIRE avec l'authentification : réserver au salarié, à son manager et aux RH_ADMIN.
export async function revelerSalaire(id: number): Promise<number | null> {
  const valide = analyserId(String(id));
  return valide === null ? null : lireSalaire(valide);
}
