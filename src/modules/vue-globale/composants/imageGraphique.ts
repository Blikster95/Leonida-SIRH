/**
 * Graphiques SVG affichés à l'écran, convertis en PNG pour l'export PDF (navigateur uniquement). Fond blanc et
 * couleurs du thème clair quel que soit le thème de l'écran : l'image est destinée à une page blanche.
 *
 * Balisage attendu : `<figure>` avec `<figcaption>` (titre), un `<svg viewBox>` et, au besoin, une légende
 * `<ul data-legende="ligne">` (au-dessus) ou `<ul data-legende="colonne">` (à droite) dont chaque `<li>` commence par sa pastille de couleur.
 * Les éléments `.repere` (survol) sont retirés.
 */

export type ImageGraphique = { titre: string; /** PNG en `data:`. */ png: string; /** Taille d'affichage ; l'image compte `ECHELLE` fois plus de pixels. */ largeur: number; hauteur: number };

const LARGEUR = 720;
const ECHELLE = 3;
const MARGE = 12;
const POLICE = "Arial, Helvetica, sans-serif";

/** Variables CSS du thème clair qui s'appliquent à un élément, lues dans les feuilles de style de la page. */
function couleursClaires(element: Element): Map<string, string> {
  const base = new Map<string, string>();
  const clair = new Map<string, string>();
  const lire = (regles: CSSRuleList) => {
    for (const r of regles) {
      if (r instanceof CSSStyleRule) {
        const noms = [...r.style].filter((n) => n.startsWith("--"));
        if (!noms.length) continue;
        for (const selecteur of r.selectorText.split(",")) {
          const theme = selecteur.includes('[data-theme="clair"]');
          try {
            if (!element.closest(selecteur.replace('[data-theme="clair"]', "").trim())) continue;
          } catch {
            continue; // sélecteur découpé en son milieu : aucune couleur de la charte n'en utilise
          }
          for (const n of noms) (theme ? clair : base).set(n, r.style.getPropertyValue(n).trim());
        }
      } else if (r instanceof CSSGroupingRule) lire(r.cssRules);
    }
  };
  for (const feuille of document.styleSheets) {
    try {
      lire(feuille.cssRules);
    } catch {
      // feuille d'une autre origine (extension du navigateur) : illisible, sans rapport avec la charte
    }
  }
  return new Map([...base, ...clair]);
}

async function convertir(figure: Element): Promise<ImageGraphique> {
  const svg = figure.querySelector("svg");
  const contexte = document.createElement("canvas").getContext("2d");
  if (!svg || !contexte) throw new Error("graphique illisible");
  const couleurs = couleursClaires(figure);
  const resoudre = (t: string) => t.replace(/var\((--[\w-]+)\)/g, (_, n: string) => couleurs.get(n) ?? "#000000");
  const [encre, encre2] = [resoudre("var(--texte)"), resoudre("var(--texte-2)")];
  const titre = figure.querySelector("figcaption")?.textContent ?? "";
  const legende = figure.querySelector<HTMLElement>("[data-legende]");
  const enColonne = legende?.dataset.legende === "colonne";
  const entrees = [...(legende?.children ?? [])].map((li) => ({
    couleur: resoudre((li.firstElementChild as HTMLElement).style.background),
    textes: [...li.childNodes].slice(1).map((n) => n.textContent ?? ""),
  }));

  // 1. Placement
  const police = (taille: number, gras = false) => `${gras ? "bold " : ""}${taille}px ${POLICE}`;
  const utile = LARGEUR - 2 * MARGE;
  let y = MARGE + 34;
  const places: { x: number; y: number }[] = [];
  if (legende && !enColonne) {
    contexte.font = police(12);
    let x = MARGE;
    for (const e of entrees) {
      const l = 16 + contexte.measureText(e.textes.join(" ")).width + 18;
      if (x > MARGE && x + l > LARGEUR - MARGE) {
        x = MARGE;
        y += 18;
      }
      places.push({ x, y });
      x += l;
    }
    y += 24;
  }
  const { width, height } = svg.viewBox.baseVal;
  const largeurSvg = enColonne ? 230 : utile;
  const hauteurSvg = (height / width) * largeurSvg;
  const hauteurZone = Math.max(hauteurSvg, enColonne ? entrees.length * 26 : 0);
  if (enColonne) entrees.forEach((_, i) => places.push({ x: MARGE + largeurSvg + 40, y: y + (hauteurZone - entrees.length * 26) / 2 + i * 26 + 7 }));
  const hauteur = Math.ceil(y + hauteurZone + MARGE);

  // 2. SVG autonome : ni variable CSS, ni police du site, qu'une image ne peut pas charger
  const copie = svg.cloneNode(true) as SVGSVGElement;
  copie.querySelectorAll(".repere, title").forEach((n) => n.remove());
  copie.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copie.setAttribute("width", String(largeurSvg * ECHELLE));
  copie.setAttribute("height", String(hauteurSvg * ECHELLE));
  copie.setAttribute("font-family", POLICE);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(resoudre(new XMLSerializer().serializeToString(copie)))}`;
  await image.decode();

  // 3. Dessin
  const { canvas } = contexte;
  canvas.width = LARGEUR * ECHELLE;
  canvas.height = hauteur * ECHELLE;
  contexte.scale(ECHELLE, ECHELLE);
  contexte.fillStyle = "#ffffff";
  contexte.fillRect(0, 0, LARGEUR, hauteur);
  contexte.textBaseline = "middle";
  contexte.fillStyle = encre;
  contexte.font = police(15, true);
  contexte.fillText(titre, MARGE, MARGE + 10, utile);
  contexte.drawImage(image, MARGE, y, largeurSvg, hauteurSvg);
  entrees.forEach((e, i) => {
    const p = places[i];
    contexte.fillStyle = e.couleur;
    contexte.fillRect(p.x, p.y, 11, 11);
    contexte.font = police(enColonne ? 13 : 12);
    contexte.fillStyle = encre;
    // En colonne : le nom, puis les valeurs alignées à droite.
    const [nom, ...valeurs] = enColonne ? e.textes : [e.textes.join(" ")];
    contexte.textAlign = "left";
    contexte.fillText(nom, p.x + 18, p.y + 6);
    contexte.textAlign = "right";
    valeurs.forEach((v, k) => {
      contexte.fillStyle = k === 0 ? encre : encre2;
      contexte.fillText(v, LARGEUR - MARGE - (valeurs.length - 1 - k) * 70, p.y + 6);
    });
  });
  return { titre, png: canvas.toDataURL("image/png"), largeur: LARGEUR, hauteur };
}

/** Tous les graphiques d'une zone de la page, dans l'ordre. Échoue s'il n'y en a aucun : jamais d'export sans son graphique. */
export async function capturerGraphiques(idZone: string): Promise<ImageGraphique[]> {
  const figures = [...(document.getElementById(idZone)?.querySelectorAll("figure") ?? [])];
  if (!figures.length) throw new Error("aucun graphique affiché");
  return Promise.all(figures.map(convertir));
}
