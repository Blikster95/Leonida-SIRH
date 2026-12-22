"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { exigerRhAdmin } from "./droits";
import { journaliser } from "./historique";
import type { EtatAction } from "./types";
import { cleComparaison, codeDepuis } from "./typesAdp";
import { BORNES_ENTRETIENS, NOTES, type Libelles, type ParametresEntretiens } from "./typesEntretiens";

/*
 * Actions de Paramétrage > Entretiens & Performance (migration 0043), réservées aux RH / Admin : `exigerRhAdmin()`
 * renvoie tout autre profil vers l'accueil avant la moindre lecture du formulaire. Chaque modification est inscrite
 * dans le journal, dans la même transaction. Une compétence se désactive, elle ne se supprime jamais.
 */

const SECTION = "Entretiens & Performance";
const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim().replace(/\s+/g, " ");
const ok = (message: string): EtatAction => ({ ok: true, message, jeton: Date.now() });
const refus = (erreur: string): EtatAction => ({ ok: false, erreur });
const horsBornes = (s: string, b: { min: number; max: number }) => s.length < b.min || s.length > b.max;

function rafraichir() {
  revalidatePath("/parametrage");
  revalidatePath("/entretiens");
}

/* ---------- Référentiel de compétences ---------- */

/** Ajoute une compétence (sans `id`, code tiré du libellé) ou modifie le libellé et la famille de la compétence `id`. */
export async function enregistrerCompetence(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerRhAdmin();
  const id = idPositif(f.get("id"));
  const libelle = texte(f, "libelle");
  const famille = texte(f, "famille");
  const b = BORNES_ENTRETIENS;
  if (horsBornes(libelle, b.competence)) return refus(`Le libellé compte ${b.competence.min} à ${b.competence.max} caractères.`);
  if (horsBornes(famille, b.famille)) return refus(`La famille compte ${b.famille.min} à ${b.famille.max} caractères.`);

  const r = await enTransaction<EtatAction>(async (c) => {
    // Une écriture à la fois : le contrôle des doublons reste juste si deux RH enregistrent en même temps.
    await c.query("lock table public.entretiens_competences_ref in share row exclusive mode");
    const { rows } = await c.query<{ id: number; code: string; libelle: string; famille: string }>(
      "select id, code, libelle, famille from public.entretiens_competences_ref",
    );
    const doublon = rows.find((x) => x.id !== id && cleComparaison(x.libelle) === cleComparaison(libelle));
    if (doublon) return refus(`Ce libellé est déjà utilisé : « ${doublon.libelle} » existe déjà.`);

    if (id === null) {
      const base = codeDepuis(libelle, 36);
      const codes = new Set(rows.map((x) => x.code));
      let code = base;
      for (let n = 2; codes.has(code); n++) code = `${base}_${n}`;
      await c.query("insert into public.entretiens_competences_ref (code, libelle, famille) values ($1, $2, $3)", [code, libelle, famille]);
      await journaliser(u, SECTION, "AJOUT", `a ajouté la compétence "${libelle}" (code : ${code}, famille : ${famille})`, c);
      return ok(`Compétence « ${libelle} » ajoutée.`);
    }
    const avant = rows.find((x) => x.id === id);
    if (!avant) return refus("Cette compétence n'existe plus : rechargez la page.");
    if (avant.libelle === libelle && avant.famille === famille) return ok("Aucune modification à enregistrer.");
    await c.query("update public.entretiens_competences_ref set libelle = $2, famille = $3 where id = $1", [id, libelle, famille]);
    const renommee = avant.libelle === libelle ? "" : ` en "${libelle}"`;
    const deplacee = avant.famille === famille ? "" : ` (famille : ${avant.famille} → ${famille})`;
    await journaliser(u, SECTION, "MODIFICATION", `a modifié la compétence "${avant.libelle}"${renommee}${deplacee}`, c);
    return ok(`Compétence « ${libelle} » enregistrée.`);
  });
  if (r?.ok) rafraichir();
  return r;
}

