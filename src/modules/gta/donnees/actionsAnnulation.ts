"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { exigerUtilisateur, EN_POSTE } from "@/core/auth/session";
import { db, enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { decrireJours, joursDeLaDemande, retirerJours, type PeriodeRestante } from "./annulation";
import { decrirePeriode, versFermetures } from "./calendrier";
import { exigerEncadrant } from "./droits";
import { alerterDecisionAnnulation, alerterDemandeAnnulation, type DemandeNotifiee } from "./notifications";
import { lireFermetures } from "./parametrage";
import { lireRepos, recrediterRepos, synchroniserRepos } from "./repos";
import { DEBITS, MAX_MOTIF_ANNULATION, formaterNombre, volumeDebite, type EtatAction } from "./types";

/*
 * Annulation d'une demande déjà VALIDEE (`public.gta_annulations`, migration 0041) : le salarié la demande, son manager
 * ou les RH / Admin l'acceptent (demande ANNULEE, compteur recrédité) ou la refusent (demande toujours VALIDEE).
 * Annulation partielle (`jours_cibles`, migration 0042) : seuls les jours choisis sont retirés et recrédités.
 * Tant qu'elle est en attente, le salarié peut la retirer : sa ligne est supprimée.
 */

const CHEMIN = "/gta";

/** Erreur métier : annule la transaction et s'affiche telle quelle. */
class Refus extends Error {}

type Ligne = DemandeNotifiee & { idCollaborateur: number; statut: string; valideeLe: string };

const COLONNES = `d.id_collaborateur as "idCollaborateur", d.type_demande as type, d.statut,
  d.date_debut::text as "dateDebut", d.demi_journee_debut as "demiJourneeDebut",
  d.date_fin::text as "dateFin", d.demi_journee_fin as "demiJourneeFin",
  d.nb_jours_ouvres::float8 as "nbJoursOuvres", d.nb_heures::float8 as "nbHeures",
  (coalesce(d.decided_at, d.created_at) at time zone 'Europe/Paris')::date::text as "valideeLe"`;

function lireMotif(f: FormData): string {
  return String(f.get("motif") ?? "").trim();
}
const tropLong = (motif: string): EtatAction =>
  motif.length > MAX_MOTIF_ANNULATION ? { ok: false, erreur: `Le motif ne peut pas dépasser ${MAX_MOTIF_ANNULATION} caractères.` } : null;

/**
 * Salarié : demande l'annulation d'une de ses demandes VALIDEE, entière (`portee` TOTALE) ou de certains jours ouvrés
 * (`portee` PARTIELLE et `jours`). Aucun compteur n'est touché.
 */
export async function demanderAnnulation(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerUtilisateur();
  const id = idPositif(f.get("id"));
  const motif = lireMotif(f);
  if (!id) return { ok: false, erreur: "Demande invalide." };
  const erreur = tropLong(motif);
  if (erreur) return erreur;
  const partielle = f.get("portee") === "PARTIELLE";
  const choisis = [...new Set(f.getAll("jours").map(String))].sort();
  if (partielle && choisis.length === 0) return { ok: false, erreur: "Choisissez au moins un jour à retirer." };

  let d: Ligne;
  let cibles: string[] | null = null;
  try {
    d = await enTransaction(async (c) => {
      const { rows } = await c.query<Ligne>(
        `select ${COLONNES} from public.gta_demandes d where d.id = $1 and d.id_collaborateur = $2 for update`,
        [id, u.id],
      );
      if (!rows[0]) throw new Refus("Demande introuvable.");
      if (rows[0].type === "PREAVIS") throw new Refus("Le préavis est enregistré par le service RH : il ne s'annule pas ici.");
      if (rows[0].statut !== "VALIDEE") throw new Refus("Seule une demande validée peut faire l'objet d'une demande d'annulation.");
      if (partielle) {
        if (rows[0].type === "HEURES_SUP") throw new Refus("Une déclaration d'heures supplémentaires s'annule en entier.");
        const jours = joursDeLaDemande(rows[0], versFermetures(await lireFermetures(c))).map((j) => j.date);
        if (choisis.some((x) => !jours.includes(x))) throw new Refus("Un des jours choisis n'est pas un jour ouvré de cette demande.");
        // Tous les jours choisis : annulation totale.
        cibles = choisis.length === jours.length ? null : choisis;
      }
      // L'index unique partiel n'admet qu'une annulation en cours par demande.
      const { rowCount } = await c.query(
        "insert into public.gta_annulations (id_demande, motif, jours_cibles) values ($1, $2, $3::date[]) on conflict (id_demande) where statut = 'EN_ATTENTE' do nothing",
        [id, motif || null, cibles],
      );
      if (rowCount === 0) throw new Refus("L'annulation de cette demande est déjà en attente.");
      return rows[0];
    });
  } catch (e) {
    if (e instanceof Refus) return { ok: false, erreur: e.message };
    throw e;
  }

  // Manager (N+1) et RH / Admin présents, lus en base.
  const { rows } = await db().query<{ id: number; manager: boolean }>(
    `select c.id_collaborateur as id,
            c.id_collaborateur is not distinct from (select id_manager from public.collaborateurs where id_collaborateur = $1) as manager
       from public.collaborateurs c
      where ${EN_POSTE} and (c.profil_acces = 'RH_ADMIN'
         or c.id_collaborateur = (select id_manager from public.collaborateurs where id_collaborateur = $1))`,
    [u.id],
  );
  await alerterDemandeAnnulation(rows, u, d, motif, cibles);
  revalidatePath(CHEMIN);
  return { ok: true, message: "Demande d'annulation envoyée.", jeton: Date.now() };
}

/**
 * Salarié : retire sa demande d'annulation, totale ou partielle, tant qu'elle est EN_ATTENTE. La ligne est supprimée (la
 * contrainte de statut ne prévoit pas de retrait) : elle quitte la file de validation, la demande reste VALIDEE et aucun
 * compteur n'est touché. Décision rendue au même moment : la suppression attend son verrou, relit le statut et n'efface rien.
 */
export async function retirerDemandeAnnulation(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerUtilisateur();
  const id = idPositif(f.get("id"));
  if (!id) return { ok: false, erreur: "Demande invalide." };
  const { rowCount } = await db().query(
    `delete from public.gta_annulations a using public.gta_demandes d
      where a.id_demande = d.id and d.id = $1 and d.id_collaborateur = $2 and a.statut = 'EN_ATTENTE'`,
    [id, u.id],
  );
  // Même sans effet : l'écran affichait une annulation en attente qui ne l'est plus.
  revalidatePath(CHEMIN);
  if (rowCount === 0) return { ok: false, erreur: "Cette demande d'annulation n'est plus en attente : elle a déjà été traitée ou retirée." };
  return { ok: true, message: "Demande d'annulation retirée : la demande reste validée.", jeton: Date.now() };
}

type Verrouillee = { d: Ligne; idAnnulation: number; cibles: string[] | null };

/** Verrouille une demande du périmètre dont l'annulation est en attente ; retourne aussi l'annulation et ses jours ciblés. */
async function verrouiller(c: PoolClient, id: number, idManager: number | null): Promise<Verrouillee> {
  const { rows } = await c.query<Ligne>(
    `select ${COLONNES} from public.gta_demandes d
      where d.id = $1
        and ($2::int is null or exists (select 1 from public.collaborateurs c
                                         where c.id_collaborateur = d.id_collaborateur and c.id_manager = $2))
      for update`,
    [id, idManager],
  );
  if (!rows[0]) throw new Refus("Demande introuvable ou hors de votre périmètre.");
  const { rows: annulations } = await c.query<{ id: number; cibles: string[] | null }>(
    "select id, jours_cibles::text[] as cibles from public.gta_annulations where id_demande = $1 and statut = 'EN_ATTENTE' for update",
    [id],
  );
  if (rows[0].statut !== "VALIDEE" || !annulations[0]) throw new Refus("Cette demande d'annulation a déjà été traitée, ou retirée par le salarié.");
  return { d: rows[0], idAnnulation: annulations[0].id, cibles: annulations[0].cibles };
}

/** Rend au compteur ce que la validation avait débité. Retourne la phrase décrivant l'effet, reprise dans la notification. */
async function recrediter(c: PoolClient, d: Ligne): Promise<string> {
  const id = d.idCollaborateur;
  const j = (n: number) => `${formaterNombre(n)} j`;
  switch (d.type) {
    case "CP":
      await c.query("update public.collaborateurs set solde_cp = solde_cp + $1, updated_at = now() where id_collaborateur = $2", [
        d.nbJoursOuvres,
        id,
      ]);
      break;
    case "RTT": {
      // Tranches à jour avant le recrédit, puis total `solde_rtt` recalculé d'après elles.
      await synchroniserRepos(c, { ids: [id] });
      const perimes = await recrediterRepos(c, id, d.nbJoursOuvres, d.valideeLe, (await lireRepos(id, c)).cycle);
      if (perimes === null) throw new Refus("Aucun compteur RTT / JDR à recréditer pour ce salarié : régularisez son solde, puis refusez l'annulation.");
      await synchroniserRepos(c, { ids: [id] });
      if (perimes > 0)
        return (
          `${j(d.nbJoursOuvres - perimes)} de RTT / JDR recrédités. ` +
          `${j(perimes)} non utilisables : ils relèvent d'une année dont la validité est dépassée.`
        );
      break;
    }
    case "CET":
      await c.query(
        `insert into public.gta_compteurs_cet as g (id_collaborateur, solde_jours_cet) values ($1, $2)
         on conflict (id_collaborateur) do update set solde_jours_cet = g.solde_jours_cet + excluded.solde_jours_cet`,
        [id, d.nbJoursOuvres],
      );
      break;
    case "RECUPERATION":
      await c.query(
        `insert into public.gta_compteurs_recup as g (id_collaborateur, solde_heures_recup) values ($1, $2)
         on conflict (id_collaborateur) do update set solde_heures_recup = g.solde_heures_recup + excluded.solde_heures_recup`,
        [id, volumeDebite(d.type, d.nbJoursOuvres)],
      );
      break;
    case "HEURES_SUP": {
      // Sens inverse : la validation avait crédité la récupération.
      const { rowCount } = await c.query(
        `update public.gta_compteurs_recup set solde_heures_recup = solde_heures_recup - $1
          where id_collaborateur = $2 and solde_heures_recup - $1 >= 0`,
        [d.nbHeures, id],
      );
      if (rowCount === 0) throw new Refus("Ces heures ont déjà été récupérées : le compteur de récupération deviendrait négatif.");
      return `${formaterNombre(d.nbHeures ?? 0)} h retirées du compteur de récupération.`;
    }
    default:
      return "Aucun compteur n'était concerné.";
  }
  const debit = DEBITS[d.type]!;
  return `Compteur ${debit.libelle} recrédité de ${formaterNombre(volumeDebite(d.type, d.nbJoursOuvres))} ${debit.unite}.`;
}

/**
 * Remplace la demande par les périodes restantes : elle garde la première (et la trace de ses annulations) ; chaque autre
 * période devient une demande VALIDEE, avec le même valideur, les mêmes dates de dépôt et de décision (dont dépend un
 * recrédit RTT / JDR ultérieur) et une copie du justificatif.
 */
async function appliquerPeriodes(c: PoolClient, id: number, [premiere, ...autres]: PeriodeRestante[]): Promise<void> {
  const valeurs = (p: PeriodeRestante) => [id, p.dateDebut, p.demiJourneeDebut, p.dateFin, p.demiJourneeFin, p.nbJoursOuvres];
  for (const p of autres)
    await c.query(
      `with n as (
         insert into public.gta_demandes (id_collaborateur, type_demande, date_debut, demi_journee_debut, date_fin, demi_journee_fin,
                                          nb_jours_ouvres, statut, commentaire, id_valideur, decided_at, created_at)
         select id_collaborateur, type_demande, $2::date, $3, $4::date, $5, $6::numeric, statut, commentaire, id_valideur, decided_at, created_at
           from public.gta_demandes where id = $1
         returning id)
       insert into public.gta_justificatifs (id_demande, nom_fichier, type_mime, taille, contenu)
       select n.id, j.nom_fichier, j.type_mime, j.taille, j.contenu from n join public.gta_justificatifs j on j.id_demande = $1`,
      valeurs(p),
    );
  await c.query(
    `update public.gta_demandes
        set date_debut = $2::date, demi_journee_debut = $3, date_fin = $4::date, demi_journee_fin = $5, nb_jours_ouvres = $6::numeric
      where id = $1`,
    valeurs(premiere),
  );
}

/**
 * Manager / RH : accepte l'annulation, dans une seule transaction. Totale : demande ANNULEE et compteur recrédité.
 * Partielle : seuls les jours retirés sont recrédités, et la demande est raccourcie ou découpée (toujours VALIDEE).
 */
export async function accepterAnnulation(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const { utilisateur: u, idManager } = await exigerEncadrant();
  const id = idPositif(f.get("id"));
  if (!id) return { ok: false, erreur: "Demande invalide." };

  let r: { d: Ligne; cibles: string[] | null; effet: string };
  try {
    r = await enTransaction(async (c) => {
      const { d, idAnnulation, cibles } = await verrouiller(c, id, idManager);
      let effet: string;
      // Période et jours fermés relus maintenant : la demande a pu être corrigée par les RH depuis.
      const retrait = cibles && retirerJours(d, d.nbJoursOuvres, cibles, versFermetures(await lireFermetures(c)));
      if (cibles && !retrait)
        throw new Refus("Les dates de la demande ou les jours fermés ont changé : refusez cette annulation, le salarié pourra la redemander.");
      if (retrait && retrait.restantes.length > 0) {
        const recredit = await recrediter(c, { ...d, nbJoursOuvres: retrait.retires });
        await appliquerPeriodes(c, id, retrait.restantes);
        const restes = retrait.restantes.map((p) => decrirePeriode(p).replace(/^Du /, "du ")).join(" ; ");
        effet = `${recredit} Absence maintenue : ${restes}.`;
      } else {
        effet = await recrediter(c, d);
        await c.query("update public.gta_demandes set statut = 'ANNULEE' where id = $1", [id]);
      }
      await c.query("update public.gta_annulations set statut = 'ACCEPTEE', id_decideur = $2, decidee_le = now() where id = $1", [idAnnulation, u.id]);
      return { d, cibles, effet };
    });
  } catch (e) {
    if (e instanceof Refus) return { ok: false, erreur: e.message };
    throw e;
  }

  await alerterDecisionAnnulation(r.d.idCollaborateur, u, r.d, { acceptee: true, jours: r.cibles, detail: r.effet });
  revalidatePath(CHEMIN);
  return { ok: true, message: r.cibles ? `Annulation partielle acceptée (${decrireJours(r.cibles)}). ${r.effet}` : `Annulation acceptée. ${r.effet}`, jeton: Date.now() };
}

/** Manager / RH : refuse l'annulation. La demande reste VALIDEE, aucun compteur n'est touché. */
export async function refuserAnnulation(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const { utilisateur: u, idManager } = await exigerEncadrant();
  const id = idPositif(f.get("id"));
  const motif = lireMotif(f);
  if (!id) return { ok: false, erreur: "Demande invalide." };
  const erreur = tropLong(motif);
  if (erreur) return erreur;

  let r: Verrouillee;
  try {
    r = await enTransaction(async (c) => {
      const v = await verrouiller(c, id, idManager);
      await c.query(
        "update public.gta_annulations set statut = 'REFUSEE', motif_refus = $2, id_decideur = $3, decidee_le = now() where id = $1",
        [v.idAnnulation, motif || null, u.id],
      );
      return v;
    });
  } catch (e) {
    if (e instanceof Refus) return { ok: false, erreur: e.message };
    throw e;
  }

  await alerterDecisionAnnulation(r.d.idCollaborateur, u, r.d, {
    acceptee: false,
    jours: r.cibles,
    detail: motif ? `Motif du refus : ${motif}` : "",
  });
  revalidatePath(CHEMIN);
  return { ok: true, message: "Annulation refusée : la demande reste validée.", jeton: Date.now() };
}
