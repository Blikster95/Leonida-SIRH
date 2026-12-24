import type { FicheAssistant, Passage, ProfilAssistant } from "./types";

/*
 * Ce que l'assistant a le droit de citer à un compte, à deux niveaux :
 *   1. la fiche : mêmes règles que l'écran qu'elle décrit (rôle, service, droits calculés par le module) ;
 *   2. la phrase : une fiche ouverte à tous peut citer un écran réservé (« Masse salariale » dans la présentation de la Paie) ou
 *      s'adresser à un autre profil (« RH / Admin : … »). Elle est alors écartée en entier.
 */

const parRole = (p: ProfilAssistant, roles: string[], services: string[]) => roles.includes(p.role) || services.includes(p.service);

export const ficheOuverte = (p: ProfilAssistant, f: FicheAssistant): boolean =>
  f.droits ? f.droits.some((d) => p.droits.includes(d)) : parRole(p, f.roles, f.services);

/** Fiche telle que ce compte la voit : un même écran peut porter un autre nom selon les droits. */
export const adapter = (p: ProfilAssistant, f: FicheAssistant): FicheAssistant =>
  f.variante && !f.variante.sauf.some((d) => p.droits.includes(d)) ? { ...f, ...f.variante } : f;

/* ---------------------------------------------------------------- Noms d'écrans réservés */

const echapper = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Noms d'onglets d'une fiche ; « une cooptation », sans majuscule, décrit un élément et n'est pas un nom d'écran. */
const segments = (f: FicheAssistant) => (f.onglet ?? "").split(" > ").filter((s) => /^[\p{Lu}\d]/u.test(s));
const LETTRE = "[\\p{L}\\p{N}]";

/** Modules dont le nom est aussi un mot courant ailleurs (« Parcours » d'une candidature) : reconnus seulement sous la forme « module « Parcours » ». */
const MODULES_HOMONYMES = new Set(["Parcours"]);

/**
 * Reconnaît, dans un texte, le nom d'un écran fermé à ce compte. Un nom composé ou un nom d'espace se cherche partout ; un mot courant
 * (« Budget », « Offres ») seulement dans les fiches de son propre espace. Les noms d'écrans ouverts sont d'abord mis de côté :
 * « Offres à coopter » ne doit pas être pris pour « Offres ».
 */
export function nomsReserves(p: ProfilAssistant, corpus: FicheAssistant[]): (espace: string, texte: string) => boolean {
  const vues = corpus.map((f) => ({ f: adapter(p, f), ouverte: ficheOuverte(p, f) }));
  const ouverts = new Map<string, Set<string>>();
  for (const { f, ouverte } of vues) if (ouverte) ouverts.set(f.espace, new Set([...(ouverts.get(f.espace) ?? []), ...segments(f)]));
  const partout = new Set<string>();
  const locaux = new Map<string, Set<string>>();
  for (const { f, ouverte } of vues) {
    if (!ouverts.has(f.espace)) partout.add(MODULES_HOMONYMES.has(f.espace) ? `module « ${f.espace} »` : f.espace);
    if (ouverte) continue;
    for (const s of segments(f)) {
      if (ouverts.get(f.espace)?.has(s) || ouverts.has(s)) continue;
      locaux.set(f.espace, new Set([...(locaux.get(f.espace) ?? []), s]));
      const distinctif = / .* |\d/.test(s) || (s.includes(" ") && s.length > 12);
      if (distinctif && ![...ouverts.values()].some((o) => o.has(s))) partout.add(s);
    }
  }
  for (const nom of ouverts.keys()) partout.delete(nom);
  const motif = (noms: Iterable<string>, options: string) => {
    const liste = [...noms].sort((a, b) => b.length - a.length).map(echapper);
    return liste.length ? new RegExp(`(?<!${LETTRE})(?:${liste.join("|")})(?!${LETTRE})`, options) : null;
  };
  const compose = (n: string) => n.includes(" ");
  // Sans majuscule, « budget » ou « parcours professionnel » sont des mots courants ; seul un nom composé du même espace compte toujours.
  const general = motif(partout, "u");
  const propres = new Map([...locaux].map(([e, noms]) => [e, [motif([...noms].filter(compose), "iu"), motif([...noms].filter((n) => !compose(n)), "u")]]));
  const connus = new Map([...ouverts].map(([e, noms]) => [e, motif([...noms].filter(compose), "gu")]));
  return (espace, texte) => {
    const masque = connus.get(espace);
    const reste = masque ? texte.replace(masque, "") : texte;
    return [general, ...(propres.get(espace) ?? [])].some((m) => m?.test(reste));
  };
}

