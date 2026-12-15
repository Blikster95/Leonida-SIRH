"use server";

import { revalidatePath } from "next/cache";
import { enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { exigerRhAdmin } from "./droits";
import { journaliser } from "./historique";
import { lireEntreprise } from "./lecture";
import { BORNES, CHAMPS_ENTREPRISE, CODE_CYCLE, controlerEntreprise, formaterNombre, type EtatAction, type Entreprise } from "./types";

/*
 * Actions du module Paramétrage, réservées aux RH / Admin : `exigerRhAdmin()` renvoie tout autre
 * profil vers l'accueil avant la moindre lecture du formulaire. Chaque enregistrement est inscrit dans le
 * journal du Paramétrage (onglet Historique), dans la même transaction.
 */

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();
const nombre = (f: FormData, cle: string) => Number(texte(f, cle).replace(",", ".") || NaN);
/** Violation d'unicité PostgreSQL (code déjà enregistré). */
const estDoublon = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: string }).code === "23505";
const ok = (message: string): EtatAction => ({ ok: true, message, jeton: Date.now() });
const refus = (erreur: string): EtatAction => ({ ok: false, erreur });

/* ---------- Entreprise ---------- */

/** Enregistre la fiche d'identité de l'entreprise (ligne unique id = 1). */
export async function enregistrerEntreprise(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerRhAdmin();
  const e = Object.fromEntries(CHAMPS_ENTREPRISE.map(({ cle }) => [cle, texte(f, cle)])) as Entreprise;
  // Espaces tolérés à la saisie des numéros (« 894 512 370 »), retirés avant contrôle.
  e.siren = e.siren.replace(/\s/g, "");
  e.siret = e.siret.replace(/\s/g, "");
  const erreurs = controlerEntreprise(e);
  if (erreurs.length > 0) return refus(erreurs.join(" "));

  const avant = await lireEntreprise();
  const modifies = CHAMPS_ENTREPRISE.filter(({ cle }) => avant?.[cle] !== e[cle]).map(({ libelle }) => libelle);
  if (avant && modifies.length === 0) return ok("Aucune modification à enregistrer.");

  await enTransaction(async (client) => {
    await client.query(
      `insert into public.parametrage_entreprise as p (
         id, raison_sociale, forme_juridique, secteur_activite, code_naf, convention_collective,
         siren, siret, adresse_siege, code_postal, ville, effectif_cible_pme, updated_at
       ) values (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now())
       on conflict (id) do update set
         raison_sociale = excluded.raison_sociale, forme_juridique = excluded.forme_juridique,
         secteur_activite = excluded.secteur_activite, code_naf = excluded.code_naf,
         convention_collective = excluded.convention_collective, siren = excluded.siren, siret = excluded.siret,
         adresse_siege = excluded.adresse_siege, code_postal = excluded.code_postal, ville = excluded.ville,
         effectif_cible_pme = excluded.effectif_cible_pme, updated_at = now()`,
      [
        e.raisonSociale,
        e.formeJuridique,
        e.secteurActivite,
        e.codeNaf,
        e.conventionCollective,
        e.siren,
        e.siret,
        e.adresseSiege,
        e.codePostal,
        e.ville,
        e.effectifCiblePme,
      ],
    );
    await journaliser(
      u,
      "Entreprise",
      avant ? "MODIFICATION" : "AJOUT",
      avant
        ? `a modifié la fiche entreprise "${e.raisonSociale}" (${modifies.length > 1 ? "champs" : "champ"} : ${modifies.join(", ")})`
        : `a renseigné la fiche entreprise "${e.raisonSociale}"`,
      client,
    );
  });

  revalidatePath("/parametrage");
  return ok(`Fiche de « ${e.raisonSociale} » enregistrée.`);
}

/* ---------- Cycles de travail ---------- */

