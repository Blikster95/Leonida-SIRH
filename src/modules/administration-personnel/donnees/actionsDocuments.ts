"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { exigerUtilisateur, PRESENT } from "@/core/auth/session";
import { accesContrats } from "./contrats";
import { creerAlerte, type Niveau } from "@/core/alertes";
import { nomPropre } from "@/core/auth/identite";
import { accesDocuments, lireDocuments, lireReferents } from "./documents";
import {
  CATEGORIES_DOCUMENT,
  FILE_DOCUMENTS,
  formaterJour,
  libelleCategorie,
  LONGUEUR_LIBELLE,
  LONGUEUR_MESSAGE,
  TAILLE_MAX_DOCUMENT,
  TAILLE_MORCEAU_DOCUMENT,
  erreurFichier,
  typeDocument,
  type CategorieDocument,
  type ResultatDocuments,
} from "./reglesDocuments";

type Resultat<T = object> = ({ ok: true } & T) | { ok: false; erreur: string };

const entier = (v: unknown) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};
const texte = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max + 1);

/** Signature réelle du fichier (premiers octets) : PDF, JPEG ou PNG, cohérente avec l'extension. */
function signatureValide(debut: Buffer, type: string) {
  if (type === "application/pdf") return debut.subarray(0, 5).toString("latin1") === "%PDF-";
  if (type === "image/jpeg") return debut[0] === 0xff && debut[1] === 0xd8 && debut[2] === 0xff;
  if (type === "image/png") return debut.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return false;
}

const actualiser = () => {
  revalidatePath("/administration/mon-dossier");
  revalidatePath("/administration/dossiers-personnels", "layout");
  revalidatePath(FILE_DOCUMENTS);
};

