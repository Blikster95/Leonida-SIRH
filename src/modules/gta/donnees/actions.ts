"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { exigerUtilisateur, EN_POSTE } from "@/core/auth/session";
import { compterJoursOuvres, controlerDemande, controlerSaisie, versFermetures, type Brouillon } from "./calendrier";
import { eligibilite, erreurEligibilite } from "./eligibilite";
import { disponible, lireDemandes, lireProfilEligibilite, lireSoldes } from "./lecture";
import { alerterArretTravail, alerterNouvelleDemande } from "./notifications";
import { synchroniserRepos } from "./repos";
import { lireFermetures } from "./parametrage";
import { lireFichier, type FichierLu } from "./fichier";
import { LIBELLES_TYPE, MAX_COMMENTAIRE, TYPES_DEMANDE, justificatifPour, type EtatSoumission, type TypeDemande } from "./types";
import { aujourdhuiParis, idPositif } from "@/core/outils";

const CHEMIN = "/gta";

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();

/** Lit le formulaire sans jamais faire confiance au navigateur : tout est recontrôlé ici. */
function lireFormulaire(f: FormData): Brouillon | null {
  const type = texte(f, "type") as TypeDemande;
  if (!TYPES_DEMANDE.includes(type)) return null;
  const heuresSup = type === "HEURES_SUP";
  const heures = Number(texte(f, "nbHeures").replace(",", "."));
  return {
    type,
    dateDebut: texte(f, "dateDebut"),
    // Les heures supplémentaires se déclarent par journées entières, sans demi-journée.
    demiJourneeDebut: !heuresSup && f.get("debutApresMidi") === "on" ? "APRES_MIDI" : "JOURNEE",
    dateFin: texte(f, "dateFin"),
    demiJourneeFin: !heuresSup && f.get("finMatin") === "on" ? "MATIN" : "JOURNEE",
    nbHeures: heuresSup && texte(f, "nbHeures") !== "" && Number.isFinite(heures) ? heures : null,
    commentaire: texte(f, "commentaire"),
  };
}

/** Justificatif joint, recontrôlé ici : taille et format. Un fichier envoyé pour un motif qui n'en prévoit pas est ignoré. */
const lireJustificatif = async (f: FormData, type: TypeDemande): Promise<{ fichier: FichierLu | null; erreur?: string }> =>
  justificatifPour(type) === "AUCUN" ? { fichier: null } : lireFichier(f);

/** Manager (N+1) et RH / Admin présents, lus dans la table centrale ; jamais le demandeur lui-même. */
async function lireValideurs(client: PoolClient, idDemandeur: number): Promise<{ managers: number[]; tous: number[] }> {
  const { rows } = await client.query<{ id: number; manager: boolean }>(
    `select c.id_collaborateur as id, c.id_collaborateur is not distinct from moi.id_manager as manager
       from public.collaborateurs moi
       join public.collaborateurs c on c.id_collaborateur <> moi.id_collaborateur and ${EN_POSTE}
        and (c.id_collaborateur = moi.id_manager or c.profil_acces = 'RH_ADMIN')
      where moi.id_collaborateur = $1`,
    [idDemandeur],
  );
  return { managers: rows.filter((r) => r.manager).map((r) => r.id), tous: rows.map((r) => r.id) };
}

/**
 * Enregistre une demande du salarié connecté, avec son justificatif éventuel : EN_ATTENTE à l'envoi, ou BROUILLON
 * (`brouillon` = « on »). `id` : brouillon repris, mis à jour puis éventuellement envoyé. Un brouillon ne passe que les
 * contrôles de saisie et d'éligibilité, ne prévient personne et ne compte ni dans les soldes ni dans le planning : tous
 * les autres contrôles sont faits à l'envoi. Les soldes réels ne sont débités qu'à la validation.
 */
