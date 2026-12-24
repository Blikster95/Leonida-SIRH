import "server-only";
import { creerAlerte } from "@/core/alertes";
import { PRESENT } from "@/core/auth/session";
import { db } from "@/core/db";
import { libelleMois } from "./types";

export type BulletinDisponible = { id: number; matricule: number };

/** Envois simultanés : pas plus que les connexions du pool. */
const PAR_LOT = 3;

/**
 * Prévient chaque salarié que son bulletin est disponible : alerte VERTE vers ce bulletin, sans aucun montant. À appeler
 * après le commit : un échec d'envoi n'annule pas la validation. Un salarié sorti, qui ne peut plus se connecter, n'est
 * pas prévenu. Étiquette « ADP » : la contrainte de `public.alertes` n'a pas de module « PAIE » (comme les Entretiens).
 */
export async function alerterBulletinsDisponibles(periode: { annee: number; mois: number }, bulletins: BulletinDisponible[]) {
  const bilan = { envoyees: 0, echecs: 0 };
  const mois = libelleMois(periode);
  let destinataires: BulletinDisponible[];
  try {
    const { rows } = await db().query<{ id: number }>(
      `select c.id_collaborateur as id from public.collaborateurs c where c.id_collaborateur = any ($1::int[]) and ${PRESENT}`,
      [bulletins.map((b) => b.matricule)],
    );
    const presents = new Set(rows.map((r) => r.id));
    destinataires = bulletins.filter((b) => presents.has(b.matricule));
  } catch (e) {
    console.error("Alertes de bulletin non envoyées :", e instanceof Error ? e.message : "erreur inconnue");
    return { envoyees: 0, echecs: bulletins.length };
  }
  for (let i = 0; i < destinataires.length; i += PAR_LOT) {
    const envois = await Promise.allSettled(
      destinataires.slice(i, i + PAR_LOT).map((b) =>
        creerAlerte({
          destinataire: b.matricule,
          module: "ADP",
          niveau: "VERT",
          intitule: `Bulletin disponible (${mois})`,
          lien: `/paie/bulletins/${b.id}`,
          corps:
            `Votre bulletin de paie de ${mois} est disponible.\n\n` +
            "Vous pouvez le consulter et le télécharger dans le module Paie, onglet « Mes bulletins ».\n\n" +
            "Simulation pédagogique : document sans valeur légale.",
        }),
      ),
    );
    for (const e of envois) {
      if (e.status === "fulfilled") bilan.envoyees++;
      else {
        bilan.echecs++;
        console.error("Alerte de bulletin non envoyée :", e.reason instanceof Error ? e.reason.message : "erreur inconnue");
      }
    }
  }
  return bilan;
}
