/**
 * DSN mensuelle pédagogique (NEODeS simplifiée) : contenu du fichier et contrôles de cohérence. Fonctions pures : mêmes
 * entrées → même fichier, au caractère près (le téléchargement le régénère et compare son empreinte).
 *
 * Toujours en mode ESSAI, jamais transmissible. Écarts assumés avec la norme : lignes de commentaire « # », UTF-8, NIR
 * absent (le matricule identifie le salarié) et codes de base du module : 02 déplafonnée, 03 plafonnée, 31 net fiscal.
 */
import { bornesMois, cleMois, formaterEuros, libelleMois, type Entreprise, type PeriodePaie } from "./types";

export const MENTION_DSN = "Mode ESSAI — simulation pédagogique, non transmissible à Net-Entreprises";

export const TYPES_DECLARATION = ["NORMALE", "ANNULE_REMPLACE"] as const;
export type TypeDeclaration = (typeof TYPES_DECLARATION)[number];
export const LIBELLES_TYPE: Record<TypeDeclaration, string> = { NORMALE: "Normale", ANNULE_REMPLACE: "Annule et remplace" };
const CODES_TYPE: Record<TypeDeclaration, string> = { NORMALE: "01", ANNULE_REMPLACE: "03" };

/* ---------- Entrées ---------- */

export type ParametresDsn = {
  codeUrssaf: string;
  ctpDeplafonne: string;
  ctpPlafonne: string;
  codeIdcc: string;
  contactNom: string | null;
  contactEmail: string | null;
  contactTelephone: string | null;
};

/** Un bulletin de la période. Montants en euros ; une base est null si elle manque dans `detail_json`. */
export type IndividuDsn = {
  matricule: number;
  nom: string;
  prenom: string;
  /** Dates « AAAA-MM-JJ ». */
  naissance: string | null;
  embauche: string | null;
  contrat: string | null;
  /** Un contrat couvre au moins un jour du mois. */
  contratActif: boolean;
  /** Présence du NIR dans le dossier ADP, jamais sa valeur. */
  nirRenseigne: boolean;
  brut: number;
  net: number;
  cotisations: number;
  base02: number | null;
  base03: number | null;
  base31: number | null;
};

/** Ce qui est propre à un export et conservé avec lui, sans donnée de salarié : de quoi régénérer le même fichier. */
export type EnteteDsn = {
  type: TypeDeclaration;
  /** Rang de l'export dans la période, à partir de 1. */
  ordre: number;
  /** Fichier remplacé (ANNULE_REMPLACE), sinon null. */
  remplace: string | null;
  constitueLe: string;
  entreprise: Entreprise | null;
  parametres: ParametresDsn | null;
};
type Mois = Pick<PeriodePaie, "annee" | "mois">;

/* ---------- Fichier ---------- */

const centimes = (n: number) => Math.round(n * 100);
const total = (valeurs: number[]) => valeurs.reduce((t, v) => t + centimes(v), 0) / 100;
const SIRET = /^\d{14}$/;
/** « 1089Z — Fabrication… » ou « 10.89Z » → « 1089Z » ; null si le code est mal formé. */
export const codeNaf = (texte: string) => {
  const m = /^\s*(\d{2})\.?(\d{2}[A-Z])(?![A-Za-z0-9])/.exec(texte);
  return m ? m[1] + m[2] : null;
};
/** Une valeur tient sur une ligne : aucun texte saisi ne peut ajouter une rubrique au fichier. */
const propre = (v: string) => v.replace(/[\p{Cc}\u2028\u2029]+/gu, " ").replace(/\s+/g, " ").trim();
const montant = (n: number) => n.toFixed(2);
/** « 2026-12-31 » → « 31122026 ». */
const date = (iso: string) => iso.split("-").reverse().join("");

/** Nature du contrat (S21.G00.40.007) ; une alternance est déclarée comme un contrat à durée déterminée. */
const NATURES: Record<string, string> = { CDI: "01", CDD: "02", Alternance: "02", Stage: "29" };

export const nomFichierDsn = (p: Mois, e: Pick<EnteteDsn, "type" | "ordre">) =>
  `dsn-essai-${cleMois(p)}-${e.type === "NORMALE" ? "normale" : "annule-remplace"}-${String(e.ordre).padStart(2, "0")}.dsn`;

export type FichierDsn = { contenu: string; nbRubriques: number; totalBrut: number; totalCotisations: number };

