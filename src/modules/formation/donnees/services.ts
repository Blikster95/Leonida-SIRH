import { service } from "@/core/auth/identite";

/** Libellé d'un service (le code de la Direction est `DIRE` en base). Pur : utilisable côté serveur et navigateur. */
export const libelleService = (code: string | null | undefined) => {
  if (!code) return "—";
  if (code === "DIRE" || code === "DIR") return "Direction";
  return service(code).libelle;
};