/* ---------------------------------------------------------------- Phrases adressées à un autre profil */

const encadre = (p: ProfilAssistant) => p.role !== "COLLABORATEUR" || p.droits.some((d) => /:(manager|managerPoste)$/.test(d));

/** Profils cités par un texte, et leur correspondance avec le compte. */
const PUBLICS: { motif: RegExp; correspond: (p: ProfilAssistant) => boolean }[] = [
  { motif: /équipe formation|responsable|gestionnaire|services? lecteurs?/i, correspond: (p) => p.droits.some((d) => /^formation:(gestion|parametrage|budget)$/.test(d)) },
  { motif: /équipe recrutement|chargés? de recrutement|responsable/i, correspond: (p) => p.droits.includes("recrutement:equipe") },
  { motif: /service RH/i, correspond: (p) => p.service === "RH" },
  { motif: /\bRH\s?\/\s?Admin|administrateur|(?<!service )(?<!R)\bRH\b(?! référent)/i, correspond: (p) => p.role === "RH_ADMIN" },
  { motif: /managers?|évaluateurs?|encadrants?/i, correspond: encadre },
  { motif: /(?<!\p{L})experts?(?!\p{L})|[Ss]alarié expert|palier Expert/u, correspond: (p) => p.droits.includes("formation:expert") },
  { motif: /collaborateurs?|salariés? concerné|salariés? demandeur|auteur|tous/i, correspond: () => true },
];

/** Vrai si le texte ne cite aucun profil, ou cite au moins celui du compte. */
function concerne(p: ProfilAssistant, texte: string): boolean {
  const cites = PUBLICS.filter((x) => x.motif.test(texte));
  return !cites.length || cites.some((x) => x.correspond(p));
}

/** « RH / Admin : … », « … (managers et RH) », « réservé aux … », « seuls les … », et la précision finale « Équipe formation seulement. ». */
function adresseA(p: ProfilAssistant, brut: string): boolean {
  // Un bouton « Proposer (validation RH) » n'indique pas à qui la phrase s'adresse.
  const texte = brut.replace(/«[^»]*»/g, "«»");
  const cibles = [
    /^([^:«]{2,60}) : /.exec(texte)?.[1],
    ...[...texte.matchAll(/\(([^)«]{2,80})\)/g)].map((m) => m[1]),
    ...[...texte.matchAll(/réservée?s? (?:au|à|aux) ([^.;:(]{2,80})/gi)].map((m) => m[1]),
    ...texte.split(/(?<=\.) /).filter((x, i) => i > 0 && x.length < 70 && /seulement|^visible|^managers? et|^équipe/i.test(x)),
    /^Seuls? (?:le|les|l')\s?([^.;:]{2,40})/i.exec(texte)?.[1],
  ];
  return cibles.every((c) => !c || concerne(p, c));
}

function citable(p: ProfilAssistant, f: FicheAssistant, x: Passage, reserve: (espace: string, texte: string) => boolean): boolean {
  if (x.roles && !parRole(p, x.roles, x.services ?? [])) return false;
  if (x.public && (/^autres|hors service/i.test(x.public) || !concerne(p, x.public) || /^Aucun accès/i.test(x.lignes[0]))) return false;
  // Un collaborateur n'est pas concerné par la ligne « Collaborateur » d'un manager ou d'un RH, et inversement.
  if (x.public && /^collaborateur/i.test(x.public) && encadre(p)) return false;
  const textes = [x.titre, ...x.lignes];
  // Une procédure à trous serait fausse : elle est écartée en entier.
  return textes.every((t) => !reserve(f.espace, t) && adresseA(p, t));
}

const boutons = (x: Passage) => [...x.lignes.join(" ").matchAll(/«\s*([^»]+?)\s*»/g)].map((m) => m[1]);

/** Passages que l'assistant peut citer, dans une fiche ouverte au compte. */
export function passagesPermis(p: ProfilAssistant, f: FicheAssistant, reserve: (espace: string, texte: string) => boolean): Set<Passage> {
  const permis = f.passages.filter((x) => citable(p, f, x, reserve));
  // Bouton cité seulement par une procédure adressée à un autre profil (« Publier au catalogue ») : il ne concerne pas ce compte.
  const connus = new Set(permis.filter((x) => x.genre === "process").flatMap(boutons));
  const autres = new Set(f.passages.filter((x) => x.genre === "process" && !permis.includes(x)).flatMap(boutons));
  return new Set(permis.filter((x) => x.genre !== "action" || !autres.has(x.titre) || connus.has(x.titre)));
}
