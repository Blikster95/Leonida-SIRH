"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import { PROTECTION_SOCIALE } from "./chemins";
import { exigerAccesContrats } from "./contrats";
import { lirePeriodesProtection } from "./protection";
import { lireReferentiels } from "./referentiels";
import {
  CONJOINT,
  chevauchement,
  clotureAuto,
  erreursProtection,
  normaliserProtection,
  veille,
  type ResultatProtection,
  type ValeursProtection,
} from "./reglesProtection";

const texte = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const nul = (s: string) => s || null;
const fr = (iso: string) => iso.split("-").reverse().join("/");
const entier = (v: unknown) => (Number.isSafeInteger(v) && (v as number) > 0 ? (v as number) : null);

async function enregistrerAyants(client: PoolClient, idPeriode: number, ayants: string[]) {
  await client.query(`delete from public.adp_protection_ayants_droit where id_periode = $1`, [idPeriode]);
  for (const a of ayants) {
    await client.query(
      `insert into public.adp_protection_ayants_droit (id_periode, type, id_personne) values ($1, $2, $3)`,
      a === CONJOINT ? [idPeriode, "CONJOINT", null] : [idPeriode, "PERSONNE", Number(a.slice(1))],
    );
  }
}

/** Verrou sur le salarié (deux enregistrements simultanés ne peuvent pas se chevaucher) et conjoint connu. */
async function verrouiller(client: PoolClient, id: number) {
  const { rows } = await client.query<{ conjoint: string | null }>(
    `select (select d.conjoint_nom from public.adp_dossiers_personnels d
              where d.id_collaborateur = c.id_collaborateur and d.situation_familiale in ('MARIE', 'PACSE')) as conjoint
       from public.collaborateurs c where c.id_collaborateur = $1 and ${salarieConserve("c")} for update`,
    [id],
  );
  return rows[0] ?? null;
}

async function terminer(id: number, message: string, selection: number | null): Promise<ResultatProtection> {
  revalidatePath(`${PROTECTION_SOCIALE}/${id}`);
  revalidatePath("/administration", "layout");
  return { ok: true, message, periodes: await lirePeriodesProtection(id), selection };
}

/**
 * Enregistre une période d'adhésion groupée (mutuelle + prévoyance), service RH et RH_ADMIN :
 * - `idPeriode` renseigné : mise à jour de cette période (dates comprises), sans créer de période ;
 * - `idPeriode` null (« Nouveau contrat ») : création ; la période précédente est close la veille de la date d'effet.
 * Aucune période ne peut en chevaucher une autre.
 */
