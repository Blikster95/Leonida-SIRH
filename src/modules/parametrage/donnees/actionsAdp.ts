"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import type { Utilisateur } from "@/core/auth/session";
import { enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { exigerRhAdmin } from "./droits";
import { journaliser } from "./historique";
import type { EtatAction, SectionHistorique } from "./types";
import {
  CODE_SERVICE,
  CODE_SERVICE_PROTEGE,
  LONGUEURS,
  REFERENTIELS,
  TYPES_MOTIF,
  cleComparaison,
  codeDepuis,
  type Referentiel,
  type TypeMotif,
} from "./typesAdp";

/*
 * Référentiels de l'Administration du personnel (migration 0035), réservés aux RH / Admin.
 * Jamais de suppression : la désactivation retire l'élément des menus de l'ADP sans toucher aux fiches.
 * Un renommage de poste ou de site, un changement de code de service, sont reportés sur les fiches qui les portent.
 * Chaque action est inscrite dans le journal du Paramétrage (migration 0036), dans la même transaction.
 */

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();
const coche = (f: FormData, cle: string) => f.get(cle) === "on";
const estDoublon = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: string }).code === "23505";
const ok = (message: string): EtatAction => ({ ok: true, message, jeton: Date.now() });
const refus = (erreur: string, champ?: string): EtatAction => ({ ok: false, erreur, ...(champ ? { champ } : {}) });
const ouiNon = (b: boolean) => (b ? "oui" : "non");

/** Référentiels identifiés par un code texte. */
const TABLES_CODE = {
  services: "public.param_adp_services",
  documents: "public.param_adp_types_documents",
  tickets: "public.param_adp_categories_tickets",
  mutuelle: "public.param_adp_regimes_mutuelle",
  prevoyance: "public.param_adp_regimes_prevoyance",
  motifs: "public.param_adp_motifs_protection",
} as const;
type RefCode = keyof typeof TABLES_CODE;
const aCode = (r: Referentiel): r is RefCode => r in TABLES_CODE;
const TABLE: Record<Referentiel, string> = { ...TABLES_CODE, postes: "public.adp_postes", sites: "public.param_adp_sites" };
/** Colonne du libellé, et clé envoyée par l'écran (code, ou id des postes et sites). */
const COL_LIBELLE = (r: Referentiel) => (r === "postes" ? "intitule" : "libelle");
const COL_CLE = (r: Referentiel) => (aCode(r) ? "code" : "id::text");

/** Vocabulaire des messages et du journal, par référentiel. */
const NOMS: Record<Referentiel, { section: SectionHistorique; un: string; le: string; intitule: string; Nom: string }> = {
  services: { section: "Services", un: "un service", le: "le service", intitule: "intitulé", Nom: "Service" },
  postes: { section: "Postes", un: "un poste", le: "le poste", intitule: "intitulé", Nom: "Poste" },
  sites: { section: "Sites", un: "un site", le: "le site", intitule: "intitulé", Nom: "Site" },
  documents: { section: "Types de documents", un: "un type de document", le: "le type de document", intitule: "intitulé", Nom: "Type de document" },
  tickets: { section: "Catégories de tickets", un: "une catégorie de tickets", le: "la catégorie de tickets", intitule: "intitulée", Nom: "Catégorie" },
  mutuelle: { section: "Mutuelle & Prévoyance", un: "un régime de mutuelle", le: "le régime de mutuelle", intitule: "intitulé", Nom: "Régime de mutuelle" },
  prevoyance: { section: "Mutuelle & Prévoyance", un: "un régime de prévoyance", le: "le régime de prévoyance", intitule: "intitulé", Nom: "Régime de prévoyance" },
  motifs: { section: "Mutuelle & Prévoyance", un: "un motif", le: "le motif", intitule: "intitulé", Nom: "Motif" },
};

function rafraichir() {
  revalidatePath("/parametrage");
  revalidatePath("/administration", "layout");
}