export async function creerDemande(_precedent: EtatSoumission, f: FormData): Promise<EtatSoumission> {
  const u = await exigerUtilisateur();
  const d = lireFormulaire(f);
  if (!d) return { ok: false, erreurs: ["Type de demande inconnu."] };
  if (d.commentaire.length > MAX_COMMENTAIRE)
    return { ok: false, erreurs: [`Le commentaire ne peut pas dépasser ${MAX_COMMENTAIRE} caractères.`] };
  const enBrouillon = f.get("brouillon") === "on";
  const idBrouillon = f.has("id") ? idPositif(f.get("id")) : null;
  if (f.has("id") && idBrouillon === null) return { ok: false, erreurs: ["Demande invalide."] };
  const regle = justificatifPour(d.type);
  const { fichier, erreur } = await lireJustificatif(f, d.type);
  if (erreur) return { ok: false, erreurs: [erreur] };

  let jours = 0;
  let valideurs: { managers: number[]; tous: number[] } = { managers: [], tous: [] };
  const client = await db().connect();
  try {
    await client.query("begin");
    // Verrou par salarié : deux envois simultanés ne peuvent pas contourner les contrôles de solde et de chevauchement.
    await client.query("select pg_advisory_xact_lock(hashtext('gta_demandes'), $1)", [u.id]);
    // Brouillon repris : le sien, et pas déjà envoyé ou supprimé depuis un autre onglet.
    let dejaJoint = false;
    if (idBrouillon !== null) {
      const { rows } = await client.query<{ joint: boolean }>(
        `select exists (select 1 from public.gta_justificatifs j where j.id_demande = d.id) as joint
           from public.gta_demandes d where d.id = $1 and d.id_collaborateur = $2 and d.statut = 'BROUILLON' for update`,
        [idBrouillon, u.id],
      );
      if (!rows[0]) {
        await client.query("rollback");
        return { ok: false, erreurs: ["Ce brouillon n'existe plus : il a déjà été envoyé ou supprimé. Rechargez la page."] };
      }
      dejaJoint = rows[0].joint && regle !== "AUCUN" && f.get("conserverJustificatif") === "on";
    }
    // Soldes RTT / JDR à jour (acquisitions du mois, péremption) avant les contrôles.
    await synchroniserRepos(client, { ids: [u.id] });

    // Requêtes séquentielles : un client de transaction n'exécute qu'une requête à la fois (pg).
    const soldes = await lireSoldes(u.id, client);
    const demandes = await lireDemandes(u.id, client);
    const fermetures = await lireFermetures(client);
    const profil = await lireProfilEligibilite(u.id, client);
    if (!soldes || !profil) throw new Error("Salarié introuvable dans la table centrale");
    // Éligibilité relue en base (contrat, ancienneté, solde CET, forfait jours sans heures sup) : un motif masqué ou grisé dans la modale est refusé.
    const refus = erreurEligibilite(eligibilite(d.type, profil, aujourdhuiParis()), LIBELLES_TYPE[d.type]);
    if (refus) {
      await client.query("rollback");
      return { ok: false, erreurs: [refus] };
    }
    const actives = demandes.filter((x) => x.statut === "EN_ATTENTE" || x.statut === "VALIDEE");
    // Ponts et fermetures du module Paramétrage : même calcul que dans la modale.
    const feries = versFermetures(fermetures);
    let erreurs: string[];
    if (enBrouillon) {
      erreurs = controlerSaisie(d, profil.dateEmbauche);
      jours = d.type === "HEURES_SUP" ? 0 : compterJoursOuvres(d, feries).jours;
    } else {
      ({ erreurs, jours } = controlerDemande(d, disponible(soldes), actives, profil.dateEmbauche, feries));
      if (regle === "OBLIGATOIRE" && !fichier && !dejaJoint)
        erreurs.push(`Le motif « ${LIBELLES_TYPE[d.type]} » exige un justificatif (PDF, JPG ou PNG).`);
    }
    if (erreurs.length > 0) {
      await client.query("rollback");
      return { ok: false, erreurs };
    }

    const valeurs = [
      u.id, d.type, d.dateDebut, d.demiJourneeDebut, d.dateFin, d.demiJourneeFin, jours, d.nbHeures,
      enBrouillon ? "BROUILLON" : "EN_ATTENTE", d.commentaire || null,
    ];
    // Brouillon repris : `created_at` devient la date de ce dépôt (ou de ce dernier enregistrement).
    const { rows: enregistree } = await client.query<{ id: number }>(
      idBrouillon === null
        ? `insert into public.gta_demandes
             (id_collaborateur, type_demande, date_debut, demi_journee_debut, date_fin, demi_journee_fin,
              nb_jours_ouvres, nb_heures, statut, commentaire)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           returning id`
        : `update public.gta_demandes
              set type_demande = $2, date_debut = $3, demi_journee_debut = $4, date_fin = $5, demi_journee_fin = $6,
                  nb_jours_ouvres = $7, nb_heures = $8, statut = $9, commentaire = $10, created_at = now()
            where id_collaborateur = $1 and id = $11
            returning id`,
      idBrouillon === null ? valeurs : [...valeurs, idBrouillon],
    );
    const id = enregistree[0].id;
    // Même transaction : pas de demande d'arrêt de travail envoyée sans son justificatif.
    if (fichier)
      await client.query(
        `insert into public.gta_justificatifs (id_demande, nom_fichier, type_mime, taille, contenu)
         values ($1, $2, $3, $4, $5)
         on conflict (id_demande) do update
           set nom_fichier = excluded.nom_fichier, type_mime = excluded.type_mime, taille = excluded.taille,
               contenu = excluded.contenu, created_at = now()`,
        [id, fichier.nom, fichier.type, fichier.contenu.length, fichier.contenu],
      );
    // Justificatif retiré du brouillon, ou motif qui n'en prévoit plus.
    else if (!dejaJoint) await client.query("delete from public.gta_justificatifs where id_demande = $1", [id]);
    if (!enBrouillon) valideurs = await lireValideurs(client, u.id);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }

  // Après le commit (un échec d'envoi n'annule pas la demande) : arrêt de travail en ROUGE au N+1 et aux RH, toute autre
  // demande en ORANGE au N+1 ou, sans manager en poste (aucun, ou parti), aux RH / Admin. Un brouillon ne prévient personne.
  const demande = { ...d, nbJoursOuvres: jours };
  const sansManager = valideurs.managers.length === 0;
  if (!enBrouillon) {
    if (d.type === "MALADIE") await alerterArretTravail(
        valideurs.tous.map((id) => ({ id, manager: valideurs.managers.includes(id) })),
        u,
        demande,
        d.commentaire,
      );
    else await alerterNouvelleDemande(sansManager ? valideurs.tous : valideurs.managers, u, demande, d.commentaire, sansManager);
  }

  revalidatePath(CHEMIN);
  return { ok: true, jeton: Date.now() };
}

