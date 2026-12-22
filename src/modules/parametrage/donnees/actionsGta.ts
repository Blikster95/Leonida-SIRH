"use server";

import { revalidatePath } from "next/cache";
import { enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { estWeekEnd, formaterDate, joursFeries, numeroJour } from "./calendrier";
import { exigerRhAdmin } from "./droits";
import { journaliser } from "./historique";
import { formaterNombre, type EtatAction } from "./types";
import { ANNEES, BORNES_GTA, COMPENSATIONS, LIBELLES_COMPENSATION, type Compensation } from "./typesGta";

/*
 * Actions de Paramétrage > GTA (majorations, jours fériés et ponts), réservées aux RH / Admin :
 * `exigerRhAdmin()` renvoie tout autre profil vers l'accueil avant la moindre lecture du formulaire. Chaque
 * modification est inscrite dans le journal, dans la même transaction. Les cycles : voir `enregistrerCycle`.
 */

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();
const nombre = (f: FormData, cle: string) => Number(texte(f, cle).replace(",", ".") || NaN);
/** Violation d'unicité PostgreSQL (date déjà enregistrée). */
const estDoublon = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: string }).code === "23505";
const ok = (message: string): EtatAction => ({ ok: true, message, jeton: Date.now() });
const refus = (erreur: string): EtatAction => ({ ok: false, erreur });

/** Ces réglages alimentent aussi les compteurs et les contrôles de la GTA. */
function rafraichir() {
  revalidatePath("/parametrage");
  revalidatePath("/gta");
}

function controlerLibelle(libelle: string, quoi: string): string | null {
  const { min, max } = BORNES_GTA.libelle;
  return libelle.length < min || libelle.length > max ? `${quoi} doit compter entre ${min} et ${max} caractères.` : null;
}

/* ---------- Majoration des heures supplémentaires ---------- */

const decrireTranche = (taux: number, c: Compensation) => `+${formaterNombre(taux)} %, ${LIBELLES_COMPENSATION[c].toLowerCase()}`;

/** Crée une tranche (sans `id`) ou modifie la tranche `id`. */
export async function enregistrerMajoration(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerRhAdmin();
  const id = idPositif(f.get("id"));
  const tranche = texte(f, "tranche");
  const taux = nombre(f, "taux");
  const compensation = texte(f, "compensation") as Compensation;

  const erreurTranche = controlerLibelle(tranche, "L'intitulé de la tranche");
  if (erreurTranche) return refus(erreurTranche);
  const t = BORNES_GTA.taux;
  if (!Number.isFinite(taux) || taux < t.min || taux > t.max || Math.round(taux * 100) !== taux * 100)
    return refus(`Le taux doit être compris entre ${t.min} et ${t.max} % (deux décimales au plus).`);
  if (!COMPENSATIONS.includes(compensation)) return refus("Mode de compensation inconnu.");

  const detail = decrireTranche(taux, compensation);
  const trouvee = await enTransaction(async (c) => {
    if (id === null) {
      await c.query("insert into public.gta_regles_majoration (tranche, taux_majoration, compensation) values ($1, $2, $3)", [tranche, taux, compensation]);
      await journaliser(u, "Majorations heures sup", "AJOUT", `a ajouté la tranche de majoration "${tranche}" (${detail})`, c);
      return true;
    }
    const { rows } = await c.query<{ tranche: string; taux: number; compensation: Compensation }>(
      "select tranche, taux_majoration::float8 as taux, compensation from public.gta_regles_majoration where id = $1 for update",
      [id],
    );
    const avant = rows[0];
    if (!avant) return false;
    await c.query("update public.gta_regles_majoration set tranche = $2, taux_majoration = $3, compensation = $4 where id = $1", [id, tranche, taux, compensation]);
    const renommee = avant.tranche === tranche ? "" : ` en "${tranche}"`;
    await journaliser(
      u,
      "Majorations heures sup",
      "MODIFICATION",
      `a modifié la tranche de majoration "${avant.tranche}"${renommee} (${decrireTranche(avant.taux, avant.compensation)} → ${detail})`,
      c,
    );
    return true;
  });
  if (!trouvee) return refus("Cette tranche n'existe plus.");

  rafraichir();
  return ok(`Tranche « ${tranche} » : ${detail}.`);
}

export async function supprimerMajoration(f: FormData): Promise<void> {
  const u = await exigerRhAdmin();
  const id = idPositif(f.get("id"));
  if (id === null) return;
  await enTransaction(async (c) => {
    const { rows } = await c.query<{ tranche: string }>("delete from public.gta_regles_majoration where id = $1 returning tranche", [id]);
    if (rows[0]) await journaliser(u, "Majorations heures sup", "SUPPRESSION", `a supprimé la tranche de majoration "${rows[0].tranche}"`, c);
  });
  rafraichir();
}

/* ---------- Jours fériés, ponts et fermetures ---------- */

/** Ajoute un jour non travaillé : pont / fermeture employeur, ou jour férié supplémentaire (ex. férié local). */
export async function ajouterJourFerie(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerRhAdmin();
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
    await enTransaction(async (c) => {
      await c.query("insert into public.gta_jours_feries (date_ferie, libelle, est_fictif_ou_pont) values ($1, $2, $3)", [date, libelle, pont]);
      await journaliser(u, "Jours fériés & ponts", "AJOUT", `a ajouté ${pont ? "le pont ou la fermeture" : "le jour férié"} "${libelle}" du ${formaterDate(date)}`, c);
    });
  } catch (e) {
    if (estDoublon(e)) return refus(`Le ${formaterDate(date)} est déjà enregistré.`);
    throw e;
  }

  rafraichir();
  return ok(`${formaterDate(date)} ajouté : ${libelle}.`);
}

/** Supprime un jour ajouté. Les fériés légaux, imposés par la loi, ne se suppriment pas. */
export async function supprimerJourFerie(f: FormData): Promise<void> {
  const u = await exigerRhAdmin();
  const id = idPositif(f.get("id"));
  if (id === null) return;
  await enTransaction(async (c) => {
    const { rows } = await c.query<{ date: string; libelle: string }>(
      "select date_ferie::text as date, libelle from public.gta_jours_feries where id = $1 for update",
      [id],
    );
    const jour = rows[0];
    const n = jour ? numeroJour(jour.date) : null;
    if (n === null || joursFeries(Number(jour.date.slice(0, 4))).has(n)) return;
    await c.query("delete from public.gta_jours_feries where id = $1", [id]);
    await journaliser(u, "Jours fériés & ponts", "SUPPRESSION", `a supprimé "${jour.libelle}" du ${formaterDate(jour.date)}`, c);
  });
  rafraichir();
}
