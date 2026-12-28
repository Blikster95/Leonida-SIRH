import "server-only";
import type { PoolClient } from "pg";
import { lireReport } from "./finEssai";
import { lireReferentiels, referentielsMigres } from "./referentiels";
import { codeAutorise } from "./reglesReferentiels";
import { CATEGORIES, STATUTS, TYPES_CONTRAT, estDate, finEssaiPrevue, type ValeursPeriode } from "./reglesContrat";

/*
 * Contrôle et écriture d'une période de contrat, communs à l'écran Contrats et à l'embauche d'un salarié. Hors du fichier d'actions :
 * tout export d'un fichier « use server » serait appelable depuis le navigateur.
 */

type Ligne = (string | number | boolean | null)[];

/** Valeurs enregistrées de la période modifiée : un élément désactivé dans le Paramétrage y reste accepté. */
export type Actuelle = { code_service: string; intitule_poste: string; lieu_travail: string | null } | null;

/** Poste du référentiel (actif depuis la migration 0035), ou inchangé par rapport à la période. */
export async function posteAutorise(client: PoolClient, service: string, poste: string, actuelle: Actuelle = null) {
  if (actuelle && actuelle.code_service === service && actuelle.intitule_poste === poste) return true;
  const { rowCount } = await client.query(
    `select 1 from public.adp_postes where code_service = $1 and intitule = $2 ${(await referentielsMigres()) ? "and actif" : ""}`,
    [service, poste],
  );
  return Boolean(rowCount);
}

/** Lieu de travail : vide, site actif du Paramétrage, ou inchangé (texte libre avant la migration 0035). */
export async function lieuAutorise(client: PoolClient, lieu: string, actuelle: Actuelle = null) {
  if (lieu === "" || lieu === actuelle?.lieu_travail || !(await referentielsMigres())) return true;
  const { rowCount } = await client.query("select 1 from public.param_adp_sites where libelle = $1 and actif", [lieu]);
  return Boolean(rowCount);
}