/** Active ou désactive une compétence : les entretiens qui la portent la conservent. */
export async function basculerCompetence(idCompetence: number, actif: boolean): Promise<EtatAction> {
  const u = await exigerRhAdmin();
  const id = idPositif(idCompetence);
  if (id === null || typeof actif !== "boolean") return refus("Demande invalide.");
  const r = await enTransaction<EtatAction>(async (c) => {
    const { rows } = await c.query<{ libelle: string }>(
      "update public.entretiens_competences_ref set actif = $2 where id = $1 and actif <> $2 returning libelle",
      [id, actif],
    );
    if (!rows[0]) return refus("Cette compétence n'existe plus ou a déjà été modifiée : rechargez la page.");
    await journaliser(u, SECTION, actif ? "REACTIVATION" : "DESACTIVATION", `a ${actif ? "réactivé" : "désactivé"} la compétence "${rows[0].libelle}"`, c);
    return ok(
      actif
        ? `« ${rows[0].libelle} » réactivée.`
        : `« ${rows[0].libelle} » désactivée : elle n'est plus proposée, les entretiens existants la conservent.`,
    );
  });
  if (r?.ok) rafraichir();
  return r;
}

/* ---------- Réglages (ligne unique id = 1) ---------- */

type Reglages = Omit<ParametresEntretiens, "echelleMax">;

/** Lit les réglages sous verrou, applique `modifier` et journalise les différences décrites (aucune : rien n'est écrit). */
async function modifierReglages(quoi: string, modifier: (avant: Reglages, c: PoolClient) => Promise<string[]>): Promise<EtatAction> {
  const u = await exigerRhAdmin();
  const r = await enTransaction<EtatAction>(async (c) => {
    const { rows } = await c.query<Reglages>(
      `select mapping_sur_10 as "mappingSur10", libelles_notes_json as "libellesNotes", libelles_eval_globale_json as "libellesEval",
              seuils_9box_json as seuils, delai_parcours_initial_mois as "delaiInitialMois",
              delai_parcours_periodique_ans as "delaiPeriodiqueAns", delai_etat_lieux_ans as "delaiEtatLieuxAns"
         from public.entretiens_parametres where id = 1 for update`,
    );
    if (!rows[0]) return refus("Réglages introuvables : appliquez la migration 0043.");
    const changements = await modifier(rows[0], c);
    if (changements.length === 0) return ok("Aucune modification à enregistrer.");
    await journaliser(u, SECTION, "MODIFICATION", `a modifié ${quoi} (${changements.join(", ")})`, c);
    return ok("Réglages enregistrés.");
  });
  if (r?.ok) rafraichir();
  return r;
}

const lireLibelles = (f: FormData, prefixe: string): Libelles => Object.fromEntries(NOTES.map((n) => [String(n), texte(f, `${prefixe}${n}`)]));
const differences = (quoi: string, avant: Libelles, apres: Libelles) =>
  NOTES.filter((n) => avant[n] !== apres[n]).map((n) => `${quoi} ${n} : ${avant[n] ?? "—"} → ${apres[n]}`);

/** Libellés des notes de compétence et de l'évaluation globale, et conversion des notes sur 10. */
export async function enregistrerEchelles(_p: EtatAction, f: FormData): Promise<EtatAction> {
  await exigerRhAdmin();
  const notes = lireLibelles(f, "note");
  const evaluation = lireLibelles(f, "eval");
  const mapping = f.get("mapping") === "on";
  const b = BORNES_ENTRETIENS.libelleNote;
  for (const [nom, libelles] of [["l'échelle de notes", notes], ["l'évaluation globale", evaluation]] as const) {
    const valeurs = Object.values(libelles);
    if (valeurs.some((v) => horsBornes(v, b))) return refus(`Chaque libellé de ${nom} compte ${b.min} à ${b.max} caractères.`);
    if (new Set(valeurs.map(cleComparaison)).size !== valeurs.length) return refus(`Deux niveaux de ${nom} portent le même libellé.`);
  }
  return modifierReglages("les échelles d'évaluation", async (avant, c) => {
    const changements = [
      ...differences("note", avant.libellesNotes, notes),
      ...differences("évaluation globale", avant.libellesEval, evaluation),
      ...(avant.mappingSur10 === mapping ? [] : [`conversion sur 10 : ${mapping ? "activée" : "désactivée"}`]),
    ];
    if (changements.length)
      await c.query(
        `update public.entretiens_parametres
            set libelles_notes_json = $1, libelles_eval_globale_json = $2, mapping_sur_10 = $3, updated_at = now() where id = 1`,
        [JSON.stringify(notes), JSON.stringify(evaluation), mapping],
      );
    return changements;
  });
}

