import "server-only";
import type { PoolClient } from "pg";
import { nomPropre } from "@/core/auth/identite";
import type { Utilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import {
  ACTIONS_HISTORIQUE,
  PAR_PAGE_HISTORIQUE,
  SECTIONS_HISTORIQUE,
  type ActionHistorique,
  type LigneHistorique,
  type SectionHistorique,
} from "./types";

/**
 * Rubriques ajoutées après la liste fermée de `section` (contrainte reposée par la migration 0041 à chaque rejeu) :
 * enregistrées sous la section indiquée, avec leur nom dans la colonne `rubrique` (migration 0043).
 */
const SECTION_DES_RUBRIQUES: Partial<Record<SectionHistorique, SectionHistorique>> = {
  "Entretiens & Performance": "Entreprise",
  Documents: "Entreprise",
};

/**
 * Journal du module Paramétrage (migration 0036). `phrase` est la fin du message, après le nom de l'auteur
 * (« a ajouté un service intitulé "Logistique" (code : LOG) ») ; la date et l'heure de Paris et le prénom + nom
 * sont ajoutés ici : « 15/12/2026 à 17:15 — Julien Martin a ajouté… ».
 * À appeler avec le client de la transaction de l'action quand il y en a une (journal et modification
 * sont alors enregistrés ou annulés ensemble).
 */
export async function journaliser(
  u: Utilisateur,
  section: SectionHistorique,
  action: ActionHistorique,
  phrase: string,
  client: Pick<PoolClient, "query"> = db(),
) {
  // Tant que la migration 0036 n'est pas appliquée, l'action est enregistrée sans journal.
  if (!(await historiqueMigre())) return;
  const nom = `${u.prenom} ${nomPropre(u.nom)}`.trim();
  const sectionDeRubrique = SECTION_DES_RUBRIQUES[section];
  if (sectionDeRubrique) {
    await client.query(
      `insert into public.parametrage_historique (utilisateur_id, utilisateur_nom, section, rubrique, action, message)
       values ($1, $2, $3, $6, $4, to_char(now() at time zone 'Europe/Paris', 'DD/MM/YYYY "à" HH24:MI') || ' — ' || $2 || ' ' || $5)`,
      [u.id, nom, sectionDeRubrique, action, phrase, section],
    );
    return;
  }
  await client.query(
    `insert into public.parametrage_historique (utilisateur_id, utilisateur_nom, section, action, message)
     values ($1, $2, $3, $4, to_char(now() at time zone 'Europe/Paris', 'DD/MM/YYYY "à" HH24:MI') || ' — ' || $2 || ' ' || $5)`,
    [u.id, nom, section, action, phrase],
  );
}


/** La table du journal existe (migration 0036 appliquée) ; mémorisé dès qu'elle est trouvée. */
let migre = false;
export async function historiqueMigre(): Promise<boolean> {
  if (migre) return true;
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.parametrage_historique') is not null as ok");
  migre = Boolean(rows[0]?.ok);
  return migre;
}

export type PageHistorique = { lignes: LigneHistorique[]; total: number; page: number; pages: number };

/** Page du journal, du plus récent au plus ancien, filtrée par section et par texte (insensible à la casse). */
export async function lireHistorique(filtre: { section?: string; q?: string; page?: string }): Promise<PageHistorique | null> {
  if (!(await historiqueMigre())) return null;
  const section = SECTIONS_HISTORIQUE.find((s) => s === filtre.section) ?? null;
  const q = (filtre.q ?? "").trim().slice(0, 100);
  // Recherche littérale : % et _ neutralisés.
  const motif = q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  const ou = `where ($1::text is null or coalesce(rubrique, section) = $1) and ($2::text is null or message ilike $2 or utilisateur_nom ilike $2)`;
  const { rows: compte } = await db().query<{ n: number }>(`select count(*)::int as n from public.parametrage_historique ${ou}`, [section, motif]);
  const total = compte[0]?.n ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE_HISTORIQUE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(filtre.page ?? "1", 10) || 1));
  const { rows } = await db().query<{ id: string; created_at: Date; utilisateur_nom: string; section: SectionHistorique; action: ActionHistorique; message: string }>(
    `select id, created_at, utilisateur_nom, coalesce(rubrique, section) as section, action, message from public.parametrage_historique ${ou}
      order by created_at desc, id desc limit ${PAR_PAGE_HISTORIQUE} offset $3`,
    [section, motif, (page - 1) * PAR_PAGE_HISTORIQUE],
  );
  return {
    lignes: rows.map((r) => ({
      id: Number(r.id),
      date: new Date(r.created_at).toISOString(),
      utilisateur: r.utilisateur_nom,
      section: r.section,
      action: r.action in ACTIONS_HISTORIQUE ? r.action : "MODIFICATION",
      message: r.message,
    })),
    total,
    page,
    pages,
  };
}
