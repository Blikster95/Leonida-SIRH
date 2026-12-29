"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { exigerUtilisateur, PRESENT } from "@/core/auth/session";
import { accesContrats } from "./contrats";
import { acquitterPourTous, creerAlerte, type Niveau } from "@/core/alertes";
import { nomPropre } from "@/core/auth/identite";
import { MES_DOCUMENTS, MON_DOSSIER } from "./chemins";
import { demandesDisponibles } from "./disponibiliteDemandes";
import { accesDocuments, controlerTeleversement, expirationDisponible, lireDocuments, lireReferents } from "./documents";
import {
  FILE_DOCUMENTS,
  lienDemandeRh,
  lienDemandeSalarie,
  lienDocumentRh,
  lienDocumentSalarie,
  formaterJour,
  libelleCategorie,
  LONGUEUR_LIBELLE,
  LONGUEUR_MESSAGE,
  TAILLE_MORCEAU_DOCUMENT,
  erreurFichier,
  typeDocument,
  type CategorieDocument,
  type ResultatDocuments,
  type ResultatRelance,
} from "./reglesDocuments";
import { lireReferentiels } from "./referentiels";
import { estDate } from "./reglesContrat";
import { codeAutorise } from "./reglesReferentiels";
import { idPositif } from "@/core/outils";
import { salarieConserve } from "@/core/securite";

type Resultat<T = object> = ({ ok: true } & T) | { ok: false; erreur: string };

const texte = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max + 1);

const actualiser = () => {
  revalidatePath(MON_DOSSIER);
  revalidatePath("/administration/dossiers-personnels", "layout");
  revalidatePath(FILE_DOCUMENTS);
  // Pastilles orange du menu latéral (dépôts à vérifier, refus à consulter).
  revalidatePath("/", "layout");
};

/** Une alerte ne doit jamais faire échouer le dépôt ou le traitement déjà enregistré : l'échec est journalisé. */
async function alerter(destinataires: number[], niveau: Niveau, intitule: string, lien: string, corps: string) {
  for (const destinataire of destinataires) {
    try {
      // Action attendue (pastille orange du menu), sauf une validation (verte), simple information.
      await creerAlerte({ destinataire, module: "ADP", niveau, intitule: intitule.slice(0, 200), lien, corps, pastille: niveau !== "VERT" });
    } catch (e) {
      console.error("alerte document administratif", destinataire, e);
    }
  }
}

async function liste(matricule: number, message?: string): Promise<ResultatDocuments> {
  return { ok: true, documents: await lireDocuments(matricule), message };
}

/**
 * Étape 1 du dépôt : déclare le document (catégorie, fichier, message). `espace` RH (onglet « Dossier personnel ») :
 * réservé au service RH / RH_ADMIN, document validé à la date du jour ; SALARIE (« Mon dossier ») : ses propres
 * documents uniquement, en attente de vérification.
 */
export async function commencerDocument(
  matricule: number,
  espace: "SALARIE" | "RH",
  brut: { categorie: string; libelle_autre: string; nom_fichier: string; taille: number; message: string },
): Promise<Resultat<{ id: number }>> {
  const u = await exigerUtilisateur();
  const m = idPositif(matricule);
  if (!m || (espace === "RH" ? !accesContrats(u) : u.id !== m)) return { ok: false, erreur: "Dépôt non autorisé." };
  // Types actifs du Paramétrage uniquement (un type désactivé n'est plus proposé au dépôt).
  if (!brut || !codeAutorise((await lireReferentiels()).documents, String(brut.categorie ?? ""))) {
    return { ok: false, erreur: "Choisissez la catégorie du document." };
  }
  const libelle = brut.categorie === "AUTRE" ? texte(brut.libelle_autre, LONGUEUR_LIBELLE) : "";
  if (brut.categorie === "AUTRE" && !libelle) return { ok: false, erreur: "Précisez le libellé du justificatif." };
  if (libelle.length > LONGUEUR_LIBELLE) return { ok: false, erreur: `Le libellé ne peut pas dépasser ${LONGUEUR_LIBELLE} caractères.` };
  const nom = String(brut.nom_fichier ?? "").trim().replace(/[\\/]/g, "_").slice(0, 200);
  const taille = Number(brut.taille);
  const erreur = erreurFichier({ name: nom, size: Number.isSafeInteger(taille) ? taille : 0 });
  if (erreur || !nom) return { ok: false, erreur: erreur ?? "Fichier invalide." };
  const message = texte(brut.message, LONGUEUR_MESSAGE);
  if (message.length > LONGUEUR_MESSAGE) return { ok: false, erreur: `Le message ne peut pas dépasser ${LONGUEUR_MESSAGE} caractères.` };

  const { rows } = await db().query<{ id: number }>(
    `insert into public.adp_documents (matricule, categorie, libelle_autre, nom_fichier, type_mime, taille_octets, message_salarie, depose_par)
     select c.id_collaborateur, $2, $3, $4, $5, $6, $7, $8 from public.collaborateurs c
      where c.id_collaborateur = $1 and (($9::boolean and ${salarieConserve("c")}) or ${PRESENT})
     returning id::int`,
    [m, brut.categorie, libelle || null, nom, typeDocument(nom), taille, message || null, u.id, espace === "RH"],
  );
  if (!rows[0]) return { ok: false, erreur: "Salarié introuvable." };
  await db().query("update public.adp_documents set url_fichier = $2 where id = $1", [
    rows[0].id,
    `adp-documents/${m}/${rows[0].id}/${encodeURIComponent(nom)}`,
  ]);
  return { ok: true, id: rows[0].id };
}

