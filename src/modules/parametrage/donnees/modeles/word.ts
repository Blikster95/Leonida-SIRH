import "server-only";
import JSZip from "jszip";
import type { PartiesVariables } from "./variables";
import { enfant, lireXml, tous, type Noeud } from "./xml";

/*
 * Fichier Word (.docx) d'un modèle : ouverture, contrôle et remplacement des variables `{{nom}}`.
 * Ce que la mise en page PDF (`pdf.ts`) ne sait pas reproduire est refusé à l'import, avec la correction à faire : un contrat ne doit
 * jamais perdre un passage sans qu'on le sache.
 */

export type Word = {
  corps: Noeud;
  styles: Noeud;
  numerotation: Noeud | null;
  /** En-têtes, pieds de page et liens du document, par identifiant de relation. */
  parties: Map<string, Noeud>;
  images: Map<string, { octets: Uint8Array; format: "PNG" | "JPEG" | null }>;
};

export class ModeleInvalide extends Error {}

const MAX_DECOMPRESSE = 40 * 1024 * 1024;

const formatImage = (o: Uint8Array) => (o[0] === 0x89 && o[1] === 0x50 ? "PNG" as const : o[0] === 0xff && o[1] === 0xd8 ? "JPEG" as const : null);

export async function ouvrirWord(contenu: Uint8Array): Promise<Word> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(contenu);
  } catch {
    throw new ModeleInvalide("Ce fichier n'est pas un document Word (.docx) lisible. Enregistrez-le depuis Word au format « Document Word (.docx) », sans mot de passe.");
  }
  // Archive piégée : la taille annoncée des fichiers est vérifiée avant de les décompresser.
  let total = 0;
  for (const f of Object.values(zip.files)) total += (f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
  if (total > MAX_DECOMPRESSE) throw new ModeleInvalide("Ce document est trop volumineux une fois ouvert : réduisez ses images.");
  const texte = async (chemin: string) => (await zip.file(chemin)?.async("string")) ?? null;
  const document = await texte("word/document.xml");
  if (!document) throw new ModeleInvalide("Ce fichier n'est pas un document Word (.docx).");
  if (zip.file("word/vbaProject.bin")) throw new ModeleInvalide("Ce document contient des macros : enregistrez-le au format « Document Word (.docx) ».");

  const parties: Word["parties"] = new Map();
  const images: Word["images"] = new Map();
  try {
    const liens = async (fichier: string) => (enfant(lireXml((await texte(`word/_rels/${fichier}.rels`)) ?? ""), "Relationships")?.enfants ?? []).map((r) => r.attrs);
    const chargerImages = async (fichier: string, prefixe: string) => {
      for (const r of await liens(fichier)) {
        if (!r.Type?.endsWith("/image") || r.TargetMode === "External") continue;
        const octets = await zip.file(r.Target.startsWith("/") ? r.Target.slice(1) : `word/${r.Target}`)?.async("uint8array");
        if (octets) images.set(`${prefixe}${r.Id}`, { octets, format: formatImage(octets) });
      }
    };
    await chargerImages("document.xml", "");
    for (const r of await liens("document.xml")) {
      if (!/\/(header|footer)$/.test(r.Type ?? "")) continue;
      const fichier = r.Target.replace(/^\/?word\//, "");
      const partie = enfant(lireXml((await texte(`word/${fichier}`)) ?? ""), r.Type.endsWith("header") ? "w:hdr" : "w:ftr");
      if (!partie) continue;
      parties.set(r.Id, partie);
      await chargerImages(fichier, `${r.Id}:`);
    }
    const corps = enfant(enfant(lireXml(document), "w:document"), "w:body");
    if (!corps) throw new Error("corps absent");
    const numerotation = await texte("word/numbering.xml");
    return {
      corps,
      styles: enfant(lireXml((await texte("word/styles.xml")) ?? ""), "w:styles") ?? { nom: "w:styles", attrs: {}, enfants: [], texte: "" },
      numerotation: numerotation ? enfant(lireXml(numerotation), "w:numbering") ?? null : null,
      parties,
      images,
    };
  } catch (e) {
    if (e instanceof ModeleInvalide) throw e;
    throw new ModeleInvalide("Ce document Word est illisible : ouvrez-le dans Word, enregistrez-le de nouveau, puis recommencez.");
  }
}

/* ---------------------------------------------------------------- Variables */

const VARIABLE = /\{\{\s*([\p{L}\p{N}_]+)\s*\}\}/gu;

const zones = (w: Word) => [w.corps, ...w.parties.values()];
const paragraphes = (n: Noeud) => (n.nom === "w:p" ? [n] : tous(n, "w:p"));

/** Textes d'un paragraphe, sans ceux d'un paragraphe imbriqué (zone de texte). */
function textes(p: Noeud, sortie: Noeud[] = []): Noeud[] {
  for (const e of p.enfants) {
    if (e.nom === "w:t") sortie.push(e);
    else if (e.nom !== "w:p") textes(e, sortie);
  }
  return sortie;
}

/** Remplace les variables. Word coupe souvent `{{nom}}` en plusieurs morceaux : la recherche se fait sur le paragraphe entier. */
export const fusionner = (w: Word, valeur: (nom: string) => string) => remplacer(zones(w).flatMap(paragraphes), valeur);

/** `valeur` null : la variable est laissée en place. */
function remplacer(liste: Noeud[], valeur: (nom: string) => string | null) {
  for (const p of liste) {
    const morceaux = textes(p);
    const complet = morceaux.map((t) => t.texte).join("");
    // De la fin vers le début : les positions restantes ne bougent pas.
    for (const m of [...complet.matchAll(VARIABLE)].reverse()) {
      const remplacement = valeur(m[1].toLowerCase());
      if (remplacement === null) continue;
      // Valeur facultative absente (« civilité ») : l'espace qui la suit part avec elle.
      const orpheline = remplacement === "" && /^ /.test(complet.slice(m.index + m[0].length)) && /(^|\s)$/.test(complet.slice(0, m.index));
      const fin = m.index + m[0].length + (orpheline ? 1 : 0);
      let position = 0;
      let pose = false;
      for (const t of morceaux) {
        const longueur = t.texte.length;
        const a = Math.max(m.index - position, 0);
        const b = Math.min(fin - position, longueur);
        position += longueur;
        if (a >= b) continue;
        t.texte = t.texte.slice(0, a) + (pose ? "" : remplacement) + t.texte.slice(b);
        pose = true;
      }
    }
  }
}

/* ---------------------------------------------------------------- Certificat de travail : lignes répétées et passage conditionnel */

const DEBUT = "si_portabilite";
const FIN = "fin_portabilite";
const noms = (n: Noeud) => paragraphes(n).flatMap((p) => [...textes(p).map((t) => t.texte).join("").matchAll(VARIABLE)].map((m) => m[1].toLowerCase()));
const contenu = (n: Noeud) => paragraphes(n).map((p) => textes(p).map((t) => t.texte).join("")).join("\n");
/** Balise du passage conditionnel, seule dans son paragraphe. */
const balise = (n: Noeud) => (n.nom === "w:p" ? (/^\s*\{\{\s*(si_portabilite|fin_portabilite)\s*\}\}\s*$/i.exec(contenu(n))?.[1].toLowerCase() ?? null) : null);
const ligneRepetee = (n: Noeud) => n.nom === "w:tr" && noms(n).some((v) => v.startsWith("periode_"));
const elements = (n: Noeud): Noeud[] => [n, ...n.enfants.flatMap(elements)];

/** Répète la ligne du tableau pour chaque période, et retire les balises du passage sur la portabilité, avec son contenu s'il ne s'applique pas. */
export function appliquerParties(w: Word, { periodes, portabilite }: PartiesVariables) {
  for (const parent of zones(w).flatMap(elements)) {
    let dedans = false;
    parent.enfants = parent.enfants.flatMap((e) => {
      const b = balise(e);
      if (b) {
        dedans = b === DEBUT;
        return [];
      }
      if (dedans && !portabilite) return [];
      if (!ligneRepetee(e)) return [e];
      return periodes.map(({ dates, emploi }) => {
        const ligne = structuredClone(e);
        remplacer(paragraphes(ligne), (nom) => (nom === "periode_dates" ? dates : nom === "periode_emploi" ? emploi : null));
        return ligne;
      });
    });
  }
}

/** Un modèle de certificat ne doit ni perdre un emploi, ni affirmer une portabilité que le salarié n'a pas. */
function controlerParties(w: Word): string[] {
  const erreurs: string[] = [];
  const tout = zones(w).flatMap(noms);
  if (!["periode_dates", "periode_emploi"].every((v) => tout.includes(v))) erreurs.push("Le tableau des emplois est obligatoire : placez {{periode_dates}} et {{periode_emploi}} dans une même ligne de tableau.");
  const lignes = zones(w).flatMap(elements).filter(ligneRepetee);
  if (lignes.flatMap(noms).filter((v) => v.startsWith("periode_")).length !== tout.filter((v) => v.startsWith("periode_")).length) erreurs.push("{{periode_dates}} et {{periode_emploi}} ne s'écrivent que dans une ligne de tableau.");
  let balises = 0;
  let ordre = true;
  let horsPassage = "";
  for (const parent of zones(w).flatMap(elements)) {
    let dedans = false;
    for (const e of parent.enfants) {
      const b = balise(e);
      if (b) {
        balises++;
        if ((b === DEBUT) === dedans) ordre = false;
        dedans = b === DEBUT;
      } else if (e.nom === "w:p" && !dedans) horsPassage += `${contenu(e)}\n`;
    }
    if (dedans) ordre = false;
  }
  if (!ordre || balises !== tout.filter((v) => v === DEBUT || v === FIN).length) {
    erreurs.push("Le passage sur la portabilité est mal délimité : écrivez {{si_portabilite}} seule sur une ligne avant lui, et {{fin_portabilite}} seule sur une ligne après lui, hors de tout tableau.");
  } else if (/portabilité|911\s*-\s*8|\{\{\s*certificat_garanties/i.test(horsPassage)) {
    erreurs.push("Le texte sur la portabilité doit être placé entre {{si_portabilite}} et {{fin_portabilite}} : sinon il figurerait aussi dans le certificat d'un salarié qui n'y a pas droit (démission, retraite, décès, non-adhésion).");
  }
  return erreurs;
}

/* ---------------------------------------------------------------- Contrôle à l'import */

const contient = (w: Word, ...noms: string[]) => zones(w).some((z) => noms.some((n) => tous(z, n).length > 0));

/** Raisons de refuser un modèle, chacune avec sa correction ; vide si tout sera reproduit. `connues` : variables disponibles pour ce modèle. */
export function controlerWord(w: Word, connues: ReadonlySet<string>): string[] {
  const erreurs: string[] = [];
  const texte = zones(w).flatMap((z) => tous(z, "w:p")).map((p) => textes(p).map((t) => t.texte).join("")).join("\n");
  if (!texte.trim()) return ["Ce document est vide."];
  const inconnues = [...new Set([...texte.matchAll(VARIABLE)].map((m) => m[1]).filter((v) => !connues.has(v.toLowerCase())))];
  if (inconnues.length) erreurs.push(`Variable${inconnues.length > 1 ? "s inconnues" : " inconnue"} pour ce modèle : ${inconnues.map((v) => `{{${v}}}`).join(", ")}.`);
  if (/\{\{|\}\}/.test(texte.replace(VARIABLE, ""))) erreurs.push("Une variable est mal écrite : ses accolades ne se referment pas, ou son nom contient un espace.");
  if (connues.has(DEBUT)) erreurs.push(...controlerParties(w));
  if (contient(w, "w:ins", "w:del", "w:moveFrom", "w:moveTo")) erreurs.push("Le document contient des modifications suivies : acceptez-les ou refusez-les dans Word (onglet Révision).");
  if (contient(w, "w:txbxContent")) erreurs.push("Le document contient une zone de texte : remplacez-la par un paragraphe ou un tableau.");
  if (contient(w, "w:footnoteReference", "w:endnoteReference")) erreurs.push("Le document contient des notes de bas de page : reportez-les dans le texte.");
  if (contient(w, "m:oMath", "c:chart", "dgm:relIds", "w:object")) erreurs.push("Le document contient un graphique, une équation ou un objet incorporé : remplacez-le par une image.");
  if (zones(w).some((z) => tous(z, "w:cols").some((c) => Number(c.attrs["w:num"] ?? 1) > 1))) erreurs.push("Le document est en colonnes : passez-le sur une seule colonne, ou utilisez un tableau.");
  if (contient(w, "w:tbl") && tous(w.corps, "w:tc").some((c) => c.enfants.some((e) => e.nom === "w:tbl"))) erreurs.push("Un tableau est placé dans un autre tableau : gardez un seul niveau.");
  if (new Set(tous(w.corps, "w:pgSz").map((s) => `${s.attrs["w:w"]}x${s.attrs["w:h"]}`)).size > 1) erreurs.push("Le document mélange plusieurs formats ou orientations de page : gardez-en un seul.");
  const images = zones(w).flatMap((z) => [...tous(z, "w:drawing"), ...tous(z, "w:pict")]);
  if (images.some((i) => tous(i, "a:blip").length === 0)) erreurs.push("Le document contient une forme dessinée ou une image d'un ancien format : remplacez-la par une image PNG ou JPG.");
  if ([...w.images.values()].some((i) => i.format === null)) erreurs.push("Une image n'est ni en PNG ni en JPG : convertissez-la, puis insérez-la de nouveau.");
  return erreurs;
}
