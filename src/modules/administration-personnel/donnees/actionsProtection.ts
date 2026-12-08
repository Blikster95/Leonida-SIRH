"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { PROTECTION_SOCIALE } from "./chemins";
import { exigerAccesContrats } from "./contrats";
import { lirePeriodesProtection } from "./protection";
import {
  CONJOINT,
  erreursProtection,
  normaliserProtection,
  veille,
  type ResultatProtection,
  type ValeursProtection,
} from "./reglesProtection";

const texte = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const nul = (s: string) => s || null;

async function enregistrerAyants(client: PoolClient, idPeriode: number, ayants: string[]) {
  await client.query(`delete from public.adp_protection_ayants_droit where id_periode = $1`, [idPeriode]);
  for (const a of ayants) {
    await client.query(
      `insert into public.adp_protection_ayants_droit (id_periode, type, id_personne) values ($1, $2, $3)`,
      a === CONJOINT ? [idPeriode, "CONJOINT", null] : [idPeriode, "PERSONNE", Number(a.slice(1))],
    );
  }
}

/**
 * Enregistre l'état complet des deux couvertures (service RH et RH_ADMIN), en une transaction :
 * - même date d'effet que la période en cours : correction de cette période ;
 * - nouvelle date d'effet : la période en cours est close la veille et une nouvelle période groupée
 *   (mutuelle + prévoyance) est créée, même si une seule des deux couvertures change.
 */
export async function enregistrerProtection(idCollaborateur: number, brut: ValeursProtection): Promise<ResultatProtection> {
  const u = await exigerAccesContrats();
  if (!Number.isSafeInteger(idCollaborateur) || idCollaborateur <= 0 || typeof brut !== "object" || brut === null) {
    return { ok: false, erreur: "Données invalides." };
  }
  const id = idCollaborateur;
  const ayantsBruts = Array.isArray(brut.ayants_droit) ? brut.ayants_droit.slice(0, 30).map(texte) : [];
  const v = normaliserProtection({
    date_debut: texte(brut.date_debut),
    mutuelle: texte(brut.mutuelle),
    motif_dispense: texte(brut.motif_dispense),
    contrat_mutuelle: texte(brut.contrat_mutuelle),
    option_mutuelle: texte(brut.option_mutuelle),
    prevoyance: texte(brut.prevoyance),
    formule_prevoyance: texte(brut.formule_prevoyance),
    ayants_droit: ayantsBruts,
  });

  const client = await db().connect();
  let message: string;
  try {
    await client.query("begin");
    // Verrou sur le salarié : deux enregistrements simultanés ne peuvent pas créer deux périodes ouvertes.
    const { rows: s } = await client.query<{ date_embauche: string; conjoint: string | null }>(
      `select c.date_embauche::text,
              (select d.conjoint_nom from public.adp_dossiers_personnels d
                where d.id_collaborateur = c.id_collaborateur and d.situation_familiale in ('MARIE', 'PACSE')) as conjoint
         from public.collaborateurs c where c.id_collaborateur = $1 for update`,
      [id],
    );
    if (!s[0]) {
      await client.query("rollback");
      return { ok: false, erreur: "Salarié introuvable." };
    }
    const periodes = await lirePeriodesProtection(id, client);
    const enCours = periodes.at(-1) ?? null;
    const champs = erreursProtection(v, enCours?.date_debut ?? s[0].date_embauche);

    // Ayants droit : uniquement la famille connue du dossier personnel.
    const { rows: personnes } = await client.query<{ cle: string }>(
      `select 'P' || id as cle from public.adp_personnes_a_charge where id_collaborateur = $1`,
      [id],
    );
    const connus = new Set([...personnes.map((p) => p.cle), ...(s[0].conjoint ? [CONJOINT] : [])]);
    if (v.ayants_droit.some((a) => !connus.has(a))) champs.ayants_droit = "Un ayant droit n'existe plus dans le dossier personnel.";
    if (Object.keys(champs).length) {
      await client.query("rollback");
      return { ok: false, erreur: "Corrigez les champs signalés avant d'enregistrer.", champs };
    }

    const valeurs = [v.mutuelle, nul(v.motif_dispense), nul(v.contrat_mutuelle), nul(v.option_mutuelle), v.prevoyance, nul(v.formule_prevoyance), u.id];
    let idPeriode: number;
    if (enCours && enCours.date_debut === v.date_debut) {
      await client.query(
        `update public.adp_protection_periodes
            set mutuelle = $2, motif_dispense = $3, contrat_mutuelle = $4, option_mutuelle = $5,
                prevoyance = $6, formule_prevoyance = $7, id_auteur = $8, modifie_le = now()
          where id = $1`,
        [enCours.id, ...valeurs],
      );
      idPeriode = enCours.id;
      message = "Période d'adhésion en cours corrigée.";
    } else {
      if (enCours) {
        await client.query(
          `update public.adp_protection_periodes set date_fin = least(coalesce(date_fin, $2::date), $2::date), modifie_le = now() where id = $1`,
          [enCours.id, veille(v.date_debut)],
        );
      }
      const { rows } = await client.query<{ id: number }>(
        `insert into public.adp_protection_periodes
           (id_collaborateur, date_debut, mutuelle, motif_dispense, contrat_mutuelle, option_mutuelle, prevoyance, formule_prevoyance, id_auteur)
         values ($1, $2::date, $3, $4, $5, $6, $7, $8, $9) returning id::int`,
        [id, v.date_debut, ...valeurs],
      );
      idPeriode = rows[0].id;
      message = enCours
        ? `Nouvelle période d'adhésion créée à compter du ${v.date_debut.split("-").reverse().join("/")} ; la précédente est close la veille.`
        : "Période d'adhésion créée.";
    }
    await enregistrerAyants(client, idPeriode, v.ayants_droit);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    console.error("enregistrerProtection", e);
    return { ok: false, erreur: "Enregistrement impossible : erreur technique, réessayez." };
  } finally {
    client.release();
  }
  revalidatePath(`${PROTECTION_SOCIALE}/${id}`);
  revalidatePath("/administration", "layout");
  return { ok: true, message, periodes: await lirePeriodesProtection(id) };
}
