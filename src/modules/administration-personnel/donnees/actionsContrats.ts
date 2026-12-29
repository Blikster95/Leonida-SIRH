"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { exigerAccesContrats, lirePeriodes, lireSortieHorsContrat, salarieModifiable, synchroniserSalarie } from "./contrats";
import { COLONNES, insererPeriode, lieuAutorise, posteAutorise, validerPeriode, type Actuelle } from "./ecriturePeriode";
import { calculerFinEssai } from "./finEssai";
import { lireReferentiels } from "./referentiels";
import { codeAutorise } from "./reglesReferentiels";
import {
  CATEGORIES,
  MOTIFS_AVENANT,
  ajouterJours,
  erreurDateEffet,
  estDate,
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

/** Fins d'essai affichées pendant la saisie : même calcul qu'à l'enregistrement. Ne lit que le calendrier. */
export async function simulerFinEssai(v: Parameters<typeof calculerFinEssai>[0]) {
  await exigerAccesContrats();
  return calculerFinEssai(v);
}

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
    const r = await validerPeriode(client, idc, v, actuelle);
    if ("erreur" in r) return r;
    if (idPeriode === null) {
      const id = await insererPeriode(client, idc, r.valeurs);
      return id ? { selection: id } : { erreur: "Salarié introuvable." };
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
    // Annulation d'un avenant : la période qu'il avait close (la veille de sa date d'effet) retrouve sa date de fin d'origine, sans être « modifiée ».
    if (s.avenant_motif) {
      await client.query(
        `update public.adp_periodes_contrat set date_fin = $1::date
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

    // 1. La période actuelle se termine la veille de la date d'effet. `modifie_le` ne change pas : les clauses de son contrat restent les mêmes, et
    //    un contrat en cours de signature n'est pas à vérifier (`a_verifier`, contractuels.ts).
    await client.query("update public.adp_periodes_contrat set date_fin = $1::date where id = $2", [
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