/** Construit le fichier. Une donnée absente donne une rubrique omise : les contrôles décident si le fichier est délivré. */
export function construireDsn(periode: Mois, e: EnteteDsn, individus: IndividuDsn[]): FichierDsn {
  const lignes: string[] = [];
  let nbRubriques = 0;
  const commentaire = (texte: string) => lignes.push(`# ${propre(texte)}`);
  const rubrique = (code: string, valeur: string | null | undefined) => {
    const v = propre(valeur ?? "");
    if (!v) return;
    lignes.push(`${code},'${v}'`);
    nbRubriques++;
  };
  const { debut, fin } = bornesMois(periode);
  const { entreprise: ent, parametres: par } = e;
  const siren = ent?.siret.slice(0, 9);
  const nic = ent?.siret.slice(9);
  const naf = ent && codeNaf(ent.codeNaf);
  const totalBrut = total(individus.map((i) => i.brut));
  const totalCotisations = total(individus.map((i) => i.cotisations));

  commentaire(MENTION_DSN);
  commentaire(`Leonida SIRH, DSN mensuelle de ${libelleMois(periode)}, déclaration ${e.type}, export ${e.ordre}`);
  commentaire("Cotisations forfaitaires non conformes à la législation. Bases : 02 déplafonnée, 03 plafonnée, 31 net fiscal pédagogique.");

  commentaire("S10 : envoi et émetteur");
  rubrique("S10.G00.00.001", "Leonida SIRH");
  rubrique("S10.G00.00.002", ent?.raisonSociale);
  rubrique("S10.G00.00.003", "1.0");
  // 01 : envoi d'essai. Jamais 02 (réel).
  rubrique("S10.G00.00.005", "01");
  rubrique("S10.G00.00.008", "01");
  rubrique("S10.G00.01.001", siren);
  rubrique("S10.G00.01.002", nic);
  rubrique("S10.G00.01.003", ent?.raisonSociale);
  rubrique("S10.G00.01.004", ent?.adresse);
  rubrique("S10.G00.01.005", ent?.codePostal);
  rubrique("S10.G00.01.006", ent?.ville);
  rubrique("S10.G00.02.002", par?.contactNom);
  rubrique("S10.G00.02.004", par?.contactEmail);
  rubrique("S10.G00.02.005", par?.contactTelephone);

  commentaire("S20 : déclaration mensuelle");
  rubrique("S20.G00.05.001", "01");
  rubrique("S20.G00.05.002", CODES_TYPE[e.type]);
  rubrique("S20.G00.05.003", "11");
  rubrique("S20.G00.05.004", String(e.ordre));
  rubrique("S20.G00.05.005", date(debut));
  rubrique("S20.G00.05.006", e.remplace);
  rubrique("S20.G00.05.007", date(e.constitueLe));
  rubrique("S20.G00.05.009", nomFichierDsn(periode, e));
  rubrique("S20.G00.05.010", "01");

  commentaire(`S21 : entreprise ${ent?.raisonSociale ?? ""}`);
  rubrique("S21.G00.06.001", siren);
  rubrique("S21.G00.06.002", nic);
  rubrique("S21.G00.06.003", naf);
  rubrique("S21.G00.06.004", ent?.adresse);
  rubrique("S21.G00.06.005", ent?.codePostal);
  rubrique("S21.G00.06.006", ent?.ville);
  commentaire(`S21 : établissement ${ent?.siret ?? ""}`);
  rubrique("S21.G00.11.001", nic);
  rubrique("S21.G00.11.002", naf);
  rubrique("S21.G00.11.003", ent?.adresse);
  rubrique("S21.G00.11.004", ent?.codePostal);
  rubrique("S21.G00.11.005", ent?.ville);
  rubrique("S21.G00.11.008", String(individus.length));
  rubrique("S21.G00.11.022", par?.codeIdcc.padStart(4, "0"));

  commentaire("S21 : cotisations URSSAF agrégées (taux forfaitaire unique, porté en entier par la ligne déplafonnée)");
  rubrique("S21.G00.22.001", par?.codeUrssaf);
  rubrique("S21.G00.22.003", date(debut));
  rubrique("S21.G00.22.004", date(fin));
  rubrique("S21.G00.22.005", montant(totalCotisations));
  // Qualifiant 920 : assiette déplafonnée ; 921 : assiette plafonnée, sans montant puisque le forfait porte sur tout le brut.
  rubrique("S21.G00.23.001", par?.ctpDeplafonne);
  rubrique("S21.G00.23.002", "920");
  rubrique("S21.G00.23.004", montant(total(individus.map((i) => i.base02 ?? 0))));
  rubrique("S21.G00.23.005", montant(totalCotisations));
  rubrique("S21.G00.23.001", par?.ctpPlafonne);
  rubrique("S21.G00.23.002", "921");
  rubrique("S21.G00.23.004", montant(total(individus.map((i) => i.base03 ?? 0))));
  rubrique("S21.G00.23.005", montant(0));

  commentaire("S21 : individus (identifiés par leur matricule, NIR non repris)");
  for (const i of individus) {
    rubrique("S21.G00.30.002", i.nom);
    rubrique("S21.G00.30.004", i.prenom);
    rubrique("S21.G00.30.006", i.naissance && date(i.naissance));
    rubrique("S21.G00.30.019", String(i.matricule));
    rubrique("S21.G00.40.001", i.embauche && date(i.embauche));
    rubrique("S21.G00.40.007", i.contrat && NATURES[i.contrat]);
    rubrique("S21.G00.50.001", date(fin));
    if (i.base31 !== null) rubrique("S21.G00.50.002", montant(i.base31));
    rubrique("S21.G00.50.004", montant(i.net));
    for (const [code, base] of [["02", i.base02], ["03", i.base03], ["31", i.base31]] as const) {
      if (base === null) continue;
      rubrique("S21.G00.78.001", code);
      rubrique("S21.G00.78.002", date(debut));
      rubrique("S21.G00.78.003", date(fin));
      rubrique("S21.G00.78.004", montant(base));
    }
  }
  return { contenu: `${lignes.join("\r\n")}\r\n`, nbRubriques, totalBrut, totalCotisations };
}

