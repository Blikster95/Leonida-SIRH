"use server";

import { revalidatePath } from "next/cache";
import { enTransaction } from "@/core/db";
import { exigerRhAdmin } from "./droits";
import { journaliser } from "./historique";
import { lireLigneParametresPaie } from "./lecturePaie";
import { formaterNombre, type EtatAction } from "./types";
import { CHAMPS_PAIE, lirePaliers, lireValeurPaie, type ChampPaie, type PalierAnciennete, type ValeurPaie } from "./typesPaie";

const ok = (message: string): EtatAction => ({ ok: true, message, jeton: Date.now() });

const lisible = (c: ChampPaie, v: ValeurPaie) =>
  v === null ? "vide" : c.type === "nombre" ? `${formaterNombre(Number(v))} ${c.unite}` : `"${v}"`;
const decrirePaliers = (p: PalierAnciennete[]) => p.map((x) => `${x.annees} ans = ${formaterNombre(x.taux)} %`).join(", ") || "aucun";

/**
 * Enregistre les réglages de la paie (Paramétrage > Paie, réservé aux RH / Admin). Seules les colonnes modifiées sont
 * écrites ; chacune est inscrite à l'historique avec son ancienne et sa nouvelle valeur, dans la même transaction.
 */
export async function enregistrerParametresPaie(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerRhAdmin();
  const valeurs = new Map<ChampPaie, ValeurPaie>();
  for (const c of CHAMPS_PAIE) {
    const r = lireValeurPaie(c, String(f.get(c.colonne) ?? ""));
    if ("erreur" in r) return { ok: false, erreur: r.erreur, champ: c.colonne };
    valeurs.set(c, r.valeur);
  }
  const p = lirePaliers(f.getAll("palierAnnees").map(String), f.getAll("palierTaux").map(String));
  if ("erreur" in p) return { ok: false, erreur: p.erreur, champ: "paliers" };

  const r = await enTransaction<EtatAction>(async (client) => {
    const avant = await lireLigneParametresPaie(client);
    if (!avant) return { ok: false, erreur: "Réglages introuvables : appliquez la migration 0054." };
    const modifies = [...valeurs].filter(([c, v]) => avant.valeurs[c.colonne] !== v);
    const changements = modifies.map(([c, v]) => `${c.libelle} : ${lisible(c, avant.valeurs[c.colonne])} → ${lisible(c, v)}`);
    const colonnes = modifies.map(([c]) => c.colonne);
    const parametres: unknown[] = modifies.map(([, v]) => v);
    const [ancien, nouveau] = [decrirePaliers(avant.paliers), decrirePaliers(p.paliers)];
    if (ancien !== nouveau) {
      changements.push(`Prime d'ancienneté : ${ancien} → ${nouveau}`);
      colonnes.push("paliers_anciennete_json");
      parametres.push(JSON.stringify(p.paliers));
    }
    if (colonnes.length === 0) return ok("Aucune modification à enregistrer.");
    await client.query(
      `update public.paie_parametres set ${colonnes.map((c, i) => `${c} = $${i + 1}`).join(", ")}, updated_at = now() where id = 1`,
      parametres,
    );
    await journaliser(u, "Paie", "MODIFICATION", `a modifié les réglages de la paie (${changements.join(" ; ")})`, client);
    return ok("Réglages de la paie enregistrés.");
  });
  if (r?.ok) {
    revalidatePath("/parametrage");
    revalidatePath("/paie");
  }
  return r;
}