/** Code libre dans la table : le code généré, suivi de _2, _3… s'il est déjà pris. */
async function codeLibre(client: PoolClient, table: string, base: string) {
  const { rows } = await client.query<{ code: string }>(`select code from ${table} where code = $1 or code like $1 || '\\_%'`, [base]);
  const pris = new Set(rows.map((r) => r.code));
  if (!pris.has(base)) return base;
  for (let i = 2; ; i++) {
    const c = `${base.slice(0, 36)}_${i}`;
    if (!pris.has(c)) return c;
  }
}

/**
 * Libellé déjà porté par un autre élément du même référentiel (sans casse, accents ni espaces superflus),
 * l'élément modifié exclu. Renvoie le libellé existant, ou null.
 */
async function homonyme(client: PoolClient, ref: Referentiel, libelle: string, sauf: string): Promise<string | null> {
  const { rows } = await client.query<{ cle: string; libelle: string }>(
    `select ${COL_CLE(ref)} as cle, ${COL_LIBELLE(ref)} as libelle from ${TABLE[ref]}`,
  );
  const c = cleComparaison(libelle);
  return rows.find((r) => r.cle !== sauf && cleComparaison(r.libelle) === c)?.libelle ?? null;
}

const libelleService = async (client: PoolClient, code: string) =>
  (await client.query<{ libelle: string }>("select libelle from public.param_adp_services where code = $1", [code])).rows[0]?.libelle ?? code;

/** « a modifié le poste "Développeur" en "Développeur Fullstack" (service : Informatique → Ventes) ». */
const phraseModification = (le: string, avant: string, apres: string, changements: string[]) =>
  `a modifié ${le} "${avant}"${avant !== apres ? ` en "${apres}"` : ""}${changements.length ? ` (${changements.join(", ")})` : ""}`;

/** Ajoute (champ `cle` vide) ou modifie un élément du référentiel `ref`. */
export async function enregistrerElementAdp(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerRhAdmin();
  const ref = texte(f, "ref") as Referentiel;
  if (!REFERENTIELS.includes(ref)) return refus("Référentiel inconnu.");
  const cle = texte(f, "cle");
  const creation = cle === "";
  const libelle = texte(f, "libelle").replace(/\s+/g, " ");
  const max = LONGUEURS[ref];
  const n = NOMS[ref];
  if (libelle.length < 2 || libelle.length > max) return refus(`Le libellé doit compter entre 2 et ${max} caractères.`, "libelle");

  try {
    const r = await enTransaction<EtatAction>(async (client) => {
      // Verrou du référentiel : deux enregistrements simultanés ne peuvent pas créer le même libellé.
      await client.query(`lock table ${TABLE[ref]} in share row exclusive mode`);
      const existant = await homonyme(client, ref, libelle, cle);
      if (existant) return refus(`Ce libellé est déjà utilisé : « ${existant} » existe déjà dans ${n.section}.`, "libelle");

      if (ref === "postes") return enregistrerPoste(client, u, creation ? null : idPositif(cle), libelle, texte(f, "codeService"));
      if (ref === "sites") {
        const adresse = texte(f, "adresse").replace(/\s+/g, " ");
        if (adresse.length > 160) return refus("La ville / adresse courte compte 160 caractères au plus.");
        return enregistrerSite(client, u, creation ? null : idPositif(cle), libelle, adresse || null);
      }
      if (!aCode(ref)) return refus("Référentiel inconnu.");
      return creation ? ajouterACode(client, u, ref, libelle, f) : modifierACode(client, u, ref, cle, libelle, f);
    });
    if (r?.ok) rafraichir();
    return r;
  } catch (e) {
    if (estDoublon(e))
      return ref === "services" ? refus("Ce code est déjà utilisé par un autre service.", "code") : refus("Ce libellé est déjà utilisé dans ce référentiel.", "libelle");
    throw e;
  }
}

