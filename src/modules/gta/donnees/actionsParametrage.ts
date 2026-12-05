"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { exigerUtilisateur } from "@/core/auth/session";
import { estWeekEnd, formaterDate, joursFeries, numeroJour } from "./calendrier";
import { formaterNombre, type EtatAction } from "./types";
import { ANNEES, BORNES, CODE_CYCLE, COMPENSATIONS, LIBELLES_COMPENSATION, type Compensation } from "./typesParametrage";

/*
 * Actions de l'Espace Paramétrage. Phase de build (CLAUDE.md) : tout salarié connecté peut les utiliser ;
 * la restriction aux RH viendra avec les permissions par rôle.
 */

const CHEMIN = "/gta";

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();
const nombre = (f: FormData, cle: string) => Number(texte(f, cle).replace(",", ".") || NaN);
const lireId = (f: FormData) => {
  const n = Number(f.get("id"));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};
/** Violation d'unicité PostgreSQL (code ou date déjà enregistrés). */
const estDoublon = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: string }).code === "23505";
const ok = (message: string): EtatAction => ({ ok: true, message, jeton: Date.now() });
const refus = (erreur: string): EtatAction => ({ ok: false, erreur });

function controlerLibelle(libelle: string, quoi: string): string | null {
  const { min, max } = BORNES.libelle;
  return libelle.length < min || libelle.length > max ? `${quoi} doit compter entre ${min} et ${max} caractères.` : null;
}

/* ---------- Cycles de travail ---------- */

/** Crée un cycle (sans `id`) ou modifie le cycle `id`. Le code n'est saisi qu'à la création. */
export async function enregistrerCycle(_p: EtatAction, f: FormData): Promise<EtatAction> {
  await exigerUtilisateur();
  const id = lireId(f);
  const libelle = texte(f, "libelle");
  const forfait = f.get("forfaitJours") === "on";
  const heures = forfait ? 0 : nombre(f, "heuresHebdo");
  const rtt = nombre(f, "rttAnnuels");
  const actif = id === null || f.get("actif") === "on";

  const erreurLibelle = controlerLibelle(libelle, "Le libellé");
  if (erreurLibelle) return refus(erreurLibelle);
  const h = BORNES.heuresHebdo;
  if (!forfait && (!Number.isFinite(heures) || heures < h.min || heures > h.max || Math.round(heures * 100) !== heures * 100))
    return refus(`Les heures hebdomadaires doivent être comprises entre ${h.min} et ${h.max} (deux décimales au plus).`);
  const r = BORNES.rttAnnuels;
  if (!Number.isFinite(rtt) || rtt < r.min || rtt > r.max || Math.round(rtt * 10) !== rtt * 10)
    return refus(`Les RTT annuels doivent être compris entre ${r.min} et ${r.max} (une décimale au plus).`);

  try {
    if (id === null) {
      const code = texte(f, "code").toUpperCase();
      if (!CODE_CYCLE.test(code)) return refus("Le code compte 2 à 30 caractères : majuscules, chiffres ou « _ » (ex. 37H30).");
      await db().query(
        `insert into public.gta_cycles_travail (code, libelle, heures_hebdo, rtt_annuels, est_forfait_jours, actif)
         values ($1, $2, $3, $4, $5, true)`,
        [code, libelle, heures, rtt, forfait],
      );
    } else {
      const { rowCount } = await db().query(
        `update public.gta_cycles_travail
            set libelle = $2, heures_hebdo = $3, rtt_annuels = $4, est_forfait_jours = $5, actif = $6
          where id = $1`,
        [id, libelle, heures, rtt, forfait, actif],
      );
      if (rowCount === 0) return refus("Ce cycle n'existe plus.");
    }
  } catch (e) {
    if (estDoublon(e)) return refus("Ce code est déjà utilisé par un autre cycle.");
    throw e;
  }

  revalidatePath(CHEMIN);
  return ok(id === null ? `Cycle « ${libelle} » ajouté.` : `Cycle « ${libelle} » enregistré.`);
}

/* ---------- Majoration des heures supplémentaires ---------- */

