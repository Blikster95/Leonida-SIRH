import "server-only";
import { db } from "@/core/db";
import { MODULES_ORIGINE, NIVEAUX, type ModuleOrigine, type Niveau } from "./types";

export type NouvelleAlerte = {
  /** `id_collaborateur` du salarié qui reçoit l'alerte. */
  destinataire: number;
  module: ModuleOrigine;
  niveau: Niveau;
  /** Texte libre ; seuls les 30 premiers caractères s'affichent dans la bulle. */
  intitule: string;
  /** Chemin interne de l'élément concerné, ex. « /gta/conges/42 ». */
  lien: string;
  /** Corps complet, affiché à l'ouverture dans « Mes échanges ». */
  corps?: string;
  /**
   * Action attendue (migration 0039) : tant qu'elle n'est pas lue, l'alerte allume aussi la pastille orange du menu
   * latéral et du sous-onglet de son `lien`. À réserver aux éléments que le destinataire doit ouvrir ou traiter.
   */
  pastille?: boolean;
};

/** Chemin interne uniquement : « /… », jamais « // », « /\ » ni URL externe. */
export const estLienInterne = (lien: string) => /^\/([^/\\]|$)/.test(lien);

/**
 * Crée une alerte pour un salarié. Point d'entrée unique pour tous les modules :
 * `import { creerAlerte } from "@/core/alertes"`. Retourne l'identifiant créé.
 */
export async function creerAlerte(a: NouvelleAlerte): Promise<number> {
  const intitule = a.intitule.trim();
  if (!Number.isInteger(a.destinataire) || a.destinataire <= 0) throw new Error("Destinataire d'alerte invalide");
  if (!MODULES_ORIGINE.includes(a.module)) throw new Error(`Module d'alerte inconnu : ${a.module}`);
  if (!NIVEAUX.includes(a.niveau)) throw new Error(`Niveau d'alerte inconnu : ${a.niveau}`);
  if (!intitule || intitule.length > 200) throw new Error("Intitulé d'alerte vide ou trop long (200 caractères max)");
  if (!estLienInterne(a.lien)) throw new Error("Le lien d'une alerte doit être un chemin interne commençant par « / »");

  // Créée par un module : expéditeur « Notification auto » (id_expediteur null), sans copie.
  const { rows } = await db().query<{ id: string }>(
    a.pastille
      ? `insert into public.alertes (id_destinataire, module, niveau, intitule, lien, corps, pastille)
         values ($1, $2, $3, $4, $5, $6, true) returning id`
      : `insert into public.alertes (id_destinataire, module, niveau, intitule, lien, corps)
         values ($1, $2, $3, $4, $5, $6) returning id`,
    [a.destinataire, a.module, a.niveau, intitule, a.lien, (a.corps ?? "").trim()],
  );
  return Number(rows[0].id);
}

/**
 * Élément traité (ticket répondu ou clôturé, document validé ou refusé) : ses notifications d'un module, désignées par
 * leur `lien` exact, passent en lu pour tous leurs destinataires (`sauf` : destinataires laissés intacts). Côté serveur.
 */
export async function acquitterPourTous(module: ModuleOrigine, liens: string[], sauf: number[] = []): Promise<void> {
  const valides = liens.filter(estLienInterne);
  if (!valides.length) return;
  await db().query(
    "update public.alertes set lu = true where not lu and module = $1 and lien = any ($2::text[]) and not (id_destinataire = any ($3::int[]))",
    [module, valides, sauf],
  );
}