/** Étape 2 : morceau suivant (dans l'ordre), par l'auteur du dépôt, sans jamais dépasser la taille déclarée. */
export async function ajouterMorceauDocument(f: FormData): Promise<Resultat> {
  const u = await exigerUtilisateur();
  const id = idPositif(f.get("id"));
  const rang = Number(f.get("rang"));
  const morceau = f.get("morceau");
  if (!id || !Number.isSafeInteger(rang) || rang < 0 || !(morceau instanceof Blob)) return { ok: false, erreur: "Envoi du fichier invalide." };
  if (morceau.size === 0 || morceau.size > TAILLE_MORCEAU_DOCUMENT) return { ok: false, erreur: "Morceau de fichier invalide." };
  const contenu = Buffer.from(await morceau.arrayBuffer());
  const { rowCount } = await db().query(
    `insert into public.adp_documents_morceaux (id_document, rang, contenu)
     select d.id, $2::int, $3::bytea from public.adp_documents d
      where d.id = $1 and d.depose_par = $4 and d.statut = 'TELEVERSEMENT'
        and $2::int = (select count(*) from public.adp_documents_morceaux k where k.id_document = d.id)
        and (select coalesce(sum(octet_length(k.contenu)), 0) from public.adp_documents_morceaux k where k.id_document = d.id) + $5::int <= d.taille_octets`,
    [id, rang, contenu, u.id, contenu.length],
  );
  return rowCount ? { ok: true } : { ok: false, erreur: "Le fichier dépasse la taille annoncée ou l'envoi a expiré." };
}

/**
 * Étape 3 : contrôle du fichier complet (taille exacte, 10 Mo au plus, signature PDF / JPG / PNG), puis passage
 * en « En attente de vérification » (salarié) ou « Validé » à la date du jour (dépôt RH).
 */
export async function finaliserDocument(id: number): Promise<ResultatDocuments> {
  const u = await exigerUtilisateur();
  const idd = idPositif(id);
  if (!idd) return { ok: false, erreur: "Document introuvable." };
  const controle = await controlerTeleversement(idd, u.id);
  if (!controle.ok) return controle;
  const d = controle.d;
  const abandon = async (erreur: string): Promise<ResultatDocuments> => {
    await db().query("delete from public.adp_documents where id = $1", [idd]);
    return { ok: false, erreur };
  };
  // Dépôt RH : uniquement par le service RH / RH_ADMIN, revérifié ici.
  const valide = d.rh && accesContrats(u);
  if (d.rh && !valide) return abandon("Dépôt non autorisé.");
  const { rows: maj } = await db().query<{ categorie: CategorieDocument; libelle_autre: string | null; nom: string; prenom: string }>(
    `update public.adp_documents d
        set statut = $2, date_depot = now(), date_validation = case when $2 = 'VALIDE' then now() end,
            traite_par = case when $2 = 'VALIDE' then $3::int end
       from public.collaborateurs c
      where d.id = $1 and c.id_collaborateur = d.matricule
      returning d.categorie, d.libelle_autre, c.nom, c.prenom`,
    [idd, valide ? "VALIDE" : "EN_ATTENTE", u.id],
  );
  actualiser();
  // Dépôt du salarié : alerte orange (action requise) à son RH référent et à son RRH référent.
  if (!valide && maj[0]) {
    const qui = `${maj[0].prenom} ${nomPropre(maj[0].nom)}`;
    const categorie = libelleCategorie(maj[0], (await lireReferentiels()).documents);
    await alerter(
      await lireReferents(d.matricule),
      "ORANGE",
      `Nouveau justificatif déposé par ${qui} (${categorie}) en attente de validation`,
      lienDocumentRh(idd),
      `${qui} (matricule ${d.matricule}) a déposé un document « ${categorie} ».\nIl est en attente de validation dans Communication > Suivi document.`,
    );
  }
  return liste(d.matricule, valide ? "Document déposé et validé à la date du jour." : "Document déposé : il est en attente de vérification par le service RH.");
}

