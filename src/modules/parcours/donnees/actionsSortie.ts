"use server";

import { revalidatePath } from "next/cache";
import { journaliserAction } from "@/core/auth/session";
import { enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { retirerCertificatsAVenir } from "@/workflows/certificat-travail";
import { annulerFinContrat, RefusSortie, retirerPreavis } from "@/workflows/sortie";
import { certifierSalarie } from "./certificats";
import { exigerParcours } from "./embauches";
import { enregistrerSortieDans } from "./enregistrement";
import { estMotifSortie } from "./reglesSortie";
import { sortiesMigrees } from "./sorties";

export type ResultatSortie = { ok: true; message: string; fin?: string; salarie?: number } | { ok: false; erreur: string };

const refus = (erreur: string): ResultatSortie => ({ ok: false, erreur });
const NON_MIGRE = "La base de données n'est pas encore à jour : cette action n'est pas disponible.";
const fr = (iso: string) => iso.split("-").reverse().join("/");

/**
 * Un refus annule la transaction et devient un message ; toute autre erreur remonte, sans rien avoir enregistré. Une fois la sortie enregistrée ou
 * annulée, son certificat de travail suit (`certifierSalarie`), sans jamais la remettre en cause.
 */
async function tenter(travail: () => Promise<ResultatSortie>): Promise<ResultatSortie> {
  let r: ResultatSortie;
  try {
    r = await travail();
  } catch (e) {
    if (e instanceof RefusSortie) return refus(e.message);
    // Deux envois simultanés pour le même contrat : le second trouve la sortie du premier.
    if ((e as { constraint?: string }).constraint === "parcours_sorties_en_cours_uidx") return refus("Une sortie est déjà en cours pour ce salarié. Rechargez la page.");
    throw e;
  }
  // Effectifs, accès, contrats et plannings de tous les modules changent.
  if (!r.ok) return r;
  const { salarie, ...reponse } = r;
  if (salarie) reponse.message += await certifierSalarie(salarie);
  revalidatePath("/", "layout");
  return reponse;
}

/** « Effectuer une fin de contrat » : tout est écrit par `enregistrerSortieDans`, dans une seule transaction. */
export async function enregistrerSortie(saisie: { salarie: number; motif: string; fin: string }): Promise<ResultatSortie> {
  const u = await exigerParcours();
  const id = idPositif(saisie?.salarie);
  const motif = saisie?.motif;
  const fin = String(saisie?.fin ?? "");
  if (id === null) return refus("Choisissez un salarié.");
  if (!estMotifSortie(motif)) return refus("Choisissez un motif de sortie.");
  if (!(await sortiesMigrees())) return refus(NON_MIGRE);
  return tenter(() =>
    enTransaction(async (c) => {
      const { nom, jour, preavis } = await enregistrerSortieDans(c, u.id, { salarie: id, motif, fin });
      return {
        ok: true,
        fin,
        salarie: id,
        message: `Sortie de ${nom} enregistrée au ${fr(fin)}.${!preavis ? "" : ` « Préavis en cours » est posé dans la GTA du ${fr(jour)} au ${fr(fin)}.`}`,
      };
    }),
  );
}

/** « Annuler la sortie », tant que la date de fin n'est pas dépassée : ancienne date rétablie (ou aucune), préavis supprimé, trace. */
export async function annulerSortie(sortie: number): Promise<ResultatSortie> {
  const u = await exigerParcours();
  const id = idPositif(sortie);
  if (id === null) return refus("Sortie introuvable.");
  if (!(await sortiesMigrees())) return refus(NON_MIGRE);
  return tenter(() =>
    enTransaction(async (c) => {
      const { rows } = await c.query<{ salarie: number; periode: number | null; statut: string; ancienne: string | null; saisie: string; preavis: number | null }>(
        `select id_collaborateur as salarie, id_periode::int as periode, statut, ancienne_date_fin::text as ancienne, date_fin_saisie::text as saisie, id_preavis as preavis
           from public.parcours_sorties where id = $1 for update`,
        [id],
      );
      const s = rows[0];
      if (!s) throw new RefusSortie("Sortie introuvable.");
      if (s.statut !== "EN_COURS") throw new RefusSortie("Cette sortie a déjà été annulée.");
      const { fin } = await annulerFinContrat(c, s.salarie, s.periode, s.ancienne);
      if (s.preavis !== null) await retirerPreavis(c, s.preavis, s.salarie);
      await retirerCertificatsAVenir(c, s.salarie);
      await c.query("update public.parcours_sorties set statut = 'ANNULEE', annulee_par = $2, annulee_le = now(), id_preavis = null where id = $1", [id, u.id]);
      await journaliserAction(
        { action: "EMPLOYEE_EXIT_CANCELLED", ressource: { type: "salarie", id: s.salarie }, metadata: { sortie: id, date_fin: s.saisie, date_fin_retablie: fin } },
        c,
      );
      // Terme d'origine rétabli et proche : un certificat à cette date remplace celui de la sortie.
      return { ok: true, salarie: fin ? s.salarie : undefined, message: fin ? `Sortie annulée : le contrat se termine de nouveau le ${fr(fin)}.` : "Sortie annulée : le contrat n'a plus de date de fin." };
    }),
  );
}
