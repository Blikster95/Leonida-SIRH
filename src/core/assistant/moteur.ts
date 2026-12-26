import { adapter, ficheOuverte, nomsReserves, passagesPermis } from "./acces";
import { estAction, ressemblance, simplifier, termes } from "./texte";
import type { FicheAssistant, GenrePassage, Passage, ProfilAssistant, ReponseAssistant } from "./types";

/*
 * Moteur de réponse : retrouve dans les fiches le passage qui répond à la question, et le cite tel quel. Aucun texte n'est généré,
 * aucun service extérieur n'est appelé, rien n'est lu ni écrit en base. Sans passage assez proche, il répond qu'il ne sait pas.
 */

/** Part de la question (mots rares comptés davantage) qu'un passage doit couvrir pour servir de réponse. */
const SEUIL = 0.56;
/** Plus exigeant quand un mot de la question n'existe dans aucune fiche. */
const SEUIL_MOT_INCONNU = 0.66;
/** Un passage réservé nettement plus proche que le meilleur passage permis : la question porte sur un écran fermé au compte. */
const MARGE_RESERVE = 1.12;
const SEUIL_LIE = 0.42;
/** Un passage permis qui couvre presque toute la question reste une réponse, sauf écart plus net avec le passage réservé. */
const COUVERTURE_SURE = 0.79;
const MARGE_SURE = 1.3;
/** Fin du titre donné à la procédure d'une fiche simple (`normaliser.ts`). */
const ETAPES = ": les étapes";

/** `titre` : mots du titre propre au passage ; `ecran` : mots du nom de l'écran. */
type Entree = { fiche: FicheAssistant; passage: Passage; poids: Map<string, number>; titre: string[]; ecran: string[]; longueur: number };
type Index = { entrees: Entree[]; idf: Map<string, number>; inconnu: number };
type Recherche = { notes: Note[]; seuil: number };
type Note = { e: Entree; ouvert: boolean; fiche: FicheAssistant; couverture: number; score: number };

const index = new WeakMap<FicheAssistant[], Index>();

/** Index construit une fois par processus : les fiches font partie du code. */
function indexer(corpus: FicheAssistant[]): Index {
  const connu = index.get(corpus);
  if (connu) return connu;
  const frequences = new Map<string, number>();
  const entrees = corpus.flatMap((fiche) => {
    const ecran = termes(`${fiche.espace} ${fiche.onglet ?? ""}`);
    const motsCles = termes(fiche.motsCles.join(" "));
    return fiche.passages.map((passage): Entree => {
      // « Transfert vers le CET : ouvert après 1 an » : ce qui précède les deux-points annonce le sujet, comme un titre.
      const annonce = passage.titre || (/^([^:«]{3,60}) : /.exec(passage.lignes[0])?.[1] ?? "");
      const generique = passage.titre.endsWith(ETAPES) || passage.genre === "acces" || passage.genre === "source";
      const titre = generique ? [] : termes(annonce);
      const corps = termes(passage.lignes.join(" "));
      const champs: [string[], number][] = [[termes(annonce), 1], [corps, annonce ? 0.7 : 0.85], [ecran, 0.7], [motsCles, 0.6]];
      const poids = new Map<string, number>();
      // Un mot présent à plusieurs endroits (texte, écran, mots-clés) est un indice plus sûr.
      for (const [mots, valeur] of champs)
        for (const m of mots) {
          const deja = poids.get(m);
          poids.set(m, deja === undefined ? valeur : Math.min(1, deja + 0.1));
        }
      for (const m of poids.keys()) frequences.set(m, (frequences.get(m) ?? 0) + 1);
      return { fiche, passage, poids, titre, ecran, longueur: corps.length };
    });
  });
  const total = entrees.length;
  const idf = new Map([...frequences].map(([m, n]) => [m, Math.log(1 + total / n)]));
  const neuf = { entrees, idf, inconnu: Math.log(1 + total) };
  index.set(corpus, neuf);
  return neuf;
}

const attendProcedure = (question: string) => /\bcomment\b|\betapes?\b|procedure/.test(simplifier(question));

