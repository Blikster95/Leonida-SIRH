/** Analyse des mots français pour l'assistant : fonctions pures, sans dépendance. */

export const simplifier = (texte: string) =>
  texte
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/œ/g, "oe")
    .toLowerCase();

/** Mots sans valeur de recherche : outils de la langue et formules de politesse. */
const VIDES = new Set(
  simplifier(
    `a ai ait ainsi alors apres as au aucun aucune aussi autre autres aux avant avec avoir ayant bien bonjour bonsoir c ca car ce cela ces cet cette ceux chaque
     chez ci combien comme comment d dans de depuis des deux dois doit doivent donc dont du elle elles en encore entre es est et etait etre eu eux fait faire
     faut fois font hello il ils j je jusqu l la le les leur leurs lors lorsque lui m ma mais me meme merci mes moi moins mon n ne ni non nos notre nous on ont
     ou par parce pas pendant permet peut peux peuvent plus possible pour pourquoi pourrais pourrait puis quand que quel quelle quelles quels quelque qu qui quoi
     s sa sans se selon sera ses si sinon soi soit son sont souhaite sous sur svp ta te tes toi ton tous tout toute toutes tres tu un une va vais veut veux vers via
     voici voila voudrais vos votre vous vu y aide aider aidez dire dis expliquer explique expliquez savoir sait sais connaitre marche marchent fonctionne
     fonctionnent sert servent servir voir vois voit trouve trouver trouvent leonida sirh application logiciel outil etape etapes chose truc`,
  ).split(/\s+/),
);

const SUFFIXES = [
  "issements", "issement", "ations", "ation", "itions", "ition", "ements", "ement", "ateurs", "ateur", "atrices", "atrice", "euses", "euse", "eurs", "eur",
  "antes", "ante", "ants", "ant", "ions", "ion", "ables", "able", "ees", "ee", "ent", "ers", "er", "ez", "es", "e", "s", "x",
];

/** Radical approché : « valider », « validation » et « validées » donnent « valid ». */
export function radical(mot: string): string {
  if (mot.length <= 3 || /\d/.test(mot)) return mot;
  // Une terminaison courte peut laisser 3 lettres (« note », « noter »), une longue doit en laisser 4.
  const s = SUFFIXES.find((x) => mot.endsWith(x) && mot.length - x.length >= (x.length <= 2 ? 3 : 4));
  return s ? mot.slice(0, -s.length) : mot;
}

/** Radicaux des mots porteurs de sens, sans doublon et dans l'ordre. */
export const termes = (texte: string): string[] => [
  ...new Set(
    // « CET », le compte épargne-temps, ne doit pas être pris pour « cet ».
    simplifier(texte.replace(/\bCET\b|(?<=\b(?:mon|du|le|au|un|son) )cet\b/g, "epargnetemps"))
      .replace(/9[\s-]?box/g, "9box")
      .split(/[^a-z0-9]+/)
      .filter((m) => (m.length > 1 || /\d/.test(m)) && !VIDES.has(m))
      .map(radical),
  ),
];

/** Mots équivalents dans le vocabulaire de l'application. Chaque groupe est comparé par radical. */
const EQUIVALENTS = [
  ["congé", "vacances", "absence", "cp"],
  ["poser", "demander", "déposer", "soumettre", "saisir"],
  ["bulletin", "salaire", "paie", "paye"],
  ["solde", "compteur", "reste", "restant"],
  ["ticket", "question", "support"],
  ["mail", "message", "messagerie", "email", "courriel"],
  ["modifier", "changer", "corriger", "remplacer"],
  ["annuler", "retirer", "supprimer"],
  ["créer", "ajouter", "nouveau", "nouvelle", "effectuer"],
  ["lancer", "créer", "nouvelle", "démarrer"],
  ["télécharger", "exporter", "récupérer", "extraire", "obtenir"],
  ["valider", "accepter", "approuver"],
  ["refuser", "rejeter"],
  ["envoyer", "transmettre", "déposer", "joindre", "écrire"],
  ["générer", "produire"],
  ["effacer", "supprimer", "effacement"],
  ["justificatif", "document", "pièce", "attestation"],
  ["salarié", "collaborateur", "employé"],
  ["équipe", "subordonné", "collaborateurs"],
  ["coopter", "cooptation", "recommander", "parrainer"],
  ["embauche", "recrutement", "recruter"],
  ["télétravail", "ttv", "distance"],
  ["mutuelle", "complémentaire", "prévoyance"],
  ["ccn", "convention", "idcc", "1513"],
  ["bloqué", "impossible", "grisé", "verrouillé"],
  ["mdp", "passe"],
].map((groupe) => groupe.map((m) => radical(simplifier(m))));

/** Verbes qui désignent une action précise : sans elle, un passage parle d'autre chose, même s'il cite le bon objet. */
const ACTIONS = new Set(
  `poser demander déposer soumettre créer ajouter lancer modifier changer corriger annuler retirer supprimer effacer valider refuser accepter envoyer écrire
   télécharger exporter importer générer publier clôturer signer noter répondre relancer transférer coopter recommander planifier déléguer rembourser imprimer
   bloquer débloquer réinitialiser anonymiser régulariser simuler calculer`
    .split(/\s+/)
    .map((m) => radical(simplifier(m))),
);
export const estAction = (terme: string) => ACTIONS.has(terme);

const synonymes = new Map<string, Set<string>>();
for (const groupe of EQUIVALENTS) for (const m of groupe) synonymes.set(m, new Set([...(synonymes.get(m) ?? []), ...groupe]));

/** Une seule lettre de différence (ajout, oubli, remplacement ou inversion). */
function proche(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [ra, rb] = [a.slice(i), b.slice(i)];
  return ra.slice(1) === rb.slice(1) || ra === rb.slice(1) || ra.slice(1) === rb || (ra[0] === rb[1] && ra[1] === rb[0] && ra.slice(2) === rb.slice(2));
}

/** Ressemblance de deux radicaux, de 0 (aucune) à 1 (identiques). */
export function ressemblance(saisi: string, connu: string): number {
  if (saisi === connu) return 1;
  if (synonymes.get(saisi)?.has(connu)) return 0.7;
  if (/\d/.test(saisi + connu)) return 0;
  const [court, long] = saisi.length < connu.length ? [saisi, connu] : [connu, saisi];
  if (court.length >= 5 && long.startsWith(court) && long.length - court.length <= 4) return 0.8;
  return saisi.length >= 6 && saisi[0] === connu[0] && proche(saisi, connu) ? 0.7 : 0;
}
