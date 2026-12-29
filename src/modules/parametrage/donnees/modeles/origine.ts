import "server-only";
import JSZip from "jszip";
import type { TypeModele } from "./variables";

/*
 * Modèles d'origine, servis tant qu'aucun fichier n'a été importé. Trame de départ, à relire et à compléter par l'entreprise : elle ne
 * remplace ni la convention collective, ni un conseil juridique. Les articles sont numérotés par Word : en ajouter ou en retirer un suffit.
 */

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** `**texte**` : gras. */
const runs = (s: string) =>
  s.split("**").map((t, i) => (t ? `<w:r>${i % 2 ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${xml(t)}</w:t></w:r>` : "")).join("");
const p = (s: string, style = "") => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ""}${runs(s)}</w:p>`;
const cellule = (lignes: string[], largeur: number, hauteur = false) =>
  `<w:tc><w:tcPr><w:tcW w:w="${largeur}" w:type="dxa"/></w:tcPr>${lignes.map((l) => p(l, "Cellule")).join("")}${hauteur ? p("", "Cellule").repeat(4) : ""}</w:tc>`;
const tableau = (gauche: string[], droite: string[], hauteur = false) =>
  `<w:tbl><w:tblPr><w:tblStyle w:val="Cadre"/><w:tblW w:w="9638" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="4819"/><w:gridCol w:w="4819"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>${cellule(gauche, 4819, hauteur)}${cellule(droite, 4819, hauteur)}</w:tr></w:tbl>`;

const ligne = (cases: string[], entete = false) =>
  `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cases.map((t) => `<w:tc><w:tcPr><w:tcW w:w="4819" w:type="dxa"/>${entete ? '<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>' : ""}</w:tcPr>${p(t, "Cellule")}</w:tc>`).join("")}</w:tr>`;
const grille = (...lignes: string[]) =>
  `<w:tbl><w:tblPr><w:tblStyle w:val="Cadre"/><w:tblW w:w="9638" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="4819"/><w:gridCol w:w="4819"/></w:tblGrid>${lignes.join("")}</w:tbl>`;

const PARTIES = tableau(
  [
    "**L'employeur**",
    "**{{entreprise_raison_sociale}}**",
    "{{entreprise_forme_juridique}}",
    "{{entreprise_adresse}}",
    "{{entreprise_code_postal}} {{entreprise_ville}}",
    "SIREN {{entreprise_siren}} · SIRET {{entreprise_siret}}",
    "Secteur d'activité : {{entreprise_secteur_activite}}",
    "Code NAF : {{entreprise_code_naf}}",
    "Typologie : {{entreprise_typologie_pme}}",
    "Représenté par {{signataire_nom_prenom}}, {{signataire_fonction}}",
  ],
  [
    "**Le salarié**",
    "**{{salarie_civilite}} {{salarie_prenom}} {{salarie_nom}}**",
    "Né(e) le {{salarie_date_naissance}} à {{salarie_ville_naissance}}",
    "{{salarie_adresse}}",
    "{{salarie_code_postal}} {{salarie_ville}}",
    "Matricule {{salarie_matricule}}",
  ],
);
const SIGNATURES = [
  p("Fait en deux exemplaires originaux, à {{entreprise_ville}}, le {{date_document}}.", "Fait"),
  tableau(
    ["**Pour l'employeur**", "{{signataire_nom_prenom}}", "Signature :"],
    ["**Le salarié**", "{{salarie_prenom}} {{salarie_nom}}", "Signature, précédée de « Lu et approuvé » :"],
    true,
  ),
];
const REGLES =
  "Le contrat est régi par le Code du travail et par la convention collective applicable dans l'entreprise : {{entreprise_convention_collective}}. Le salarié peut la consulter auprès du service des ressources humaines.";
const FONCTIONS = [
  p("Fonctions", "Article"),
  p("Le salarié est engagé au poste suivant : **{{contrat_poste}}**, au sein du service {{contrat_service}}, dans la catégorie {{contrat_categorie}}, avec le statut {{contrat_statut}}. Son responsable hiérarchique est, à ce jour, {{contrat_manager}}."),
];
const CONDITIONS = [
  p("Lieu de travail", "Article"),
  p("Le lieu de travail est situé à : {{contrat_lieu_travail}}."),
  p("Durée du travail", "Article"),
  p("La durée du travail est de {{contrat_temps_travail}}."),
  p("Rémunération", "Article"),
  p("Le salarié perçoit une rémunération brute mensuelle de **{{contrat_salaire_brut_mensuel}}**, versée à la fin de chaque mois."),
];
const PROTECTION = [
  p("Retraite complémentaire et prévoyance", "Article"),
  p("Le salarié est affilié aux régimes de l'entreprise auprès des organismes suivants :"),
  p("Caisse de retraite complémentaire : ……………………………………………………………………"),
  p("Organisme de prévoyance : ……………………………………………………………………"),
];
const OBLIGATIONS = [
  p("Obligations du salarié", "Article"),
  p("Le salarié respecte le règlement intérieur et les consignes de sécurité de l'entreprise. Il garde confidentielles les informations dont il a connaissance dans ses fonctions, pendant le contrat et après sa fin. Il signale sans délai tout changement de sa situation personnelle, notamment d'adresse."),
];

const CORPS: Record<TypeModele, string[]> = {
  contrat_cdi: [
    p("Contrat de travail à durée indéterminée", "Titre"),
    p("Entre les soussignés :"),
    PARTIES,
    p("Il a été convenu ce qui suit.", "Fait"),
    p("Engagement", "Article"),
    p("L'employeur engage le salarié par contrat à durée indéterminée à compter du **{{contrat_date_debut}}**. {{contrat_periode_essai}}"),
    p(REGLES),
    ...FONCTIONS,
    ...CONDITIONS,
    p("Congés payés", "Article"),
    p("Le salarié bénéficie des congés payés prévus par la loi et par la convention collective."),
    ...PROTECTION,
    ...OBLIGATIONS,
    p("Rupture du contrat", "Article"),
    p("Après la période d'essai, chaque partie peut rompre le contrat dans les conditions prévues par la loi, en respectant le préavis fixé par la loi ou par la convention collective."),
    ...SIGNATURES,
  ],
  contrat_cdd: [
    p("Contrat de travail à durée déterminée", "Titre"),
    p("Entre les soussignés :"),
    PARTIES,
    p("Il a été convenu ce qui suit.", "Fait"),
    p("Engagement et motif", "Article"),
    p("L'employeur engage le salarié par contrat à durée déterminée pour le motif suivant : **{{contrat_motif_cdd}}**."),
    p(REGLES),
    p("Durée du contrat", "Article"),
    p("Le contrat prend effet le **{{contrat_date_debut}}** et se termine le **{{contrat_date_fin}}**. {{contrat_periode_essai}}"),
    ...FONCTIONS,
    ...CONDITIONS,
    p("Congés payés et fin de contrat", "Article"),
    p("Le salarié bénéficie des congés payés prévus par la loi et par la convention collective. À la fin du contrat, il perçoit, lorsque la loi le prévoit, une indemnité de fin de contrat et une indemnité compensatrice pour les congés qu'il n'a pas pris."),
    ...PROTECTION,
    ...OBLIGATIONS,
    ...SIGNATURES,
  ],
  avenant_temps_travail: [
    p("Avenant au contrat de travail", "Titre"),
    p("Changement de temps de travail", "SousTitre"),
    p("Entre les soussignés :"),
    PARTIES,
    p("Le salarié est lié à l'employeur par un contrat de travail ({{contrat_type}}) ayant pris effet le {{contrat_date_debut}}. Il occupe le poste suivant : {{contrat_poste}}. Les parties ont convenu de modifier ce contrat comme suit.", "Fait"),
    p("Durée du travail", "Article"),
    p("À compter du **{{avenant_date_effet}}**, la durée du travail du salarié, jusqu'alors de {{avenant_ancien_temps_travail}}, est fixée à **{{avenant_nouveau_temps_travail}}**."),
    p("Rémunération", "Article"),
    p("À compter de la même date, la rémunération brute mensuelle du salarié est de **{{contrat_salaire_brut_mensuel}}**."),
    p("Autres dispositions", "Article"),
    p("Les autres clauses du contrat de travail restent inchangées. Le présent avenant en fait partie intégrante. La convention collective applicable dans l'entreprise reste : {{entreprise_convention_collective}}."),
    ...SIGNATURES,
  ],
  // Mentions obligatoires : dates d'entrée et de sortie, emplois et périodes, maintien des garanties s'il s'applique (Code du travail, D. 1234-6).
  certificat_travail: [
    p("CERTIFICAT DE TRAVAIL", "Titre"),
    tableau(
      ["**EMPLOYEUR**", "{{entreprise_raison_sociale}}", "{{entreprise_adresse}}", "{{entreprise_code_postal}} {{entreprise_ville}}"],
      ["**SALARIÉ**", "Nom : {{salarie_nom}}", "Prénom : {{salarie_prenom}}", "Adresse : {{salarie_adresse}}, {{salarie_code_postal}} {{salarie_ville}}"],
    ),
    p("A été salarié de notre société du **{{certificat_date_debut}}** au **{{certificat_date_fin}}**.", "Fait"),
    grille(ligne(["**Périodes**", "**Emplois successivement occupés**"], true), ligne(["{{periode_dates}}", "{{periode_emploi}}"])),
    p("{{si_portabilite}}"),
    p("{{salarie_nom}}, {{salarie_prenom}} bénéficie, à compter de la date de cessation de son contrat de travail, du maintien à titre gratuit de ses garanties {{certificat_garanties}} prévues par le contrat de prévoyance conclu par l'entreprise (article L. 911-8 du Code de sécurité sociale).", "Suite"),
    p("Cette couverture s'étendra pendant toute la durée d'indemnisation du chômage de l'ancien salarié, dans la limite de la durée de son dernier contrat de travail (ou de ses derniers contrats de travail consécutifs dans l'entreprise), sans pouvoir excéder 12 mois."),
    p("Les garanties maintenues au titre de cette portabilité seront identiques à celles en vigueur dans l'entreprise et seront applicables dans les mêmes conditions à ses ayants droit, sous réserve qu'ils en bénéficiaient effectivement à la date de la cessation du contrat."),
    p("{{fin_portabilite}}"),
    p("Fait à {{entreprise_ville}}, le {{certificat_date_fin}}", "SignatureHaut"),
    p("**{{signataire_nom_prenom}}**", "Signature"),
    p("{{signataire_fonction}}", "Signature"),
  ],
};

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const ENTETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const style = (id: string, nom: string, ppr: string, rpr = "", base = "Normal") =>
  `<w:style w:type="paragraph" w:customStyle="1" w:styleId="${id}"><w:name w:val="${nom}"/><w:basedOn w:val="${base}"/><w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
