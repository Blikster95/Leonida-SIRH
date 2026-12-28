import "server-only";
import { redirect } from "next/navigation";
import { db } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { calculer, chiffresEffectifs, CONTRATS, type Chiffre, type Resultat, type Salarie, type Situation } from "./calculs";
import { lireAccesVueGlobale } from "./droits";
import { indicateursDe, resoudreFiltres, SANS_SITE, type ChoixFiltres, type Filtres, type Parametres } from "./filtres";

const CATEGORIES = [
  { valeur: "EMPLOYE", libelle: "Employé" },
  { valeur: "TAM", libelle: "Technicien agent de maîtrise (TAM)" },
  { valeur: "CADRE", libelle: "Cadre" },
];

type Ligne = {
  id: number;
  naissance: string | null;
  anciennete: string;
  sortie: string | null;
  central: Situation;
  periodes: Situation[] | null;
};

/**
 * Situations de tous les salariés, partis compris (historique) : périodes de contrat de l'ADP, sinon fiche centrale (freelances).
 * Comme dans l'ADP, la date de sortie de la fiche centrale termine une période sans terme pendant laquelle elle tombe.
 * Le salaire n'est pas lu : il reste réservé aux RH et n'entre dans aucun indicateur. `equipe` : subordonnés directs de ce manager.
 */
async function lireSalaries(equipe: number | null): Promise<Salarie[]> {
  const { rows } = await db().query<Ligne>(
    `select c.id_collaborateur as id, c.date_naissance::text as naissance, coalesce(c.date_anciennete, c.date_embauche)::text as anciennete,
            c.date_fin_contrat::text as sortie,
            json_build_object('debut', c.date_embauche, 'fin', c.date_fin_contrat, 'contrat', c.type_contrat, 'service', c.code_service,
              'categorie', case when c.niveau_classification ~* '^cadre' then 'CADRE' when c.niveau_classification ~* '^employ' then 'EMPLOYE' end,
              'cadre', c.statut_cadre = 'CADRE', 'site', c.lieu_travail) as central,
            (select json_agg(json_build_object('debut', p.date_debut, 'fin', p.date_fin, 'contrat', p.type_contrat, 'service', p.code_service,
                      'categorie', p.categorie, 'cadre', p.statut_cadre = 'CADRE', 'site', p.lieu_travail) order by p.date_debut, p.id)
               from public.adp_periodes_contrat p where p.id_collaborateur = c.id_collaborateur) as periodes
       from public.collaborateurs c
      where $1::int is null or c.id_manager = $1::int`,
    [equipe],
  );
  return rows.map((l) => {
    const situations = (l.periodes ?? [l.central]).map((p, i, toutes) => {
      const suivante = toutes[i + 1];
      const sortieDans = p.fin === null && l.sortie !== null && l.sortie >= p.debut && (!suivante || l.sortie < suivante.debut);
      return sortieDans ? { ...p, fin: l.sortie } : p;
    });
    return { naissance: l.naissance, anciennete: l.anciennete, situations };
  });
}

/** Libellés des services du Paramétrage, par code. */
export async function lireLibellesServices(): Promise<Map<string, string>> {
  const { rows } = await db().query<{ code: string; libelle: string }>("select code, libelle from public.param_adp_services");
  return new Map(rows.map((s) => [s.code, s.libelle]));
}

/** Valeurs proposées par les filtres : celles qui existent dans les contrats, avec les libellés du Paramétrage. */
async function lireChoix(salaries: Salarie[]): Promise<ChoixFiltres> {
  const services = await lireLibellesServices();
  const valeurs = (lire: (s: Situation) => string | null) => [...new Set(salaries.flatMap((s) => s.situations.map(lire)))].filter((v) => v !== null);
  const trier = (v: { valeur: string; libelle: string }[]) => v.sort((a, b) => a.libelle.localeCompare(b.libelle, "fr"));
  const contrats = valeurs((s) => s.contrat);
  const categories = valeurs((s) => s.categorie);
  return {
    service: trier(valeurs((s) => s.service).map((v) => ({ valeur: v, libelle: services.get(v) ?? v }))),
    contrat: [...CONTRATS.filter((c) => contrats.includes(c)), ...contrats.filter((c) => !CONTRATS.includes(c))].map((v) => ({ valeur: v, libelle: v })),
    categorie: CATEGORIES.filter((c) => categories.includes(c.valeur)),
    site: [...trier(valeurs((s) => s.site).map((v) => ({ valeur: v, libelle: v }))), { valeur: SANS_SITE, libelle: "Non renseigné" }],
  };
}

/** `effectifs(coches)` : chiffres du thème « Effectifs », calculés à la demande (l'écran seul les affiche). */
export type TableauDeBord = { /** Subordonnés directs de ce manager ; null : toute l'entreprise. */ equipe: number | null; filtres: Filtres; ignores: string[]; choix: ChoixFiltres; resultat: Resultat; aujourdhui: string; effectifs: (coches: readonly string[]) => Chiffre[] };

/** Tableau de bord des filtres de l'adresse : même lecture pour l'écran et les exports. RH et directeurs : toute l'entreprise ; manager : son équipe directe. */
export async function lireTableauBord(p: Parametres): Promise<TableauDeBord> {
  const perimetre = (await lireAccesVueGlobale())?.tableau;
  if (!perimetre) redirect("/accueil");
  const { equipe } = perimetre;
  const aujourdhui = aujourdhuiParis();
  const salaries = await lireSalaries(equipe);
  const choix = await lireChoix(salaries);
  const { filtres, ignores } = resoudreFiltres(p, choix, aujourdhui, indicateursDe(equipe !== null));
  return {
    equipe,
    filtres,
    ignores,
    choix,
    resultat: calculer(salaries, filtres, choix, aujourdhui),
    aujourdhui,
    effectifs: (coches) => chiffresEffectifs(salaries, filtres, choix, aujourdhui, coches),
  };
}