/** Seuils de performance de la matrice 9-box. Les 3 niveaux de potentiel suivent leur note (1 à 3). */
export async function enregistrerSeuils(_p: EtatAction, f: FormData): Promise<EtatAction> {
  await exigerRhAdmin();
  const faible = idPositif(f.get("faibleMax"));
  const moyen = idPositif(f.get("moyenMax"));
  if (faible === null || moyen === null || faible >= moyen || moyen >= NOTES.length)
    return refus(`Les seuils doivent être croissants et laisser au moins une note par niveau (1 à ${NOTES.length}).`);
  return modifierReglages("les seuils de la matrice 9-box", async (avant, c) => {
    const p = avant.seuils.performance;
    const changements = [
      ...(p.faible_max === faible ? [] : [`performance faible jusqu'à : ${p.faible_max} → ${faible}`]),
      ...(p.moyen_max === moyen ? [] : [`performance moyenne jusqu'à : ${p.moyen_max} → ${moyen}`]),
    ];
    if (changements.length)
      await c.query("update public.entretiens_parametres set seuils_9box_json = $1, updated_at = now() where id = 1", [
        JSON.stringify({ ...avant.seuils, performance: { faible_max: faible, moyen_max: moyen } }),
      ]);
    return changements;
  });
}

/** Délais de l'entretien de parcours professionnel (C. trav., art. L6315-1). */
export async function enregistrerDelais(_p: EtatAction, f: FormData): Promise<EtatAction> {
  await exigerRhAdmin();
  const b = BORNES_ENTRETIENS;
  const initial = idPositif(f.get("initialMois"));
  const periodique = idPositif(f.get("periodiqueAns"));
  const etatLieux = idPositif(f.get("etatLieuxAns"));
  if (initial === null || initial > b.initialMois.max)
    return refus(`Le premier entretien a lieu dans un délai de ${b.initialMois.min} à ${b.initialMois.max} mois.`);
  if (periodique === null || periodique > b.periodiqueAns.max)
    return refus(`La périodicité est comprise entre ${b.periodiqueAns.min} et ${b.periodiqueAns.max} ans.`);
  if (etatLieux === null || etatLieux > b.etatLieuxAns.max)
    return refus(`L'état des lieux est compris entre ${b.etatLieuxAns.min} et ${b.etatLieuxAns.max} ans.`);
  if (etatLieux < periodique) return refus("L'état des lieux ne peut pas être plus fréquent que l'entretien périodique.");
  return modifierReglages("les délais de l'entretien de parcours professionnel", async (avant, c) => {
    const changements = [
      ...(avant.delaiInitialMois === initial ? [] : [`premier entretien : ${avant.delaiInitialMois} → ${initial} mois`]),
      ...(avant.delaiPeriodiqueAns === periodique ? [] : [`périodicité : ${avant.delaiPeriodiqueAns} → ${periodique} ans`]),
      ...(avant.delaiEtatLieuxAns === etatLieux ? [] : [`état des lieux : ${avant.delaiEtatLieuxAns} → ${etatLieux} ans`]),
    ];
    if (changements.length)
      await c.query(
        `update public.entretiens_parametres set delai_parcours_initial_mois = $1, delai_parcours_periodique_ans = $2,
                delai_etat_lieux_ans = $3, updated_at = now() where id = 1`,
        [initial, periodique, etatLieux],
      );
    return changements;
  });
}
