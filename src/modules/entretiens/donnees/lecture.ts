import "server-only";
import { nomPropre } from "@/core/auth/identite";
import { EN_POSTE, exigerUtilisateur, PRESENT } from "@/core/auth/session";
import { db } from "@/core/db";
import { exigerCampagnes, exigerEquipe, roleDossier } from "./droits";
import {
  evalueLeTravail,
  EVOLUTION_MAX,
  niveauPerformance,
  ORDRE_STATUTS,
  type Campagne,
  type ChoixEvaluateur,
  type ChoixPopulation,
  type Dossier,
  type DossierEquipe,
  type DossierSuivi,
  type EntretienSigne,
  type Evolution,
  type Matrice,
  type MonEntretien,
  type Niveau,
  type NoteCompetence,
  type ObjectifSuivi,
  type SalarieMatrice,
  type SeuilsPerformance,
  type StatutDossier,
  type TypeCampagne,
} from "./types";

/** Dossier attendu (alias d, c) : signé, ou salarié encore présent. */
const ATTENDU = `(d.statut = 'SIGNE' or ${PRESENT})`;
/** Campagne qui évalue le travail : même règle que `evalueLeTravail`, côté SQL. */
const evalue = (k: string) => `(${k}.type_campagne <> 'PARCOURS_PRO')`;

/** Campagnes et leur avancement : les ouvertes d'abord, puis de la plus récente à la plus ancienne. RH_ADMIN. */
export async function lireCampagnes(): Promise<Campagne[]> {
  await exigerCampagnes();
  return requeteCampagnes();
}

/** Même lecture, sans contrôle des droits : l'appelant les vérifie d'abord (`lireCampagnes`, `lireIndicateursEntretiens`). */
export async function requeteCampagnes(): Promise<Campagne[]> {
  const { rows } = await db().query<Omit<Campagne, "nombres" | "total"> & Record<StatutDossier, number>>(
    `select k.id, k.nom, k.type_campagne as type, k.date_debut::text as debut, k.date_cloture::text as cloture,
            k.population_type as population, k.population_valeur as "populationValeur", k.statut,
            ${ORDRE_STATUTS.map((s) => `count(*) filter (where d.statut = '${s}' and ${ATTENDU})::int as "${s}"`).join(", ")}
       from public.entretiens_campagnes k
       left join public.entretiens_dossiers d on d.id_campagne = k.id
       left join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
      group by k.id
      order by k.statut <> 'OUVERTE', k.date_debut desc, k.id desc`,
  );
  return rows.map(({ BROUILLON, EN_COURS, SOUMIS, SIGNE, ...k }) => ({
    ...k,
    nombres: { BROUILLON, EN_COURS, SOUMIS, SIGNE },
    total: BROUILLON + EN_COURS + SOUMIS + SIGNE,
  }));
}

/**
 * Dossiers attendus d'une campagne, par évaluateur puis par salarié. RH_ADMIN.
 *
 * `parcours` (campagne PARCOURS_PRO, dossier non signé) : entretien dû d'ici la clôture, selon les délais du Paramétrage.
 * Dernier entretien = dernier dossier PARCOURS_PRO signé d'une autre campagne. Stagiaires et indépendants, hors du champ
 * de l'article L6315-1, ne sont jamais signalés.
 */