/**
 * Supprime définitivement un BROUILLON ou une demande ANNULEE du salarié connecté (saisie par erreur), avec son justificatif
 * (`on delete cascade`). Jamais une demande d'un autre, ni une demande en attente, validée ou refusée, ni une absence
 * validée puis annulée avec accord : sa trace (décision, compteur recrédité) est conservée.
 */
export async function supprimerDemande(f: FormData): Promise<void> {
  const u = await exigerUtilisateur();
  const id = Number(f.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) return;
  await db().query(
    `delete from public.gta_demandes d where d.id = $1 and d.id_collaborateur = $2 and d.statut in ('ANNULEE', 'BROUILLON')
        and not exists (select 1 from public.gta_annulations a where a.id_demande = d.id)`,
    [id, u.id],
  );
  revalidatePath(CHEMIN);
}

/** Annule une demande EN_ATTENTE du salarié connecté (jamais celle d'un autre, ni une demande déjà traitée). */
export async function annulerDemande(f: FormData): Promise<void> {
  const u = await exigerUtilisateur();
  const id = Number(f.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) return;
  await db().query(
    "update public.gta_demandes set statut = 'ANNULEE' where id = $1 and id_collaborateur = $2 and statut = 'EN_ATTENTE'",
    [id, u.id],
  );
  revalidatePath(CHEMIN);
}
