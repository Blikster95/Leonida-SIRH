"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { creerAlerte } from "@/core/alertes";
import { exigerUtilisateur, type Utilisateur } from "@/core/auth/session";
import { db, enTransaction } from "@/core/db";
import { aujourdhuiParis, idPositif } from "@/core/outils";
import { salarieConserve } from "@/core/securite";
import { MES_DOCUMENTS } from "./chemins";
import { CONTRACTUELS_INDISPONIBLES, contractuelsDisponibles, genererContractuel, periodeContratInitial } from "./contractuels";
import { accesContrats } from "./contrats";
import { controlerTeleversement } from "./documents";
import { LONGUEUR_MOTIF_CDD, TYPES_CONTRACTUELS, type ResultatContractuel, type TypeContractuel } from "./reglesContractuels";
import { estDate } from "./reglesContrat";
import { TAILLE_MORCEAU_DOCUMENT, erreurFichier, typeDocument } from "./reglesDocuments";

type Refus = { ok: false; erreur: string };
const refus = (erreur: string): Refus => ({ ok: false, erreur });
const INTROUVABLE = "Document introuvable, ou déjà signé : rechargez la page.";

/** Service RH et RH_ADMIN, base à jour ; sinon le message de refus. */
async function verifier(): Promise<Utilisateur | Refus> {
  const u = await exigerUtilisateur();
  if (!accesContrats(u)) return refus("Action réservée au service RH.");
  return (await contractuelsDisponibles()) ? u : refus(CONTRACTUELS_INDISPONIBLES);
}
/** Fiche d'intégration, contrat, « Mes documents » et pastilles. */
const actualiser = () => revalidatePath("/", "layout");

async function generer(u: Utilisateur, periode: number, motif: unknown): Promise<ResultatContractuel> {
  const texte = String(motif ?? "");
  if (texte.trim().length > LONGUEUR_MOTIF_CDD) return refus(`Le motif ne peut pas dépasser ${LONGUEUR_MOTIF_CDD} caractères.`);
  const r = await genererContractuel(u, periode, texte);
  if (r.ok) actualiser();
  return r;
}

/** « Générer » le contrat ou l'avenant d'une période de contrat, ou le générer de nouveau tant qu'il n'est pas signé. */
export async function genererDocument(periode: number, motifCdd = ""): Promise<ResultatContractuel> {
  const u = await verifier();
  if ("ok" in u) return u;
  const id = idPositif(periode);
  return id ? generer(u, id, motifCdd) : refus("Période de contrat introuvable.");
}

/** « Générer le contrat de travail », juste après l'embauche (module Parcours). */
export async function genererContratEmbauche(salarie: number, motifCdd = ""): Promise<ResultatContractuel> {
  const u = await verifier();
  if ("ok" in u) return u;
  const id = idPositif(salarie);
  const periode = id ? await periodeContratInitial(id) : null;
  return periode ? generer(u, periode, motifCdd) : refus("Contrat introuvable.");
}

/** « Marquer comme envoyé » : le PDF a été remis au salarié pour signature. */
export async function marquerEnvoye(document: number): Promise<ResultatContractuel> {
  const u = await verifier();
  if ("ok" in u) return u;
  const id = idPositif(document);
  const { rowCount } = await db().query(
    `update public.documents_generes g set statut = 'ENVOYE', envoye_le = now()
      where g.id = $1 and g.statut = 'EN_ATTENTE' and g.id_collaborateur <> $2
        and exists (select 1 from public.collaborateurs c where c.id_collaborateur = g.id_collaborateur and ${salarieConserve("c")})`,
    [id, u.id],
  );
  if (!id || !rowCount) return refus(INTROUVABLE);
  actualiser();
  return { ok: true, id, message: "Document marqué « Envoyé pour signature »." };
}

/** Exemplaire signé, étape 1 : déclare le PDF ; il est ensuite envoyé par `ajouterMorceauDocument`, puis rattaché par `marquerRecu`. */
export async function commencerExemplaireSigne(document: number, nomFichier: string, taille: number): Promise<{ ok: true; id: number } | Refus> {
  const u = await verifier();
  if ("ok" in u) return u;
  const nom = String(nomFichier ?? "").trim().replace(/[\\/]/g, "_").slice(-200);
  const erreur = erreurFichier({ name: nom, size: Number.isSafeInteger(taille) ? taille : 0 });
  if (erreur) return refus(erreur);
  if (typeDocument(nom) !== "application/pdf") return refus("L'exemplaire signé doit être un fichier PDF.");
  const { rows } = await db().query<{ id: number }>(
    `insert into public.adp_documents (matricule, categorie, nom_fichier, type_mime, taille_octets, depose_par)
     select g.id_collaborateur, case when g.type_document = 'avenant_temps_travail' then 'AVENANT_CONTRAT' else 'CONTRAT_TRAVAIL' end, $2, 'application/pdf', $3, $4
       from public.documents_generes g join public.collaborateurs c on c.id_collaborateur = g.id_collaborateur and ${salarieConserve("c")}
      where g.id = $1 and g.statut in ('EN_ATTENTE', 'ENVOYE') and g.id_collaborateur <> $4 returning id::int`,
    [idPositif(document), nom, taille, u.id],
  );
  if (!rows[0]) return refus(INTROUVABLE);
  await db().query("update public.adp_documents set url_fichier = 'adp-documents/' || matricule || '/' || id where id = $1", [rows[0].id]);
  return { ok: true, id: rows[0].id };
}