/** Total en centimes d'une base, relu dans le fichier lui-même. */
export function relireBase(contenu: string, base: string): number {
  let code = "";
  let somme = 0;
  for (const ligne of contenu.split("\r\n")) {
    const m = /^(S21\.G00\.78\.00[14]),'(.*)'$/.exec(ligne);
    if (m?.[1].endsWith("1")) code = m[2];
    else if (m && code === base) somme += centimes(Number(m[2]));
  }
  return somme;
}

/* ---------- Contrôles ---------- */

export type StatutControle = "OK" | "ALERTE" | "ERREUR";
export type Controle = { cle: string; libelle: string; statut: StatutControle; detail: string };

const vide = (v: string | null | undefined) => !v || !propre(v);
const MAX_CITES = 10;
/** Salariés cités par leur matricule : ces textes sont conservés avec l'export, sans aucun nom. */
const citer = (individus: IndividuDsn[]) => {
  const reste = individus.length - MAX_CITES;
  return `matricule${individus.length > 1 ? "s" : ""} ${individus.slice(0, MAX_CITES).map((i) => i.matricule).join(", ")}${reste > 0 ? ` et ${reste} de plus` : ""}`;
};

/**
 * Contrôles faits avant toute génération. Une ERREUR bloque le fichier, une ALERTE le laisse sortir.
 * `dejaGenere` : un fichier a déjà été généré pour cette période.
 */