export async function lireDossiers(idCampagne: number): Promise<DossierSuivi[]> {
  await exigerCampagnes();
  const { rows } = await db().query<DossierSuivi>(
    `select d.id, d.id_collaborateur as "idCollaborateur", c.nom, c.prenom, c.code_service as service, d.statut,
            d.id_manager_evaluateur as "idEvaluateur", m.nom as "nomEvaluateur", m.prenom as "prenomEvaluateur",
            coalesce(m.present, false) as "evaluateurPresent", d.finalise_manager_le is not null as finalise,
            case
              when k.type_campagne <> 'PARCOURS_PRO' or d.statut = 'SIGNE' or c.type_contrat in ('Stage', 'Freelance') then null
              when dernier.le is not null then
                case when dernier.le + make_interval(years => p.delai_parcours_periodique_ans) < k.date_cloture then 'PERIODIQUE' end
              when c.date_embauche + make_interval(months => p.delai_parcours_initial_mois) >= k.date_debut then 'PREMIERE_ANNEE'
              else 'JAMAIS'
            end as parcours
       from public.entretiens_dossiers d
       join public.entretiens_campagnes k on k.id = d.id_campagne
       join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
       join public.entretiens_parametres p on p.id = 1
       left join lateral (
         select c.nom, c.prenom, ${EN_POSTE} as present from public.collaborateurs c where c.id_collaborateur = d.id_manager_evaluateur
       ) m on true
       left join lateral (
         select max(coalesce((d2.finalise_manager_le at time zone 'Europe/Paris')::date, k2.date_cloture)) as le
           from public.entretiens_dossiers d2
           join public.entretiens_campagnes k2 on k2.id = d2.id_campagne and k2.type_campagne = 'PARCOURS_PRO'
          where d2.id_collaborateur = d.id_collaborateur and d2.statut = 'SIGNE' and d2.id_campagne <> d.id_campagne
       ) dernier on true
      where d.id_campagne = $1 and ${ATTENDU}
      order by m.nom nulls last, m.prenom, d.id_manager_evaluateur, c.nom, c.prenom`,
    [idCampagne],
  );
  return rows;
}

/** Services et contrats des salariés actifs, pour cibler une campagne. RH_ADMIN. */
export async function lireChoixPopulation(): Promise<ChoixPopulation> {
  await exigerCampagnes();
  const { rows } = await db().query<{ service: string; contrat: string; n: number }>(
    `select c.code_service as service, c.type_contrat as contrat, count(*)::int as n
       from public.collaborateurs c where ${EN_POSTE} group by 1, 2`,
  );
  const grouper = (cle: "service" | "contrat") => {
    const n = new Map<string, number>();
    for (const r of rows) n.set(r[cle], (n.get(r[cle]) ?? 0) + r.n);
    return [...n].map(([code, nb]) => ({ code, n: nb })).sort((a, b) => a.code.localeCompare(b.code, "fr"));
  };
  return { total: rows.reduce((t, r) => t + r.n, 0), services: grouper("service"), contrats: grouper("contrat") };
}

/**
 * Entretiens des salariés présents dont l'utilisateur est l'évaluateur désigné ou le manager direct actuel, campagnes
 * ouvertes d'abord. Après un changement de manager, seul l'évaluateur désigné (ou RH_ADMIN) peut ouvrir le dossier.
 */
export async function lireEquipe(): Promise<DossierEquipe[]> {
  const u = await exigerEquipe();
  const { rows } = await db().query<DossierEquipe>(
    `select d.id, c.nom, c.prenom, c.intitule_poste as poste, d.statut, k.id as "idCampagne", k.nom as campagne,
            k.type_campagne as type, k.date_cloture::text as cloture, k.statut as "statutCampagne",
            m.nom as "nomEvaluateur", m.prenom as "prenomEvaluateur",
            (d.id_manager_evaluateur is not distinct from $1 or $2) as accessible
       from public.entretiens_dossiers d
       join public.entretiens_campagnes k on k.id = d.id_campagne and k.statut <> 'BROUILLON'
       join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
       left join public.collaborateurs m on m.id_collaborateur = d.id_manager_evaluateur
      where (d.id_manager_evaluateur = $1 or c.id_manager = $1) and c.id_collaborateur <> $1 and ${EN_POSTE}
      order by k.statut <> 'OUVERTE', k.date_debut desc, k.id desc, c.nom, c.prenom`,
    [u.id, u.role === "RH_ADMIN"],
  );
  return rows;
}

/** Dossiers de l'utilisateur connecté, campagnes ouvertes d'abord. */
export async function lireMesEntretiens(): Promise<MonEntretien[]> {
  const u = await exigerUtilisateur();
  const { rows } = await db().query<MonEntretien>(
    `select d.id, d.statut, k.nom as campagne, k.type_campagne as type, k.date_cloture::text as cloture,
            k.statut as "statutCampagne", m.nom as "nomEvaluateur", m.prenom as "prenomEvaluateur",
            (k.statut = 'OUVERTE' and d.statut = 'SOUMIS' and d.vu_collaborateur_le is null) as "aValider"
       from public.entretiens_dossiers d
       join public.entretiens_campagnes k on k.id = d.id_campagne and k.statut <> 'BROUILLON'
       left join public.collaborateurs m on m.id_collaborateur = d.id_manager_evaluateur
      where d.id_collaborateur = $1
      order by k.statut <> 'OUVERTE', k.date_debut desc, k.id desc`,
    [u.id],
  );
  return rows;
}

