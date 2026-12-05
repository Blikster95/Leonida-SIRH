"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { exigerUtilisateur } from "@/core/auth/session";
import { controlerDemande, versFermetures, type Brouillon } from "./calendrier";
import { disponible, lireDemandes, lireSoldes } from "./lecture";
import { alerterManager } from "./notifications";
import { lireFermetures } from "./parametrage";
import { MAX_COMMENTAIRE, TYPES_DEMANDE, type EtatSoumission, type TypeDemande } from "./types";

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

/**
 * Crée une demande EN_ATTENTE pour le salarié connecté. Le solde réel de `public.collaborateurs`
 * n'est pas touché : il ne sera déduit qu'à la validation (Lot 2).
 */
export async function creerDemande(_precedent: EtatSoumission, f: FormData): Promise<EtatSoumission> {
  const u = await exigerUtilisateur();
  const d = lireFormulaire(f);
  if (!d) return { ok: false, erreurs: ["Type de demande inconnu."] };
  if (d.commentaire.length > MAX_COMMENTAIRE)
    return { ok: false, erreurs: [`Le commentaire ne peut pas dépasser ${MAX_COMMENTAIRE} caractères.`] };

  let jours = 0;
  let idManager: number | null = null;
  const client = await db().connect();
  try {
    await client.query("begin");
    // Verrou par salarié : deux envois simultanés ne peuvent pas contourner les contrôles de solde et de chevauchement.
    await client.query("select pg_advisory_xact_lock(hashtext('gta_demandes'), $1)", [u.id]);

    const [soldes, demandes, fermetures] = await Promise.all([
      lireSoldes(u.id, client),
      lireDemandes(u.id, client),
      lireFermetures(client),
    ]);
    if (!soldes) throw new Error("Salarié introuvable dans la table centrale");
    const actives = demandes.filter((x) => x.statut === "EN_ATTENTE" || x.statut === "VALIDEE");
    // Ponts et fermetures de l'Espace Paramétrage : même calcul que dans la modale.
    const controle = controlerDemande(d, disponible(soldes), actives, versFermetures(fermetures));
    jours = controle.jours;
    const erreurs = controle.erreurs;
    if (erreurs.length > 0) {
      await client.query("rollback");
      return { ok: false, erreurs };
    }

    await client.query(
      `insert into public.gta_demandes
         (id_collaborateur, type_demande, date_debut, demi_journee_debut, date_fin, demi_journee_fin,
          nb_jours_ouvres, nb_heures, statut, commentaire)
       values ($1, $2, $3, $4, $5, $6, $7, $8, 'EN_ATTENTE', $9)`,
      [u.id, d.type, d.dateDebut, d.demiJourneeDebut, d.dateFin, d.demiJourneeFin, jours, d.nbHeures, d.commentaire || null],
    );
    // Manager lu dans la table centrale, jamais fourni par le navigateur.
    const { rows } = await client.query<{ id_manager: number | null }>(
      "select id_manager from public.collaborateurs where id_collaborateur = $1",
      [u.id],
    );
    idManager = rows[0]?.id_manager ?? null;
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }

  // Après le commit : le manager est prévenu (un échec d'envoi n'annule pas la demande).
  if (idManager !== null && idManager !== u.id)
    await alerterManager(idManager, u, { ...d, nbJoursOuvres: jours }, d.commentaire);

  revalidatePath(CHEMIN);
  return { ok: true, jeton: Date.now() };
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
