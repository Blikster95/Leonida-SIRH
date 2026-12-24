/**
 * Graphiques Excel natifs, liés aux cellules d'une feuille : modifier une valeur du tableau redessine le graphique.
 * `exceljs` ne sait pas les créer : les parties OOXML (graphique, dessin, liens) sont ajoutées au fichier juste avant sa compression.
 * L'ordre des éléments XML est imposé par le format : un élément déplacé et Excel propose de « réparer » le fichier.
 */

export type SerieGraphique = {
  /** Colonne des valeurs dans le tableau, à partir de 0. */
  colonne: number;
  /** Colonne dont l'en-tête nomme la série (par défaut, la même). */
  entete?: number;
  /** RRVVBB. */
  couleur: string;
};
export type GraphiqueFeuille = {
  /** `pyramide` : barres empilées, la première série étant en valeurs négatives (vers la gauche). */
  type: "barres" | "anneau" | "aires" | "courbe" | "pyramide";
  titre: string;
  /** Nombre de lignes du tableau représentées, à partir de la première (une ligne « Total » reste en dehors). */
  lignes: number;
  series: SerieGraphique[];
  /** Anneau : une couleur par part. */
  couleurs?: string[];
  /** Format Excel des valeurs affichées. */
  format?: string;
};

/** Place d'un graphique et valeurs du tableau, recopiées dans le graphique pour les aperçus qui ne recalculent pas. */
export type GraphiquePlace = {
  graphique: GraphiqueFeuille;
  /** Numéro et nom de la feuille. */
  feuille: number;
  nom: string;
  /** Ligne de l'en-tête du tableau, à partir de 1. */
  debut: number;
  entetes: string[];
  valeurs: (string | number | null)[][];
};

/** Partie utile de l'archive (JSZip) tenue par `exceljs`. */
type Archive = { file(nom: string): { async(type: "string"): Promise<string> } | null; file(nom: string, contenu: string): unknown };

const xml = (t: string) => t.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
export function lettreColonne(i: number): string {
  return i < 26 ? String.fromCharCode(65 + i) : lettreColonne(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26));
}
const ENTETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const DESSIN = "http://schemas.openxmlformats.org/drawingml/2006";
const [ENCRE, GRIS, FILET] = ["0C1127", "535B82", "D3DAF0"];

const fond = (c: string) => `<a:solidFill><a:srgbClr val="${c}"/></a:solidFill>`;
const trait = (c: string, epaisseur = 9525) => `<a:ln w="${epaisseur}" cap="rnd">${fond(c)}<a:round/></a:ln>`;
const style = (taille: number, couleur: string, gras = false) => `sz="${taille * 100}" b="${gras ? 1 : 0}">${fond(couleur)}`;
const texte = (taille: number, couleur: string, gras = false) => `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr ${style(taille, couleur, gras)}</a:defRPr></a:pPr><a:endParaRPr lang="fr-FR"/></a:p></c:txPr>`;

function etiquettes(quoi: "valeur" | "part", format: string, position: string, couleur = ENCRE) {
  return (
    `<c:dLbls><c:numFmt formatCode="${xml(format)}" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${texte(9, couleur, couleur !== ENCRE)}` +
    `${position && `<c:dLblPos val="${position}"/>`}<c:showLegendKey val="0"/><c:showVal val="${quoi === "valeur" ? 1 : 0}"/><c:showCatName val="0"/><c:showSerName val="0"/>` +
    `<c:showPercent val="${quoi === "part" ? 1 : 0}"/><c:showBubbleSize val="0"/></c:dLbls>`
  );
}

