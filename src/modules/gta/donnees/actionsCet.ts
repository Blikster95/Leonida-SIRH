"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { exigerUtilisateur } from "@/core/auth/session";
import { aujourdhuiParis } from "./eligibilite";
import { lireCumulTransfertsCet, lireProfilEligibilite, lireSoldes } from "./lecture";
import { alerterTransfertCet } from "./notifications";
import { calculerTransfertCet, type DetailTransfertCet } from "./reglesCet";
import { debiterRepos, lireRepos, synchroniserRepos } from "./repos";
import { formaterNombre, type EtatAction } from "./types";

/*
 * Transfert automatique vers le CET (Lot 1, Espace Utilisateur) : le salarié connecté transfère, pour lui-même
 * uniquement, ses RTT / JDR restants et la 5e semaine de CP. Tout est recalculé ici, sous verrous, avec
 * `calculerTransfertCet` ; le formulaire ne transmet que le total affiché dans la modale de confirmation.
 */

const CHEMIN = "/gta";

/** Erreur métier : annule la transaction et s'affiche telle quelle. */
class Refus extends Error {}

async function enTransaction<T>(travail: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query("begin");
    const r = await travail(client);
    await client.query("commit");
    return r;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

const centiemes = (n: number) => Math.round(n * 100) / 100;

type Resultat = { detail: DetailTransfertCet; cumul: { annee: number; total: number; cp: number } };

/**
 * Transfère vers le CET, en une seule transaction :
 *   1. verrous : celui du salarié (le même que le trigger de `gta_transferts_cet`), puis celui des compteurs RTT / JDR
 *      pris par `synchroniserRepos`, la ligne du salarié et sa ligne CET (créée à 0 si absente) ;
 *   2. relecture du profil, des soldes, des tranches et du cumul annuel, puis recalcul : refus si le total diffère
 *      de celui affiché ;
 *   3. débit de `solde_cp` et `solde_rtt` (jamais en négatif), des tranches RTT / JDR (`debiterRepos`), crédit du CET
 *      (1 j = 1 j) et ligne d'historique (plafonds 10 j / an et 5 j de CP recontrôlés par le trigger).
 * La notification VERTE part après le commit : un échec d'envoi n'annule pas le transfert.
 */
export async function transfererVersCet(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerUtilisateur();
  const affiche = Number(String(f.get("total") ?? "").replace(",", ".").trim() || NaN);
  if (!Number.isFinite(affiche) || affiche <= 0) return { ok: false, erreur: "Transfert invalide : rechargez la page." };

  const aujourdhui = aujourdhuiParis();
  const annee = Number(aujourdhui.slice(0, 4));
  let r: Resultat;
  try {
    r = await enTransaction(async (c) => {
      await c.query("select pg_advisory_xact_lock(hashtext('gta_transferts_cet'), $1)", [u.id]);
      // Tranches RTT / JDR à jour (acquisitions, péremption) ; verrou global des compteurs jusqu'au commit.
      await synchroniserRepos(c, { ids: [u.id] });
      const salarie = await c.query("select 1 from public.collaborateurs where id_collaborateur = $1 for update", [u.id]);
      if (salarie.rowCount === 0) throw new Refus("Votre fiche salarié est introuvable.");
      await c.query("insert into public.gta_compteurs_cet (id_collaborateur) values ($1) on conflict (id_collaborateur) do nothing", [
        u.id,
      ]);
      await c.query("select 1 from public.gta_compteurs_cet where id_collaborateur = $1 for update", [u.id]);

      const [profil, soldes, repos, deja] = await Promise.all([
        lireProfilEligibilite(u.id, c),
        lireSoldes(u.id, c),
        lireRepos(u.id, c),
        lireCumulTransfertsCet(u.id, annee, c),
      ]);
      if (!profil || !soldes) throw new Refus("Votre fiche salarié est introuvable.");

      const t = calculerTransfertCet({
        profil,
        cp: soldes.cp,
        cpEnAttente: soldes.enAttente.cp,
        tranches: repos.tranches,
        reposEnAttente: soldes.enAttente.rtt,
        cet: soldes.cet,
        dejaTransfere: deja,
        aujourdhui,
      });
      if (t.etat === "MASQUE") throw new Refus("Le transfert vers le CET n'est pas ouvert à votre type de contrat.");
      if (t.etat === "DESACTIVE") throw new Refus(`Transfert indisponible : ${t.raison}.`);
      if (t.total !== centiemes(affiche))
        throw new Refus(
          `Vos soldes ont changé : ${formaterNombre(t.total)} j sont désormais transférables au lieu de ` +
            `${formaterNombre(affiche)} j. Vérifiez le nouveau calcul puis confirmez à nouveau.`,
        );

      const joursRepos = centiemes(t.rtt + t.jdr);
      const { rowCount } = await c.query(
        `update public.collaborateurs
            set solde_cp = solde_cp - $2, solde_rtt = solde_rtt - $3, updated_at = now()
          where id_collaborateur = $1 and solde_cp - $2 >= 0 and solde_rtt - $3 >= 0`,
        [u.id, t.cp, joursRepos],
      );
      if (rowCount === 0) throw new Refus("Solde insuffisant : rechargez la page puis recommencez.");
      // Débit des tranches RTT / JDR, la plus proche de sa péremption d'abord (même ordre que le calcul).
      if (joursRepos > 0) await debiterRepos(c, u.id, joursRepos);
      await c.query("update public.gta_compteurs_cet set solde_jours_cet = solde_jours_cet + $2 where id_collaborateur = $1", [
        u.id,
        t.total,
      ]);
      await c.query(
        `insert into public.gta_transferts_cet (id_collaborateur, annee, jours_rtt, jours_jdr, jours_cp, cet_avant, cet_apres)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [u.id, annee, t.rtt, t.jdr, t.cp, t.cetAvant, t.cetApres],
      );

      const { rtt, jdr, cp, total, cetAvant, cetApres } = t;
      return {
        detail: { rtt, jdr, cp, total, cetAvant, cetApres },
        cumul: { annee, total: centiemes(deja.total + total), cp: centiemes(deja.cp + cp) },
      };
    });
  } catch (e) {
    if (e instanceof Refus) return { ok: false, erreur: e.message };
    // Plafond annuel refusé par le trigger de la migration 0030 (message déjà rédigé pour le salarié).
    if (e instanceof Error && (e as { code?: string }).code === "23514" && e.message.startsWith("Plafond"))
      return { ok: false, erreur: e.message };
    throw e;
  }

  await alerterTransfertCet(u.id, r.detail, r.cumul);
  revalidatePath(CHEMIN);
  return { ok: true, message: `+${formaterNombre(r.detail.total)} j transférés vers votre CET.`, jeton: Date.now() };
}
