import "server-only";
import type { PoolClient } from "pg";
import { decryptSensitive, salarieConserve } from "@/core/securite";
import type { ChampModifiable } from "./configImportMasse";
import type { Categorie, TypeContrat } from "./reglesContrat";
import type { CleImport } from "./reglesImportMasse";

/** Lecture en base des champs de `configImportMasse.ts`, commune à l'import (comparaison) et à l'export en masse. */

export type Requeteur = Pick<PoolClient, "query">;
export type Valeur = string | number | null;

const ALIAS = { salarie: "c", dossier: "d", periode: "p" } as const;

export type Salarie = {
  id: number;
  nom: string;
  prenom: string;
  date_embauche: string;
  methode_remuneration: string | null;
  id_periode: number | null;
  date_debut: string | null;
  type_contrat: string | null;
  date_fin: string | null;
  code_service: string | null;
  intitule_poste: string | null;
  /** Début de la période qui suit celle en vigueur. */
  suivante: string | null;
  /** Première période du salarié (celle de l'embauche), et début de la deuxième. */
  premiere: { id: number; type: TypeContrat; debut: string; fin: string | null; categorie: Categorie; conserve: boolean; essai: string | null; deuxieme: string | null } | null;
  /** Valeur en base de chaque champ de la configuration (sensible : déchiffrée, jamais renvoyée au navigateur). */
  actuelles: Map<CleImport, Valeur>;
  /** Valeur de sa copie dans la fiche centrale (`destination.copie`). */
  copies: Map<CleImport, Valeur>;
};
/** Valeur lue en base (texte SQL) dans le type comparé à celle du fichier. */
function depuisBase(c: ChampModifiable, texte: string | null, strict: boolean): Valeur {
  if (texte === null) return null;
  if (c.sensible) {
    try {
      return decryptSensitive(texte);
    } catch (e) {
      if (strict) throw e;
      return null; // Illisible (clé absente ou changée) : toute valeur du fichier est alors une modification.
    }
  }
  return ["nombre", "montant", "personne"].includes(c.controle.type) ? Number(texte) : texte;
}

/**
 * Données actuelles des matricules demandés (dossier échu exclu, comme s'il n'existait plus), avec la période en vigueur (même choix que synchroniserSalarie).
 * `strict` : une donnée chiffrée illisible lève une erreur au lieu d'être lue comme absente.
 */
export async function lireSalaries(q: Requeteur, ids: number[], champs: ChampModifiable[], strict = false): Promise<Map<number, Salarie>> {
  // Noms de colonnes issus de la configuration, jamais du navigateur.
  const lues = champs.flatMap((c, i) => [
    `${ALIAS[c.destination.table]}.${c.destination.colonne}::text as v${i}`,
    ...(c.destination.copie ? [`c.${c.destination.copie}::text as k${i}`] : []),
  ]);
  const { rows } = await q.query<Omit<Salarie, "actuelles" | "copies"> & Record<string, string | null>>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.date_embauche::text, d.methode_remuneration,
            p.id::int as id_periode, p.date_debut::text, p.type_contrat, p.date_fin::text, p.code_service, p.intitule_poste,
            (select min(s.date_debut)::text from public.adp_periodes_contrat s
              where s.id_collaborateur = c.id_collaborateur and s.date_debut > p.date_debut) as suivante,
            (select json_build_object('id', f.id, 'debut', f.date_debut, 'fin', f.date_fin, 'categorie', f.categorie,
                                      'type', f.type_contrat, 'conserve', f.essai_conserve, 'essai', f.essai_fin_prevue,
                                      'deuxieme', lead(f.date_debut) over (order by f.date_debut, f.id))
               from public.adp_periodes_contrat f where f.id_collaborateur = c.id_collaborateur
              order by f.date_debut, f.id limit 1) as premiere
            ${lues.map((l) => `, ${l}`).join("")}
       from public.collaborateurs c
       left join public.adp_dossiers_personnels d on d.id_collaborateur = c.id_collaborateur
       left join lateral (
         select pc.* from public.adp_periodes_contrat pc, (select (now() at time zone 'Europe/Paris')::date as jour) j
          where pc.id_collaborateur = c.id_collaborateur
          order by (pc.date_debut <= j.jour) desc, case when pc.date_debut <= j.jour then pc.date_debut end desc nulls last,
                   pc.date_debut, pc.id desc
          limit 1) p on true
      where c.id_collaborateur = any($1::int[]) and ${salarieConserve("c")}`,
    [ids],
  );
  return new Map(
    rows.map((r) => [
      r.id,
      {
        ...r,
        actuelles: new Map(champs.map((c, i) => [c.id, depuisBase(c, r[`v${i}`], strict)])),
        copies: new Map(champs.filter((c) => c.destination.copie).map((c) => [c.id, depuisBase(c, r[`k${champs.indexOf(c)}`], strict)])),
      },
    ]),
  );
}