/** Crée un cycle (sans `id`) ou modifie le cycle `id`. Le code n'est saisi qu'à la création. */
export async function enregistrerCycle(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerRhAdmin();
  const id = idPositif(f.get("id"));
  const libelle = texte(f, "libelle");
  const forfait = f.get("forfaitJours") === "on";
  const heures = forfait ? 0 : nombre(f, "heuresHebdo");
  const rtt = nombre(f, "rttAnnuels");
  const actif = id === null || f.get("actif") === "on";

  const { min, max } = BORNES.libelle;
  if (libelle.length < min || libelle.length > max) return refus(`Le libellé doit compter entre ${min} et ${max} caractères.`);
  const h = BORNES.heuresHebdo;
  if (!forfait && (!Number.isFinite(heures) || heures < h.min || heures > h.max || Math.round(heures * 100) !== heures * 100))
    return refus(`Les heures hebdomadaires doivent être comprises entre ${h.min} et ${h.max} (deux décimales au plus).`);
  const r = BORNES.rttAnnuels;
  if (!Number.isFinite(rtt) || rtt < r.min || rtt > r.max || Math.round(rtt * 10) !== rtt * 10)
    return refus(`Les RTT annuels doivent être compris entre ${r.min} et ${r.max} (une décimale au plus).`);

  try {
    const r = await enTransaction<EtatAction>(async (client) => {
      if (id === null) {
        const code = texte(f, "code").replace(/\s+/g, "").toUpperCase();
        if (!CODE_CYCLE.test(code)) return refus("Le code compte 2 à 30 caractères : majuscules, chiffres ou « _ » (ex. 37H30).");
        const { rowCount } = await client.query("select 1 from public.gta_cycles_travail where upper(code) = $1", [code]);
        if (rowCount) return refus("Ce code est déjà utilisé par un autre cycle.");
        await client.query(
          `insert into public.gta_cycles_travail (code, libelle, heures_hebdo, rtt_annuels, est_forfait_jours, actif)
           values ($1, $2, $3, $4, $5, true)`,
          [code, libelle, heures, rtt, forfait],
        );
        await journaliser(u, "Cycles de travail", "AJOUT", `a ajouté un cycle de travail intitulé "${libelle}" (code : ${code})`, client);
        return ok(`Cycle « ${libelle} » ajouté.`);
      }
      const { rows } = await client.query<{ libelle: string; heures: string; rtt: string; forfait: boolean; actif: boolean }>(
        `select libelle, heures_hebdo as heures, rtt_annuels as rtt, est_forfait_jours as forfait, actif
           from public.gta_cycles_travail where id = $1 for update`,
        [id],
      );
      const avant = rows[0];
      if (!avant) return refus("Ce cycle n'existe plus.");
      const changements: string[] = [];
      const oui = (b: boolean) => (b ? "oui" : "non");
      if (avant.forfait !== forfait) changements.push(`forfait jours : ${oui(avant.forfait)} → ${oui(forfait)}`);
      if (!forfait && Number(avant.heures) !== heures)
        changements.push(`heures hebdomadaires : ${formaterNombre(Number(avant.heures))} → ${formaterNombre(heures)}`);
      if (Number(avant.rtt) !== rtt) changements.push(`RTT annuels : ${formaterNombre(Number(avant.rtt))} → ${formaterNombre(rtt)}`);
      const renomme = avant.libelle !== libelle;
      if (!renomme && changements.length === 0 && avant.actif === actif) return ok("Aucune modification à enregistrer.");
      await client.query(
        `update public.gta_cycles_travail
            set libelle = $2, heures_hebdo = $3, rtt_annuels = $4, est_forfait_jours = $5, actif = $6
          where id = $1`,
        [id, libelle, heures, rtt, forfait, actif],
      );
      if (!renomme && changements.length === 0) {
        // Seule l'activation change : journalisée comme une désactivation / réactivation.
        await journaliser(u, "Cycles de travail", actif ? "REACTIVATION" : "DESACTIVATION", `a ${actif ? "réactivé" : "désactivé"} le libellé "${libelle}" dans Cycles de travail`, client);
      } else {
        if (avant.actif !== actif) changements.push(actif ? "réactivé" : "désactivé");
        await journaliser(
          u,
          "Cycles de travail",
          "MODIFICATION",
          `a modifié le cycle de travail "${avant.libelle}"${renomme ? ` en "${libelle}"` : ""}${changements.length ? ` (${changements.join(", ")})` : ""}`,
          client,
        );
      }
      return ok(`Cycle « ${libelle} » enregistré.`);
    });
    if (!r?.ok) return r;
    // Les cycles alimentent aussi les compteurs GTA.
    revalidatePath("/parametrage");
    revalidatePath("/gta");
    return r;
  } catch (e) {
    if (estDoublon(e)) return refus("Ce code est déjà utilisé par un autre cycle.");
    throw e;
  }
}