export async function enregistrerProtection(idCollaborateur: number, idPeriode: number | null, brut: ValeursProtection): Promise<ResultatProtection> {
  const u = await exigerAccesContrats();
  const id = entier(idCollaborateur);
  if (!id || (idPeriode !== null && !entier(idPeriode)) || typeof brut !== "object" || brut === null) return { ok: false, erreur: "Données invalides." };
  const refs = await lireReferentiels();
  const v = normaliserProtection({
    date_debut: texte(brut.date_debut),
    date_fin: texte(brut.date_fin),
    mutuelle: texte(brut.mutuelle),
    motif_dispense: texte(brut.motif_dispense),
    contrat_mutuelle: texte(brut.contrat_mutuelle),
    option_mutuelle: texte(brut.option_mutuelle),
    prevoyance: texte(brut.prevoyance),
    formule_prevoyance: texte(brut.formule_prevoyance),
    ayants_droit: Array.isArray(brut.ayants_droit) ? brut.ayants_droit.slice(0, 30).map(texte) : [],
  }, refs);
  // Régimes et motifs : actifs dans le Paramétrage, ou inchangés sur la période modifiée.
  const actuelle =
    idPeriode === null
      ? null
      : ((
          await db().query<{ motif_dispense: string; contrat_mutuelle: string; formule_prevoyance: string }>(
            `select coalesce(motif_dispense, '') as motif_dispense, coalesce(contrat_mutuelle, '') as contrat_mutuelle,
                    coalesce(formule_prevoyance, '') as formule_prevoyance
               from public.adp_protection_periodes where id = $1 and id_collaborateur = $2`,
            [idPeriode, id],
          )
        ).rows[0] ?? null);
  const champs = erreursProtection(v, refs, actuelle);
  if (Object.keys(champs).length) return { ok: false, erreur: "Corrigez les champs signalés avant d'enregistrer.", champs };

  const client = await db().connect();
  let message: string;
  let selection: number;
  try {
    await client.query("begin");
    const s = await verrouiller(client, id);
    if (!s) {
      await client.query("rollback");
      return { ok: false, erreur: "Salarié introuvable." };
    }
    const periodes = await lirePeriodesProtection(id, client);
    if (idPeriode !== null && !periodes.some((p) => p.id === idPeriode)) {
      await client.query("rollback");
      return { ok: false, erreur: "Cette période n'existe plus : rechargez la page." };
    }

    // Ayants droit : uniquement la famille connue du dossier personnel.
    const { rows: personnes } = await client.query<{ cle: string }>(`select 'P' || id as cle from public.adp_personnes_a_charge where id_collaborateur = $1`, [id]);
    const connus = new Set([...personnes.map((p) => p.cle), ...(s.conjoint ? [CONJOINT] : [])]);
    if (v.ayants_droit.some((a) => !connus.has(a))) {
      await client.query("rollback");
      return { ok: false, erreur: "Corrigez les champs signalés avant d'enregistrer.", champs: { ayants_droit: "Un ayant droit n'existe plus dans le dossier personnel." } };
    }

    const cloture = idPeriode === null ? clotureAuto(periodes, v.date_debut) : null;
    const apres = periodes.map((p) => (p.id === cloture?.id ? { ...p, date_fin: cloture.date_fin } : p));
    const conflit = chevauchement(apres, v, idPeriode);
    if (conflit) {
      await client.query("rollback");
      return { ok: false, erreur: conflit, champs: { date_debut: conflit } };
    }

    const valeurs = [v.date_debut, nul(v.date_fin), v.mutuelle, nul(v.motif_dispense), nul(v.contrat_mutuelle), nul(v.option_mutuelle), v.prevoyance, nul(v.formule_prevoyance), u.id];
    if (idPeriode !== null) {
      await client.query(
        `update public.adp_protection_periodes
            set date_debut = $2::date, date_fin = $3::date, mutuelle = $4, motif_dispense = $5, contrat_mutuelle = $6,
                option_mutuelle = $7, prevoyance = $8, formule_prevoyance = $9, id_auteur = $10, modifie_le = now()
          where id = $1`,
        [idPeriode, ...valeurs],
      );
      selection = idPeriode;
      message = "Période d'adhésion enregistrée.";
    } else {
      if (cloture) {
        await client.query(`update public.adp_protection_periodes set date_fin = $2::date, modifie_le = now() where id = $1`, [cloture.id, cloture.date_fin]);
      }
      const { rows } = await client.query<{ id: number }>(
        `insert into public.adp_protection_periodes
           (id_collaborateur, date_debut, date_fin, mutuelle, motif_dispense, contrat_mutuelle, option_mutuelle, prevoyance, formule_prevoyance, id_auteur)
         values ($1, $2::date, $3::date, $4, $5, $6, $7, $8, $9, $10) returning id::int`,
        [id, ...valeurs],
      );
      selection = rows[0].id;
      message = cloture
        ? `Nouvelle période d'adhésion créée à compter du ${fr(v.date_debut)} ; la précédente se termine le ${fr(cloture.date_fin)}.`
        : "Nouvelle période d'adhésion créée.";
    }
    await enregistrerAyants(client, selection, v.ayants_droit);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    console.error("enregistrerProtection", e);
    return { ok: false, erreur: "Enregistrement impossible : erreur technique, réessayez." };
  } finally {
    client.release();
  }
  return terminer(id, message, selection);
}

/**
 * Supprime une période d'adhésion (et ses ayants droit). Si la période précédente avait été close la veille de
 * celle-ci (clôture automatique), elle est rouverte pour ne pas laisser de trou de couverture.
 */
export async function supprimerProtection(idCollaborateur: number, idPeriode: number): Promise<ResultatProtection> {
  await exigerAccesContrats();
  const id = entier(idCollaborateur);
  if (!id || !entier(idPeriode)) return { ok: false, erreur: "Données invalides." };
  const client = await db().connect();
  let message = "Période d'adhésion supprimée.";
  let selection: number | null = null;
  try {
    await client.query("begin");
    if (!(await verrouiller(client, id))) {
      await client.query("rollback");
      return { ok: false, erreur: "Salarié introuvable." };
    }
    const periodes = await lirePeriodesProtection(id, client);
    const i = periodes.findIndex((p) => p.id === idPeriode);
    if (i < 0) {
      await client.query("rollback");
      return { ok: false, erreur: "Cette période n'existe plus : rechargez la page." };
    }
    const supprimee = periodes[i];
    const precedente = periodes[i - 1];
    await client.query(`delete from public.adp_protection_periodes where id = $1`, [idPeriode]);
    if (precedente && precedente.date_fin === veille(supprimee.date_debut)) {
      // Rouverte jusqu'à la fin de la période supprimée (ou sans date de fin si c'était la dernière).
      await client.query(`update public.adp_protection_periodes set date_fin = $2::date, modifie_le = now() where id = $1`, [precedente.id, nul(supprimee.date_fin)]);
      message += ` La période du ${fr(precedente.date_debut)} est prolongée ${supprimee.date_fin ? `jusqu'au ${fr(supprimee.date_fin)}` : "sans date de fin"}.`;
    }
    selection = precedente?.id ?? periodes[i + 1]?.id ?? null;
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    console.error("supprimerProtection", e);
    return { ok: false, erreur: "Suppression impossible : erreur technique, réessayez." };
  } finally {
    client.release();
  }
  return terminer(id, message, selection);
}
