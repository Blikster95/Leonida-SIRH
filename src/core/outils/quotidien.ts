import "server-only";
import { after } from "next/server";
import { aujourdhuiParis } from "@/core/outils";

/*
 * Travaux d'entretien (purges, rappels, automatismes) déclenchés par l'affichage d'une page, sans planificateur externe :
 * au plus une fois par jour (heure de Paris) et par instance du serveur. Un échec est retenté à l'affichage suivant.
 * Chaque travail doit pouvoir être rejoué sans effet en double : plusieurs instances peuvent l'exécuter le même jour.
 */
type Passage = { jour: string; fin: Promise<void> };
const global_ = globalThis as unknown as { travauxDuJour?: Map<string, Passage> };
const passages = (global_.travauxDuJour ??= new Map());

/**
 * Exécute `travail` s'il n'a pas encore réussi aujourd'hui, et attend sa fin. À réserver à ce dont l'affichage dépend ;
 * des appels simultanés attendent la même exécution. Un échec est journalisé, jamais transmis à la page.
 */
export function uneFoisParJour(nom: string, travail: () => Promise<unknown>): Promise<void> {
  const jour = aujourdhuiParis();
  const passage = passages.get(nom);
  if (passage?.jour === jour) return passage.fin;
  const nouveau: Passage = { jour, fin: Promise.resolve() };
  passages.set(nom, nouveau);
  nouveau.fin = (async () => {
    try {
      await travail();
    } catch (e) {
      if (passages.get(nom) === nouveau) passages.delete(nom);
      console.error(`Travail quotidien « ${nom} » impossible :`, e instanceof Error ? e.message : e);
    }
  })();
  return nouveau.fin;
}

/**
 * Même travail, après l'envoi de la réponse : la page ne l'attend pas et ne doit donc jamais compter sur lui.
 * `travail` ne peut lire ni cookies ni session (`after` dans un composant serveur) : lui passer les valeurs déjà lues.
 */
export function apresReponseUneFoisParJour(nom: string, travail: () => Promise<unknown>) {
  if (passages.get(nom)?.jour === aujourdhuiParis()) return;
  after(() => uneFoisParJour(nom, travail));
}