/** XML du graphique (`xl/charts/…`). */
export function xmlGraphique({ graphique: g, nom, debut, entetes, valeurs }: GraphiquePlace): string {
  const format = g.format ?? "General";
  const lignes = valeurs.slice(0, g.lignes);
  const cellule = (c: number, l: number) => `$${lettreColonne(c)}$${l}`;
  const feuille = `'${nom.replaceAll("'", "''")}'!`;
  const plage = (c: number) => xml(`${feuille}${cellule(c, debut + 1)}:${cellule(c, debut + g.lignes)}`);
  const points = (c: number) => lignes.map((l, i) => (l[c] === null ? "" : `<c:pt idx="${i}"><c:v>${xml(String(l[c]))}</c:v></c:pt>`)).join("");
  const categories = `<c:cat><c:strRef><c:f>${plage(0)}</c:f><c:strCache><c:ptCount val="${lignes.length}"/>${points(0)}</c:strCache></c:strRef></c:cat>`;
  const nomSerie = (c: number) => `<c:tx><c:strRef><c:f>${xml(feuille + cellule(c, debut))}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${xml(entetes[c])}</c:v></c:pt></c:strCache></c:strRef></c:tx>`;
  /** `avant` : éléments propres au type, entre la mise en forme et les données. */
  const serie = (s: SerieGraphique, i: number, forme: string, avant: string, apres = "") =>
    `<c:ser><c:idx val="${i}"/><c:order val="${i}"/>${nomSerie(s.entete ?? s.colonne)}${forme && `<c:spPr>${forme}</c:spPr>`}${avant}${categories}` +
    `<c:val><c:numRef><c:f>${plage(s.colonne)}</c:f><c:numCache><c:formatCode>${xml(format)}</c:formatCode><c:ptCount val="${lignes.length}"/>${points(s.colonne)}</c:numCache></c:numRef></c:val>${apres}</c:ser>`;
  const series = (f: (s: SerieGraphique, i: number) => string) => g.series.map(f).join("");

  const horizontal = g.type === "barres" || g.type === "pyramide";
  const axes =
    // Barres : première ligne du tableau en haut. Pyramide : la tranche la plus jeune en bas.
    `<c:catAx><c:axId val="101"/><c:scaling><c:orientation val="${g.type === "barres" ? "maxMin" : "minMax"}"/></c:scaling><c:delete val="0"/><c:axPos val="${horizontal ? "l" : "b"}"/>` +
    `<c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:spPr>${trait(FILET)}</c:spPr>${texte(9, GRIS)}` +
    `<c:crossAx val="102"/><c:crosses val="autoZero"/><c:auto val="0"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="1"/></c:catAx>` +
    // Barres et pyramide : valeurs écrites sur les barres, axe masqué.
    `<c:valAx><c:axId val="102"/><c:scaling><c:orientation val="minMax"/>${g.type === "pyramide" ? "" : '<c:min val="0"/>'}</c:scaling><c:delete val="${horizontal ? 1 : 0}"/><c:axPos val="${horizontal ? "b" : "l"}"/>` +
    `${horizontal ? "" : `<c:majorGridlines><c:spPr>${trait(FILET)}</c:spPr></c:majorGridlines>`}<c:numFmt formatCode="${xml(format)}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/>` +
    `<c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${texte(9, GRIS)}<c:crossAx val="101"/><c:crosses val="autoZero"/><c:crossBetween val="${horizontal ? "between" : "midCat"}"/></c:valAx>`;
  const liens = '<c:axId val="101"/><c:axId val="102"/>';

  let trace: string;
  if (g.type === "anneau") {
    const parts = lignes.map((_, i) => `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/><c:spPr>${fond(g.couleurs?.[i] ?? GRIS)}${trait("FFFFFF", 19050)}</c:spPr></c:dPt>`).join("");
    trace = `<c:doughnutChart><c:varyColors val="1"/>${series((s, i) => serie(s, i, "", parts + etiquettes("part", "0.0%", "", "FFFFFF")))}<c:firstSliceAng val="0"/><c:holeSize val="50"/></c:doughnutChart>`;
  } else if (g.type === "aires") {
    trace = `<c:areaChart><c:grouping val="stacked"/><c:varyColors val="0"/>${series((s, i) => serie(s, i, `<a:solidFill><a:srgbClr val="${s.couleur}"><a:alpha val="55000"/></a:srgbClr></a:solidFill>${trait(s.couleur, 19050)}`, ""))}${liens}</c:areaChart>${axes}`;
  } else if (g.type === "courbe") {
    const repere = (c: string) => `<c:marker><c:symbol val="circle"/><c:size val="6"/><c:spPr>${fond(c)}${trait("FFFFFF")}</c:spPr></c:marker>`;
    trace = `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${series((s, i) => serie(s, i, trait(s.couleur, 25400), repere(s.couleur), '<c:smooth val="0"/>'))}<c:marker val="1"/>${liens}</c:lineChart>${axes}`;
  } else {
    const empile = g.type === "pyramide";
    const chiffres = empile ? etiquettes("valeur", "0;0;;", "ctr", "FFFFFF") : etiquettes("valeur", format, "outEnd");
    trace =
      `<c:barChart><c:barDir val="bar"/><c:grouping val="${empile ? "stacked" : "clustered"}"/><c:varyColors val="0"/>${series((s, i) => serie(s, i, fond(s.couleur), `<c:invertIfNegative val="0"/>${chiffres}`))}` +
      `<c:gapWidth val="45"/>${empile ? '<c:overlap val="100"/>' : ""}${liens}</c:barChart>${axes}`;
  }

  const legende = g.type === "anneau" ? "r" : g.series.length > 1 ? "t" : null;
  return (
    `${ENTETE}<c:chartSpace xmlns:c="${DESSIN}/chart" xmlns:a="${DESSIN}/main" xmlns:r="${OFFICE}"><c:roundedCorners val="0"/><c:chart>` +
    `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr ${style(13, ENCRE, true)}</a:defRPr></a:pPr><a:r><a:rPr lang="fr-FR" ${style(13, ENCRE, true)}</a:rPr><a:t>${xml(g.titre)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>` +
    `<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${trace}</c:plotArea>` +
    `${legende ? `<c:legend><c:legendPos val="${legende}"/><c:overlay val="0"/>${texte(9, ENCRE)}</c:legend>` : ""}` +
    // plotVisOnly à 0 : la colonne masquée de la pyramide reste représentée.
    `<c:plotVisOnly val="0"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr>${fond("FFFFFF")}${trait(FILET)}</c:spPr></c:chartSpace>`
  );
}

