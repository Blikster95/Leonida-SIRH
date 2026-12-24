"use server";

import { revalidatePath } from "next/cache";
import { acquitterPourTous, creerAlerte, type Niveau } from "@/core/alertes";
import { nomPropre } from "@/core/auth/identite";
import { exigerUtilisateur, PRESENT } from "@/core/auth/session";
import { db, enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { salarieConserve } from "@/core/securite";
import { MES_DOCUMENTS } from "./chemins";
import { accesContrats } from "./contrats";
import { demandesDisponibles } from "./disponibiliteDemandes";
import { controlerTeleversement, lireReferents } from "./documents";
import { lireReferentiels } from "./referentiels";
import { LONGUEUR_INSTRUCTIONS, LONGUEUR_REPONSE, type ResultatDemande } from "./reglesDemandes";
import { LONGUEUR_LIBELLE, lienDemandeRh, lienDemandeSalarie, erreurFichier, libelleCategorie, typeDocument } from "./reglesDocuments";
import { codeAutorise } from "./reglesReferentiels";

const texte = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max + 1);
const SANS_TABLE = "Les demandes de documents ne sont pas encore disponibles : la migration 0037 doit être appliquée.";

/** Pages qui affichent les demandes, et le menu latéral (pastilles) commun à toutes. */
const actualiser = () => revalidatePath("/", "layout");

/** Une alerte ne doit jamais faire échouer l'action déjà enregistrée : l'échec est journalisé. */
async function alerter(destinataires: number[], niveau: Niveau, intitule: string, lien: string, corps: string) {
  for (const destinataire of new Set(destinataires)) {
    try {
      // Action attendue (pastille orange du menu), sauf une validation (verte), simple information.
      await creerAlerte({ destinataire, module: "ADP", niveau, intitule: intitule.slice(0, 200), lien, corps, pastille: niveau !== "VERT" });
    } catch (e) {
      console.error("alerte demande de document", destinataire, e);
    }
  }
}

/**
 * « Demander un document » (service RH et RH_ADMIN) : un salarié présent, un type actif du Paramétrage et des
 * instructions facultatives. Demande « En attente » et alerte orange au salarié.
 */
export async function creerDemande(brut: { salarie: number; type: string; libelle_autre: string; instructions: string }): Promise<ResultatDemande> {
  const u = await exigerUtilisateur();
  if (!accesContrats(u)) return { ok: false, erreur: "Action réservée au service RH." };
  if (!(await demandesDisponibles())) return { ok: false, erreur: SANS_TABLE };
  const salarie = idPositif(brut?.salarie);
  if (!salarie) return { ok: false, erreur: "Choisissez le salarié concerné.", champ: "salarie" };
  if (salarie === u.id) return { ok: false, erreur: "Vous ne pouvez pas vous adresser une demande de document.", champ: "salarie" };
  const types = (await lireReferentiels()).documents;
  const type = String(brut.type ?? "");
  if (!codeAutorise(types, type)) return { ok: false, erreur: "Choisissez un type de document actif.", champ: "type" };
  const libelle = type === "AUTRE" ? texte(brut.libelle_autre, LONGUEUR_LIBELLE) : "";
  if (type === "AUTRE" && !libelle) return { ok: false, erreur: "Précisez le document demandé.", champ: "libelle_autre" };
  if (libelle.length > LONGUEUR_LIBELLE) return { ok: false, erreur: `Le libellé ne peut pas dépasser ${LONGUEUR_LIBELLE} caractères.`, champ: "libelle_autre" };
  const instructions = texte(brut.instructions, LONGUEUR_INSTRUCTIONS);
  if (instructions.length > LONGUEUR_INSTRUCTIONS) {
    return { ok: false, erreur: `Les instructions ne peuvent pas dépasser ${LONGUEUR_INSTRUCTIONS} caractères.`, champ: "instructions" };
  }

  const { rows } = await db().query<{ id: number; prenom: string }>(
    `insert into public.adp_demandes_documents (salarie_id, demandeur_id, type_document_code, libelle_autre, instructions)
     select c.id_collaborateur, $2, $3, $4, $5 from public.collaborateurs c where c.id_collaborateur = $1 and ${PRESENT}
     returning id::int, (select prenom from public.collaborateurs where id_collaborateur = $1) as prenom`,
    [salarie, u.id, type, libelle || null, instructions || null],
  );
  if (!rows[0]) return { ok: false, erreur: "Ce salarié est introuvable ou n'est plus présent.", champ: "salarie" };
  actualiser();
  const quoi = libelleCategorie({ categorie: type, libelle_autre: libelle || null }, types);
  await alerter(
    [salarie],
    "ORANGE",
    `Le service RH vous demande un document : ${quoi}`,
    lienDemandeSalarie(rows[0].id),
    `${u.prenom} ${nomPropre(u.nom)} (service RH) vous demande le document « ${quoi} ».${instructions ? `\n\nPrécisions :\n${instructions}` : ""}\n\nRépondez depuis Mon dossier > Mes documents.`,
  );
  return { ok: true, message: `Demande envoyée à ${rows[0].prenom} : elle apparaît dans « En attente du salarié ».` };
}