/** Abandon d'un dépôt en cours (erreur réseau, annulation). */
export async function abandonnerDocument(id: number): Promise<void> {
  const u = await exigerUtilisateur();
  const idd = idPositif(id);
  if (idd) await db().query("delete from public.adp_documents where id = $1 and depose_par = $2 and statut = 'TELEVERSEMENT'", [idd, u.id]);
}

/** Lecture d'un morceau (consultation / téléchargement) : le salarié concerné, le service RH et RH_ADMIN. */
export async function lireMorceauDocument(id: number, rang: number): Promise<Resultat<{ base64: string }>> {
  const u = await exigerUtilisateur();
  const idd = idPositif(id);
  if (!idd || !Number.isSafeInteger(rang) || rang < 0) return { ok: false, erreur: "Document introuvable." };
  const { rows } = await db().query<{ matricule: number; contenu: Buffer }>(
    `select d.matricule, k.contenu from public.adp_documents d
       join public.adp_documents_morceaux k on k.id_document = d.id and k.rang = $2
       join public.collaborateurs c on c.id_collaborateur = d.matricule and ${salarieConserve("c")}
      where d.id = $1 and d.statut <> 'TELEVERSEMENT'`,
    [idd, rang],
  );
  const r = rows[0];
  if (!r || !accesDocuments(u, r.matricule)) return { ok: false, erreur: "Document introuvable ou inaccessible." };
  return { ok: true, base64: r.contenu.toString("base64") };
}

/** Suppression par le salarié de son propre document, tant qu'il n'est pas validé. */
export async function supprimerDocument(id: number): Promise<ResultatDocuments> {
  const u = await exigerUtilisateur();
  const idd = idPositif(id);
  if (!idd) return { ok: false, erreur: "Document introuvable." };
  // Un fichier joint à une demande du RH en cours de vérification (ou validée) reste attaché à cette demande.
  const lie = (await demandesDisponibles())
    ? " and not exists (select 1 from public.adp_demandes_documents q where q.id_document = adp_documents.id and q.statut in ('DEPOSE', 'VALIDE'))"
    : "";
  const { rowCount } = await db().query(
    `delete from public.adp_documents where id = $1 and matricule = $2 and statut in ('EN_ATTENTE', 'REFUSE')${lie}`,
    [idd, u.id],
  );
  if (!rowCount) return { ok: false, erreur: "Ce document ne peut pas être supprimé (déjà validé, joint à une demande du service RH ou introuvable)." };
  // Document disparu : plus rien à consulter, ni pour le salarié (refus) ni pour les RH (dépôt à vérifier).
  await acquitterPourTous("ADP", [lienDocumentSalarie(idd), lienDocumentRh(idd)]);
  actualiser();
  return liste(u.id, "Document supprimé.");
}

/**
 * Traitement RH d'un document en attente : « Valider » (date de validation du jour) ou « Refuser » (motif obligatoire,
 * date de refus du jour). Jamais sur ses propres documents.
 */