/** Un pixel, en unités Office. */
const PIXEL = 9525;
const liensXml = (type: string, cible: string) => `${ENTETE}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${OFFICE}/${type}" Target="${cible}"/></Relationships>`;

async function injecter(archive: Archive, places: GraphiquePlace[]) {
  const lire = async (nom: string) => {
    const f = archive.file(nom);
    if (!f) throw new Error(`partie absente du classeur : ${nom}`);
    return f.async("string");
  };
  const remplacer = (source: string, balise: string, ajout: string) => {
    if (source.split(balise).length !== 2) throw new Error(`structure inattendue : ${balise}`);
    return source.replace(balise, () => ajout + balise);
  };
  let types = await lire("[Content_Types].xml");
  for (const [i, p] of places.entries()) {
    const n = i + 1;
    const partie = `xl/worksheets/sheet${p.feuille}.xml`;
    const liens = `xl/worksheets/_rels/sheet${p.feuille}.xml.rels`;
    if (archive.file(liens)) throw new Error("feuille déjà liée à un autre contenu");
    const hauteur = p.graphique.type === "barres" || p.graphique.type === "pyramide" ? Math.max(300, p.graphique.lignes * 30 + 100) : 380;
    archive.file(partie, remplacer(await lire(partie), "</worksheet>", `<drawing xmlns:r="${OFFICE}" r:id="rId1"/>`));
    archive.file(liens, liensXml("drawing", `../drawings/graphique${n}.xml`));
    archive.file(
      `xl/drawings/graphique${n}.xml`,
      // À droite du tableau, une colonne d'écart, à partir de la première ligne de données.
      `${ENTETE}<xdr:wsDr xmlns:xdr="${DESSIN}/spreadsheetDrawing" xmlns:a="${DESSIN}/main"><xdr:oneCellAnchor><xdr:from><xdr:col>${p.entetes.length + 1}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${p.debut}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>` +
        `<xdr:ext cx="${640 * PIXEL}" cy="${hauteur * PIXEL}"/><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="Graphique ${n}" descr="${xml(p.graphique.titre)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>` +
        `<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${DESSIN}/chart"><c:chart xmlns:c="${DESSIN}/chart" xmlns:r="${OFFICE}" r:id="rId1"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`,
    );
    archive.file(`xl/drawings/_rels/graphique${n}.xml.rels`, liensXml("chart", `../charts/graphique${n}.xml`));
    archive.file(`xl/charts/graphique${n}.xml`, xmlGraphique(p));
    types = remplacer(
      types,
      "</Types>",
      `<Override PartName="/xl/drawings/graphique${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>` +
        `<Override PartName="/xl/charts/graphique${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`,
    );
  }
  archive.file("[Content_Types].xml", types);
}

/**
 * Fait ajouter les graphiques par `exceljs` lors de l'écriture du classeur. S'appuie sur `_finalize`, étape interne (4.4) où l'archive
 * est complète mais pas encore compressée. La fonction rendue, à appeler après l'écriture, échoue si cette étape n'a pas eu lieu
 * (changement de version) : jamais de fichier livré sans son graphique.
 */
export function ajouterGraphiques(ecrivain: unknown, places: GraphiquePlace[]): () => void {
  const x = ecrivain as { _finalize?: (zip: { zip: Archive }) => Promise<unknown> };
  const origine = x._finalize;
  let fait = false;
  x._finalize = async (zip) => {
    await injecter(zip.zip, places);
    fait = true;
    return origine?.call(x, zip);
  };
  return () => {
    if (!fait || !origine) throw new Error("graphiques non ajoutés au classeur");
  };
}