/** Crée une tranche (sans `id`) ou modifie la tranche `id`. */
export async function enregistrerMajoration(_p: EtatAction, f: FormData): Promise<EtatAction> {
  await exigerUtilisateur();
  const id = lireId(f);
  const tranche = texte(f, "tranche");
  const taux = nombre(f, "taux");
  const compensation = texte(f, "compensation") as Compensation;

  const erreurTranche = controlerLibelle(tranche, "L'intitulé de la tranche");
  if (erreurTranche) return refus(erreurTranche);
  const t = BORNES.taux;
  if (!Number.isFinite(taux) || taux < t.min || taux > t.max || Math.round(taux * 100) !== taux * 100)
    return refus(`Le taux doit être compris entre ${t.min} et ${t.max} % (deux décimales au plus).`);
  if (!COMPENSATIONS.includes(compensation)) return refus("Mode de compensation inconnu.");

  if (id === null) {
    await db().query(
      "insert into public.gta_regles_majoration (tranche, taux_majoration, compensation) values ($1, $2, $3)",
      [tranche, taux, compensation],
    );
  } else {
    const { rowCount } = await db().query(
      "update public.gta_regles_majoration set tranche = $2, taux_majoration = $3, compensation = $4 where id = $1",
      [id, tranche, taux, compensation],
    );
    if (rowCount === 0) return refus("Cette tranche n'existe plus.");
  }

  revalidatePath(CHEMIN);
  return ok(`Tranche « ${tranche} » : +${formaterNombre(taux)} %, ${LIBELLES_COMPENSATION[compensation].toLowerCase()}.`);
}

export async function supprimerMajoration(f: FormData): Promise<void> {
  await exigerUtilisateur();
  const id = lireId(f);
  if (id === null) return;
  await db().query("delete from public.gta_regles_majoration where id = $1", [id]);
  revalidatePath(CHEMIN);
}

/* ---------- Jours fériés, ponts et fermetures ---------- */

/** Ajoute un jour non travaillé : pont / fermeture employeur, ou jour férié supplémentaire (ex. férié local). */
export async function ajouterJourFerie(_p: EtatAction, f: FormData): Promise<EtatAction> {
  await exigerUtilisateur();
  const date = texte(f, "date");
  const libelle = texte(f, "libelle");
  const pont = texte(f, "nature") !== "FERIE";

  const n = numeroJour(date);
  if (n === null) return refus("Indiquez une date valide.");
  const annee = Number(date.slice(0, 4));
  if (!(ANNEES as readonly number[]).includes(annee)) return refus(`La date doit tomber en ${ANNEES.join(" ou ")}.`);
  if (estWeekEnd(n)) return refus("Ce jour tombe un week-end : il n'est déjà pas travaillé.");
  const legal = joursFeries(annee).get(n);
  if (legal) return refus(`Le ${formaterDate(date)} est déjà un jour férié légal (${legal}).`);
  const erreurLibelle = controlerLibelle(libelle, "Le libellé");
  if (erreurLibelle) return refus(erreurLibelle);

  try {
    await db().query("insert into public.gta_jours_feries (date_ferie, libelle, est_fictif_ou_pont) values ($1, $2, $3)", [
      date,
      libelle,
      pont,
    ]);
  } catch (e) {
    if (estDoublon(e)) return refus(`Le ${formaterDate(date)} est déjà enregistré.`);
    throw e;
  }

  revalidatePath(CHEMIN);
  return ok(`${formaterDate(date)} ajouté : ${libelle}.`);
}

/** Supprime un jour ajouté. Les fériés légaux, imposés par la loi, ne se suppriment pas. */
export async function supprimerJourFerie(f: FormData): Promise<void> {
  await exigerUtilisateur();
  const id = lireId(f);
  if (id === null) return;
  const { rows } = await db().query<{ date: string }>("select date_ferie::text as date from public.gta_jours_feries where id = $1", [id]);
  const n = rows[0] ? numeroJour(rows[0].date) : null;
  if (n === null || joursFeries(Number(rows[0].date.slice(0, 4))).has(n)) return;
  await db().query("delete from public.gta_jours_feries where id = $1", [id]);
  revalidatePath(CHEMIN);
}