/** Tournure de la question : elle départage les passages, sans jamais suffire à en retenir un. */
function bonus(question: string): (x: Passage) => number {
  const q = simplifier(question);
  const table: Record<GenrePassage, number> = { question: 1.08, process: 1.06, action: 1, regle: 1, prerequis: 0.9, objectif: 0.9, acces: 0.6, source: 0.55 };
  const procedure = attendProcedure(question);
  if (procedure) table.process = 1.2;
  if (/pourquoi|bloqu|impossible|refus|peux pas|puis pas|arrive pas|interdit|regle|delai|combien/.test(q)) Object.assign(table, { question: 1.15, regle: 1.12 });
  if (/a quoi sert|c'?est quoi|qu'?est[- ]ce|presente|definition/.test(q)) table.objectif = 1.6;
  if (/\bqui (peut|a|voit)\b|droits?\b|acces\b|autoris/.test(q)) table.acces = 1.15;
  if (/d'?ou viennent|origine|source/.test(q)) table.source = 1.3;
  // « Comment… » attend des étapes : une question d'un autre ordre (« Où… », « Pourquoi… ») y répond moins bien.
  return (x) => (procedure && x.genre === "question" && !/^comment/i.test(x.titre) ? 0.95 : procedure && x.titre.endsWith(ETAPES) ? 1.28 : table[x.genre]);
}

/** Fiche et passages tels que ce compte peut les lire ; aucun passage si l'écran lui est fermé. */
function vue(profil: ProfilAssistant, brute: FicheAssistant, reserve: ReturnType<typeof nomsReserves>) {
  const fiche = adapter(profil, brute);
  return { fiche, permis: ficheOuverte(profil, brute) ? passagesPermis(profil, fiche, reserve) : new Set<Passage>() };
}

function noter(corpus: FicheAssistant[], profil: ProfilAssistant, question: string): Recherche {
  const { entrees, idf, inconnu } = indexer(corpus);
  const cherches = termes(question).map((t) => {
    const proches = new Map<string, number>();
    for (const m of idf.keys()) {
      const r = ressemblance(t, m);
      if (r) proches.set(m, r);
    }
    // Un mot absent des fiches pèse le plus lourd : il signale une question hors sujet.
    return { action: estAction(t), proches, valeur: proches.size ? Math.max(...[...proches].map(([m, r]) => (idf.get(m) ?? 0) * r)) : inconnu };
  });
  const total = cherches.reduce((s, c) => s + c.valeur, 0);
  const seuil = cherches.some((c) => !c.proches.size) ? SEUIL_MOT_INCONNU : SEUIL;
  const reserve = nomsReserves(profil, corpus);
  const vues = new Map(corpus.map((f) => [f, vue(profil, f, reserve)]));
  const avecAction = cherches.some((c) => c.action);
  const parGenre = bonus(question);
  /** Part des mots donnés que la question reprend : un titre qui parle aussi d'autre chose répond moins bien. */
  const precision = (mots: string[]) => (mots.length ? mots.filter((m) => cherches.some((c) => (c.proches.get(m) ?? 0) >= 0.7)).length / mots.length : 0.7);
  const visite = /visite/i.test(question);
  const exacte = simplifier(question).trim();
  const notes = entrees
    .flatMap((e): Note[] => {
      // Chaque fiche invite à lancer sa visite guidée : ces phrases ne répondent qu'à une question sur la visite.
      if (!visite && /visite guidée/i.test(e.passage.titre + e.passage.lignes[0])) return [];
      let somme = 0;
      let actionAbsente = false;
      for (const { action, proches, valeur } of cherches) {
        let mieux = 0;
        for (const [m, r] of proches) mieux = Math.max(mieux, r * (e.poids.get(m) ?? 0));
        somme += valeur * mieux;
        if (action && mieux < 0.4) actionAbsente = true;
      }
      const couverture = (somme / total) * (actionAbsente ? 0.7 : 1);
      if (couverture < 0.2) return [];
      const { fiche, permis } = vues.get(e.fiche)!;
      // « Annuler un avenant » ne répond pas à « créer un avenant ».
      const verbe = e.titre[0];
      const memeVerbe = avecAction && verbe !== undefined && estAction(verbe) ? Math.max(...cherches.map((c) => c.proches.get(verbe) ?? 0)) : 1;
      // Un verbe seulement voisin passe après le verbe exact : « Retirer une demande d'annulation » n'est pas « Annuler une demande ».
      const accordVerbe = memeVerbe === 0 ? 0.75 : memeVerbe < 1 ? 0.92 : 1;
      // La présentation d'un espace dit à quoi il sert et qui y accède ; pour le reste, l'écran concerné est plus précis.
      const general = e.fiche.onglet !== null ? 1 : ["objectif", "acces"].includes(e.passage.genre) ? 1.1 : 0.93;
      // Une question proposée par l'assistant, ou reprise mot pour mot d'une fiche, retrouve toujours sa réponse.
      const score = couverture * accordVerbe * general * parGenre(e.passage) * (0.75 + 0.25 * precision(e.titre)) * (0.9 + 0.1 * precision(e.ecran)) * (1 - Math.min(e.longueur, 120) / 1200) + (e.passage.titre && simplifier(e.passage.titre) === exacte ? 1 : 0);
      return [{ e, fiche, couverture, score, ouvert: permis.has(e.passage) }];
    })
    .sort((a, b) => b.score - a.score);
  return { notes, seuil };
}

/* ---------------------------------------------------------------- Rédaction */

const VIDE = { etapes: [], aSavoir: [], ecran: null, rappel: null } satisfies Partial<ReponseAssistant>;
/** `nouveau=question` : « Mes tickets » s'ouvre sur le formulaire, prêt pour une question libre (`TicketsPage.tsx` de l'ADP). */
const TICKETS = { chemin: "Poser ma question au service RH (Mes échanges > Mes tickets)", href: "/mes-echanges/tickets?nouveau=question" };

/** Espaces ouverts au compte, dans l'ordre des fiches. */
const espacesOuverts = (corpus: FicheAssistant[], profil: ProfilAssistant) => [...new Set(corpus.filter((f) => ficheOuverte(profil, f)).map((f) => f.espace))];

/** Une procédure ou une question par espace ouvert : point de départ de la conversation. */
function exemples(corpus: FicheAssistant[], profil: ProfilAssistant, max: number): string[] {
  const reserve = nomsReserves(profil, corpus);
  const parEspace = new Map<string, string>();
  for (const brute of corpus) {
    if (parEspace.has(brute.espace)) continue;
    const { permis } = vue(profil, brute, reserve);
    const p = [...permis].find((x) => x.genre === "question" || (x.genre === "process" && !x.titre.endsWith(ETAPES)));
    if (p) parEspace.set(brute.espace, p.titre);
  }
  return [...parEspace.values()].slice(0, max);
}

/** Rappel des fiches de la Paie, cité pour toute réponse qui touche à la simulation. */
function rappelPaie(corpus: FicheAssistant[], profil: ProfilAssistant, notes: Note[]): string | null {
  const cite = notes.some(({ fiche, e }) => fiche.espace === "Paie" || /\bpaie\b|\bDSN\b|1513/i.test([fiche.onglet, e.passage.titre, ...e.passage.lignes].join(" ")));
  if (!cite) return null;
  const paie = corpus.find((f) => f.id === "paie");
  if (!paie) return null;
  const reserve = nomsReserves(profil, corpus);
  const regles = [...vue(profil, paie, reserve).permis].filter((x) => x.genre === "regle" && /^Simulation pédagogique|mode ESSAI/.test(x.lignes[0]));
  return regles.map((x) => x.lignes[0]).join(" ") || null;
}

const questionsProches = (notes: Note[]) => [
  ...new Set(notes.filter((n) => n.couverture >= SEUIL_LIE && ["question", "process"].includes(n.e.passage.genre)).map((n) => n.e.passage.titre)),
];

export function repondre(corpus: FicheAssistant[], profil: ProfilAssistant, question: string): ReponseAssistant {
  const espaces = espacesOuverts(corpus, profil);
  if (!termes(question).length)
    return {
      ...VIDE,
      statut: "aide",
      titre: "Que voulez-vous savoir ?",
      texte: [`Je réponds à partir des fiches d'utilisation ouvertes à votre profil : ${espaces.join(", ")}.`, "Je ne consulte aucune donnée personnelle et je ne fais aucune action à votre place."],
      suggestions: exemples(corpus, profil, 4),
    };

  const { notes, seuil } = noter(corpus, profil, question);
  const permises = notes.filter((n) => n.ouvert);
  const tete = permises.find((n) => n.couverture >= seuil);
  const reservee = notes.find((n) => !n.ouvert);
  // « Comment… » : si les étapes attendues sont sur un écran fermé, une phrase voisine d'un écran ouvert n'y répond pas.
  const etapesFermees = attendProcedure(question) && reservee?.e.passage.genre === "process" && tete?.e.passage.genre !== "process" && !/^comment/i.test(tete?.e.passage.titre ?? "");
  const marge = etapesFermees ? 1 : tete && tete.couverture < COUVERTURE_SURE ? MARGE_RESERVE : MARGE_SURE;
  if (!tete || (reservee && reservee.score > tete.score * marge))
    return {
      ...VIDE,
      statut: "inconnu",
      titre: "Je n'ai pas cette information",
      texte: [
        "Les fiches d'utilisation ouvertes à votre profil ne répondent pas à cette question. Reformulez-la avec les mots de l'écran.",
        "Question complexe ou personnelle ? Posez-la au service RH dans un ticket : il sert à toute question, pas seulement à demander un document.",
      ],
      ecran: TICKETS,
      suggestions: questionsProches(permises).slice(0, 3),
    };

  const { fiche } = tete;
  const memeFiche = permises.filter((n) => n.e.fiche === tete.e.fiche && n !== tete);
  const { passage } = tete.e;
  // Question « comment » : la procédure de la même fiche complète une réponse courte.
  const procedure = passage.genre === "process" ? tete : !attendProcedure(question) ? undefined : memeFiche.find((n) => n.e.passage.genre === "process" && n.couverture >= Math.max(SEUIL, tete.couverture * 0.8));
  const cites = new Set(passage.lignes);
  const aSavoir = memeFiche
    .filter((n) => ["regle", "prerequis", "acces"].includes(n.e.passage.genre) && n.couverture >= SEUIL_LIE && !cites.has(n.e.passage.lignes[0]))
    .slice(0, 3);
  const suites = questionsProches(permises.filter((n) => n !== tete && n !== procedure));
  return {
    statut: "reponse",
    titre: passage.titre || (fiche.onglet ?? fiche.espace),
    texte: passage.genre === "process" ? [] : passage.public ? [`${passage.public} : ${passage.lignes[0]}`] : passage.lignes,
    etapes: procedure?.e.passage.lignes ?? [],
    aSavoir: [...new Set(aSavoir.map((n) => n.e.passage.lignes[0]))],
    ecran: { chemin: fiche.chemin, href: fiche.href },
    rappel: rappelPaie(corpus, profil, [tete, ...(procedure ? [procedure] : []), ...aSavoir]),
    suggestions: suites.filter((t) => t !== passage.titre).slice(0, 3),
  };
}

/** Classement brut, pour régler le moteur. */
export const classer = (corpus: FicheAssistant[], profil: ProfilAssistant, question: string) => noter(corpus, profil, question);

/** Passages de tout le corpus, citables ou non pour un compte : sert aux tests de cloisonnement. */
export function passagesOuverts(corpus: FicheAssistant[], profil: ProfilAssistant): { fiche: FicheAssistant; passage: Passage; ouvert: boolean }[] {
  const reserve = nomsReserves(profil, corpus);
  return corpus.flatMap((brute) => {
    const { fiche, permis } = vue(profil, brute, reserve);
    return fiche.passages.map((passage) => ({ fiche, passage, ouvert: permis.has(passage) }));
  });
}