export async function traiterDocument(id: number, decision: "VALIDE" | "REFUSE", motif = ""): Promise<ResultatDocuments> {
  const u = await exigerUtilisateur();
  if (!accesContrats(u)) return { ok: false, erreur: "Action réservée au service RH." };
  const idd = idPositif(id);
  if (!idd || (decision !== "VALIDE" && decision !== "REFUSE")) return { ok: false, erreur: "Document introuvable." };
  const raison = texte(motif, LONGUEUR_MESSAGE);
  if (decision === "REFUSE" && !raison) return { ok: false, erreur: "Saisissez le motif du refus." };
  if (raison.length > LONGUEUR_MESSAGE) return { ok: false, erreur: `Le motif ne peut pas dépasser ${LONGUEUR_MESSAGE} caractères.` };
  // Un fichier joint à une demande du RH : la demande suit la même décision (même requête, donc même transaction).
  const suivi = (await demandesDisponibles())
    ? `, demande as (
         update public.adp_demandes_documents q
            set statut = $2, motif_refus = case when $2 = 'REFUSE' then $3 end, traite_par = $4, date_traitement = now(), updated_at = now()
          where q.id_document in (select id from doc) and q.statut = 'DEPOSE'
          returning q.id)`
    : "";
  const { rows } = await db().query<{ matricule: number; categorie: CategorieDocument; libelle_autre: string | null; date_depot: Date; id_demande?: number | null }>(
    `with doc as (update public.adp_documents
        set statut = $2,
            date_validation = case when $2 = 'VALIDE' then now() end,
            date_refus = case when $2 = 'REFUSE' then now() end,
            motif_refus = case when $2 = 'REFUSE' then $3 end,
            traite_par = $4
      where id = $1 and statut = 'EN_ATTENTE' and matricule <> $4
        and exists (select 1 from public.collaborateurs c where c.id_collaborateur = adp_documents.matricule and ${salarieConserve("c")})
      returning id, matricule, categorie, libelle_autre, date_depot)${suivi}
     select matricule, categorie, libelle_autre, date_depot${suivi ? ", (select id::int from demande limit 1) as id_demande" : ""} from doc`,
    [idd, decision, raison || null, u.id],
  );
  const r = rows[0];
  if (!r) return { ok: false, erreur: "Ce document n'est plus en attente de vérification (ou il vous concerne)." };
  // Document traité : sa notification « à vérifier » passe en lu pour tous les RH notifiés.
  // De même pour une ancienne notification du salarié sur ce document ou cette demande, remplacée par la décision.
  await acquitterPourTous("ADP", [lienDocumentRh(idd), lienDocumentSalarie(idd), ...(r.id_demande ? [lienDemandeRh(r.id_demande), lienDemandeSalarie(r.id_demande)] : [])]);
  actualiser();
  // Alerte au salarié : verte si validé, rouge (avec le motif) si refusé.
  const objet = `Votre document ${libelleCategorie(r, (await lireReferentiels()).documents)} déposé le ${formaterJour(new Date(r.date_depot).toISOString())}`;
  if (decision === "VALIDE") {
    await alerter([r.matricule], "VERT", `${objet} a été validé par le service RH`, MES_DOCUMENTS,
      `${objet} a été validé par le service RH.\nVous le retrouvez dans Mon dossier > Mes documents administratifs.`);
  } else {
    await alerter([r.matricule], "ROUGE", `${objet} a été refusé. Motif : ${raison}`, r.id_demande ? lienDemandeSalarie(r.id_demande) : lienDocumentSalarie(idd),
      `${objet} a été refusé.\nMotif : ${raison}\n\nVous pouvez déposer un nouveau document dans Mon dossier > Mes documents administratifs.`);
  }
  return liste(r.matricule, decision === "VALIDE" ? "Document validé." : "Document refusé : le motif est visible par le salarié.");
}

/**
 * « Relancer » (Suivi document, service RH) : alerte orange au salarié sur un document ou une demande en attente ou refusé. Elle remplace la
 * précédente encore non lue. Jamais pour soi, ni pour un salarié sorti.
 */
