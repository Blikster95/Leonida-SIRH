"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { exigerParametrage } from "./droits";
import { estWeekEnd, formaterDate, joursFeries, numeroJour } from "./calendrier";
import { formaterNombre, type EtatAction } from "./types";
import { ANNEES, BORNES, COMPENSATIONS, LIBELLES_COMPENSATION, type Compensation } from "./typesParametrage";
import { idPositif } from "@/core/outils";

/*
 * Actions de l'Espace Paramétrage, réservées aux RH / Admin : `exigerParametrage()` renvoie tout autre
 * profil vers `/gta` avant la moindre lecture du formulaire.
 */

const CHEMIN = "/gta";

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();
const nombre = (f: FormData, cle: string) => Number(texte(f, cle).replace(",", ".") || NaN);
/** Violation d'unicité PostgreSQL (code ou date déjà enregistrés). */
const estDoublon = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: string }).code === "23505";
const ok = (message: string): EtatAction => ({ ok: true, message, jeton: Date.now() });
const refus = (erreur: string): EtatAction => ({ ok: false, erreur });

function controlerLibelle(libelle: string, quoi: string): string | null {
  const { min, max } = BORNES.libelle;
  return libelle.length < min || libelle.length > max ? `${quoi} doit compter entre ${min} et ${max} caractères.` : null;
}

/* Les cycles de travail se gèrent désormais dans le module Paramétrage (`/parametrage?onglet=cycles`). */

/* ---------- Majoration des heures supplémentaires ---------- */

/** Crée une tranche (sans `id`) ou modifie la tranche `id`. */
export async function enregistrerMajoration(_p: EtatAction, f: FormData): Promise<EtatAction> {
  await exigerParametrage();
  const id = idPositif(f.get("id"));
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
  await exigerParametrage();
  const id = idPositif(f.get("id"));
  if (id === null) return;
  await db().query("delete from public.gta_regles_majoration where id = $1", [id]);
  revalidatePath(CHEMIN);
}

/* ---------- Jours fériés, ponts et fermetures ---------- */

/** Ajoute un jour non travaillé : pont / fermeture employeur, ou jour férié supplémentaire (ex. férié local). */
export async function ajouterJourFerie(_p: EtatAction, f: FormData): Promise<EtatAction> {
  await exigerParametrage();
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
  await exigerParametrage();
  const id = idPositif(f.get("id"));
  if (id === null) return;
  const { rows } = await db().query<{ date: string }>("select date_ferie::text as date from public.gta_jours_feries where id = $1", [id]);
  const n = rows[0] ? numeroJour(rows[0].date) : null;
  if (n === null || joursFeries(Number(rows[0].date.slice(0, 4))).has(n)) return;
  await db().query("delete from public.gta_jours_feries where id = $1", [id]);
  revalidatePath(CHEMIN);
}
