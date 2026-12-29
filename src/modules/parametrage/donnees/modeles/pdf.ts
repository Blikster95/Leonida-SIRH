import "server-only";
import { jsPDF } from "jspdf";
import type { Word } from "./word";
import { enfant, tous, type Noeud } from "./xml";

/*
 * Mise en page d'un document Word en PDF, sans logiciel extérieur (l'hébergement n'a ni Word ni LibreOffice).
 * Repris du modèle : format et marges, en-tête et pied de page, styles, polices (Arial, Times et Courier, dont les autres se rapprochent),
 * tailles, couleurs, gras, italique, souligné, alignements, retraits, interlignes, listes numérotées ou à puces, tableaux et images.
 * Le reste est refusé à l'import (`controlerWord`). Unités : points.
 */

type Texte = { gras: boolean; italique: boolean; souligne: boolean; barre: boolean; taille: number; couleur: string; police: string; capitales: boolean; position: 0 | 1 | -1; masque: boolean };
type Paragraphe = {
  alignement: string; avant: number; apres: number; ligne: number; regle: string; gauche: number; droite: number; premiere: number;
  garder: boolean; saut: boolean; rapproche: boolean; style: string; liste: string; niveau: number; fond: string; bordures: Record<string, Trait | null>; taquets: { x: number; type: string }[];
};
type Trait = { epaisseur: number; couleur: string };
type Morceau =
  | { type: "texte"; texte: string; t: Texte; largeur: number; espace: boolean }
  | { type: "tab"; largeur: number; t: Texte }
  | { type: "saut" | "page" }
  | { type: "image"; id: string; largeur: number; hauteur: number };
/** Bloc insécable, empilé de haut en bas. `garder` : à laisser sur la même page que le suivant. */
type Boite = { h: number; dessiner: (x: number, y: number) => void; garder?: boolean; espace?: boolean; page?: boolean };

const TWIP = 1 / 20;
const EMU = 1 / 12700;
const nombre = (v: string | undefined, d = 0) => (v !== undefined && Number.isFinite(Number.parseFloat(v)) ? Number.parseFloat(v) : d);
const val = (n: Noeud | undefined) => n?.attrs["w:val"];
const actif = (n: Noeud) => !["0", "false", "off", "none"].includes(val(n) ?? "1");
const couleur = (c: string | undefined) => (c && /^[0-9a-fA-F]{6}$/.test(c) ? `#${c}` : null);
const police = (nom: string) => (/times|cambria|garamond|georgia|serif|book|palatino|constantia/i.test(nom) && !/sans/i.test(nom) ? "times" : /courier|consol|mono/i.test(nom) ? "courier" : "helvetica");

/** Caractères hors de l'alphabet occidental des polices du PDF. */
const EQUIVALENTS: Record<string, string> = {
  "\u202f": "\u00a0", "\u2009": "\u00a0", "\u2007": "\u00a0", "\u2011": "-", "\u2010": "-", "\u2212": "-", "\u00ad": "", "\u200b": "", "\u2060": "", "\ufeff": "",
  "\u2610": "[  ]", "\u25a1": "[  ]", "\u2611": "[x]", "\u2612": "[x]", "\u2713": "x", "\u2714": "x", "\u2192": "->", "\u25aa": "\u2022", "\u25cf": "\u2022", "\u25e6": "o", "\u25cb": "o",
  "\uf0b7": "\u2022", "\uf0a7": "\u2022", "\uf0d8": "\u2022", "\uf0a8": "[  ]", "\uf06f": "[  ]", "\uf0fc": "\u2022", "\uf02d": "-",
};
const CP1252 = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const affichable = (c: string) => c.charCodeAt(0) < 0x80 || (c.charCodeAt(0) >= 0xa0 && c.charCodeAt(0) <= 0xff) || CP1252.includes(c);
/** Texte écrit avec les polices du PDF. `remplaces` reçoit les caractères approchés (« č » devient « c »). */
function transcrire(s: string, remplaces: Set<string>): string {
  let r = "";
  for (const c of s.normalize("NFC")) {
    const e = EQUIVALENTS[c] ?? c;
    if ([...e].every(affichable)) r += e;
    else {
      remplaces.add(c);
      r += [...e.normalize("NFD")].filter((x) => affichable(x) && x.charCodeAt(0) < 0x300).join("") || "?";
    }
  }
  return r;
}

const romain = (n: number) => {
  let r = "";
  for (const [v, s] of [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]] as const) for (; n >= v; n -= v) r += s;
  return r;
};
const lettre = (n: number) => String.fromCharCode(97 + ((n - 1) % 26)).repeat(Math.ceil(n / 26));
const numeroter = (n: number, format: string) =>
  format === "lowerLetter" ? lettre(n) : format === "upperLetter" ? lettre(n).toUpperCase() : format === "lowerRoman" ? romain(n) : format === "upperRoman" ? romain(n).toUpperCase() : format === "decimalZero" ? String(n).padStart(2, "0") : format === "none" ? "" : String(n);