export async function relancerDocument(nature: "document" | "demande", id: number): Promise<ResultatRelance> {
  const u = await exigerUtilisateur();
  if (!accesContrats(u)) return { ok: false, erreur: "Action réservée au service RH." };
  const idd = idPositif(id);
  const demande = nature === "demande";
  if (!idd || (!demande && nature !== "document") || (demande && !(await demandesDisponibles()))) return { ok: false, erreur: "Document introuvable." };
  type Ligne = { matricule: number; prenom: string; nom: string; categorie: CategorieDocument; libelle_autre: string | null; statut: string; date: Date; motif: string | null };
  const { rows } = await db().query<Ligne>(
    demande
      ? `select c.id_collaborateur as matricule, c.prenom, c.nom, q.type_document_code as categorie, q.libelle_autre, q.statut, q.created_at as date, q.motif_refus as motif
           from public.adp_demandes_documents q join public.collaborateurs c on c.id_collaborateur = q.salarie_id and ${PRESENT}
          where q.id = $1 and q.statut <> 'VALIDE' and c.id_collaborateur <> $2`
      : `select c.id_collaborateur as matricule, c.prenom, c.nom, d.categorie, d.libelle_autre, d.statut, d.date_depot as date, d.motif_refus as motif
           from public.adp_documents d join public.collaborateurs c on c.id_collaborateur = d.matricule and ${PRESENT}
          where d.id = $1 and d.statut in ('EN_ATTENTE', 'REFUSE') and c.id_collaborateur <> $2`,
    [idd, u.id],
  );
  const r = rows[0];
  if (!r) return { ok: false, erreur: "Relance impossible : ce document n'est plus en attente ni refusé, ou le salarié est sorti." };
  const quoi = `« ${libelleCategorie(r, (await lireReferentiels()).documents)} »`;
  const jour = formaterJour(new Date(r.date).toISOString());
  const [intitule, corps] =
    r.statut === "REFUSE"
      ? [`Relance : document ${quoi} refusé, à déposer de nouveau`, `Votre document ${quoi} a été refusé.${r.motif ? `\nMotif : ${r.motif}` : ""}\n\nMerci d'en déposer un nouveau dans Mon dossier > Mes documents.`]
      : demande && r.statut === "EN_ATTENTE"
        ? [`Relance : document ${quoi} attendu`, `Le service RH attend toujours votre document ${quoi}, demandé le ${jour}.\n\nMerci d'y répondre dans Mon dossier > Mes documents.`]
        : [`Relance : votre document ${quoi} est à vérifier`, `Votre document ${quoi}, déposé ou demandé le ${jour}, n'est pas encore validé.\n\nMerci de vérifier dans Mon dossier > Mes documents qu'il est complet et lisible, et de le remplacer si besoin.`];
  const lien = demande ? lienDemandeSalarie(idd) : lienDocumentSalarie(idd);
  await acquitterPourTous("ADP", [lien]);
  try {
    await creerAlerte({ destinataire: r.matricule, module: "ADP", niveau: "ORANGE", intitule: intitule.slice(0, 200), lien, corps, pastille: true });
  } catch (e) {
    console.error("relance document", r.matricule, e);
    return { ok: false, erreur: "La relance n'a pas pu être envoyée. Réessayez." };
  }
  actualiser();
  return { ok: true, message: `${r.prenom} ${nomPropre(r.nom)} est relancé(e) pour ${quoi}.` };
}

/** Date d'expiration d'un document (service RH) ; vide : aucune. Un document validé dont la date est passée devient « Expiré » pour le salarié. */
export async function definirExpiration(id: number, date: string): Promise<ResultatRelance> {
  const u = await exigerUtilisateur();
  if (!accesContrats(u)) return { ok: false, erreur: "Action réservée au service RH." };
  if (!(await expirationDisponible())) return { ok: false, erreur: "La base de données n'est pas encore à jour (migration 0065)." };
  const idd = idPositif(id);
  if (!idd) return { ok: false, erreur: "Document introuvable." };
  if (date !== "" && (!estDate(date) || date < "2000-01-01" || date > "2100-12-31")) return { ok: false, erreur: "Date d'expiration invalide." };
  const { rowCount } = await db().query(
    `update public.adp_documents d set date_expiration = nullif($2, '')::date
      where d.id = $1 and d.statut <> 'TELEVERSEMENT' and d.matricule <> $3
        and exists (select 1 from public.collaborateurs c where c.id_collaborateur = d.matricule and ${salarieConserve("c")})`,
    [idd, date, u.id],
  );
  if (!rowCount) return { ok: false, erreur: "Document introuvable." };
  actualiser();
  return { ok: true, message: date ? `Date d'expiration enregistrée : ${date.split("-").reverse().join("/")}.` : "Date d'expiration retirée." };
}