async function ajouterACode(client: PoolClient, u: Utilisateur, ref: RefCode, libelle: string, f: FormData): Promise<EtatAction> {
  const table = TABLES_CODE[ref];
  const n = NOMS[ref];
  const type = texte(f, "type") as TypeMotif;
  if (ref === "motifs" && !(type in TYPES_MOTIF)) return refus("Choisissez le type de motif.");

  let code: string;
  if (ref === "services") {
    code = texte(f, "code").replace(/\s+/g, "").toUpperCase();
    if (!CODE_SERVICE.test(code)) return refus("Le code compte 2 à 20 caractères : majuscules, chiffres ou « _ » (ex. QUALITE).", "code");
    const { rowCount } = await client.query("select 1 from public.param_adp_services where upper(code) = $1", [code]);
    if (rowCount) return refus("Ce code est déjà utilisé par un autre service.", "code");
  } else code = await codeLibre(client, table, codeDepuis(libelle));

  const ordre = `(select coalesce(max(ordre) filter (where ordre < 99), 0) + 1 from ${table})`;
  const details: string[] = [];
  switch (ref) {
    case "documents":
      await client.query(`insert into ${table} (code, libelle, obligatoire, ordre) values ($1, $2, $3, ${ordre})`, [code, libelle, coche(f, "obligatoire")]);
      details.push(`obligatoire : ${ouiNon(coche(f, "obligatoire"))}`);
      break;
    case "mutuelle":
      await client.query(`insert into ${table} (code, libelle, avec_option, avec_famille, ordre) values ($1, $2, $3, $4, ${ordre})`, [
        code,
        libelle,
        coche(f, "avecOption"),
        coche(f, "avecFamille"),
      ]);
      details.push(`avec option : ${ouiNon(coche(f, "avecOption"))}`, `avec famille : ${ouiNon(coche(f, "avecFamille"))}`);
      break;
    case "motifs":
      await client.query(`insert into ${table} (code, type, libelle, ordre) values ($1, $2, $3, ${ordre})`, [code, type, libelle]);
      details.push(`type : ${TYPES_MOTIF[type]}`);
      break;
    default:
      await client.query(`insert into ${table} (code, libelle, ordre) values ($1, $2, ${ordre})`, [code, libelle]);
  }
  await journaliser(u, n.section, "AJOUT", `a ajouté ${n.un} ${n.intitule} "${libelle}" (${[`code : ${code}`, ...details].join(", ")})`, client);
  return ok(`${n.Nom} « ${libelle} » ajouté.`);
}

/**
 * Modification : libellé ; code pour les services (reporté sur les salariés, contrats, postes et recrutement) ;
 * « Obligatoire » pour les types de documents. Les indicateurs des régimes de mutuelle et le type des motifs
 * sont fixés à la création (cohérence des fiches existantes).
 */
