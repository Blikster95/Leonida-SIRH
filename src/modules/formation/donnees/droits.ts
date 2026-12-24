import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { exigerUtilisateur, PRESENT, type Utilisateur } from "@/core/auth/session";
import { nomPropre } from "@/core/auth/identite";
import type { DroitModule } from "@/core/navigation/commandes";
import { droitsVisite } from "./ecran";
import { lireParametresFormation } from "./parametres";
import type { CompetenceExpert } from "./types";

/*
 * Droits du module Formation (EB Lot 1, § 4.1), toujours recalculés en base côté serveur :
 *   - tout salarié présent (y compris stagiaires, alternants, freelances) consulte le catalogue et demande à s'inscrire ;
 *   - manager : profil MANAGER ou au moins un collaborateur présent rattaché (id_manager) ; périmètre = ses N-1 ;
 *   - équipe formation (`formation_equipe`, À VALIDER n° 6) : RESPONSABLE et GESTIONNAIRE gèrent le catalogue et
 *     valident ; PARAMETRAGE (RRH, chargé SIRH) paramètre les listes ; tous exportent ;
 *   - expert : au moins une compétence au niveau validé ≥ palier (Lot 3), relu à chaque proposition (RG-03).
 */

export type RoleEquipe = "RESPONSABLE" | "GESTIONNAIRE" | "PARAMETRAGE" | "BUDGET";
export type AccesFormation = {
  utilisateur: Utilisateur;
  typeContrat: string | null;
  roleEquipe: RoleEquipe | null;
  /** Gestion des formations et sessions, seconde validation, contrôle et publication des modules. */
  gestion: boolean;
  /** Listes paramétrables et référentiel de compétences (chargés de formation, RRH, chargé SIRH). */
  parametrage: boolean;
  /** Enveloppes budgétaires (Responsable RH et chargé de SIRH, F2-20). */
  enveloppes: boolean;
  /** Lecture du budget détaillé de toutes les équipes et exports (RH, équipe paie, comptabilité, F2-26). */
  budget: boolean;
  manager: boolean;
  codeService: string | null;
  voirCouts: boolean;
  expertises: CompetenceExpert[];
};

export const lireAcces = cache(async (): Promise<AccesFormation> => {
  const utilisateur = await exigerUtilisateur();
  const [{ rows }, p, expertises] = await Promise.all([
    db().query<{ typeContrat: string | null; role: RoleEquipe | null; subordonnes: boolean; codeService: string | null }>(
      `select c.type_contrat as "typeContrat", c.code_service as "codeService",
              (select e.role from public.formation_equipe e where e.id_collaborateur = c.id_collaborateur) as role,
              exists (select 1 from public.collaborateurs c2 where c2.id_manager = c.id_collaborateur
                         and (c2.date_fin_contrat is null or c2.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)) as subordonnes
         from public.collaborateurs c where c.id_collaborateur = $1 and ${PRESENT}`,
      [utilisateur.id],
    ),
    lireParametresFormation(),
    lireParametresFormation().then((x) => lireExpertises(utilisateur.id, x.palierExpert)),
  ]);
  const r = rows[0];
  const roleEquipe = r?.role ?? null;
  const gestion = roleEquipe === "RESPONSABLE" || roleEquipe === "GESTIONNAIRE";
  const manager = utilisateur.role === "MANAGER" || !!r?.subordonnes;
  return {
    utilisateur,
    typeContrat: r?.typeContrat ?? null,
    roleEquipe,
    gestion,
    parametrage: roleEquipe === "RESPONSABLE" || roleEquipe === "GESTIONNAIRE" || roleEquipe === "PARAMETRAGE",
    enveloppes: roleEquipe === "RESPONSABLE" || roleEquipe === "PARAMETRAGE",
    budget: roleEquipe !== null || p.budgetServicesLecture.includes(r?.codeService ?? ""),
    manager,
    codeService: r?.codeService ?? null,
    voirCouts: roleEquipe !== null || (manager && p.coutsVisiblesManagers) || p.budgetServicesLecture.includes(r?.codeService ?? ""),
    expertises,
  };
});

/** Droits qui ouvrent des pages dans la recherche globale (Ctrl + K). */
export async function droitsRecherche(): Promise<DroitModule[]> {
  const a = await lireAcces();
  return (["manager", "gestion", "parametrage", "budget"] as const).filter((d) => a[d]).map((d) => `formation:${d}` as const);
}

/** Droits qui ouvrent des fiches d'utilisation à l'assistant, préfixés par le module. */
export const droitsFiches = async (): Promise<string[]> => droitsVisite(await lireAcces()).map((d) => `formation:${d}`);

/** Compétences de l'utilisateur au palier expert, sur un niveau validé (Lot 3). */
export async function lireExpertises(id: number, palierExpert: number): Promise<CompetenceExpert[]> {
  const { rows } = await db().query<CompetenceExpert>(
    `select n.competence, k.famille, n.niveau
       from public.formation_niveaux n join public.formation_competences k using (competence)
      where n.id_collaborateur = $1 and n.valide and n.niveau >= $2 order by n.niveau desc, n.competence`,
    [id, palierExpert],
  );
  return rows;
}

export async function exigerGestion(): Promise<AccesFormation> {
  const a = await lireAcces();
  if (!a.gestion) throw new Error("Accès réservé à l’équipe formation.");
  return a;
}

/** Membres présents de l'équipe formation habilités à valider (RESPONSABLE, GESTIONNAIRE). */
export async function lireValideursRh(): Promise<{ id: number; role: RoleEquipe }[]> {
  const { rows } = await db().query<{ id: number; role: RoleEquipe }>(
    `select e.id_collaborateur as id, e.role from public.formation_equipe e join public.collaborateurs c using (id_collaborateur)
      where e.role in ('RESPONSABLE', 'GESTIONNAIRE') and ${PRESENT} order by e.role desc, e.id_collaborateur`,
  );
  return rows;
}

/**
 * Premier valideur d'une proposition (RG-04) : le manager direct s'il est présent et n'est pas l'auteur ;
 * sinon (directeur général sans manager, manager absent) null = l'équipe formation valide les deux étapes.
 */
export async function lireValideurManager(idAuteur: number): Promise<number | null> {
  const { rows } = await db().query<{ id: number | null }>(
    `select m.id_collaborateur as id from public.collaborateurs a
       left join public.collaborateurs m on m.id_collaborateur = a.id_manager
        and (m.date_fin_contrat is null or m.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)
      where a.id_collaborateur = $1`,
    [idAuteur],
  );
  const id = rows[0]?.id ?? null;
  return id && id !== idAuteur ? id : null;
}

/** Collaborateurs directs présents d'un manager (périmètre N-1, RG-01). */
export async function lireEquipe(idManager: number): Promise<{ id: number; nom: string; codeService: string; contrat: string }[]> {
  const { rows } = await db().query<{ id: number; prenom: string; nom: string; codeService: string; contrat: string }>(
    `select c.id_collaborateur as id, c.prenom, c.nom, c.code_service as "codeService", c.type_contrat as contrat
       from public.collaborateurs c where c.id_manager = $1 and ${PRESENT} order by c.nom, c.prenom`,
    [idManager],
  );
  return rows.map((r) => ({ id: r.id, nom: `${r.prenom} ${nomPropre(r.nom)}`, codeService: r.codeService, contrat: r.contrat }));
}
