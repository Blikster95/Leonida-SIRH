"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { exigerAccesContrats, lirePeriodes, lireSortieHorsContrat, salarieModifiable, synchroniserSalarie } from "./contrats";
import { lireReferentiels, referentielsMigres } from "./referentiels";
import { codeAutorise } from "./reglesReferentiels";
import {
  CATEGORIES,
  MOTIFS_AVENANT,
  STATUTS,
  TYPES_CONTRAT,
  ajouterJours,
  erreurDateEffet,
  estDate,
  finEssaiPrevue,
  lireSalaire,
  type Avenant,
  type ResultatContrat,
  type ValeursPeriode,
} from "./reglesContrat";
import { aujourdhuiParis } from "@/core/outils";

const entier = (v: unknown) => (Number.isSafeInteger(v) && (v as number) > 0 ? (v as number) : null);

/** Exécute une modification dans une transaction, synchronise le dossier du salarié et renvoie les périodes à jour. */
async function transaction(
  idCollaborateur: number,
  /** `sortieSaisie` : la date de fin du formulaire fait foi, même vide (sortie corrigée ou annulée). */
  travail: (client: PoolClient) => Promise<{ erreur: string } | { selection: number | null; sortieSaisie?: boolean }>,
): Promise<ResultatContrat> {
  const client = await db().connect();
  try {
    await client.query("begin");
    const sortieHorsContrat = await lireSortieHorsContrat(client, idCollaborateur);
    const r = (await salarieModifiable(client, idCollaborateur)) ? await travail(client) : { erreur: "Salarié introuvable." };
    if ("erreur" in r) {
      await client.query("rollback");
      return { ok: false, erreur: r.erreur };
    }
    await synchroniserSalarie(client, idCollaborateur, r.sortieSaisie ? null : sortieHorsContrat);
    // Sortie de plus de 3 ans : le dossier disparaîtrait aussitôt, puis serait purgé (RGPD). Une année mal saisie suffirait.
    if (!(await salarieModifiable(client, idCollaborateur))) {
      await client.query("rollback");
      return {
        ok: false,
        erreur: "Le dernier contrat serait terminé depuis plus de 3 ans et le dossier supprimé (durée de conservation). Vérifiez la date de fin, ou enregistrez d'abord la période la plus récente.",
      };
    }
    const periodes = await lirePeriodes(idCollaborateur, client);
    await client.query("commit");
    revalidatePath("/administration", "layout");
    return { ok: true, periodes, selection: r.selection };
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

type Ligne = (string | number | boolean | null)[];

/** Valeurs enregistrées de la période modifiée : un élément désactivé dans le Paramétrage y reste accepté. */
type Actuelle = { code_service: string; intitule_poste: string; lieu_travail: string | null } | null;

/** Poste du référentiel (actif depuis la migration 0035), ou inchangé par rapport à la période. */
async function posteAutorise(client: PoolClient, service: string, poste: string, actuelle: Actuelle = null) {
  if (actuelle && actuelle.code_service === service && actuelle.intitule_poste === poste) return true;
  const { rowCount } = await client.query(
    `select 1 from public.adp_postes where code_service = $1 and intitule = $2 ${(await referentielsMigres()) ? "and actif" : ""}`,
    [service, poste],
  );
  return Boolean(rowCount);
}

/** Lieu de travail : vide, site actif du Paramétrage, ou inchangé (texte libre avant la migration 0035). */
async function lieuAutorise(client: PoolClient, lieu: string, actuelle: Actuelle = null) {
  if (lieu === "" || lieu === actuelle?.lieu_travail || !(await referentielsMigres())) return true;
  const { rowCount } = await client.query("select 1 from public.param_adp_sites where libelle = $1 and actif", [lieu]);
  return Boolean(rowCount);
}

/** Contrôle complet des valeurs saisies ; renvoie les colonnes à écrire ou un message d'erreur. */
async function valider(client: PoolClient, idc: number, v: ValeursPeriode, actuelle: Actuelle = null): Promise<{ erreur: string } | { valeurs: Ligne }> {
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
      finEssaiPrevue({ ...v, essai_conserve: conserve }),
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

const COLONNES = `type_contrat, date_debut, date_fin, code_service, intitule_poste, categorie, statut_cadre, cycle_travail,
                  etp, salaire_brut, essai_fin_prevue, essai_conserve, essai_fin_manuelle, essai_renouvelable, anciennete_manuelle, lieu_travail,
                  manager_id, rh_referent_id, rrh_referent_id`;

/**
 * « Enregistrer » : écrase la période affichée (sans en créer de nouvelle) ; une période nouvelle (id null),
 * créée par « Nouvelle période » ou « Coller », est insérée.
 */
export async function enregistrerPeriode(idCollaborateur: number, idPeriode: number | null, v: ValeursPeriode): Promise<ResultatContrat> {
  await exigerAccesContrats();
  const idc = entier(idCollaborateur);
  if (!idc) return { ok: false, erreur: "Salarié introuvable." };
  return transaction(idc, async (client) => {
    const actuelle =
      idPeriode === null
        ? null
        : ((
            await client.query<NonNullable<Actuelle>>(
              "select code_service, intitule_poste, lieu_travail from public.adp_periodes_contrat where id = $1 and id_collaborateur = $2",
              [entier(idPeriode), idc],
            )
          ).rows[0] ?? null);
    const r = await valider(client, idc, v, actuelle);
    if ("erreur" in r) return r;
    if (idPeriode === null) {
      const { rows } = await client.query<{ id: number }>(
        `insert into public.adp_periodes_contrat (id_collaborateur, ${COLONNES})
         select $1::int, $2::text, $3::date, $4::date, $5::text, $6::text, $7::text, $8::text, $9::text, $10::numeric, $11::numeric, $12::date, $13::boolean, $14::date, $15::boolean, $16::date, $17::text,
                $18::int, $19::int, $20::int
          where exists (select 1 from public.collaborateurs where id_collaborateur = $1::int)
         returning id::int`,
        [idc, ...r.valeurs],
      );
      return rows[0] ? { selection: rows[0].id } : { erreur: "Salarié introuvable." };
    }
    // Dernière période : le formulaire montrait la sortie connue, sa valeur la remplace donc.
    const { rows: dernieres } = await client.query<{ id: number }>(
      "select id::int from public.adp_periodes_contrat where id_collaborateur = $1 order by date_debut desc, id desc limit 1",
      [idc],
    );
    const { rowCount } = await client.query(
      `update public.adp_periodes_contrat
          set (${COLONNES}) = ($3::text, $4::date, $5::date, $6::text, $7::text, $8::text, $9::text, $10::text, $11::numeric, $12::numeric, $13::date, $14::boolean, $15::date, $16::boolean, $17::date, $18::text,
                               $19::int, $20::int, $21::int),
              modifie_le = now()
        where id = $1 and id_collaborateur = $2`,
      [entier(idPeriode), idc, ...r.valeurs],
    );
    return rowCount ? { selection: idPeriode, sortieSaisie: dernieres[0]?.id === idPeriode } : { erreur: "Cette période n'existe plus : rechargez la page." };
  });
}

/** Suppression d'une période (confirmée dans l'interface). */
export async function supprimerPeriode(idCollaborateur: number, idPeriode: number): Promise<ResultatContrat> {
  await exigerAccesContrats();
  const idc = entier(idCollaborateur);
  if (!idc) return { ok: false, erreur: "Salarié introuvable." };
  return transaction(idc, async (client) => {
    const { rows: supprimees } = await client.query<{ date_debut: string; date_fin: string | null; avenant_motif: string | null }>(
      "delete from public.adp_periodes_contrat where id = $1 and id_collaborateur = $2 returning date_debut::text, date_fin::text, avenant_motif",
      [entier(idPeriode), idc],
    );
    const s = supprimees[0];
    if (!s) return { erreur: "Cette période n'existe plus." };
    // Annulation d'un avenant : la période qu'il avait close (la veille de sa date d'effet) retrouve sa date de fin d'origine.
    if (s.avenant_motif) {
      await client.query(
        `update public.adp_periodes_contrat set date_fin = $1::date, modifie_le = now()
          where id_collaborateur = $2 and date_fin = $3::date`,
        [s.date_fin, idc, ajouterJours(s.date_debut, -1)],
      );
    }
    const { rows } = await client.query<{ id: number }>(
      "select id::int from public.adp_periodes_contrat where id_collaborateur = $1 order by date_debut desc, id desc limit 1",
      [idc],
    );
    return { selection: rows[0]?.id ?? null };
  });
}

/**
 * Copie une période enregistrée en nouvelle période. `remplacements` : expression SQL par colonne modifiée
 * ($1, $2… désignent `params`) ; les autres colonnes sont recopiées telles quelles.
 */
async function dupliquer(
  client: PoolClient,
  idc: number,
  idPeriode: number,
  remplacements: Record<string, string>,
  params: (string | null)[],
) {
  const colonnes = COLONNES.split(",").map((c) => c.trim());
  const n = params.length;
  const { rows } = await client.query<{ id: number }>(
    `insert into public.adp_periodes_contrat (id_collaborateur, ${colonnes.join(", ")})
     select id_collaborateur, ${colonnes.map((c) => remplacements[c] ?? c).join(", ")}
       from public.adp_periodes_contrat where id = $${n + 1} and id_collaborateur = $${n + 2}
     returning id::int`,
    [...params, idPeriode, idc],
  );
  return rows[0]?.id ?? null;
}

/**
 * CDD « Renouvelable » : crée une nouvelle période, copie de la période CDD, commençant le lendemain de sa fin
 * et se terminant à la nouvelle date de fin saisie (fin de période d'essai initiale conservée).
 */
export async function renouvelerCdd(idCollaborateur: number, idPeriode: number, nouvelleFin: string): Promise<ResultatContrat> {
  await exigerAccesContrats();
  const idc = entier(idCollaborateur);
  const idp = entier(idPeriode);
  if (!idc || !idp) return { ok: false, erreur: "Période introuvable." };
  if (!estDate(nouvelleFin)) return { ok: false, erreur: "Saisissez la nouvelle date de fin." };
  return transaction(idc, async (client) => {
    const { rows } = await client.query<{ type_contrat: string; date_debut: string; date_fin: string | null }>(
      "select type_contrat, date_debut::text, date_fin::text from public.adp_periodes_contrat where id = $1 and id_collaborateur = $2",
      [idp, idc],
    );
    const p = rows[0];
    if (!p) return { erreur: "Cette période n'existe plus." };
    if (p.type_contrat !== "CDD") return { erreur: "Seul un CDD peut être renouvelé." };
    const debut = p.date_fin ? ajouterJours(p.date_fin, 1) : p.date_debut;
    if (nouvelleFin < debut) return { erreur: `La nouvelle date de fin doit être postérieure au ${debut.split("-").reverse().join("/")}.` };
    // Pas de nouvelle période d'essai pour un renouvellement : la fin d'essai initiale est conservée telle quelle.
    const id = await dupliquer(
      client,
      idc,
      idp,
      { date_debut: "$1::date", date_fin: "$2::date", essai_conserve: "(essai_fin_prevue is not null)" },
      [debut, nouvelleFin],
    );
    return id ? { selection: id } : { erreur: "Le renouvellement a échoué." };
  });
}

/**
 * « Embauche CDI » (Stage, Alternance ou CDD) : nouvelle période en CDI, sans date de fin, commençant le lendemain
 * de la fin du contrat (ou aujourd'hui), qui conserve la fin de période d'essai de l'embauche initiale sans recalcul.
 */
export async function embaucherCdi(idCollaborateur: number, idPeriode: number): Promise<ResultatContrat> {
  await exigerAccesContrats();
  const idc = entier(idCollaborateur);
  const idp = entier(idPeriode);
  if (!idc || !idp) return { ok: false, erreur: "Période introuvable." };
  return transaction(idc, async (client) => {
    const { rows } = await client.query<{ type_contrat: string; date_debut: string; date_fin: string | null; essai: string | null }>(
      `select type_contrat, date_debut::text, date_fin::text, essai_fin_prevue::text as essai
         from public.adp_periodes_contrat where id = $1 and id_collaborateur = $2`,
      [idp, idc],
    );
    const p = rows[0];
    if (!p) return { erreur: "Cette période n'existe plus." };
    if (p.type_contrat === "CDI") return { erreur: "Ce contrat est déjà un CDI." };
    const debut = p.date_fin ? ajouterJours(p.date_fin, 1) : aujourdhuiParis() > p.date_debut ? aujourdhuiParis() : p.date_debut;
    const id = await dupliquer(
      client,
      idc,
      idp,
      {
        type_contrat: "'CDI'",
        date_debut: "$1::date",
        date_fin: "null",
        essai_fin_prevue: "$2::date",
        essai_conserve: "($2::date is not null)",
      },
      [debut, p.essai],
    );
    return id ? { selection: id } : { erreur: "Le passage en CDI a échoué." };
  });
}

/**
 * « Effectuer un avenant » sur la période actuelle (la plus récente) : elle se termine la veille de la date d'effet,
 * et une nouvelle période, copie de celle-ci avec la modification de l'avenant, commence à la date d'effet
 * (même date de fin pour un CDD, sans date de fin pour un CDI ; période d'essai reprise sans recalcul).
 */
export async function effectuerAvenant(idCollaborateur: number, avenant: Avenant): Promise<ResultatContrat> {
  await exigerAccesContrats();
  const idc = entier(idCollaborateur);
  if (!idc) return { ok: false, erreur: "Salarié introuvable." };
  if (!avenant || !(avenant.motif in MOTIFS_AVENANT)) return { ok: false, erreur: "Choisissez le motif de l'avenant." };
  const valeur = String(avenant.valeur ?? "").trim();
  return transaction(idc, async (client) => {
    const { rows } = await client.query<{
      id: number;
      date_debut: string;
      date_fin: string | null;
      code_service: string;
      intitule_poste: string;
      categorie: string;
      cycle_travail: string;
      salaire_brut: number | null;
      lieu_travail: string | null;
    }>(
      `select id::int, date_debut::text, date_fin::text, code_service, intitule_poste, categorie, cycle_travail,
              salaire_brut::float8, lieu_travail
         from public.adp_periodes_contrat where id_collaborateur = $1
        order by date_debut desc, id desc limit 1 for update`,
      [idc],
    );
    const p = rows[0];
    if (!p) return { erreur: "Aucune période contractuelle : créez d'abord une période." };
    const erreurDate = erreurDateEffet(avenant.date_effet, p);
    if (erreurDate) return { erreur: erreurDate };

    const poste = (service: string) => posteAutorise(client, service, valeur);
    const identique = { erreur: "La nouvelle valeur est identique à la valeur actuelle." };
    let remplacements: Record<string, string>;
    let params: (string | null)[];
    switch (avenant.motif) {
      case "CYCLE": {
        const { rowCount } = await client.query("select 1 from public.gta_cycles_travail where code = $1", [valeur]);
        if (!rowCount) return { erreur: "Cycle de travail inconnu de la GTA." };
        if (valeur === p.cycle_travail) return identique;
        remplacements = { cycle_travail: "$2::text" };
        params = [valeur];
        break;
      }
      case "REMUNERATION": {
        const salaire = lireSalaire(valeur);
        if (salaire === null) return { erreur: "Saisissez une rémunération brute valide." };
        if (salaire === p.salaire_brut) return identique;
        remplacements = { salaire_brut: "$2::numeric" };
        params = [String(salaire)];
        break;
      }
      case "CATEGORIE": {
        if (!(valeur in CATEGORIES)) return { erreur: "Catégorie professionnelle invalide." };
        if (valeur === p.categorie) return identique;
        // Statut mis en cohérence : Cadre pour la catégorie Cadre, Non-cadre sinon.
        remplacements = { categorie: "$2::text", statut_cadre: "$3::text" };
        params = [valeur, valeur === "CADRE" ? "CADRE" : "NON_CADRE"];
        break;
      }
      case "POSTE": {
        if (!(await poste(p.code_service))) return { erreur: "Choisissez un poste du service actuel." };
        if (valeur === p.intitule_poste) return identique;
        remplacements = { intitule_poste: "$2::text" };
        params = [valeur];
        break;
      }
      case "SERVICE": {
        const service = String(avenant.code_service ?? "");
        if (!codeAutorise((await lireReferentiels()).services, service)) return { erreur: "Choisissez le nouveau service (actif)." };
        if (service === p.code_service) return { erreur: "Choisissez un service différent du service actuel." };
        if (!(await poste(service))) return { erreur: "Choisissez un poste rattaché au nouveau service." };
        remplacements = { code_service: "$2::text", intitule_poste: "$3::text" };
        params = [service, valeur];
        break;
      }
      case "LIEU": {
        if (valeur.length < 1 || valeur.length > 120) return { erreur: "Saisissez le nouveau lieu de travail (120 caractères au plus)." };
        if (!(await lieuAutorise(client, valeur))) return { erreur: "Choisissez un site actif (Paramétrage > Sites)." };
        if (valeur === p.lieu_travail) return identique;
        remplacements = { lieu_travail: "$2::text" };
        params = [valeur];
        break;
      }
      default:
        return { erreur: "Motif d'avenant inconnu." };
    }

    // 1. La période actuelle se termine la veille de la date d'effet.
    await client.query("update public.adp_periodes_contrat set date_fin = $1::date, modifie_le = now() where id = $2", [
      ajouterJours(avenant.date_effet, -1),
      p.id,
    ]);
    // 2. Nouvelle période à la date d'effet : même date de fin initiale (CDD) ou aucune (CDI), essai non recalculé.
    const id = await dupliquer(
      client,
      idc,
      p.id,
      { ...remplacements, date_debut: "$1::date", date_fin: "$" + (params.length + 2) + "::date", essai_conserve: "(essai_fin_prevue is not null)" },
      [avenant.date_effet, ...params, p.date_fin],
    );
    if (!id) return { erreur: "L'avenant n'a pas pu être enregistré." };
    await client.query("update public.adp_periodes_contrat set avenant_motif = $1 where id = $2", [avenant.motif, id]);
    return { selection: id };
  });
}