async function modifierACode(client: PoolClient, u: Utilisateur, ref: RefCode, cle: string, libelle: string, f: FormData): Promise<EtatAction> {
  const table = TABLES_CODE[ref];
  const n = NOMS[ref];
  const { rows } = await client.query<{ libelle: string; obligatoire?: boolean }>(
    `select libelle${ref === "documents" ? ", obligatoire" : ""} from ${table} where code = $1 for update`,
    [cle],
  );
  const avant = rows[0];
  if (!avant) return refus("Cet élément n'existe plus : rechargez la page.");
  const changements: string[] = [];

  let code = cle;
  if (ref === "services") {
    code = texte(f, "code").replace(/\s+/g, "").toUpperCase() || cle;
    if (code !== cle) {
      if (cle === CODE_SERVICE_PROTEGE)
        return refus(`Le code ${CODE_SERVICE_PROTEGE} ne peut pas être modifié : il porte les droits d'accès du service RH.`, "code");
      if (!CODE_SERVICE.test(code)) return refus("Le code compte 2 à 20 caractères : majuscules, chiffres ou « _ » (ex. QUALITE).", "code");
      const { rowCount } = await client.query("select 1 from public.param_adp_services where upper(code) = $1 and code <> $2", [code, cle]);
      if (rowCount) return refus("Ce code est déjà utilisé par un autre service.", "code");
      changements.push(`code : ${cle} → ${code}`);
    }
  }
  const obligatoire = coche(f, "obligatoire");
  if (ref === "documents" && avant.obligatoire !== obligatoire) changements.push(`obligatoire : ${ouiNon(Boolean(avant.obligatoire))} → ${ouiNon(obligatoire)}`);
  if (avant.libelle === libelle && changements.length === 0) return ok("Aucune modification à enregistrer.");

  if (ref === "documents") await client.query(`update ${table} set libelle = $2, obligatoire = $3 where code = $1`, [cle, libelle, obligatoire]);
  else if (ref === "services") {
    // Clé étrangère des postes en « on update cascade » ; les autres tables portent le code sans contrainte.
    await client.query("update public.param_adp_services set code = $2, libelle = $3 where code = $1", [cle, code, libelle]);
    if (code !== cle) {
      await client.query("update public.collaborateurs set code_service = $2, updated_at = now() where code_service = $1", [cle, code]);
      await client.query("update public.adp_periodes_contrat set code_service = $2, modifie_le = now() where code_service = $1", [cle, code]);
      await client.query("update public.recrutement_demandes set code_service = $2 where code_service = $1", [cle, code]);
      await client.query("update public.recrutement_offres set code_service = $2 where code_service = $1", [cle, code]);
    }
  } else await client.query(`update ${table} set libelle = $2 where code = $1`, [cle, libelle]);

  await journaliser(u, n.section, "MODIFICATION", phraseModification(n.le, avant.libelle, libelle, changements), client);
  return ok(`${n.Nom} « ${libelle} » enregistré${code !== cle ? ` (code ${cle} remplacé par ${code} sur les fiches)` : ""}.`);
}

/** Poste : rattaché à un service actif ; un renommage (même service) est reporté sur les contrats et dossiers. */
async function enregistrerPoste(client: PoolClient, u: Utilisateur, id: number | null, intitule: string, codeService: string): Promise<EtatAction> {
  const ancien =
    id === null
      ? null
      : (
          await client.query<{ code_service: string; intitule: string }>(
            "select code_service, intitule from public.adp_postes where id = $1 for update",
            [id],
          )
        ).rows[0];
  if (id !== null && !ancien) return refus("Ce poste n'existe plus : rechargez la page.");
  const { rows } = await client.query<{ actif: boolean; libelle: string }>("select actif, libelle from public.param_adp_services where code = $1", [codeService]);
  if (!rows[0] || (!rows[0].actif && codeService !== ancien?.code_service)) return refus("Rattachez le poste à un service actif.", "codeService");

  if (!ancien) {
    await client.query("insert into public.adp_postes (code_service, intitule) values ($1, $2)", [codeService, intitule]);
    await journaliser(u, "Postes", "AJOUT", `a ajouté un poste intitulé "${intitule}" (service : ${rows[0].libelle})`, client);
    return ok(`Poste « ${intitule} » ajouté.`);
  }
  const changements = ancien.code_service !== codeService ? [`service : ${await libelleService(client, ancien.code_service)} → ${rows[0].libelle}`] : [];
  if (ancien.intitule === intitule && changements.length === 0) return ok("Aucune modification à enregistrer.");
  await client.query("update public.adp_postes set code_service = $2, intitule = $3 where id = $1", [id, codeService, intitule]);
  let reportes = 0;
  if (ancien.code_service === codeService && ancien.intitule !== intitule) {
    const { rowCount } = await client.query(
      "update public.adp_periodes_contrat set intitule_poste = $3, modifie_le = now() where code_service = $1 and intitule_poste = $2",
      [codeService, ancien.intitule, intitule],
    );
    await client.query(
      "update public.collaborateurs set intitule_poste = $3, updated_at = now() where code_service = $1 and intitule_poste = $2",
      [codeService, ancien.intitule, intitule],
    );
    reportes = rowCount ?? 0;
  }
  await journaliser(u, "Postes", "MODIFICATION", phraseModification("le poste", ancien.intitule, intitule, changements), client);
  return ok(`Poste « ${intitule} » enregistré${reportes ? ` (renommé sur ${reportes} période${reportes > 1 ? "s" : ""} de contrat)` : ""}.`);
}