type LigneDossier = Omit<Dossier, "role" | "masque" | "collaborateur" | "evaluateur" | "competences" | "objectifs"> & {
  idCollaborateur: number;
  idEvaluateur: number | null;
  nom: string;
  prenom: string;
  nomEvaluateur: string | null;
  prenomEvaluateur: string | null;
};

/** Horodatage exact à l'heure de Paris : « 19/12/2026 à 14:32:05 ». */
const horodatage = (colonne: string) => `to_char(${colonne} at time zone 'Europe/Paris', 'DD/MM/YYYY "à" HH24:MI:SS')`;

/**
 * Dossier complet, pour le collaborateur concerné, son évaluateur ou RH_ADMIN ; null pour tout autre utilisateur comme
 * pour un dossier inexistant. Tant que l'évaluation n'est pas soumise, le collaborateur n'en reçoit aucun contenu.
 */
export async function lireDossier(id: number): Promise<Dossier | null> {
  const u = await exigerUtilisateur();
  const { rows } = await db().query<LigneDossier>(
    `select d.id, d.statut, d.id_collaborateur as "idCollaborateur", d.id_manager_evaluateur as "idEvaluateur",
            k.nom as campagne, k.type_campagne as type, k.date_debut::text as debut, k.date_cloture::text as cloture,
            k.statut as "statutCampagne", c.nom, c.prenom, c.intitule_poste as poste, c.code_service as service,
            m.nom as "nomEvaluateur", m.prenom as "prenomEvaluateur",
            coalesce(d.bilan_manager, '') as "bilanManager", coalesce(d.bilan_collaborateur, '') as "bilanCollaborateur",
            coalesce(d.souhaits_mobilite, '') as mobilite, coalesce(d.souhaits_formation, '') as formation,
            coalesce(d.souhaits_evolution, '') as evolution, coalesce(d.commentaire_collaborateur, '') as commentaire,
            d.note_globale as "noteGlobale", ${horodatage("d.vu_collaborateur_le")} as "vuLe",
            ${horodatage("d.finalise_manager_le")} as "finaliseLe", p.mapping_sur_10 as "mappingSur10",
            p.libelles_notes_json as "libellesNotes", p.libelles_eval_globale_json as "libellesEval"
       from public.entretiens_dossiers d
       join public.entretiens_campagnes k on k.id = d.id_campagne and k.statut <> 'BROUILLON'
       join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
       join public.entretiens_parametres p on p.id = 1
       left join public.collaborateurs m on m.id_collaborateur = d.id_manager_evaluateur
      where d.id = $1`,
    [id],
  );
  if (!rows[0]) return null;
  const { idCollaborateur, idEvaluateur, nom, prenom, nomEvaluateur, prenomEvaluateur, ...d } = rows[0];
  const role = roleDossier(u, { idCollaborateur, idEvaluateur });
  if (!role) return null;

  const commun = {
    ...d,
    role,
    collaborateur: `${prenom} ${nomPropre(nom)}`,
    evaluateur: nomEvaluateur === null ? null : `${prenomEvaluateur} ${nomPropre(nomEvaluateur)}`,
  };
  const enPreparation = d.statut === "BROUILLON" || d.statut === "EN_COURS";
  if (role === "COLLABORATEUR" && enPreparation)
    return { ...commun, masque: true, bilanManager: "", noteGlobale: null, competences: [], objectifs: [] };

  // En préparation : les compétences actives, et celles déjà notées même si elles ont été désactivées depuis.
  const [competences, objectifs] = await Promise.all([
    db().query<NoteCompetence>(
      `select r.id, r.libelle, r.famille, n.note_brute as note, n.note_sur_10::float8 as sur10, coalesce(n.commentaire, '') as commentaire
         from public.entretiens_competences_ref r
         left join public.entretiens_notes_competences n on n.id_competence = r.id and n.id_entretien = $1
        where n.id is not null or (r.actif and $2)
        order by r.famille, r.libelle`,
      [id, enPreparation],
    ),
    db().query<ObjectifSuivi>(
      `select o.id, o.intitule, coalesce(o.indicateur, '') as indicateur, coalesce(o.echeance::text, '') as echeance,
              o.poids_pct::float8 as poids, o.statut, s.suivi
         from public.entretiens_objectifs o
        cross join lateral (
          select coalesce(json_agg(json_build_object(
                   'id', p.id, 'statut', p.statut, 'commentaire', coalesce(p.commentaire, ''),
                   'auteur', a.prenom || ' ' || a.nom,
                   'le', to_char(p.created_at at time zone 'Europe/Paris', 'DD/MM/YYYY "à" HH24:MI')
                 ) order by p.created_at, p.id), '[]'::json) as suivi
            from public.entretiens_objectifs_suivi p
            left join public.collaborateurs a on a.id_collaborateur = p.id_auteur
           where p.id_objectif = o.id
        ) s
        where o.id_entretien = $1 order by o.id`,
      [id],
    ),
  ]);
  return {
    ...commun,
    masque: false,
    competences: competences.rows,
    objectifs: objectifs.rows.map((o) => ({ ...o, suivi: o.suivi.map((p) => ({ ...p, auteur: p.auteur && nomPropre(p.auteur) })) })),
  };
}