export function controlerDsn(e: EnteteDsn, individus: IndividuDsn[], fichier: FichierDsn, dejaGenere: boolean): Controle[] {
  const { entreprise: ent, parametres: par } = e;
  const controles: Controle[] = [];
  const ajouter = (cle: string, libelle: string, statut: StatutControle, detail: string) => controles.push({ cle, libelle, statut, detail });
  /** Contrôle porté sur chaque individu. */
  const parIndividu = (cle: string, libelle: string, enFaute: IndividuDsn[], grave: "ALERTE" | "ERREUR", probleme: string, correct: string) =>
    ajouter(cle, libelle, enFaute.length ? grave : "OK", enFaute.length ? `${probleme} : ${citer(enFaute)}.` : correct);

  ajouter("mode", "Mode d'envoi", "OK", `${MENTION_DSN}.`);

  if (e.type === "ANNULE_REMPLACE")
    ajouter(
      "type",
      "Type de déclaration",
      e.remplace ? "OK" : "ERREUR",
      e.remplace ? `Annule et remplace ${e.remplace}.` : "Aucune DSN générée à remplacer sur cette période : choisissez le type Normale.",
    );
  else
    ajouter(
      "type",
      "Type de déclaration",
      dejaGenere ? "ALERTE" : "OK",
      dejaGenere ? "Une DSN existe déjà pour cette période : le type attendu est Annule et remplace." : "Première déclaration de la période.",
    );

  const siretOk = SIRET.test(ent?.siret ?? "");
  ajouter("siret", "SIRET de l'établissement", siretOk ? "OK" : "ERREUR", siretOk ? `${ent!.siret}.` : "14 chiffres attendus dans Paramétrage > Entreprise.");
  const naf = ent && codeNaf(ent.codeNaf);
  ajouter("naf", "Code NAF", naf ? "OK" : "ERREUR", naf ? `${naf}.` : "Code attendu dans Paramétrage > Entreprise, par exemple 1089Z.");

  const troisChiffres = (v?: string) => /^\d{3}$/.test(v ?? "");
  const urssafOk = troisChiffres(par?.codeUrssaf);
  ajouter("urssaf", "Code URSSAF", urssafOk ? "OK" : "ERREUR", urssafOk ? `${par!.codeUrssaf}.` : "3 chiffres attendus dans Paramétrage > Paie.");
  const ctpOk = troisChiffres(par?.ctpDeplafonne) && troisChiffres(par?.ctpPlafonne);
  ajouter(
    "ctp",
    "Codes CTP",
    ctpOk ? "OK" : "ERREUR",
    ctpOk ? `Déplafonné ${par!.ctpDeplafonne}, plafonné ${par!.ctpPlafonne}.` : "CTP déplafonné et plafonné, 3 chiffres chacun, attendus dans Paramétrage > Paie.",
  );
  // Contact facultatif : jamais bloquant. Le format d'une valeur renseignée est contrôlé à la saisie, dans Paramétrage > Paie.
  const renseignes = [!vide(par?.contactNom) && "nom", !vide(par?.contactEmail) && "e-mail", !vide(par?.contactTelephone) && "téléphone"].filter(Boolean);
  ajouter("contact", "Contact déclarant (facultatif)", "OK", renseignes.length ? `Renseigné : ${renseignes.join(", ")}.` : "Non renseigné : aucun contact repris dans le fichier.");

  const n = individus.length;
  ajouter("effectif", "Individus déclarés", n ? "OK" : "ERREUR", n ? `${n} bulletin${n > 1 ? "s" : ""} repris.` : "Aucun bulletin sur cette période.");
  if (n) {
    parIndividu(
      "identite",
      "Identité des salariés",
      individus.filter((i) => !(i.matricule > 0) || vide(i.nom) || vide(i.prenom) || vide(i.naissance)),
      "ERREUR",
      "Nom, prénom ou date de naissance manquant",
      "Matricule, nom, prénom et date de naissance présents.",
    );
    parIndividu(
      "nir",
      "NIR au dossier",
      individus.filter((i) => !i.nirRenseigne),
      "ALERTE",
      "Sans blocage : le matricule sert d'identifiant. NIR à compléter dans « Administration du personnel > Dossier personnel »",
      "Présent dans chaque dossier. Jamais repris dans le fichier : le matricule sert d'identifiant.",
    );
    parIndividu(
      "contrat",
      "Contrat actif sur le mois",
      individus.filter((i) => !i.contratActif || !i.contrat || !NATURES[i.contrat]),
      "ERREUR",
      "Aucun contrat déclarable sur ce mois",
      "Chaque salarié a un contrat sur la période.",
    );
    const vus = new Map<string, number>();
    const cles = (i: IndividuDsn) => [`m:${i.matricule}`, `i:${propre(`${i.nom}|${i.prenom}|${i.naissance}`).toLocaleUpperCase("fr")}`];
    for (const c of individus.flatMap(cles)) vus.set(c, (vus.get(c) ?? 0) + 1);
    parIndividu(
      "doublon",
      "Absence de doublon",
      individus.filter((i) => cles(i).some((c) => vus.get(c)! > 1)),
      "ERREUR",
      "Même matricule, ou mêmes nom, prénom et date de naissance",
      "Chaque salarié n'apparaît qu'une fois.",
    );
    parIndividu(
      "bases",
      "Bases 02, 03 et 31",
      individus.filter((i) => i.base02 === null || i.base03 === null || i.base31 === null || i.base03 > i.base02 || centimes(i.base02) !== centimes(i.brut)),
      "ERREUR",
      "Base manquante, plafonnée supérieure à la déplafonnée, ou différente du brut du bulletin",
      "Présentes et cohérentes avec le brut de chaque bulletin.",
    );
  }

  const [attendu, relu] = [centimes(fichier.totalBrut), relireBase(fichier.contenu, "02")];
  ajouter(
    "brut",
    "Total brut",
    attendu === relu ? "OK" : "ERREUR",
    attendu === relu
      ? `Bulletins et fichier : ${formaterEuros(attendu / 100)}.`
      : `Bulletins ${formaterEuros(attendu / 100)}, fichier ${formaterEuros(relu / 100)} : écart de ${formaterEuros((relu - attendu) / 100)}.`,
  );
  return controles;
}

export const enErreur = (controles: Controle[]) => controles.some((c) => c.statut === "ERREUR");