/** Demande ouverte (en attente ou refusée) du salarié connecté. */
async function demandeOuverteDe(id: number, salarie: number) {
  const { rows } = await db().query<{ type_document_code: string; libelle_autre: string | null }>(
    `select type_document_code, libelle_autre from public.adp_demandes_documents
      where id = $1 and salarie_id = $2 and statut in ('EN_ATTENTE', 'REFUSE')`,
    [id, salarie],
  );
  return rows[0] ?? null;
}

/**
 * Réponse du salarié, étape 1 (avec fichier) : déclare le fichier joint, comme un document administratif du type
 * demandé. Il s'envoie ensuite par morceaux (`ajouterMorceauDocument`), puis `finaliserReponseDemande`.
 */
export async function commencerReponseDemande(id: number, nom_fichier: string, taille: number): Promise<{ ok: true; id: number } | { ok: false; erreur: string }> {
  const u = await exigerUtilisateur();
  const idq = idPositif(id);
  if (!idq || !(await demandesDisponibles())) return { ok: false, erreur: "Demande introuvable." };
  const q = await demandeOuverteDe(idq, u.id);
  if (!q) return { ok: false, erreur: "Cette demande n'attend plus de réponse." };
  const nom = String(nom_fichier ?? "").trim().replace(/[\\/]/g, "_").slice(0, 200);
  const octets = Number(taille);
  const erreur = erreurFichier({ name: nom, size: Number.isSafeInteger(octets) ? octets : 0 });
  if (erreur || !nom) return { ok: false, erreur: erreur ?? "Fichier invalide." };
  const { rows } = await db().query<{ id: number }>(
    `insert into public.adp_documents (matricule, categorie, libelle_autre, nom_fichier, type_mime, taille_octets, depose_par)
     values ($1, $2, $3, $4, $5, $6, $1) returning id::int`,
    [u.id, q.type_document_code, q.libelle_autre, nom, typeDocument(nom), octets],
  );
  await db().query("update public.adp_documents set url_fichier = $2 where id = $1", [rows[0].id, `adp-documents/${u.id}/${rows[0].id}/${encodeURIComponent(nom)}`]);
  return { ok: true, id: rows[0].id };
}

/**
 * Réponse du salarié, étape finale : réponse écrite et / ou fichier (contrôlé : taille exacte, 10 Mo au plus,
 * signature PDF / JPG / PNG). La demande passe « Déposé » et ses RH (demandeur, RH / RRH référents) reçoivent une alerte orange.
 */
export async function finaliserReponseDemande(id: number, idDocument: number | null, reponse: string): Promise<ResultatDemande> {
  const u = await exigerUtilisateur();
  const idq = idPositif(id);
  if (!idq || !(await demandesDisponibles())) return { ok: false, erreur: "Demande introuvable." };
  const idd = idDocument === null ? null : idPositif(idDocument);
  const message = texte(reponse, LONGUEUR_REPONSE);
  const abandonner = async () => {
    if (idd) await db().query("delete from public.adp_documents where id = $1 and depose_par = $2 and statut = 'TELEVERSEMENT'", [idd, u.id]);
  };
  if (message.length > LONGUEUR_REPONSE) {
    await abandonner();
    return { ok: false, erreur: `La réponse ne peut pas dépasser ${LONGUEUR_REPONSE} caractères.`, champ: "reponse" };
  }
  if (!idd && !message) return { ok: false, erreur: "Joignez le document demandé ou écrivez une réponse.", champ: "reponse" };

  let fichier: { nom: string; taille: number; url: string | null } | null = null;
  if (idd) {
    const controle = await controlerTeleversement(idd, u.id);
    if (!controle.ok) return controle;
    if (controle.d.matricule !== u.id || controle.d.rh) {
      await abandonner();
      return { ok: false, erreur: "Dépôt non autorisé." };
    }
    fichier = { nom: controle.d.nom_fichier, taille: controle.d.taille_octets, url: controle.d.url_fichier };
  }

  const q = await enTransaction(async (client) => {
    const { rows } = await client.query<{ type_document_code: string; libelle_autre: string | null; demandeur_id: number | null }>(
      `update public.adp_demandes_documents
          set statut = 'DEPOSE', reponse_salarie = $3, id_document = $4, fichier_url = $5, fichier_nom = $6, fichier_taille = $7,
              date_depot = now(), motif_refus = null, date_traitement = null, traite_par = null, updated_at = now()
        where id = $1 and salarie_id = $2 and statut in ('EN_ATTENTE', 'REFUSE')
        returning type_document_code, libelle_autre, demandeur_id`,
      [idq, u.id, message || null, idd, fichier?.url ?? null, fichier?.nom ?? null, fichier?.taille ?? null],
    );
    if (!rows[0]) return null;
    if (idd) {
      await client.query(
        `update public.adp_documents set statut = 'EN_ATTENTE', date_depot = now(), message_salarie = $2
          where id = $1 and statut = 'TELEVERSEMENT'`,
        [idd, message || null],
      );
    }
    return rows[0];
  });
  if (!q) {
    await abandonner();
    return { ok: false, erreur: "Cette demande n'attend plus de réponse." };
  }
  // Le salarié a répondu : sa notification (demande ou refus) est traitée.
  await acquitterPourTous("ADP", [lienDemandeSalarie(idq)]);
  actualiser();
  const qui = `${u.prenom} ${nomPropre(u.nom)}`;
  const quoi = libelleCategorie({ categorie: q.type_document_code, libelle_autre: q.libelle_autre }, (await lireReferentiels()).documents);
  const destinataires = [...(q.demandeur_id ? [q.demandeur_id] : []), ...(await lireReferents(u.id))].filter((x) => x !== u.id);
  await alerter(
    destinataires,
    "ORANGE",
    `${qui} a répondu à la demande de document : ${quoi}`,
    lienDemandeRh(idq),
    `${qui} (matricule ${u.id}) a répondu à la demande « ${quoi} »${fichier ? ` avec le fichier ${fichier.nom}` : " par écrit"}.${message ? `\n\nRéponse :\n${message}` : ""}\n\nÀ vérifier dans Communication > Suivi document.`,
  );
  return { ok: true, message: "Réponse envoyée : le service RH va la vérifier." };
}

