import "server-only";
import { nomPropre } from "@/core/auth/identite";
import { db } from "@/core/db";
import { lireEntreprise } from "../lecture";
import type { Entreprise } from "../types";
import { modeleOrigine } from "./origine";
import { versPdf } from "./pdf";
import { PARTIES_EXEMPLE, TYPES_MODELES, variablesDe, type NomVariable, type PartiesVariables, type TypeModele, type ValeursDocument } from "./variables";
import { appliquerParties, controlerWord, fusionner, ModeleInvalide, ouvrirWord } from "./word";

/** La table des modèles existe (migration 0065 appliquée) ; mémorisé dès qu'elle est trouvée. */
let migre = false;
export async function modelesMigres(): Promise<boolean> {
  if (migre) return true;
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.modeles_documents') is not null as ok");
  migre = Boolean(rows[0]?.ok);
  return migre;
}

/** Le modèle peut être remplacé : le certificat de travail demande en plus la migration 0066. */
export async function modeleRemplacable(type: TypeModele): Promise<boolean> {
  if (!(await modelesMigres())) return false;
  if (type !== "certificat_travail") return true;
  const { rows } = await db().query("select 1 from pg_constraint where conname = 'modeles_documents_type_chk' and pg_get_constraintdef(oid) like '%certificat_travail%'");
  return rows.length > 0;
}

export type ModeleActif = {
  type: TypeModele;
  nomFichier: string;
  /** Null : modèle d'origine de l'application. */
  importe: { le: string; par: string | null } | null;
};

/** Les 4 modèles, avec le dernier import de chacun. */
export async function lireModeles(): Promise<ModeleActif[]> {
  const { rows } = (await modelesMigres())
    ? await db().query<{ type: TypeModele; nom: string; le: Date; c_nom: string | null; c_prenom: string | null }>(
        `select distinct on (m.type_document) m.type_document as type, m.nom_fichier as nom, m.mis_a_jour_le as le, c.nom as c_nom, c.prenom as c_prenom
           from public.modeles_documents m left join public.collaborateurs c on c.id_collaborateur = m.auteur
          order by m.type_document, m.id desc`,
      )
    : { rows: [] };
  return (Object.keys(TYPES_MODELES) as TypeModele[]).map((type) => {
    const m = rows.find((r) => r.type === type);
    return {
      type,
      nomFichier: m?.nom ?? TYPES_MODELES[type].fichier,
      importe: m ? { le: new Date(m.le).toISOString(), par: m.c_nom ? `${m.c_prenom} ${nomPropre(m.c_nom)}` : null } : null,
    };
  });
}

/** Fichier Word du modèle actif : dernier import, sinon modèle d'origine (`id` null). */
export async function lireModeleActif(type: TypeModele): Promise<{ id: number | null; nom: string; contenu: Buffer }> {
  if (await modelesMigres()) {
    const { rows } = await db().query<{ id: number; nom: string; contenu: Buffer }>(
      "select id::int, nom_fichier as nom, contenu from public.modeles_documents where type_document = $1 order by id desc limit 1",
      [type],
    );
    if (rows[0]) return rows[0];
  }
  return { id: null, nom: TYPES_MODELES[type].fichier, contenu: await modeleOrigine(type) };
}

const grouper = (s: string) => s.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})?$/, (_, a, b, c, d) => [a, b, c, d].filter(Boolean).join(" "));
const valeursEntreprise = (e: Entreprise): ValeursDocument => ({
  entreprise_raison_sociale: e.raisonSociale,
  entreprise_forme_juridique: e.formeJuridique,
  entreprise_siren: grouper(e.siren),
  entreprise_siret: grouper(e.siret),
  entreprise_secteur_activite: e.secteurActivite,
  entreprise_code_naf: e.codeNaf,
  entreprise_convention_collective: e.conventionCollective,
  entreprise_typologie_pme: e.effectifCiblePme,
  entreprise_adresse: e.adresseSiege,
  entreprise_code_postal: e.codePostal,
  entreprise_ville: e.ville,
});

const BLANC = "……………………";

/** Contenu Word fusionné, puis mis en page. Une valeur absente est laissée en pointillés et signalée. */
export async function fusionnerEnPdf(type: TypeModele, contenu: Uint8Array, valeurs: ValeursDocument, titre: string, parties: PartiesVariables = PARTIES_EXEMPLE) {
  const w = await ouvrirWord(contenu);
  const variables = new Map(variablesDe(type).flatMap((g) => g.variables).map((v) => [v.nom, v]));
  const erreurs = controlerWord(w, new Set(variables.keys()));
  if (erreurs.length) throw new ModeleInvalide(erreurs.join("\n"));
  appliquerParties(w, parties);
  const manquantes = new Set<string>();
  fusionner(w, (nom) => {
    const v = valeurs[nom as NomVariable]?.trim();
    if (v) return v;
    const def = variables.get(nom)!;
    if (def.facultative) return "";
    manquantes.add(def.description);
    return BLANC;
  });
  const { octets, remplaces } = versPdf(w, titre);
  return { pdf: octets, manquantes: [...manquantes], remplaces };
}

export type DocumentProduit = { pdf: Buffer; idModele: number | null; manquantes: string[]; remplaces: string[] };

/**
 * Document final en PDF : modèle Word actif + fiche « Entreprise » + `valeurs` (salarié, contrat, signataire) ; `parties` : certificat de travail. Aucun droit vérifié ici :
 * l'appelant (Administration du personnel, `src/workflows/documents-contractuels.ts`) l'a fait.
 */
export async function produireDocument(type: TypeModele, valeurs: ValeursDocument, titre: string, parties?: PartiesVariables): Promise<DocumentProduit> {
  const [modele, entreprise] = await Promise.all([lireModeleActif(type), lireEntreprise()]);
  const r = await fusionnerEnPdf(type, modele.contenu, { ...(entreprise ? valeursEntreprise(entreprise) : {}), ...valeurs }, titre, parties);
  return { ...r, idModele: modele.id };
}

/** Aperçu d'un modèle avec des valeurs d'exemple : aucune donnée réelle de salarié. */
export async function apercuModele(type: TypeModele): Promise<Buffer> {
  const modele = await lireModeleActif(type);
  const exemples = Object.fromEntries(variablesDe(type).flatMap((g) => g.variables).map((v) => [v.nom, v.exemple])) as ValeursDocument;
  return (await fusionnerEnPdf(type, modele.contenu, exemples, `Aperçu — ${TYPES_MODELES[type].libelle}`)).pdf;
}
