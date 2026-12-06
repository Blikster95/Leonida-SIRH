"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { exigerExpert } from "./droits";
import { decrireVolume } from "./calendrier";
import { alerterRefus, alerterRegularisation, alerterValidation, type DemandeNotifiee } from "./notifications";
import type { CompteurRepos } from "./reglesRepos";
import { ajusterRepos, debiterRepos, lireRepos, synchroniserRepos } from "./repos";
import {
  COMPTEURS,
  LIBELLES_COMPTEUR,
  formaterNombre,
  justificatifPour,
  volumeDebite,
  type Compteur,
  type EtatAction,
  type TypeDemande,
} from "./types";

/*
 * Actions de l'Espace Expert, réservées aux managers et RH / Admin (`exigerExpert()`). Un manager n'agit que
 * sur ses subordonnés directs (`id_manager`), vérifié en base sous verrou ; RH / Admin : toute l'entreprise.
 */

const CHEMIN = "/gta";
const MAX_MOTIF = 500;

/** Erreur métier : annule la transaction et s'affiche telle quelle. */
class Refus extends Error {}

const lireId = (f: FormData) => {
  const n = Number(f.get("id"));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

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

type LigneDemande = DemandeNotifiee & { idCollaborateur: number; statut: string };

/**
 * Verrouille la demande jusqu'à la fin de la transaction et vérifie qu'elle est dans le périmètre
 * (`idManager`, null = toute l'entreprise) et toujours EN_ATTENTE.
 */
async function verrouillerEnAttente(c: PoolClient, id: number, idManager: number | null): Promise<LigneDemande> {
  const { rows } = await c.query<Omit<LigneDemande, "nbJoursOuvres" | "nbHeures"> & { nbJoursOuvres: string; nbHeures: string | null }>(
    `select id_collaborateur as "idCollaborateur", type_demande as type, statut,
            date_debut::text as "dateDebut", demi_journee_debut as "demiJourneeDebut",
            date_fin::text as "dateFin", demi_journee_fin as "demiJourneeFin",
            nb_jours_ouvres as "nbJoursOuvres", nb_heures as "nbHeures"
       from public.gta_demandes d
      where d.id = $1
        and ($2::int is null or exists (select 1 from public.collaborateurs c
                                         where c.id_collaborateur = d.id_collaborateur and c.id_manager = $2))
      for update`,
    [id, idManager],
  );
  const l = rows[0];
  if (!l) throw new Refus("Demande introuvable ou hors de votre périmètre.");
  if (l.statut !== "EN_ATTENTE") throw new Refus("Cette demande a déjà été traitée.");
  return { ...l, nbJoursOuvres: Number(l.nbJoursOuvres), nbHeures: l.nbHeures === null ? null : Number(l.nbHeures) };
}

const SOLDES: Partial<Record<TypeDemande, { colonne: "solde_cp" | "solde_rtt"; libelle: string }>> = {
  CP: { colonne: "solde_cp", libelle: "de congés payés" },
  RTT: { colonne: "solde_rtt", libelle: "de RTT" },
};

/** Compteurs GTA débités à la validation : CET (jours) et récupération (heures). */
const COMPTEURS_GTA: Partial<Record<TypeDemande, { table: string; colonne: string; libelle: string; unite: string }>> = {
  CET: { table: "public.gta_compteurs_cet", colonne: "solde_jours_cet", libelle: "du CET", unite: "j" },
  RECUPERATION: { table: "public.gta_compteurs_recup", colonne: "solde_heures_recup", libelle: "de récupération", unite: "h" },
};

/**
 * Valide une demande EN_ATTENTE, en une seule transaction : statut VALIDEE, débit du solde CP ou RTT
 * dans `public.collaborateurs` (refusé s'il deviendrait négatif) ou crédit du compteur de récupération.
 * Le demandeur est prévenu après le commit.
 */
export async function validerDemande(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const { utilisateur: u, idManager } = await exigerExpert();
  const id = lireId(f);
  if (!id) return { ok: false, erreur: "Demande invalide." };

  let d: LigneDemande;
  try {
    d = await enTransaction(async (c) => {
      const d = await verrouillerEnAttente(c, id, idManager);
      const solde = SOLDES[d.type];
      // RTT / JDR : tranches à jour (acquisitions, péremption) avant le contrôle du solde.
      if (d.type === "RTT") await synchroniserRepos(c, { ids: [d.idCollaborateur] });
      if (solde) {
        const { rowCount } = await c.query(
          `update public.collaborateurs set ${solde.colonne} = ${solde.colonne} - $1, updated_at = now()
            where id_collaborateur = $2 and ${solde.colonne} - $1 >= 0`,
          [d.nbJoursOuvres, d.idCollaborateur],
        );
        if (rowCount === 0) {
          const { rows } = await c.query<{ s: string }>(
            `select ${solde.colonne} as s from public.collaborateurs where id_collaborateur = $1`,
            [d.idCollaborateur],
          );
          throw new Refus(
            `Solde ${solde.libelle} insuffisant : ${formaterNombre(Number(rows[0]?.s ?? 0))} j disponibles pour ` +
              `${decrireVolume(d)}. Régularisez le solde ou refusez la demande.`,
          );
        }
        // Débit des tranches RTT / JDR, la plus proche de sa péremption d'abord.
        if (d.type === "RTT") await debiterRepos(c, d.idCollaborateur, d.nbJoursOuvres);
      } else if (COMPTEURS_GTA[d.type]) {
        const g = COMPTEURS_GTA[d.type]!;
        const volume = volumeDebite(d.type, d.nbJoursOuvres);
        const { rowCount } = await c.query(
          `update ${g.table} set ${g.colonne} = ${g.colonne} - $1 where id_collaborateur = $2 and ${g.colonne} - $1 >= 0`,
          [volume, d.idCollaborateur],
        );
        if (rowCount === 0) {
          const { rows } = await c.query<{ s: string }>(`select ${g.colonne} as s from ${g.table} where id_collaborateur = $1`, [
            d.idCollaborateur,
          ]);
          throw new Refus(
            `Solde ${g.libelle} insuffisant : ${formaterNombre(Number(rows[0]?.s ?? 0))} ${g.unite} disponibles pour ` +
              `${formaterNombre(volume)} ${g.unite}. Régularisez le solde ou refusez la demande.`,
          );
        }
      } else if (d.type === "HEURES_SUP") {
        await c.query(
          `insert into public.gta_compteurs_recup (id_collaborateur, solde_heures_recup) values ($1, $2)
           on conflict (id_collaborateur)
           do update set solde_heures_recup = public.gta_compteurs_recup.solde_heures_recup + excluded.solde_heures_recup`,
          [d.idCollaborateur, d.nbHeures],
        );
      }
      await c.query(
        "update public.gta_demandes set statut = 'VALIDEE', id_valideur = $2, decided_at = now() where id = $1",
        [id, u.id],
      );
      return d;
    });
  } catch (e) {
    if (e instanceof Refus) return { ok: false, erreur: e.message };
    throw e;
  }

  await alerterValidation(d.idCollaborateur, u, d);
  revalidatePath(CHEMIN);
  return { ok: true, message: "Demande validée.", jeton: Date.now() };
}

/** Refuse une demande EN_ATTENTE avec un motif obligatoire, sans toucher aux soldes. Le demandeur est prévenu. */
export async function refuserDemande(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const { utilisateur: u, idManager } = await exigerExpert();
  const id = lireId(f);
  const motif = String(f.get("motif") ?? "").trim();
  const justificatifRejete = f.get("justificatifRejete") === "on";
  if (!id) return { ok: false, erreur: "Demande invalide." };
  if (!motif) return { ok: false, erreur: "Le motif du refus est obligatoire." };
  if (motif.length > MAX_MOTIF) return { ok: false, erreur: `Le motif ne peut pas dépasser ${MAX_MOTIF} caractères.` };

  let d: LigneDemande;
  try {
    d = await enTransaction(async (c) => {
      const d = await verrouillerEnAttente(c, id, idManager);
      await c.query(
        `update public.gta_demandes set statut = 'REFUSEE', motif_refus = $2, id_valideur = $3, decided_at = now()
          where id = $1`,
        [id, motif, u.id],
      );
      return d;
    });
  } catch (e) {
    if (e instanceof Refus) return { ok: false, erreur: e.message };
    throw e;
  }

  // Justificatif rejeté ou manquant : alerte ROUGE au collaborateur (seulement pour un motif qui en prévoit un).
  await alerterRefus(d.idCollaborateur, u, d, motif, justificatifRejete && justificatifPour(d.type) !== "AUCUN");
  revalidatePath(CHEMIN);
  return { ok: true, message: "Demande refusée.", jeton: Date.now() };
}

const MAX_SOLDE: Record<Compteur, number> = { CP: 999.99, RTT: 999.99, RECUP: 9999.99 };
const NOMS_COMPTEUR: Record<Compteur, string> = { CP: "CP", RTT: "RTT / JDR", RECUP: "Récupération" };

/**
 * Régularisation manuelle d'un solde : fixe la nouvelle valeur et journalise l'ancienne, l'écart, le motif et l'auteur
 * dans `public.gta_regularisations`. `ancienne` (valeur affichée à l'écran) protège d'une modification concurrente.
 */
export async function regulariserSolde(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const { utilisateur: u, idManager } = await exigerExpert();
  const idSalarie = Number(f.get("salarie"));
  const compteur = String(f.get("compteur")) as Compteur;
  const nombre = (cle: string) => Number(String(f.get(cle) ?? "").replace(",", ".").trim() || NaN);
  const nouvelle = nombre("nouvelle");
  const affichee = nombre("ancienne");
  const motif = String(f.get("motif") ?? "").trim();

  if (!Number.isSafeInteger(idSalarie) || idSalarie <= 0) return { ok: false, erreur: "Choisissez un salarié." };
  if (!COMPTEURS.includes(compteur)) return { ok: false, erreur: "Compteur inconnu." };
  if (!Number.isFinite(nouvelle) || nouvelle < 0 || nouvelle > MAX_SOLDE[compteur])
    return { ok: false, erreur: `Le nouveau solde doit être compris entre 0 et ${formaterNombre(MAX_SOLDE[compteur])}.` };
  if (Math.round(nouvelle * 100) !== nouvelle * 100) return { ok: false, erreur: "Deux décimales au plus." };
  if (motif.length < 3) return { ok: false, erreur: "Le motif est obligatoire (3 caractères au moins)." };
  if (motif.length > MAX_MOTIF) return { ok: false, erreur: `Le motif ne peut pas dépasser ${MAX_MOTIF} caractères.` };

  let ancienneValeur: number;
  try {
    ancienneValeur = await enTransaction(async (c) => {
      const existe = await c.query(
        "select 1 from public.collaborateurs where id_collaborateur = $1 and ($2::int is null or id_manager = $2)",
        [idSalarie, idManager],
      );
      if (existe.rowCount === 0) throw new Refus("Salarié introuvable ou hors de votre périmètre.");
      let cycleRepos: CompteurRepos | null = null;
      if (compteur === "RTT") {
        // Tranches RTT / JDR à jour ; temps plein 35h sans reliquat : aucun compteur à régulariser.
        await synchroniserRepos(c, { ids: [idSalarie] });
        const etat = await lireRepos(idSalarie, c);
        if (!etat.droits)
          throw new Refus("Ce salarié est en temps plein 35h : il n'a pas de compteur RTT / JDR à régulariser.");
        cycleRepos = etat.cycle;
      }
      let ancienne: number;
      if (compteur === "RECUP") {
        // Crée la ligne du compteur au besoin, puis la verrouille.
        await c.query(
          "insert into public.gta_compteurs_recup (id_collaborateur) values ($1) on conflict (id_collaborateur) do nothing",
          [idSalarie],
        );
        const { rows } = await c.query<{ s: string }>(
          "select solde_heures_recup as s from public.gta_compteurs_recup where id_collaborateur = $1 for update",
          [idSalarie],
        );
        ancienne = Number(rows[0].s);
      } else {
        const colonne = compteur === "CP" ? "solde_cp" : "solde_rtt";
        const { rows } = await c.query<{ s: string }>(
          `select ${colonne} as s from public.collaborateurs where id_collaborateur = $1 for update`,
          [idSalarie],
        );
        if (!rows[0]) throw new Refus("Salarié introuvable.");
        ancienne = Number(rows[0].s);
      }
      if (Number.isFinite(affichee) && affichee !== ancienne)
        throw new Refus(
          `Le solde a changé entre-temps (${formaterNombre(ancienne)} au lieu de ${formaterNombre(affichee)}). Vérifiez puis recommencez.`,
        );
      if (nouvelle === ancienne) throw new Refus("Le nouveau solde est identique au solde actuel.");

      if (compteur === "RECUP") {
        await c.query("update public.gta_compteurs_recup set solde_heures_recup = $2 where id_collaborateur = $1", [idSalarie, nouvelle]);
      } else {
        const colonne = compteur === "CP" ? "solde_cp" : "solde_rtt";
        await c.query(`update public.collaborateurs set ${colonne} = $2, updated_at = now() where id_collaborateur = $1`, [
          idSalarie,
          nouvelle,
        ]);
        // Même écart reporté sur les tranches, pour qu'un recalcul ne l'efface pas.
        if (compteur === "RTT" && !(await ajusterRepos(c, idSalarie, Math.round((nouvelle - ancienne) * 100) / 100, cycleRepos)))
          throw new Refus("Aucun compteur RTT / JDR à régulariser pour ce salarié.");
      }
      await c.query(
        `insert into public.gta_regularisations (id_collaborateur, compteur, ancienne_valeur, nouvelle_valeur, motif, id_auteur)
         values ($1, $2, $3, $4, $5, $6)`,
        [idSalarie, compteur, ancienne, nouvelle, motif, u.id],
      );
      return ancienne;
    });
  } catch (e) {
    if (e instanceof Refus) return { ok: false, erreur: e.message };
    throw e;
  }

  // Après le commit : le salarié est prévenu de la régularisation (VERT).
  const unite = compteur === "RECUP" ? "h" : "j";
  await alerterRegularisation(
    idSalarie,
    u,
    NOMS_COMPTEUR[compteur],
    `${formaterNombre(ancienneValeur)} ${unite}`,
    `${formaterNombre(nouvelle)} ${unite}`,
    motif,
  );
  revalidatePath(CHEMIN);
  return { ok: true, message: `${LIBELLES_COMPTEUR[compteur]} régularisé à ${formaterNombre(nouvelle)}.`, jeton: Date.now() };
}