const STYLES = `${ENTETE}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:jc w:val="both"/></w:pPr></w:style>
<w:style w:type="table" w:default="1" w:styleId="TableauNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
<w:style w:type="table" w:customStyle="1" w:styleId="Cadre"><w:name w:val="Cadre"/><w:basedOn w:val="TableauNormal"/><w:tblPr><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((c) => `<w:${c} w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/>`).join("")}</w:tblBorders><w:tblCellMar><w:top w:w="100" w:type="dxa"/><w:left w:w="140" w:type="dxa"/><w:bottom w:w="100" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
${style("Titre", "Titre du document", '<w:spacing w:before="0" w:after="200"/><w:jc w:val="center"/>', '<w:b/><w:sz w:val="30"/><w:szCs w:val="30"/>')}
${style("SousTitre", "Sous-titre du document", '<w:spacing w:after="200"/><w:jc w:val="center"/>', '<w:sz w:val="24"/><w:szCs w:val="24"/>')}
${style("Article", "Article", '<w:keepNext/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:before="200" w:after="80"/><w:jc w:val="left"/><w:outlineLvl w:val="0"/>', '<w:b/><w:sz w:val="22"/><w:szCs w:val="22"/>')}
${style("Cellule", "Cellule", '<w:spacing w:after="20"/><w:jc w:val="left"/>')}
${style("Fait", "Paragraphe espacé", '<w:keepNext/><w:spacing w:before="240" w:after="160"/>')}
${style("Suite", "Paragraphe après un tableau", '<w:spacing w:before="240"/>')}
${style("Signature", "Signature à droite", '<w:keepNext/><w:spacing w:after="20"/><w:ind w:left="5386"/><w:jc w:val="left"/>')}
${style("SignatureHaut", "Lieu et date à droite", '<w:spacing w:before="480" w:after="160"/>', "", "Signature")}
${style("Pied", "Pied de page", '<w:spacing w:after="0"/><w:jc w:val="center"/>', '<w:color w:val="595959"/><w:sz w:val="16"/><w:szCs w:val="16"/>')}
</w:styles>`;
// « Article 1 » suivi du titre, numéroté par Word.
const NUMEROS = `${ENTETE}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="Article %1 —"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="1304" w:hanging="1304"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
const champ = (code: string) => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${code} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
const PIED = `${ENTETE}<w:ftr ${W}><w:p><w:pPr><w:pStyle w:val="Pied"/></w:pPr>${runs("{{entreprise_raison_sociale}} · {{salarie_prenom}} {{salarie_nom}} · Page ")}${champ("PAGE")}${runs(" / ")}${champ("NUMPAGES")}</w:p></w:ftr>`;

const OOXML = "http://schemas.openxmlformats.org";
const MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml";
const lien = (id: string, type: string, cible: string) => `<Relationship Id="${id}" Type="${OOXML}/officeDocument/2006/relationships/${type}" Target="${cible}"/>`;

export async function modeleOrigine(type: TypeModele): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `${ENTETE}<Types xmlns="${OOXML}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[["document", "document.main"], ["styles", "styles"], ["numbering", "numbering"], ["footer1", "footer"]].map(([f, t]) => `<Override PartName="/word/${f}.xml" ContentType="${MIME}.${t}+xml"/>`).join("")}</Types>`,
  );
  zip.file("_rels/.rels", `${ENTETE}<Relationships xmlns="${OOXML}/package/2006/relationships">${lien("rId1", "officeDocument", "word/document.xml")}</Relationships>`);
  zip.file("word/_rels/document.xml.rels", `${ENTETE}<Relationships xmlns="${OOXML}/package/2006/relationships">${lien("rId1", "styles", "styles.xml")}${lien("rId2", "numbering", "numbering.xml")}${lien("rId3", "footer", "footer1.xml")}</Relationships>`);
  zip.file(
    "word/document.xml",
    `${ENTETE}<w:document ${W}><w:body>${CORPS[type].join("")}${p("", "Cellule")}<w:sectPr><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  );
  zip.file("word/styles.xml", STYLES);
  zip.file("word/numbering.xml", NUMEROS);
  zip.file("word/footer1.xml", PIED);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
