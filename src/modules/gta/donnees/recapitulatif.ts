import "server-only";
import { redirect } from "next/navigation";
import { nomPropre } from "@/core/auth/identite";
import { verifierAccesIndicateursRh } from "@/core/auth/indicateurs";
import { exigerUtilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import { bornesMois, estMois, joursOuvresEntre, versFermetures } from "./calendrier";
import { lireAcces } from "./droits";
import { estFreelance } from "./eligibilite";
import { lireTranches, ventiler, type Majoration } from "./majorations";
import { lireFermetures, lireReglesMajoration } from "./parametrage";
import type { DemandeEquipe, TypeDemande } from "./types";

/*
 * Récapitulatif mensuel des variables : seule source de calcul, affichée et exportée par la Vue globale (toute l'entreprise pour les RH,
 * équipe directe pour un manager, via `src/workflows/variables-mensuelles.ts`). Les totaux du tableau de bord (`lireIndicateursAbsences`) en viennent aussi.
 */

export type LigneRecapitulatif = {
  id: number;
  nom: string;
  prenom: string;
  service: string;
  /** Dernier jour du contrat, s'il tombe dans la période et n'est suivi d'aucun autre contrat (« AAAA-MM-JJ »). */
  finContrat: string | null;
  cp: number;
  rtt: number;
  maladie: number;
  anr: number;
  /** Autres motifs d'absence (événements familiaux, formation, CET…). */
  autres: number;
  /** Total des jours d'absence, tous motifs, hors télétravail. */
  totalAbsences: number;
  teletravail: number;
  heuresSup: number;
  /** Heures sup par taux (`Majoration.cle`), selon les tranches du Paramétrage. */
  majorees: Record<string, number>;
};

export type RecapitulatifMensuel = {
  mois: string;
  lignes: LigneRecapitulatif[];
  /** Colonnes de ventilation des heures sup ; vide si les tranches du Paramétrage ne se lisent pas (`alerte`). */
  majorations: Majoration[];
  alerte: string | null;
};

const COLONNE_DU_TYPE: Partial<Record<TypeDemande, "cp" | "rtt" | "maladie" | "anr" | "teletravail">> = {
  CP: "cp",
  RTT: "rtt",
  MALADIE: "maladie",
  ABSENCE_NON_REMUNEREE: "anr",
  TELETRAVAIL: "teletravail",
};

/** Lundi de la semaine d'une date « AAAA-MM-JJ » (même format). */
function lundiDe(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

type Salarie = { id: number; prenom: string; nom: string; service: string; typeContrat: string | null; fin: string | null; suivi: boolean };

/**
 * Salariés sous contrat au moins un jour de la période, partis depuis compris : périodes de contrat, sinon dates de la fiche centrale. Une
 * période sans terme s'arrête à la date de sortie de la fiche. `fin` : dernier jour de contrat connu, null sans terme.
 */
async function lireSalariesDePeriode(debut: string, fin: string, equipe: number | null): Promise<Salarie[]> {
  const { rows } = await db().query<Salarie>(
    `select c.id_collaborateur as id, c.prenom, c.nom, c.code_service as service, c.type_contrat as "typeContrat",
            nullif(e.fin, 'infinity'::date)::text as fin,
            exists (select 1 from public.adp_periodes_contrat s
                     where s.id_collaborateur = c.id_collaborateur and e.fin <> 'infinity'::date and s.date_debut = e.fin + 1) as suivi
       from public.collaborateurs c
      cross join lateral (
        select max(x.fin) as fin
          from (select p.date_debut as debut,
                       coalesce(p.date_fin, case when c.date_fin_contrat >= p.date_debut then c.date_fin_contrat end, 'infinity'::date) as fin
                  from public.adp_periodes_contrat p
                 where p.id_collaborateur = c.id_collaborateur
                union all
                select c.date_embauche, coalesce(c.date_fin_contrat, 'infinity'::date)
                 where not exists (select 1 from public.adp_periodes_contrat p where p.id_collaborateur = c.id_collaborateur)) x
         where x.debut <= $2::date and x.fin >= $1::date
      ) e
      where e.fin is not null and ${salarieConserve("c")}
        and ($3::int is null or c.id_manager = $3::int)
      order by c.nom, c.prenom, c.id_collaborateur`,
    [debut, fin, equipe],
  );
  // Freelances (indépendants) : hors salariat, donc hors variables de paie.
  return rows.filter((s) => !estFreelance({ typeContrat: s.typeContrat ?? "" }));
}

/** Demandes validées des salariés qui touchent la période ; le préavis est une présence, sans effet sur les variables. */
async function lireDemandesValidees(debut: string, fin: string, ids: number[]): Promise<DemandeEquipe[]> {
  const { rows } = await db().query<Omit<DemandeEquipe, "nbHeures"> & { nbHeures: string | null }>(
    `select d.id, d.id_collaborateur as "idCollaborateur", d.type_demande as type, d.statut,
            d.date_debut::text as "dateDebut", d.demi_journee_debut as "demiJourneeDebut",
            d.date_fin::text as "dateFin", d.demi_journee_fin as "demiJourneeFin", d.nb_heures as "nbHeures"
       from public.gta_demandes d
      where d.statut = 'VALIDEE' and d.type_demande <> 'PREAVIS'
        and d.date_debut <= $2::date and d.date_fin >= $1::date and d.id_collaborateur = any ($3::int[])`,
    [debut, fin, ids],
  );
  return rows.map((r) => ({ ...r, nbHeures: r.nbHeures === null ? null : Number(r.nbHeures) }));
}

/**
 * Récapitulatif du mois (« AAAA-MM »). `equipe` : les subordonnés directs de ce manager, qui doit être le compte connecté ;
 * null : toute l'entreprise, réservée au service RH et aux RH / Admin. Tout autre appel est renvoyé vers l'accueil.
 */
export async function lireRecapitulatifMensuel(mois: string, equipe: number | null): Promise<RecapitulatifMensuel> {
  const u = await exigerUtilisateur();
  if (equipe === null ? u.role !== "RH_ADMIN" && u.code_service !== "RH" : equipe !== u.id) redirect("/accueil");
  if (!estMois(mois)) throw new Error("Mois invalide.");
  const { debut, fin } = bornesMois(mois);
  return { mois, ...(await calculerVariables(debut, fin, equipe)) };
}

export type IndicateursAbsences = {
  /** Salariés sous contrat au moins un jour de la période, partis depuis compris, hors freelances. */
  salaries: number;
  /** Jours ouvrés d'absence validés, tous motifs, hors télétravail. */
  absences: number;
  maladie: number;
  teletravail: number;
  heuresSup: number;
  /** Écran du module ouvert à ce compte. */
  lien: string;
};

/**
 * Totaux du `du` au `au`, pour le tableau de bord de la Vue globale : même calcul que le récapitulatif. `equipe` : les subordonnés directs
 * de ce manager, qui doit être le compte connecté (il voit déjà leurs absences une à une) ; null : toute l'entreprise. Aucun filtre par
 * service, volontairement : dans un petit service, un total d'arrêts maladie désignerait une personne.
 */
export async function lireIndicateursAbsences({ du, au }: { du: string; au: string }, equipe: number | null): Promise<IndicateursAbsences> {
  const acces = await lireAcces();
  if (equipe === null) await verifierAccesIndicateursRh();
  else if (!acces.manager || equipe !== acces.utilisateur.id) throw new Error("Indicateurs limités à l'équipe directe du compte.");
  const { lignes } = await calculerVariables(du, au, equipe);
  const somme = (cle: "totalAbsences" | "maladie" | "teletravail" | "heuresSup") => lignes.reduce((n, l) => n + l[cle], 0);
  return {
    salaries: lignes.length,
    absences: somme("totalAbsences"),
    maladie: somme("maladie"),
    teletravail: somme("teletravail"),
    heuresSup: somme("heuresSup"),
    lien: acces.expert ? "/gta?onglet=expert" : acces.manager ? "/gta?onglet=manager" : "/gta",
  };
}

/** Variables de chaque salarié du `debut` au `fin` inclus. Sans contrôle des droits : l'appelant les vérifie d'abord. */
async function calculerVariables(debut: string, fin: string, equipe: number | null): Promise<Omit<RecapitulatifMensuel, "mois">> {
  const [salaries, regles, jours] = await Promise.all([lireSalariesDePeriode(debut, fin, equipe), lireReglesMajoration(), lireFermetures()]);
  const demandes = await lireDemandesValidees(debut, fin, salaries.map((s) => s.id));
  const { colonnes: majorations, plages, alerte } = lireTranches(regles);
  const fermetures = versFermetures(jours);

  const dernierJour = new Map(salaries.map((s) => [s.id, s.fin]));
  const lignes = new Map<number, LigneRecapitulatif>(
    salaries.map((s) => [
      s.id,
      {
        id: s.id,
        nom: nomPropre(s.nom),
        prenom: s.prenom,
        service: s.service,
        finContrat: s.fin !== null && s.fin <= fin && !s.suivi ? s.fin : null,
        cp: 0,
        rtt: 0,
        maladie: 0,
        anr: 0,
        autres: 0,
        totalAbsences: 0,
        teletravail: 0,
        heuresSup: 0,
        majorees: Object.fromEntries(majorations.map((m) => [m.cle, 0])),
      },
    ]),
  );
  // Heures sup par salarié et par semaine : les seuils de majoration sont hebdomadaires.
  const parSemaine = new Map<string, { ligne: LigneRecapitulatif; heures: number }>();
  for (const d of demandes) {
    const l = lignes.get(d.idCollaborateur)!;
    const depart = dernierJour.get(l.id) ?? null;
    // Demande validée avant l'enregistrement d'une sortie : rien ne compte après le dernier jour de contrat.
    if (depart !== null && d.dateDebut > depart) continue;
    if (d.type === "HEURES_SUP") {
      // Rattachées à la période de leur date de début.
      if (d.dateDebut < debut) continue;
      const heures = d.nbHeures ?? 0;
      l.heuresSup += heures;
      const cle = `${l.id}|${lundiDe(d.dateDebut)}`;
      parSemaine.set(cle, { ligne: l, heures: (parSemaine.get(cle)?.heures ?? 0) + heures });
      continue;
    }
    const periode = depart !== null && d.dateFin > depart ? { ...d, dateFin: depart, demiJourneeFin: "JOURNEE" as const } : d;
    l[COLONNE_DU_TYPE[d.type] ?? "autres"] += joursOuvresEntre(periode, debut, fin, fermetures);
  }
  for (const { ligne, heures } of parSemaine.values())
    for (const [cle, part] of Object.entries(ventiler(heures, plages))) ligne.majorees[cle] += part;
  for (const l of lignes.values()) l.totalAbsences = l.cp + l.rtt + l.maladie + l.anr + l.autres;
  return { lignes: [...lignes.values()], majorations, alerte };
}