/** Document déjà fusionné → octets du PDF. `remplaces` : caractères que les polices du PDF n'ont pas, écrits au plus proche. */
export function versPdf(w: Word, titre: string): { octets: Buffer; remplaces: string[] } {
  const remplaces = new Set<string>();

  /* ---------------- Styles */
  const styles = new Map(w.styles.enfants.filter((s) => s.nom === "w:style").map((s) => [s.attrs["w:styleId"], s]));
  const parDefaut = (type: string) => w.styles.enfants.find((s) => s.nom === "w:style" && s.attrs["w:type"] === type && s.attrs["w:default"] === "1")?.attrs["w:styleId"];
  const lignee = (id: string | undefined): Noeud[] => {
    const l: Noeud[] = [];
    for (let s = id ? styles.get(id) : undefined; s && !l.includes(s); s = styles.get(val(enfant(s, "w:basedOn")) ?? "")) l.unshift(s);
    return l;
  };
  const defauts = enfant(w.styles, "w:docDefaults");

  const lireTexte = (n: Noeud | undefined, t: Texte) => {
    for (const e of n?.enfants ?? []) {
      if (e.nom === "w:b") t.gras = actif(e);
      else if (e.nom === "w:i") t.italique = actif(e);
      else if (e.nom === "w:u") t.souligne = actif(e);
      else if (e.nom === "w:strike" || e.nom === "w:dstrike") t.barre = actif(e);
      else if (e.nom === "w:caps" || e.nom === "w:smallCaps") t.capitales = actif(e);
      else if (e.nom === "w:vanish") t.masque = actif(e);
      else if (e.nom === "w:sz") t.taille = nombre(val(e), 22) / 2;
      else if (e.nom === "w:color") t.couleur = couleur(val(e)) ?? "#000000";
      else if (e.nom === "w:vertAlign") t.position = val(e) === "superscript" ? 1 : val(e) === "subscript" ? -1 : 0;
      else if (e.nom === "w:rFonts") {
        const nom = e.attrs["w:ascii"] ?? e.attrs["w:hAnsi"];
        if (nom) t.police = police(nom);
        else if (/^major|^minor/.test(e.attrs["w:asciiTheme"] ?? "")) t.police = "helvetica";
      }
    }
  };
  const lireParagraphe = (n: Noeud | undefined, p: Paragraphe) => {
    for (const e of n?.enfants ?? []) {
      const a = e.attrs;
      if (e.nom === "w:jc") p.alignement = val(e) ?? "left";
      else if (e.nom === "w:spacing") {
        if (a["w:before"]) p.avant = nombre(a["w:before"]) * TWIP;
        if (a["w:after"]) p.apres = nombre(a["w:after"]) * TWIP;
        if (a["w:line"]) [p.ligne, p.regle] = [nombre(a["w:line"], 240), a["w:lineRule"] ?? "auto"];
      } else if (e.nom === "w:ind") {
        const g = a["w:left"] ?? a["w:start"];
        const d = a["w:right"] ?? a["w:end"];
        if (g) p.gauche = nombre(g) * TWIP;
        if (d) p.droite = nombre(d) * TWIP;
        if (a["w:firstLine"]) p.premiere = nombre(a["w:firstLine"]) * TWIP;
        if (a["w:hanging"]) p.premiere = -nombre(a["w:hanging"]) * TWIP;
      } else if (e.nom === "w:keepNext") p.garder = actif(e);
      else if (e.nom === "w:pageBreakBefore") p.saut = actif(e);
      else if (e.nom === "w:contextualSpacing") p.rapproche = actif(e);
      else if (e.nom === "w:shd") p.fond = couleur(a["w:fill"]) ?? "";
      else if (e.nom === "w:pBdr") p.bordures = { ...p.bordures, ...bordures(e) };
      else if (e.nom === "w:tabs") p.taquets = [...p.taquets, ...e.enfants.filter((t) => val(t) !== "clear").map((t) => ({ x: nombre(t.attrs["w:pos"]) * TWIP, type: val(t) ?? "left" }))].sort((x, y) => x.x - y.x);
      else if (e.nom === "w:numPr") {
        p.liste = val(enfant(e, "w:numId")) ?? p.liste;
        p.niveau = nombre(val(enfant(e, "w:ilvl")), p.niveau);
      }
    }
  };
  function bordures(n: Noeud | undefined): Record<string, Trait | null> {
    return Object.fromEntries(
      (n?.enfants ?? []).map((e) => [
        { "w:start": "left", "w:end": "right" }[e.nom] ?? e.nom.slice(2),
        ["nil", "none"].includes(val(e) ?? "none") ? null : { epaisseur: Math.max(0.25, nombre(e.attrs["w:sz"], 4) / 8), couleur: couleur(e.attrs["w:color"]) ?? "#000000" },
      ]),
    );
  }

  /* ---------------- Numérotation */
  const compteurs = new Map<string, number[]>();
  const numerosLus = new Set<string>();
  const niveauDe = (liste: string, niveau: number) => {
    const num = w.numerotation?.enfants.find((n) => n.nom === "w:num" && n.attrs["w:numId"] === liste);
    const abstrait = val(enfant(num, "w:abstractNumId"));
    const def = w.numerotation?.enfants.find((n) => n.nom === "w:abstractNum" && n.attrs["w:abstractNumId"] === abstrait);
    return { num, abstrait: abstrait ?? "", niv: def?.enfants.find((n) => n.nom === "w:lvl" && nombre(n.attrs["w:ilvl"]) === niveau), def };
  };
  const etiquette = (liste: string, niveau: number): { texte: string; niv: Noeud } | null => {
    const { num, abstrait, niv, def } = niveauDe(liste, niveau);
    if (!niv) return null;
    const c = compteurs.get(abstrait) ?? [];
    compteurs.set(abstrait, c);
    const debut = (n: number) => {
      const l = def!.enfants.find((x) => x.nom === "w:lvl" && nombre(x.attrs["w:ilvl"]) === n);
      return nombre(val(enfant(l, "w:start")), 1);
    };
    // Une nouvelle liste peut reprendre à une valeur donnée.
    if (!numerosLus.has(liste)) {
      numerosLus.add(liste);
      for (const o of num?.enfants.filter((x) => x.nom === "w:lvlOverride") ?? []) {
        const s = val(enfant(o, "w:startOverride"));
        if (s) c[nombre(o.attrs["w:ilvl"])] = nombre(s) - 1;
      }
    }
    for (let i = 0; i < niveau; i++) c[i] ??= debut(i);
    c[niveau] = (c[niveau] ?? debut(niveau) - 1) + 1;
    c.length = niveau + 1;
    const modele = val(enfant(niv, "w:lvlText")) ?? "";
    if (val(enfant(niv, "w:numFmt")) === "bullet") return { texte: [...modele].map((x) => (x.charCodeAt(0) >= 0xf000 && !EQUIVALENTS[x] ? "\u2022" : x)).join("") || "\u2022", niv };
    const format = (n: number) => val(enfant(def!.enfants.find((x) => x.nom === "w:lvl" && nombre(x.attrs["w:ilvl"]) === n), "w:numFmt")) ?? "decimal";
    return { texte: modele.replace(/%(\d)/g, (_, n: string) => numeroter(c[Number(n) - 1] ?? 1, format(Number(n) - 1))), niv };
  };

  /* ---------------- Page */
  const section = enfant(w.corps, "w:sectPr");
  const format = enfant(section, "w:pgSz")?.attrs ?? {};
  const marges = enfant(section, "w:pgMar")?.attrs ?? {};
  const L = nombre(format["w:w"], 11906) * TWIP;
  const H = nombre(format["w:h"], 16838) * TWIP;
  const marge = { g: nombre(marges["w:left"], 1134) * TWIP, d: nombre(marges["w:right"], 1134) * TWIP, h: Math.abs(nombre(marges["w:top"], 1134)) * TWIP, b: Math.abs(nombre(marges["w:bottom"], 1134)) * TWIP };
  const LARGEUR = L - marge.g - marge.d;
  const pdf = new jsPDF({ unit: "pt", format: [L, H], orientation: L > H ? "landscape" : "portrait", compress: true });
  pdf.setProperties({ title: transcrire(titre, new Set()) });

  const choisir = (t: Texte) => {
    pdf.setFont(t.police, t.gras ? (t.italique ? "bolditalic" : "bold") : t.italique ? "italic" : "normal");
    pdf.setFontSize(t.position ? t.taille * 0.65 : t.taille);
  };
  // Espace insécable : jsPDF en ignore la largeur ; la ligne est déjà coupée, une espace simple la remplace.
  const simple = (texte: string) => texte.replaceAll("\u00a0", " ");
  const mesurer = (texte: string, t: Texte) => {
    choisir(t);
    return pdf.getTextWidth(simple(texte));
  };
  const trait = (t: Trait | null | undefined, x1: number, y1: number, x2: number, y2: number) => {
    if (!t) return;
    pdf.setDrawColor(t.couleur);
    pdf.setLineWidth(t.epaisseur);
    pdf.line(x1, y1, x2, y2);
  };

  type Contexte = { prefixe: string; page: string; pages: string };

  /* ---------------- Paragraphe */
  function morceaux(p: Noeud, base: Texte, ctx: Contexte): Morceau[] {
    const sortie: Morceau[] = [];
    const ajouter = (brut: string, t: Texte) => {
      const texte = transcrire(t.capitales ? brut.toLocaleUpperCase("fr") : brut, remplaces);
      for (const s of texte.match(/ +|[^ ]+/g) ?? []) sortie.push({ type: "texte", texte: s, t, largeur: mesurer(s, t), espace: s[0] === " " });
    };
    // Champ Word : seuls les numéros de page sont recalculés, les autres gardent leur dernière valeur.
    let champ: { code: string; resultat: boolean } | null = null;
    const page = (code: string) => (/^\s*NUMPAGES|^\s*SECTIONPAGES/.test(code) ? ctx.pages : /^\s*PAGE\b/.test(code) ? ctx.page : null);
    const parcourir = (n: Noeud) => {
      for (const e of n.enfants) {
        if (e.nom === "w:r") {
          const t = { ...base };
          const pr = enfant(e, "w:rPr");
          for (const s of lignee(val(enfant(pr, "w:rStyle")))) lireTexte(enfant(s, "w:rPr"), t);
          lireTexte(pr, t);
          if (t.masque) continue;
          for (const x of e.enfants) {
            if (x.nom === "w:fldChar") {
              const type = x.attrs["w:fldCharType"];
              if (type === "begin") champ = { code: "", resultat: false };
              else if (type === "separate" && champ) {
                champ.resultat = true;
                const v = page(champ.code);
                if (v !== null) ajouter(v, t);
              } else if (type === "end") {
                if (champ && !champ.resultat) {
                  const v = page(champ.code);
                  if (v !== null) ajouter(v, t);
                }
                champ = null;
              }
            } else if (x.nom === "w:instrText") {
              if (champ) champ.code += x.texte;
            } else if (champ && (!champ.resultat || page(champ.code) !== null)) continue;
            else if (x.nom === "w:t") ajouter(x.texte, t);
            else if (x.nom === "w:tab" || x.nom === "w:ptab") sortie.push({ type: "tab", largeur: 0, t });
            else if (x.nom === "w:noBreakHyphen") ajouter("-", t);
            else if (x.nom === "w:sym") ajouter(String.fromCharCode(Number.parseInt(x.attrs["w:char"] ?? "2022", 16)), t);
            else if (x.nom === "w:br") sortie.push({ type: x.attrs["w:type"] === "page" ? "page" : "saut" });
            else if (x.nom === "w:cr") sortie.push({ type: "saut" });
            else if (x.nom === "w:drawing" || x.nom === "mc:AlternateContent") {
              const blip = tous(x, "a:blip")[0];
              const taille = tous(x, "wp:extent")[0];
              if (blip && taille) sortie.push({ type: "image", id: ctx.prefixe + (blip.attrs["r:embed"] ?? ""), largeur: nombre(taille.attrs.cx) * EMU, hauteur: nombre(taille.attrs.cy) * EMU });
            }
          }
        } else if (e.nom === "w:fldSimple") {
          const v = page(e.attrs["w:instr"] ?? "");
          if (v !== null) ajouter(v, base);
          else parcourir(e);
        } else if (["w:hyperlink", "w:smartTag", "w:sdt", "w:sdtContent", "w:bdo", "w:dir", "w:customXml"].includes(e.nom)) parcourir(e);
      }
    };
    parcourir(p);
    return sortie;
  }

  const hauteurTexte = (t: Texte) => t.taille * (t.police === "helvetica" ? 1.15 : 1.13);

  function composerParagraphe(n: Noeud, largeur: number, styleTexte: Noeud[], ctx: Contexte): { boites: Boite[]; p: Paragraphe } {
    const p: Paragraphe = { alignement: "left", avant: 0, apres: 0, ligne: 240, regle: "auto", gauche: 0, droite: 0, premiere: 0, garder: false, saut: false, rapproche: false, style: "", liste: "", niveau: 0, fond: "", bordures: {}, taquets: [] };
    const t: Texte = { gras: false, italique: false, souligne: false, barre: false, taille: 10, couleur: "#000000", police: "times", capitales: false, position: 0, masque: false };
    const ppr = enfant(n, "w:pPr");
    lireTexte(enfant(enfant(defauts, "w:rPrDefault"), "w:rPr"), t);
    lireParagraphe(enfant(enfant(defauts, "w:pPrDefault"), "w:pPr"), p);
    for (const s of styleTexte) {
      lireParagraphe(enfant(s, "w:pPr"), p);
      lireTexte(enfant(s, "w:rPr"), t);
    }
    p.style = val(enfant(ppr, "w:pStyle")) ?? parDefaut("paragraph") ?? "";
    const chaine = lignee(p.style);
    const lireListe = (source: Noeud | undefined) => {
      const num = enfant(source, "w:numPr");
      const id = val(enfant(num, "w:numId"));
      // Les retraits du niveau de liste s'appliquent avant ceux du style ou du paragraphe qui l'appelle.
      if (num && id && id !== "0") lireParagraphe(enfant(niveauDe(id, nombre(val(enfant(num, "w:ilvl")))).niv, "w:pPr"), p);
      lireParagraphe(source, p);
    };
    for (const s of chaine) {
      lireListe(enfant(s, "w:pPr"));
      lireTexte(enfant(s, "w:rPr"), t);
    }
    lireListe(ppr);

    const dispo = largeur - p.gauche - p.droite;
    const items = morceaux(n, t, ctx);
    const puce = p.liste && p.liste !== "0" ? etiquette(p.liste, p.niveau) : null;
    type Ligne = { items: { m: Morceau; x: number }[]; largeur: number; fin: boolean; page?: boolean; debut: number };
    const lignes: Ligne[] = [];
    // Avec une puce, le texte commence au retrait gauche, même si le retrait suspendu est absent.
    const debutTexte = puce ? Math.max(0, p.premiere) : p.premiere;
    let l: Ligne = { items: [], largeur: 0, fin: false, debut: debutTexte };
    const clore = (fin: boolean, page = false) => {
      while (l.items.length && l.items[l.items.length - 1].m.type === "texte" && (l.items[l.items.length - 1].m as { espace: boolean }).espace) {
        l.items.pop();
      }
      const der = l.items[l.items.length - 1];
      l.largeur = der ? der.x + ("largeur" in der.m ? der.m.largeur : 0) : 0;
      l.fin = fin;
      l.page = page;
      lignes.push(l);
      l = { items: [], largeur: 0, fin: false, debut: 0 };
    };
    // Mots collés sans espace (mise en forme changée au milieu d'un mot, ponctuation) : un seul groupe, jamais coupé.
    const groupes: Morceau[][] = [];
    for (const m of items) {
      const precedent = groupes[groupes.length - 1]?.[0];
      if (m.type === "texte" && !m.espace && precedent?.type === "texte" && !precedent.espace) groupes[groupes.length - 1].push(m);
      else groupes.push([m]);
    }
    const large = (g: Morceau[]) => g.reduce((s, m) => s + ("largeur" in m ? m.largeur : 0), 0);
    for (const g of groupes) {
      const m = g[0];
      if (m.type === "saut" || m.type === "page") {
        clore(true, m.type === "page");
        continue;
      }
      if (m.type === "tab") {
        const x = l.debut + l.largeur + p.gauche;
        const taquet = p.taquets.find((q) => q.x > x + 0.5) ?? { x: (Math.floor(x / 35.4 + 0.01) + 1) * 35.4, type: "left" };
        // Taquet droit ou centré : le texte qui suit, jusqu'à la prochaine tabulation, se cale dessus.
        let suite = 0;
        if (taquet.type === "right" || taquet.type === "end" || taquet.type === "center") {
          for (let i = groupes.indexOf(g) + 1; i < groupes.length && !["tab", "saut", "page"].includes(groupes[i][0].type); i++) suite += large(groupes[i]);
          if (taquet.type === "center") suite /= 2;
        }
        const pas = Math.max(2, Math.min(taquet.x, largeur - p.droite) - x - suite);
        l.items.push({ m: { ...m, largeur: pas }, x: l.largeur });
        l.largeur += pas;
        continue;
      }
      let reste = g;
      if (m.type === "image" && m.largeur > dispo) reste = [{ ...m, hauteur: (m.hauteur * dispo) / m.largeur, largeur: dispo }];
      const espace = m.type === "texte" && m.espace;
      if (!espace && l.items.length && l.debut + l.largeur + large(reste) > dispo + 0.01) clore(false);
      if (espace && !l.items.length && lignes.length && !lignes[lignes.length - 1].fin) continue;
      // Mot plus large que la ligne (adresse, suite de points) : coupé au caractère.
      if (!espace && m.type === "texte" && large(reste) > dispo - l.debut) {
        reste = reste.flatMap((x): Morceau[] => (x.type === "texte" ? [...x.texte].map((c) => ({ ...x, texte: c, largeur: mesurer(c, x.t) })) : [x]));
      }
      for (const x of reste) {
        const lx = "largeur" in x ? x.largeur : 0;
        if (reste !== g && l.items.length && l.debut + l.largeur + lx > dispo + 0.01) clore(false);
        l.items.push({ m: x, x: l.largeur });
        l.largeur += lx;
      }
    }
    if (l.items.length || lignes.length === 0 || lignes[lignes.length - 1].page) clore(true);
    else lignes[lignes.length - 1].fin = true;

    const boites: Boite[] = [];
    if (p.saut) boites.push({ h: 0, dessiner: () => {}, page: true });
    lignes.forEach((ligne, i) => {
      const tailles = ligne.items.flatMap(({ m }) => (m.type === "texte" || m.type === "tab" ? [m.t] : []));
      const plus = (tailles.length ? tailles : [t]).reduce((a, b) => (b.taille > a.taille ? b : a));
      const image = Math.max(0, ...ligne.items.map(({ m }) => (m.type === "image" ? m.hauteur : 0)));
      const naturelle = Math.max(hauteurTexte(plus), image + (image ? plus.taille * 0.2 : 0));
      const h = p.regle === "exact" ? p.ligne * TWIP : p.regle === "atLeast" ? Math.max(naturelle, p.ligne * TWIP) : naturelle * (p.ligne / 240);
      const vide = dispo - ligne.debut - ligne.largeur;
      const espaces = ligne.items.filter(({ m }) => m.type === "texte" && m.espace).length;
      const tab = ligne.items.some(({ m }) => m.type === "tab");
      const etire = p.alignement === "both" && !ligne.fin && espaces > 0 && !tab ? vide / espaces : 0;
      const decalage = p.alignement === "center" ? vide / 2 : p.alignement === "right" || p.alignement === "end" ? vide : 0;
      boites.push({
        h,
        garder: p.garder,
        dessiner: (x0, y) => {
          if (p.fond) {
            pdf.setFillColor(p.fond);
            pdf.rect(x0 + p.gauche, y, dispo, h, "F");
          }
          const b = p.bordures;
          if (i === 0) trait(b.top, x0 + p.gauche, y - 1, x0 + p.gauche + dispo, y - 1);
          if (i === lignes.length - 1) trait(b.bottom, x0 + p.gauche, y + h + 1, x0 + p.gauche + dispo, y + h + 1);
          trait(b.left, x0 + p.gauche - 4, y, x0 + p.gauche - 4, y + h);
          trait(b.right, x0 + p.gauche + dispo + 4, y, x0 + p.gauche + dispo + 4, y + h);
          const base = y + h - (h - plus.taille * 0.93) / (p.regle === "auto" ? 2 : 3) - plus.taille * 0.2;
          const ecrire = (texte: string, style: Texte, x: number, lx: number) => {
            choisir(style);
            pdf.setTextColor(style.couleur);
            pdf.text(simple(texte), x, base - style.position * style.taille * 0.33);
            const filet = { epaisseur: Math.max(0.4, style.taille / 20), couleur: style.couleur };
            if (style.souligne) trait(filet, x, base + style.taille * 0.12, x + lx, base + style.taille * 0.12);
            if (style.barre) trait(filet, x, base - style.taille * 0.28, x + lx, base - style.taille * 0.28);
          };
          if (i === 0 && puce) {
            const style = { ...t, souligne: false };
            lireTexte(enfant(puce.niv, "w:rPr"), style);
            style.police = t.police;
            const texte = transcrire(puce.texte, remplaces);
            const lx = mesurer(texte, style);
            // Numéro plus large que le retrait suspendu : il recule, sans jamais toucher le texte.
            ecrire(texte, style, x0 + p.gauche + Math.min(p.premiere, -lx - 3), lx);
          }
          let ajout = 0;
          for (const { m, x } of ligne.items) {
            const px = x0 + p.gauche + ligne.debut + decalage + x + ajout;
            if (m.type === "texte") {
              if (m.espace) {
                if (m.t.souligne) ecrire(m.texte, m.t, px, m.largeur + etire);
                ajout += etire;
              } else ecrire(m.texte, m.t, px, m.largeur);
            } else if (m.type === "image") {
              const img = w.images.get(m.id);
              if (img?.format) pdf.addImage(img.octets, img.format, px, base - m.hauteur, m.largeur, m.hauteur, m.id, "FAST");
            }
          }
        },
      });
      if (ligne.page) boites.push({ h: 0, dessiner: () => {}, page: true });
    });
    return { boites, p };
  }

  /* ---------------- Tableau */
  function composerTableau(n: Noeud, largeur: number, ctx: Contexte): Boite[] {
    const pr = enfant(n, "w:tblPr");
    const chaine = lignee(val(enfant(pr, "w:tblStyle")) ?? parDefaut("table"));
    const prs = [...chaine.map((s) => enfant(s, "w:tblPr")), pr];
    const cadres = Object.assign({}, ...prs.map((x) => bordures(enfant(x, "w:tblBorders")))) as Record<string, Trait | null>;
    const marge = { top: 0, left: 5.4, bottom: 0, right: 5.4 };
    const lireMarges = (m: Noeud | undefined, cible: typeof marge) => {
      for (const e of m?.enfants ?? []) {
        const cote = ({ "w:start": "left", "w:end": "right" } as Record<string, string>)[e.nom] ?? e.nom.slice(2);
        if (cote in cible) cible[cote as keyof typeof marge] = nombre(e.attrs["w:w"]) * TWIP;
      }
      return cible;
    };
    for (const x of prs) lireMarges(enfant(x, "w:tblCellMar"), marge);
    const lignes = n.enfants.filter((r) => r.nom === "w:tr");
    const cellules = (r: Noeud) => r.enfants.flatMap((c) => (c.nom === "w:sdt" ? enfant(c, "w:sdtContent")?.enfants ?? [] : [c])).filter((c) => c.nom === "w:tc");
    const portee = (c: Noeud) => Math.max(1, nombre(val(enfant(enfant(c, "w:tcPr"), "w:gridSpan")), 1));
    let grille = (enfant(n, "w:tblGrid")?.enfants ?? []).map((g) => nombre(g.attrs["w:w"]) * TWIP);
    const colonnes = Math.max(1, grille.length, ...lignes.map((r) => cellules(r).reduce((s, c) => s + portee(c), 0)));
    if (grille.length < colonnes || grille.some((g) => g <= 0)) grille = Array.from({ length: colonnes }, () => largeur / colonnes);
    const somme = grille.reduce((a, b) => a + b, 0);
    const cible = enfant(pr, "w:tblW")?.attrs["w:type"] === "pct" ? largeur * Math.min(1, nombre(enfant(pr, "w:tblW")?.attrs["w:w"], 5000) / 5000) : Math.min(somme, largeur);
    grille = grille.map((g) => (g * cible) / somme);
    const place = val(enfant(pr, "w:jc"));
    const decalage = place === "center" ? (largeur - cible) / 2 : place === "right" || place === "end" ? largeur - cible : nombre(enfant(pr, "w:tblInd")?.attrs["w:w"]) * TWIP;

    const fusionVerticale = (c: Noeud | undefined) => {
      const v = enfant(enfant(c, "w:tcPr"), "w:vMerge");
      return v ? (val(v) === "restart" ? "debut" : "suite") : null;
    };
    const auRang = (r: Noeud | undefined, col: number) => {
      let k = 0;
      for (const c of r ? cellules(r) : []) {
        if (k === col) return c;
        k += portee(c);
      }
      return undefined;
    };
    const boites: Boite[] = [];
    lignes.forEach((r, i) => {
      let col = 0;
      const cases = cellules(r).map((c) => {
        const debut = col;
        col += portee(c);
        const x = grille.slice(0, debut).reduce((a, b) => a + b, 0);
        const lx = grille.slice(debut, col).reduce((a, b) => a + b, 0);
        const tcPr = enfant(c, "w:tcPr");
        const m = lireMarges(enfant(tcPr, "w:tcMar"), { ...marge });
        const fusion = fusionVerticale(c);
        const contenu = fusion === "suite" ? [] : composerBlocs(c.enfants, Math.max(10, lx - m.left - m.right), ctx, chaine).filter((b) => !b.page);
        while (contenu.length && contenu[contenu.length - 1].espace) contenu.pop();
        const propres = bordures(enfant(tcPr, "w:tcBorders"));
        const bord = (cote: string, exterieur: boolean, interieur: string) => (cote in propres ? propres[cote] : cadres[exterieur ? cote : interieur]);
        return {
          x, lx, m, contenu,
          fond: couleur(enfant(tcPr, "w:shd")?.attrs["w:fill"]),
          vertical: val(enfant(tcPr, "w:vAlign")),
          haut: fusion === "suite" ? null : bord("top", i === 0, "insideH"),
          bas: fusionVerticale(auRang(lignes[i + 1], debut)) === "suite" ? null : bord("bottom", i === lignes.length - 1, "insideH"),
          gauche: bord("left", debut === 0, "insideV"),
          droite: bord("right", col >= colonnes, "insideV"),
        };
      });
      const hauteur = enfant(enfant(r, "w:trPr"), "w:trHeight")?.attrs;
      const minimum = nombre(hauteur?.["w:val"]) * TWIP;
      const total = (c: (typeof cases)[number]) => c.contenu.reduce((s, b) => s + b.h, 0) + c.m.top + c.m.bottom;
      const poser = (parts: Boite[][], h: number) =>
        boites.push({
          h,
          dessiner: (x0, y) => {
            cases.forEach((c, k) => {
              const x = x0 + decalage + c.x;
              if (c.fond) {
                pdf.setFillColor(c.fond);
                pdf.rect(x, y, c.lx, h, "F");
              }
              const occupe = parts[k].reduce((s, b) => s + b.h, 0);
              const libre = h - occupe - c.m.top - c.m.bottom;
              let yy = y + c.m.top + (c.vertical === "center" ? libre / 2 : c.vertical === "bottom" ? libre : 0);
              for (const b of parts[k]) {
                b.dessiner(x + c.m.left, yy);
                yy += b.h;
              }
            });
            for (const c of cases) {
              const x = x0 + decalage + c.x;
              trait(c.haut, x, y, x + c.lx, y);
              trait(c.bas, x, y + h, x + c.lx, y + h);
              trait(c.gauche, x, y, x, y + h);
              trait(c.droite, x + c.lx, y, x + c.lx, y + h);
            }
          },
        });
      const entiere = Math.max(minimum, 4, ...cases.map(total));
      const maximum = (H - 200) * 0.9;
      if (entiere <= maximum) return poser(cases.map((c) => c.contenu), entiere);
      // Ligne plus haute qu'une page : découpée entre deux lignes de texte.
      const files = cases.map((c) => [...c.contenu]);
      while (files.some((f) => f.length)) {
        const parts = files.map((f, k) => {
          const part: Boite[] = [];
          let s = cases[k].m.top + cases[k].m.bottom;
          while (f.length && (part.length === 0 || s + f[0].h <= maximum / 4)) {
            s += f[0].h;
            part.push(f.shift()!);
          }
          return part;
        });
        poser(parts, Math.max(4, ...parts.map((q, k) => q.reduce((s, b) => s + b.h, 0) + cases[k].m.top + cases[k].m.bottom)));
      }
    });
    return boites;
  }

  /* ---------------- Suite de blocs */
  function composerBlocs(noeuds: Noeud[], largeur: number, ctx: Contexte, styleTexte: Noeud[] = []): Boite[] {
    const boites: Boite[] = [];
    let precedent: Paragraphe | null = null;
    const blocs = (l: Noeud[]): Noeud[] => l.flatMap((n) => (n.nom === "w:sdt" ? blocs(enfant(n, "w:sdtContent")?.enfants ?? []) : n.nom === "w:customXml" ? blocs(n.enfants) : [n]));
    for (const n of blocs(noeuds)) {
      if (n.nom === "w:tbl") {
        boites.push(...composerTableau(n, largeur, ctx));
        precedent = null;
      } else if (n.nom === "w:p") {
        const { boites: lignes, p } = composerParagraphe(n, largeur, styleTexte, ctx);
        const colle: boolean = precedent !== null && p.rapproche && precedent.style === p.style;
        if (colle && boites[boites.length - 1]?.espace) boites.pop();
        const saut = lignes[0]?.page && lignes.shift();
        if (saut) boites.push(saut);
        if (p.avant && !colle) boites.push({ h: p.avant, dessiner: () => {}, espace: true, garder: true });
        boites.push(...lignes);
        if (p.apres) boites.push({ h: p.apres, dessiner: () => {}, espace: true, garder: p.garder });
        // Fin de section : page suivante, sauf section continue.
        const fin = enfant(enfant(n, "w:pPr"), "w:sectPr");
        if (fin && val(enfant(fin, "w:type")) !== "continuous") boites.push({ h: 0, dessiner: () => {}, page: true });
        precedent = p;
      }
    }
    return boites;
  }

  /* ---------------- En-tête, corps, pied de page */
  const premiereDifferente = Boolean(enfant(section, "w:titlePg"));
  const partie = (sorte: "header" | "footer", page: number, pages: number): Boite[] => {
    const refs = section?.enfants.filter((e) => e.nom === `w:${sorte}Reference`) ?? [];
    const type = premiereDifferente && page === 1 ? "first" : "default";
    const id = refs.find((r) => (r.attrs["w:type"] ?? "default") === type)?.attrs["r:id"];
    const n = id ? w.parties.get(id) : undefined;
    return n && id ? composerBlocs(n.enfants, LARGEUR, { prefixe: `${id}:`, page: String(page), pages: String(pages) }) : [];
  };
  const hauteur = (b: Boite[]) => b.reduce((s, x) => s + x.h, 0);
  const yEntete = nombre(marges["w:header"], 708) * TWIP;
  const yPied = nombre(marges["w:footer"], 708) * TWIP;
  const haut = (page: number) => {
    const h = hauteur(partie("header", page, 1));
    return h ? Math.max(marge.h, yEntete + h) : marge.h;
  };
  const bas = (page: number) => {
    const h = hauteur(partie("footer", page, 1));
    return H - (h ? Math.max(marge.b, yPied + h) : marge.b);
  };

  const boites = composerBlocs(w.corps.enfants, LARGEUR, { prefixe: "", page: "", pages: "" });
  let page = 1;
  let y = haut(1);
  let limite = bas(1);
  let vide = true;
  const suivante = () => {
    pdf.addPage([L, H], L > H ? "landscape" : "portrait");
    page++;
    y = haut(page);
    limite = bas(page);
    vide = true;
  };
  boites.forEach((b, i) => {
    if (b.page) {
      // Pas de page blanche en fin de document.
      if (boites.slice(i + 1).some((x) => !x.espace && !x.page)) suivante();
      return;
    }
    if (b.espace && vide && page > 1) return;
    // Titre et bloc suivant restent ensemble.
    let besoin = b.h;
    for (let k = i; boites[k]?.garder && k < i + 12 && boites[k + 1] && !boites[k + 1].page; k++) besoin += boites[k + 1].h;
    if (!vide && y + (besoin < limite - haut(page) ? besoin : b.h) > limite + 0.5) {
      suivante();
      if (b.espace) return;
    }
    b.dessiner(marge.g, y);
    y += b.h;
    if (!b.espace) vide = false;
  });
  for (let k = 1; k <= page; k++) {
    pdf.setPage(k);
    let ye = yEntete;
    for (const b of partie("header", k, page)) {
      b.dessiner(marge.g, ye);
      ye += b.h;
    }
    const pied = partie("footer", k, page);
    let yp = H - yPied - hauteur(pied);
    for (const b of pied) {
      b.dessiner(marge.g, yp);
      yp += b.h;
    }
  }
  return { octets: Buffer.from(pdf.output("arraybuffer")), remplaces: [...remplaces] };
}
