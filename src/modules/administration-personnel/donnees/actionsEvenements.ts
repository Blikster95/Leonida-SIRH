"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { EVENEMENTS } from "./chemins";
import { exigerAccesContrats } from "./contrats";
import { lireEvenements } from "./evenements";
import {
  MESSAGE_CHEVAUCHEMENT,
  appliquer,
  chevauchements,
  erreurDates,
  joursOuvres,
  libelleEvenement,
  type Correction,
  type ResultatEvenements,
} from "./reglesEvenements";

const entier = (v: unknown) => (Number.isSafeInteger(v) && (v as number) > 0 ? (v as number) : null);

/**
 * Enregistre les corrections RH (dates modifiées, événements supprimés) en une transaction :
 * contrôle bloquant de chevauchement entre événements actifs, trace dans adp_evenements_suivi,
 * puis synchronisation de la demande GTA (dates et jours ouvrés, ou statut ANNULEE) et du solde de CP.
 */
export async function enregistrerEvenements(idCollaborateur: number, corrections: Correction[]): Promise<ResultatEvenements> {
  const u = await exigerAccesContrats();
  const id = entier(idCollaborateur);
  if (!id || !Array.isArray(corrections) || corrections.length === 0 || corrections.length > 500) {
    return { ok: false, erreur: "Aucune modification à enregistrer." };
  }

  const client = await db().connect();
  try {
    await client.query("begin");
    const evenements = await lireEvenements(id, client, true);
    const parId = new Map(evenements.map((e) => [e.id, e]));
    const vues = new Set<number>();
    for (const c of corrections) {
      const e = parId.get(entier(c?.id) ?? 0);
      if (!e || vues.has(e.id)) return annuler(client, "Un événement a changé entre-temps : rechargez la page.");
      vues.add(e.id);
      if (e.supprime) return annuler(client, `${libelleEvenement(e.type)} : cet événement est déjà supprimé.`);
      const erreur = erreurDates(c.date_debut, c.date_fin);
      if (erreur) return annuler(client, `${libelleEvenement(e.type)} : ${erreur}`);
    }

    const parCorrection = new Map(corrections.map((c) => [c.id, c]));
    const apres = evenements.map((e) => appliquer(e, parCorrection.get(e.id)));
    const conflits = chevauchements(apres);
    if (conflits.length) return annuler(client, `${MESSAGE_CHEVAUCHEMENT}\n${conflits.join("\n")}`);

    const { rows: fermes } = await client.query<{ d: string }>(`select date_ferie::text as d from public.gta_jours_feries`);
    const fermetures = new Set(fermes.map((r) => r.d));

    let modifies = 0;
    let supprimes = 0;
    for (const c of corrections) {
      const avant = parId.get(c.id)!;
      const nouveau = appliquer(avant, { ...c, supprime: c.supprime === true });
      const datesChangees = nouveau.date_debut !== avant.date_debut || nouveau.date_fin !== avant.date_fin;
      if (!nouveau.supprime && !datesChangees) continue;

      await client.query(
        `insert into public.adp_evenements_suivi as s
                (id_demande, id_collaborateur, date_debut_origine, date_fin_origine, modifie, supprime, id_auteur)
         values ($1, $2, $3::date, $4::date, ($5::date <> $3::date or $6::date <> $4::date), $7, $8)
         on conflict (id_demande) do update
            set modifie = s.modifie or s.date_debut_origine <> $5::date or s.date_fin_origine <> $6::date,
                supprime = s.supprime or $7, id_auteur = $8, modifie_le = now()`,
        [avant.id, id, avant.date_debut, avant.date_fin, nouveau.date_debut, nouveau.date_fin, nouveau.supprime, u.id],
      );

      const nbAvant = avant.nb_jours;
      let nbApres = 0;
      if (nouveau.supprime) {
        await client.query(`update public.gta_demandes set statut = 'ANNULEE' where id = $1`, [avant.id]);
        supprimes++;
      } else {
        nbApres = joursOuvres(nouveau, fermetures);
        await client.query(
          `update public.gta_demandes
              set date_debut = $2::date, demi_journee_debut = $3, date_fin = $4::date, demi_journee_fin = $5, nb_jours_ouvres = $6
            where id = $1`,
          [avant.id, nouveau.date_debut, nouveau.demi_journee_debut, nouveau.date_fin, nouveau.demi_journee_fin, nbApres],
        );
        modifies++;
      }
      // Congés payés : le solde débité à la validation GTA est réajusté de l'écart de jours ouvrés.
      if (avant.type === "CP" && nbAvant !== nbApres) {
        await client.query(
          `update public.collaborateurs set solde_cp = solde_cp + $1::numeric, updated_at = now() where id_collaborateur = $2`,
          [nbAvant - nbApres, id],
        );
      }
    }

    await client.query("commit");
    revalidatePath(`${EVENEMENTS}/${id}`);
    revalidatePath("/gta", "layout");
    const parts = [
      modifies ? `${modifies} événement${modifies > 1 ? "s" : ""} modifié${modifies > 1 ? "s" : ""}` : "",
      supprimes ? `${supprimes} événement${supprimes > 1 ? "s" : ""} supprimé${supprimes > 1 ? "s" : ""}` : "",
    ].filter(Boolean);
    return {
      ok: true,
      message: parts.length
        ? `Enregistré : ${parts.join(", ")}. La GTA et le planning du salarié sont à jour.`
        : "Aucune modification à enregistrer.",
    };
  } catch (e) {
    await client.query("rollback").catch(() => {});
    console.error("enregistrerEvenements", e);
    return { ok: false, erreur: "Enregistrement impossible : erreur technique, réessayez." };
  } finally {
    client.release();
  }
}

async function annuler(client: { query: (q: string) => Promise<unknown> }, erreur: string): Promise<ResultatEvenements> {
  await client.query("rollback");
  return { ok: false, erreur };
}