/** Service et campagne demandés dans l'URL. */
type DemandeMatrice = { service?: string; campagne: number | null };

/**
 * Entretiens signés du collaborateur d'un dossier, jusqu'à la campagne de ce dossier : l'évaluateur d'un ancien entretien
 * ne voit donc pas les évaluations faites depuis par un autre. Un dossier de parcours professionnel n'est comparé qu'à
 * d'autres parcours professionnels, sans objectifs, et une évaluation qu'à d'autres évaluations (art. L6315-1).
 * Mêmes droits que `lireDossier`, relus ici ; null sinon.
 */
export async function lireEvolution(id: number): Promise<Evolution | null> {
  const u = await exigerUtilisateur();
  const { rows } = await db().query<{ idCollaborateur: number; idEvaluateur: number | null; type: TypeCampagne }>(
    `select d.id_collaborateur as "idCollaborateur", d.id_manager_evaluateur as "idEvaluateur", k.type_campagne as type
       from public.entretiens_dossiers d
       join public.entretiens_campagnes k on k.id = d.id_campagne and k.statut <> 'BROUILLON'
      where d.id = $1`,
    [id],
  );
  if (!rows[0] || !roleDossier(u, rows[0])) return null;

  const { rows: signes } = await db().query<EntretienSigne>(
    `select d.id, k.nom as campagne, extract(year from k.date_cloture)::int as annee, d.note_globale as "noteGlobale"
       from public.entretiens_dossiers d
       join public.entretiens_campagnes k on k.id = d.id_campagne
       join public.entretiens_dossiers d0 on d0.id = $1
       join public.entretiens_campagnes k0 on k0.id = d0.id_campagne
      where d.id_collaborateur = d0.id_collaborateur and d.statut = 'SIGNE' and (k.date_cloture, k.id) <= (k0.date_cloture, k0.id)
        and ${evalue("k")} = ${evalue("k0")}
      order by k.date_cloture desc, k.id desc limit $2`,
    [id, EVOLUTION_MAX],
  );
  const entretiens = signes.reverse();
  const precedent = evalueLeTravail(rows[0].type) ? entretiens.findLast((e) => e.id !== id) : undefined;
  const [notes, objectifs] = await Promise.all([
    db().query<{ id: number; libelle: string; famille: string; entretien: number; note: number }>(
      `select r.id, r.libelle, r.famille, n.id_entretien as entretien, n.note_brute as note
         from public.entretiens_notes_competences n
         join public.entretiens_competences_ref r on r.id = n.id_competence
        where n.id_entretien = any ($1::int[])
        order by r.famille, r.libelle, r.id`,
      [entretiens.map((e) => e.id)],
    ),
    db().query<NonNullable<Evolution["precedent"]>["objectifs"][number]>(
      "select id, intitule, poids_pct::float8 as poids, statut from public.entretiens_objectifs where id_entretien = $1 order by id",
      [precedent?.id ?? null],
    ),
  ]);
  const competences = new Map<number, Evolution["competences"][number]>();
  for (const { entretien, note, ...c } of notes.rows) {
    const ligne = competences.get(c.id) ?? { ...c, notes: entretiens.map(() => null) };
    ligne.notes[entretiens.findIndex((e) => e.id === entretien)] = note;
    competences.set(c.id, ligne);
  }
  return {
    entretiens,
    competences: [...competences.values()],
    precedent: precedent ? { campagne: precedent.campagne, objectifs: objectifs.rows } : null,
  };
}