/** Une alerte ne doit jamais faire échouer le dépôt ou le traitement déjà enregistré : l'échec est journalisé. */
async function alerter(destinataires: number[], niveau: Niveau, intitule: string, lien: string, corps: string) {
  for (const destinataire of destinataires) {
    try {
      await creerAlerte({ destinataire, module: "ADP", niveau, intitule: intitule.slice(0, 200), lien, corps });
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
  const m = entier(matricule);
  if (!m || (espace === "RH" ? !accesContrats(u) : u.id !== m)) return { ok: false, erreur: "Dépôt non autorisé." };
  if (!brut || !(brut.categorie in CATEGORIES_DOCUMENT)) return { ok: false, erreur: "Choisissez la catégorie du document." };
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
      where c.id_collaborateur = $1 and ($9::boolean or ${PRESENT})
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
  const id = entier(f.get("id"));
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
  const idd = entier(id);
  if (!idd) return { ok: false, erreur: "Document introuvable." };
  const { rows } = await db().query<{ matricule: number; type_mime: string; taille_octets: number; recu: string; debut: Buffer | null; rh: boolean }>(
    `select d.matricule, d.type_mime, d.taille_octets,
            (select coalesce(sum(octet_length(k.contenu)), 0) from public.adp_documents_morceaux k where k.id_document = d.id) as recu,
            (select substring(k.contenu from 1 for 8) from public.adp_documents_morceaux k where k.id_document = d.id and k.rang = 0) as debut,
            d.depose_par <> d.matricule as rh
       from public.adp_documents d where d.id = $1 and d.depose_par = $2 and d.statut = 'TELEVERSEMENT'`,
    [idd, u.id],
  );
  const d = rows[0];
  if (!d) return { ok: false, erreur: "Ce dépôt n'existe plus : recommencez." };
  const abandon = async (erreur: string): Promise<ResultatDocuments> => {
    await db().query("delete from public.adp_documents where id = $1", [idd]);
    return { ok: false, erreur };
  };
  if (Number(d.recu) !== d.taille_octets || d.taille_octets > TAILLE_MAX_DOCUMENT) return abandon("Le fichier n'a pas été reçu en entier : recommencez le dépôt.");
  if (!d.debut || !signatureValide(d.debut, d.type_mime)) {
    return abandon("Le contenu du fichier ne correspond pas à un PDF, JPG ou PNG valide.");
  }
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
    const categorie = libelleCategorie(maj[0]);
    await alerter(
      await lireReferents(d.matricule),
      "ORANGE",
      `Nouveau justificatif déposé par ${qui} (${categorie}) en attente de validation`,
      FILE_DOCUMENTS,
      `${qui} (matricule ${d.matricule}) a déposé un document « ${categorie} ».\nIl est en attente de validation dans Administration du personnel > Documents salariés.`,
    );
  }
  return liste(d.matricule, valide ? "Document déposé et validé à la date du jour." : "Document déposé : il est en attente de vérification par le service RH.");
}

/** Abandon d'un dépôt en cours (erreur réseau, annulation). */
export async function abandonnerDocument(id: number): Promise<void> {
  const u = await exigerUtilisateur();
  const idd = entier(id);
  if (idd) await db().query("delete from public.adp_documents where id = $1 and depose_par = $2 and statut = 'TELEVERSEMENT'", [idd, u.id]);
}

/** Lecture d'un morceau (consultation / téléchargement) : le salarié concerné, le service RH et RH_ADMIN. */
export async function lireMorceauDocument(id: number, rang: number): Promise<Resultat<{ base64: string }>> {
  const u = await exigerUtilisateur();
  const idd = entier(id);
  if (!idd || !Number.isSafeInteger(rang) || rang < 0) return { ok: false, erreur: "Document introuvable." };
  const { rows } = await db().query<{ matricule: number; contenu: Buffer }>(
    `select d.matricule, k.contenu from public.adp_documents d
       join public.adp_documents_morceaux k on k.id_document = d.id and k.rang = $2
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
  const idd = entier(id);
  if (!idd) return { ok: false, erreur: "Document introuvable." };
  const { rowCount } = await db().query(
    "delete from public.adp_documents where id = $1 and matricule = $2 and statut in ('EN_ATTENTE', 'REFUSE')",
    [idd, u.id],
  );
  if (!rowCount) return { ok: false, erreur: "Ce document ne peut pas être supprimé (déjà validé ou introuvable)." };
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
  const idd = entier(id);
  if (!idd || (decision !== "VALIDE" && decision !== "REFUSE")) return { ok: false, erreur: "Document introuvable." };
  const raison = texte(motif, LONGUEUR_MESSAGE);
  if (decision === "REFUSE" && !raison) return { ok: false, erreur: "Saisissez le motif du refus." };
  if (raison.length > LONGUEUR_MESSAGE) return { ok: false, erreur: `Le motif ne peut pas dépasser ${LONGUEUR_MESSAGE} caractères.` };
  const { rows } = await db().query<{ matricule: number; categorie: CategorieDocument; libelle_autre: string | null; date_depot: Date }>(
    `update public.adp_documents
        set statut = $2,
            date_validation = case when $2 = 'VALIDE' then now() end,
            date_refus = case when $2 = 'REFUSE' then now() end,
            motif_refus = case when $2 = 'REFUSE' then $3 end,
            traite_par = $4
      where id = $1 and statut = 'EN_ATTENTE' and matricule <> $4
      returning matricule, categorie, libelle_autre, date_depot`,
    [idd, decision, raison || null, u.id],
  );
  const r = rows[0];
  if (!r) return { ok: false, erreur: "Ce document n'est plus en attente de vérification (ou il vous concerne)." };
  actualiser();
  // Alerte au salarié : verte si validé, rouge (avec le motif) si refusé.
  const objet = `Votre document ${libelleCategorie(r)} déposé le ${formaterJour(new Date(r.date_depot).toISOString())}`;
  if (decision === "VALIDE") {
    await alerter([r.matricule], "VERT", `${objet} a été validé par le service RH`, "/administration/mon-dossier",
      `${objet} a été validé par le service RH.\nVous le retrouvez dans Mon dossier > Mes documents administratifs.`);
  } else {
    await alerter([r.matricule], "ROUGE", `${objet} a été refusé. Motif : ${raison}`, "/administration/mon-dossier",
      `${objet} a été refusé.\nMotif : ${raison}\n\nVous pouvez déposer un nouveau document dans Mon dossier > Mes documents administratifs.`);
  }
  return liste(r.matricule, decision === "VALIDE" ? "Document validé." : "Document refusé : le motif est visible par le salarié.");
}
