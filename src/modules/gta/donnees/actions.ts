"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { exigerUtilisateur, PRESENT } from "@/core/auth/session";
import { controlerDemande, versFermetures, type Brouillon } from "./calendrier";
import { eligibilite, erreurEligibilite } from "./eligibilite";
import { disponible, lireDemandes, lireProfilEligibilite, lireSoldes } from "./lecture";
import { alerterArretTravail, alerterManager } from "./notifications";
import { synchroniserRepos } from "./repos";
import { lireFermetures } from "./parametrage";
import { lireFichier, type FichierLu } from "./fichier";
import { LIBELLES_TYPE, MAX_COMMENTAIRE, TYPES_DEMANDE, justificatifPour, type EtatSoumission, type TypeDemande } from "./types";
import { aujourdhuiParis } from "@/core/outils";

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

/** Justificatif joint, recontrôlé ici : présence selon le motif, taille et format. */
async function lireJustificatif(f: FormData, type: TypeDemande): Promise<{ fichier: FichierLu | null; erreur?: string }> {
  const regle = justificatifPour(type);
  // Un fichier envoyé pour un motif qui n'en prévoit pas est ignoré.
  if (regle === "AUCUN") return { fichier: null };
  const lu = await lireFichier(f);
  if (lu.erreur) return lu;
  if (!lu.fichier && regle === "OBLIGATOIRE")
    return { fichier: null, erreur: `Le motif « ${LIBELLES_TYPE[type]} » exige un justificatif (PDF, JPG ou PNG).` };
  return lu;
}

/**
 * Crée une demande EN_ATTENTE pour le salarié connecté, avec son justificatif éventuel. Les soldes réels
 * ne sont pas touchés : ils ne seront débités qu'à la validation (Lot 2).
 */
export async function creerDemande(_precedent: EtatSoumission, f: FormData): Promise<EtatSoumission> {
  const u = await exigerUtilisateur();
  const d = lireFormulaire(f);
  if (!d) return { ok: false, erreurs: ["Type de demande inconnu."] };
  if (d.commentaire.length > MAX_COMMENTAIRE)
    return { ok: false, erreurs: [`Le commentaire ne peut pas dépasser ${MAX_COMMENTAIRE} caractères.`] };
  const { fichier, erreur } = await lireJustificatif(f, d.type);
  if (erreur) return { ok: false, erreurs: [erreur] };

  let jours = 0;
  let idManager: number | null = null;
  let idsRh: number[] = [];
  const client = await db().connect();
  try {
    await client.query("begin");
    // Verrou par salarié : deux envois simultanés ne peuvent pas contourner les contrôles de solde et de chevauchement.
    await client.query("select pg_advisory_xact_lock(hashtext('gta_demandes'), $1)", [u.id]);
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
    const controle = controlerDemande(d, disponible(soldes), actives, versFermetures(fermetures));
    jours = controle.jours;
    const erreurs = controle.erreurs;
    if (erreurs.length > 0) {
      await client.query("rollback");
      return { ok: false, erreurs };
    }

    const insertion = await client.query<{ id: number }>(
      `insert into public.gta_demandes
         (id_collaborateur, type_demande, date_debut, demi_journee_debut, date_fin, demi_journee_fin,
          nb_jours_ouvres, nb_heures, statut, commentaire)
       values ($1, $2, $3, $4, $5, $6, $7, $8, 'EN_ATTENTE', $9)
       returning id`,
      [u.id, d.type, d.dateDebut, d.demiJourneeDebut, d.dateFin, d.demiJourneeFin, jours, d.nbHeures, d.commentaire || null],
    );
    // Même transaction : pas de demande d'arrêt de travail enregistrée sans son justificatif.
    if (fichier)
      await client.query(
        `insert into public.gta_justificatifs (id_demande, nom_fichier, type_mime, taille, contenu)
         values ($1, $2, $3, $4, $5)`,
        [insertion.rows[0].id, fichier.nom, fichier.type, fichier.contenu.length, fichier.contenu],
      );
    // Manager lu dans la table centrale, jamais fourni par le navigateur.
    const { rows } = await client.query<{ id_manager: number | null }>(
      "select id_manager from public.collaborateurs where id_collaborateur = $1",
      [u.id],
    );
    idManager = rows[0]?.id_manager ?? null;
    // Arrêt de travail : les RH / Admin présents sont aussi prévenus.
    if (d.type === "MALADIE") {
      const rh = await client.query<{ id: number }>(
        `select c.id_collaborateur as id from public.collaborateurs c where c.profil_acces = 'RH_ADMIN' and ${PRESENT}`,
      );
      idsRh = rh.rows.map((r) => r.id);
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }

  // Après le commit (un échec d'envoi n'annule pas la demande) : arrêt de travail en ROUGE au N+1 et aux RH,
  // toute autre demande en ORANGE au N+1.
  const demande = { ...d, nbJoursOuvres: jours };
  if (d.type === "MALADIE")
    await alerterArretTravail([...(idManager !== null ? [idManager] : []), ...idsRh], u, demande, d.commentaire);
  else if (idManager !== null && idManager !== u.id) await alerterManager(idManager, u, demande, d.commentaire);

  revalidatePath(CHEMIN);
  return { ok: true, jeton: Date.now() };
}

/**
 * Supprime définitivement une demande ANNULEE du salarié connecté (saisie par erreur), avec son justificatif
 * (`on delete cascade`). Jamais une demande d'un autre, ni une demande en attente, validée ou refusée, ni une absence
 * validée puis annulée avec accord : sa trace (décision, compteur recrédité) est conservée.
 */
export async function supprimerDemande(f: FormData): Promise<void> {
  const u = await exigerUtilisateur();
  const id = Number(f.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) return;
  await db().query(
    `delete from public.gta_demandes d where d.id = $1 and d.id_collaborateur = $2 and d.statut = 'ANNULEE'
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