/**
 * Matrice 9-box des salariés actifs. RH_ADMIN. Sans campagne : dernière évaluation globale signée de chacun ; avec une
 * campagne : les salariés qui y ont un dossier, et leur note dans cette campagne. Les campagnes de parcours professionnel
 * n'y figurent jamais, ni dans le filtre ni comme source d'une note (art. L6315-1).
 */
export async function lireMatrice(demande: DemandeMatrice): Promise<Matrice> {
  await exigerCampagnes();
  const [{ rows: reglages }, { rows: services }, { rows: campagnes }] = await Promise.all([
    db().query<{ seuils: { performance: SeuilsPerformance; potentiel: Record<string, string> } }>(
      "select seuils_9box_json as seuils from public.entretiens_parametres where id = 1",
    ),
    db().query<{ code: string }>(`select distinct c.code_service as code from public.collaborateurs c where ${EN_POSTE} order by 1`),
    db().query<{ id: number; nom: string }>(
      `select k.id, k.nom from public.entretiens_campagnes k
        where k.statut <> 'BROUILLON' and ${evalue("k")} order by k.date_cloture desc, k.id desc`,
    ),
  ]);
  const filtres = {
    service: services.find((s) => s.code === demande.service)?.code ?? null,
    campagne: campagnes.find((k) => k.id === demande.campagne)?.id ?? null,
  };
  const { seuils } = reglages[0];
  const { rows } = await db().query<Omit<SalarieMatrice, "performance"> & { prenom: string; potentiel: Niveau | null }>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.intitule_poste as poste, c.code_service as service,
            n.note, n.campagne, p.potentiel, coalesce(p.motif, '') as motif, a.prenom || ' ' || a.nom as auteur,
            to_char(p.updated_at at time zone 'Europe/Paris', 'DD/MM/YYYY "à" HH24:MI') as "majLe"
       from public.collaborateurs c
       left join public.entretiens_potentiels p on p.id_collaborateur = c.id_collaborateur
       left join public.collaborateurs a on a.id_collaborateur = p.id_rh
       left join lateral (
         select d.note_globale as note, k.nom as campagne
           from public.entretiens_dossiers d
           join public.entretiens_campagnes k on k.id = d.id_campagne
          where d.id_collaborateur = c.id_collaborateur and d.statut = 'SIGNE' and d.note_globale is not null and ${evalue("k")}
            and ($2::int is null or d.id_campagne = $2)
          order by k.date_cloture desc, k.id desc limit 1
       ) n on true
      where ${EN_POSTE} and ($1::text is null or c.code_service = $1)
        and ($2::int is null or exists (
          select 1 from public.entretiens_dossiers d where d.id_collaborateur = c.id_collaborateur and d.id_campagne = $2))
      order by c.nom, c.prenom`,
    [filtres.service, filtres.campagne],
  );
  return {
    salaries: rows.map(({ prenom, ...s }) => ({
      ...s,
      nom: `${prenom} ${nomPropre(s.nom)}`,
      auteur: s.auteur && nomPropre(s.auteur),
      performance: s.note === null ? null : niveauPerformance(s.note, seuils.performance),
    })),
    seuils: seuils.performance,
    libellesPotentiel: seuils.potentiel,
    services: services.map((s) => s.code),
    campagnes,
    filtres,
  };
}

/** Salariés actifs pouvant être désignés évaluateurs. RH_ADMIN. */
export async function lireEvaluateurs(): Promise<ChoixEvaluateur[]> {
  await exigerCampagnes();
  const { rows } = await db().query<ChoixEvaluateur & { prenom: string }>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.code_service as service,
            (c.profil_acces in ('RH_ADMIN', 'MANAGER') or c.id_collaborateur in (
              select c.id_manager from public.collaborateurs c where c.id_manager is not null and ${EN_POSTE})) as encadrant
       from public.collaborateurs c where ${EN_POSTE} order by c.nom, c.prenom`,
  );
  return rows.map(({ prenom, ...s }) => ({ ...s, nom: `${prenom} ${nomPropre(s.nom)}` }));
}