/** Sans exemplaire scanné : le PDF généré est copié dans les documents du salarié. */
async function archiverGenere(c: PoolClient, document: number, auteur: number): Promise<number> {
  const { rows } = await c.query<{ id: number }>(
    `insert into public.adp_documents (matricule, categorie, nom_fichier, type_mime, taille_octets, depose_par)
     select id_collaborateur, case when type_document = 'avenant_temps_travail' then 'AVENANT_CONTRAT' else 'CONTRAT_TRAVAIL' end, nom_fichier, 'application/pdf', octet_length(pdf), $2
       from public.documents_generes where id = $1 returning id::int`,
    [document, auteur],
  );
  const { id } = rows[0];
  await c.query(
    `insert into public.adp_documents_morceaux (id_document, rang, contenu)
     select $2, r, substring(g.pdf from r * $3::int + 1 for $3::int)
       from public.documents_generes g, generate_series(0, (octet_length(g.pdf) - 1) / $3::int) r where g.id = $1`,
    [document, id, TAILLE_MORCEAU_DOCUMENT],
  );
  await c.query("update public.adp_documents set url_fichier = 'adp-documents/' || matricule || '/' || id where id = $1", [id]);
  return id;
}

/**
 * « Marquer comme reçu / signé » : date de signature et, si fourni, exemplaire signé déjà envoyé (`exemplaire`). Le document est archivé et
 * validé dans « Mon dossier > Mes documents » du salarié, qui en est prévenu.
 */
export async function marquerRecu(document: number, dateSignature: string, exemplaire: number | null): Promise<ResultatContractuel> {
  const u = await verifier();
  if ("ok" in u) return u;
  const id = idPositif(document);
  const idSigne = exemplaire === null ? null : idPositif(exemplaire);
  if (!id || (exemplaire !== null && !idSigne)) return refus(INTROUVABLE);
  if (!estDate(dateSignature)) return refus("Saisissez la date de signature.");
  if (dateSignature > aujourdhuiParis()) return refus("La date de signature ne peut pas être dans le futur.");
  if (idSigne) {
    const controle = await controlerTeleversement(idSigne, u.id);
    if (!controle.ok) return controle;
  }
  const r = await enTransaction(async (c) => {
    const { rows } = await c.query<{ salarie: number; type: TypeContractuel; genere: string }>(
      `select g.id_collaborateur as salarie, g.type_document as type, (g.genere_le at time zone 'Europe/Paris')::date::text as genere
         from public.documents_generes g join public.collaborateurs k on k.id_collaborateur = g.id_collaborateur and ${salarieConserve("k")}
        where g.id = $1 and g.statut in ('EN_ATTENTE', 'ENVOYE') and g.id_collaborateur <> $2 for update of g`,
      [id, u.id],
    );
    const g = rows[0];
    if (!g) return refus(INTROUVABLE);
    if (dateSignature < g.genere) return refus(`La date de signature ne peut pas précéder la génération du document (${g.genere.split("-").reverse().join("/")}).`);
    const archive = idSigne ?? (await archiverGenere(c, id, u.id));
    const { rowCount } = await c.query(
      `update public.adp_documents set statut = 'VALIDE', date_depot = now(), date_validation = now(), traite_par = $2
        where id = $1 and matricule = $3 and depose_par = $2 and statut = 'TELEVERSEMENT' and categorie = $4`,
      [archive, u.id, g.salarie, TYPES_CONTRACTUELS[g.type].categorie],
    );
    if (!rowCount) throw new Error("Archivage du document signé impossible");
    await c.query("update public.documents_generes set statut = 'SIGNE', date_signature = $2::date, recu_par = $3, recu_le = now(), id_document = $4 where id = $1", [id, dateSignature, u.id, archive]);
    return { ok: true as const, ...g };
  });
  if (!r.ok) {
    if (idSigne) await db().query("delete from public.adp_documents where id = $1 and depose_par = $2 and statut = 'TELEVERSEMENT'", [idSigne, u.id]);
    return r;
  }
  // Une alerte ne doit jamais faire échouer l'archivage déjà enregistré.
  const quoi = r.type === "avenant_temps_travail" ? "avenant de changement de temps de travail" : "contrat de travail";
  await creerAlerte({
    destinataire: r.salarie, module: "ADP", niveau: "VERT", intitule: `Votre ${quoi} signé est disponible dans vos documents`, lien: MES_DOCUMENTS,
    corps: `Votre ${quoi}, signé le ${dateSignature.split("-").reverse().join("/")}, est rangé dans Mon dossier > Mes documents.`,
  }).catch((e: unknown) => console.error("alerte document signé", r.salarie, e));
  actualiser();
  return { ok: true, id, message: "Document reçu et signé : il est rangé dans « Mon dossier > Mes documents » du salarié." };
}