/**
 * Traitement RH d'une demande déposée : « Valider » ou « Refuser » (motif obligatoire, le salarié peut alors répondre
 * à nouveau). Le fichier joint suit la même décision. Jamais sur une demande qui vous concerne.
 */
export async function traiterDemande(id: number, decision: "VALIDE" | "REFUSE", motif = ""): Promise<ResultatDemande> {
  const u = await exigerUtilisateur();
  if (!accesContrats(u)) return { ok: false, erreur: "Action réservée au service RH." };
  const idq = idPositif(id);
  if (!idq || (decision !== "VALIDE" && decision !== "REFUSE") || !(await demandesDisponibles())) return { ok: false, erreur: "Demande introuvable." };
  const raison = texte(motif, LONGUEUR_REPONSE);
  if (decision === "REFUSE" && !raison) return { ok: false, erreur: "Saisissez le motif du refus.", champ: "motif" };
  if (raison.length > LONGUEUR_REPONSE) return { ok: false, erreur: `Le motif ne peut pas dépasser ${LONGUEUR_REPONSE} caractères.`, champ: "motif" };

  const q = await enTransaction(async (client) => {
    const { rows } = await client.query<{ salarie_id: number; id_document: number | null; type_document_code: string; libelle_autre: string | null; prenom: string }>(
      `update public.adp_demandes_documents q
          set statut = $2, motif_refus = case when $2 = 'REFUSE' then $3 end, traite_par = $4, date_traitement = now(), updated_at = now()
         from public.collaborateurs c
        where q.id = $1 and q.statut = 'DEPOSE' and q.salarie_id <> $4 and c.id_collaborateur = q.salarie_id and ${salarieConserve("c")}
        returning q.salarie_id, q.id_document::int, q.type_document_code, q.libelle_autre, c.prenom`,
      [idq, decision, raison || null, u.id],
    );
    const r = rows[0];
    if (r?.id_document) {
      await client.query(
        `update public.adp_documents
            set statut = $2, date_validation = case when $2 = 'VALIDE' then now() end, date_refus = case when $2 = 'REFUSE' then now() end,
                motif_refus = case when $2 = 'REFUSE' then $3 end, traite_par = $4
          where id = $1 and statut = 'EN_ATTENTE'`,
        [r.id_document, decision, raison || null, u.id],
      );
    }
    return r ?? null;
  });
  if (!q) return { ok: false, erreur: "Cette demande n'est plus à vérifier (ou elle vous concerne)." };
  // Demande traitée : la notification de la réponse passe en lu pour tous les RH notifiés.
  await acquitterPourTous("ADP", [lienDemandeRh(idq), lienDemandeSalarie(idq)]);
  actualiser();
  const quoi = libelleCategorie({ categorie: q.type_document_code, libelle_autre: q.libelle_autre }, (await lireReferentiels()).documents);
  if (decision === "VALIDE") {
    await alerter([q.salarie_id], "VERT", `Votre réponse à la demande « ${quoi} » a été validée`, MES_DOCUMENTS,
      `Le service RH a validé votre réponse à la demande « ${quoi} ».`);
  } else {
    await alerter([q.salarie_id], "ROUGE", `Votre réponse à la demande « ${quoi} » a été refusée. Motif : ${raison}`, lienDemandeSalarie(idq),
      `Le service RH a refusé votre réponse à la demande « ${quoi} ».\nMotif : ${raison}\n\nVous pouvez répondre à nouveau depuis Mon dossier > Mes documents.`);
  }
  return { ok: true, message: `Demande ${decision === "VALIDE" ? "validée" : "refusée"} : ${q.prenom} est notifié(e).` };
}