/** Contrôle complet des valeurs saisies ; renvoie les colonnes à écrire ou un message d'erreur. */
export async function validerPeriode(client: PoolClient, idc: number, v: ValeursPeriode, actuelle: Actuelle = null): Promise<{ erreur: string } | { valeurs: Ligne }> {
  if (!v || typeof v !== "object") return { erreur: "Formulaire invalide." };
  if (!TYPES_CONTRAT.includes(v.type_contrat)) return { erreur: "Type de contrat invalide." };
  if (!estDate(v.date_debut)) return { erreur: "La date de début de contrat est obligatoire." };
  // Pour un CDI : date de sortie du salarié sur la dernière période, ou clôture par un avenant sur une période antérieure.
  const fin = !v.date_fin ? null : v.date_fin;
  if (fin !== null && !estDate(fin)) return { erreur: v.type_contrat === "CDI" ? "Date de sortie invalide." : "Date de fin de contrat invalide." };
  if (fin !== null && fin < v.date_debut) return { erreur: `La date de ${v.type_contrat === "CDI" ? "sortie" : "fin"} ne peut pas précéder la date de début.` };
  const { services } = await lireReferentiels();
  if (!codeAutorise(services, String(v.code_service ?? ""), actuelle?.code_service)) return { erreur: "Choisissez un service actif." };
  if (!(await posteAutorise(client, v.code_service, String(v.intitule_poste ?? ""), actuelle))) {
    return { erreur: "Choisissez un intitulé de poste actif du service sélectionné." };
  }
  if (!(v.categorie in CATEGORIES)) return { erreur: "Catégorie professionnelle invalide." };
  if (!(v.statut_cadre in STATUTS)) return { erreur: "Statut cadre / non-cadre invalide." };
  const cycle = await client.query("select 1 from public.gta_cycles_travail where code = $1", [String(v.cycle_travail ?? "")]);
  if (!cycle.rowCount) return { erreur: "Cycle de travail inconnu de la GTA." };

  const etpTexte = String(v.etp ?? "").trim().replace(",", ".");
  const etp = etpTexte === "" ? null : Number(etpTexte);
  if (etp !== null && !(Number.isFinite(etp) && etp > 0 && etp <= 1 && Math.round(etp * 100) === etp * 100)) {
    return { erreur: "L'ETP doit être compris entre 0,01 et 1,00 (deux décimales au plus)." };
  }
  const salaireTexte = String(v.salaire_brut ?? "").trim().replace(/\s/g, "").replace(",", ".");
  const salaire = salaireTexte === "" ? null : Number(salaireTexte);
  if (salaire !== null && !(Number.isFinite(salaire) && salaire >= 0 && salaire < 1e8)) return { erreur: "Salaire brut invalide." };

  const essaiManuelle = v.essai_manuel ? v.essai_fin_manuelle : "";
  if (v.essai_manuel && !estDate(essaiManuelle)) return { erreur: "Saisissez la date de fin de période d'essai manuelle." };
  if (v.anciennete_manuelle && !estDate(v.anciennete_manuelle)) return { erreur: "Date d'ancienneté manuelle invalide." };
  const conserve = Boolean(v.essai_conserve) && estDate(v.essai_fin_prevue);
  const lieu = String(v.lieu_travail ?? "").trim();
  if (lieu.length > 120) return { erreur: "Le lieu de travail ne peut pas dépasser 120 caractères." };
  if (!(await lieuAutorise(client, lieu, actuelle))) return { erreur: "Choisissez un site actif (Paramétrage > Sites)." };

  // Rattachements : « » = aucun ; sinon un salarié existant, jamais le salarié lui-même.
  const rattachement = async (brut: unknown, libelle: string, serviceRh: boolean): Promise<{ erreur: string } | { id: number | null }> => {
    const texte = String(brut ?? "").trim();
    if (texte === "") return { id: null };
    const id = /^[1-9]\d{0,8}$/.test(texte) ? Number(texte) : null;
    if (id === null) return { erreur: `${libelle} invalide.` };
    if (id === idc) return { erreur: `Le salarié ne peut pas être son propre ${libelle.toLowerCase()}.` };
    const { rowCount } = await client.query(
      `select 1 from public.collaborateurs where id_collaborateur = $1 ${serviceRh ? "and code_service = 'RH'" : ""}`,
      [id],
    );
    return rowCount ? { id } : { erreur: `${libelle} introuvable${serviceRh ? " dans le service RH" : ""}.` };
  };
  const manager = await rattachement(v.manager_id, "Manager", false);
  if ("erreur" in manager) return manager;
  const rh = await rattachement(v.rh_referent_id, "RH référent", true);
  if ("erreur" in rh) return rh;
  const rrh = await rattachement(v.rrh_referent_id, "RRH référent", true);
  if ("erreur" in rrh) return rrh;

  return {
    valeurs: [
      v.type_contrat,
      v.date_debut,
      fin,
      v.code_service,
      v.intitule_poste,
      v.categorie,
      v.statut_cadre,
      v.cycle_travail,
      etp,
      salaire === null ? null : Math.round(salaire * 100) / 100,
      // Recalculée côté serveur, sauf date conservée d'une embauche initiale.
      finEssaiPrevue({ ...v, essai_conserve: conserve }, await lireReport(client)),
      conserve,
      essaiManuelle || null,
      Boolean(v.essai_renouvelable),
      v.anciennete_manuelle || null,
      lieu || null,
      manager.id,
      rh.id,
      rrh.id,
    ],
  };
}

export const COLONNES = `type_contrat, date_debut, date_fin, code_service, intitule_poste, categorie, statut_cadre, cycle_travail,
                  etp, salaire_brut, essai_fin_prevue, essai_conserve, essai_fin_manuelle, essai_renouvelable, anciennete_manuelle, lieu_travail,
                  manager_id, rh_referent_id, rrh_referent_id`;

/** Insère une période déjà contrôlée par `validerPeriode` ; null si le salarié n'existe pas. */
export async function insererPeriode(client: PoolClient, idc: number, valeurs: Ligne): Promise<number | null> {
  const { rows } = await client.query<{ id: number }>(
    `insert into public.adp_periodes_contrat (id_collaborateur, ${COLONNES})
     select $1::int, $2::text, $3::date, $4::date, $5::text, $6::text, $7::text, $8::text, $9::text, $10::numeric, $11::numeric, $12::date, $13::boolean, $14::date, $15::boolean, $16::date, $17::text,
            $18::int, $19::int, $20::int
      where exists (select 1 from public.collaborateurs where id_collaborateur = $1::int)
     returning id::int`,
    [idc, ...valeurs],
  );
  return rows[0]?.id ?? null;
}