/** Site : un renommage est reporté sur le lieu de travail des contrats et dossiers. */
async function enregistrerSite(client: PoolClient, u: Utilisateur, id: number | null, libelle: string, adresse: string | null): Promise<EtatAction> {
  if (id === null) {
    await client.query("insert into public.param_adp_sites (libelle, adresse) values ($1, $2)", [libelle, adresse]);
    await journaliser(u, "Sites", "AJOUT", `a ajouté un site intitulé "${libelle}"${adresse ? ` (adresse : ${adresse})` : ""}`, client);
    return ok(`Site « ${libelle} » ajouté.`);
  }
  const { rows } = await client.query<{ libelle: string; adresse: string | null }>(
    "select libelle, adresse from public.param_adp_sites where id = $1 for update",
    [id],
  );
  if (!rows[0]) return refus("Ce site n'existe plus : rechargez la page.");
  const changements = (rows[0].adresse ?? null) !== adresse ? [`adresse : ${rows[0].adresse || "—"} → ${adresse || "—"}`] : [];
  if (rows[0].libelle === libelle && changements.length === 0) return ok("Aucune modification à enregistrer.");
  await client.query("update public.param_adp_sites set libelle = $2, adresse = $3 where id = $1", [id, libelle, adresse]);
  let reportes = 0;
  if (rows[0].libelle !== libelle) {
    const { rowCount } = await client.query(
      "update public.adp_periodes_contrat set lieu_travail = $2, modifie_le = now() where lieu_travail = $1",
      [rows[0].libelle, libelle],
    );
    await client.query("update public.collaborateurs set lieu_travail = $2, updated_at = now() where lieu_travail = $1", [rows[0].libelle, libelle]);
    reportes = rowCount ?? 0;
  }
  await journaliser(u, "Sites", "MODIFICATION", phraseModification("le site", rows[0].libelle, libelle, changements), client);
  return ok(`Site « ${libelle} » enregistré${reportes ? ` (renommé sur ${reportes} période${reportes > 1 ? "s" : ""} de contrat)` : ""}.`);
}

/** Active ou désactive un élément (soft-delete) : les fiches qui l'utilisent ne sont pas modifiées. */
export async function basculerElementAdp(ref: Referentiel, cle: string, actif: boolean): Promise<EtatAction> {
  const u = await exigerRhAdmin();
  if (!REFERENTIELS.includes(ref) || typeof cle !== "string" || typeof actif !== "boolean") return refus("Demande invalide.");
  if (!aCode(ref) && idPositif(cle) === null) return refus("Élément introuvable.");
  const r = await enTransaction<EtatAction>(async (client) => {
    const { rows } = await client.query<{ libelle: string }>(
      `update ${TABLE[ref]} set actif = $2 where ${aCode(ref) ? "code = $1" : "id = $1::bigint"} and actif <> $2
       returning ${COL_LIBELLE(ref)} as libelle`,
      [cle, actif],
    );
    if (!rows[0]) return refus("Cet élément n'existe plus ou a déjà été modifié : rechargez la page.");
    const section = NOMS[ref].section;
    await journaliser(u, section, actif ? "REACTIVATION" : "DESACTIVATION", `a ${actif ? "réactivé" : "désactivé"} le libellé "${rows[0].libelle}" dans ${section}`, client);
    return ok(
      actif
        ? `« ${rows[0].libelle} » réactivé : il est de nouveau proposé dans l'ADP.`
        : `« ${rows[0].libelle} » désactivé : il n'est plus proposé, les fiches existantes le conservent.`,
    );
  });
  if (r?.ok) rafraichir();
  return r;
}
