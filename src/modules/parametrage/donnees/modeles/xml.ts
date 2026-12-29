/** Lecture minimale du XML d'un fichier Word : arbre d'éléments, sans DTD ni entité externe (rien n'est chargé ni développé). */
export type Noeud = { nom: string; attrs: Record<string, string>; enfants: Noeud[]; texte: string };

const ENTITES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decoder = (s: string) =>
  s.replace(/&(#x[0-9a-fA-F]{1,6}|#\d{1,7}|\w+);/g, (tout, e: string) => {
    if (e[0] !== "#") return ENTITES[e] ?? tout;
    const n = e[1] === "x" ? Number.parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
  });

export function lireXml(source: string): Noeud {
  const racine: Noeud = { nom: "", attrs: {}, enfants: [], texte: "" };
  const pile = [racine];
  let i = 0;
  while (i < source.length) {
    const d = source.indexOf("<", i);
    const parent = pile[pile.length - 1];
    if (d !== i) parent.texte += decoder(source.slice(i, d < 0 ? source.length : d));
    if (d < 0) break;
    const sauter = (fin: string) => {
      const f = source.indexOf(fin, d);
      if (f < 0) throw new Error("XML incomplet");
      return f + fin.length;
    };
    if (source.startsWith("<!--", d)) i = sauter("-->");
    else if (source.startsWith("<![CDATA[", d)) {
      i = sauter("]]>");
      parent.texte += source.slice(d + 9, i - 3);
    } else if (source[d + 1] === "?" || source[d + 1] === "!") i = sauter(">");
    else {
      // Un « > » est permis dans une valeur d'attribut : la fin de balise se cherche hors guillemets.
      let f = d + 1;
      let guillemet = "";
      for (; f < source.length; f++) {
        const c = source[f];
        if (guillemet) guillemet = c === guillemet ? "" : guillemet;
        else if (c === '"' || c === "'") guillemet = c;
        else if (c === ">") break;
      }
      if (f >= source.length) throw new Error("XML incomplet");
      i = f + 1;
      const balise = source.slice(d + 1, f);
      if (balise[0] === "/") {
        if (pile.length > 1) pile.pop();
        continue;
      }
      const seule = balise.endsWith("/");
      const nom = /^[^\s/]+/.exec(balise)?.[0] ?? "";
      const attrs: Record<string, string> = {};
      for (const m of balise.slice(nom.length).matchAll(/([^\s=/]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[m[1]] = decoder(m[2] ?? m[3]);
      const n: Noeud = { nom, attrs, enfants: [], texte: "" };
      parent.enfants.push(n);
      if (!seule) pile.push(n);
    }
  }
  return racine;
}

export const enfant = (n: Noeud | undefined, nom: string) => n?.enfants.find((e) => e.nom === nom);
/** Descendants d'un nom donné, dans l'ordre du document. */
export function tous(n: Noeud | undefined, nom: string, sortie: Noeud[] = []): Noeud[] {
  for (const e of n?.enfants ?? []) {
    if (e.nom === nom) sortie.push(e);
    tous(e, nom, sortie);
  }
  return sortie;
}
