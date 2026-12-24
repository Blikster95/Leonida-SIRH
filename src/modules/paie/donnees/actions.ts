"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PoolClient } from "pg";
import { nomPropre } from "@/core/auth/identite";
import { journaliserAction } from "@/core/auth/session";
import { db, enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { versRecapitulatif } from "./bulletins";
import { calculerPeriode, lireParametresCalcul } from "./calculPeriode";
import { exigerRhAdmin } from "./droits";
import { lireVariablesGta } from "./gta";
import { tracerVariables, type Changement } from "./journal";
import { lireSalaries, lireVariables } from "./lecture";
import { COLONNES_MONTANTS, type Montants } from "./moteur";
import { alerterBulletinsDisponibles, type BulletinDisponible } from "./notifications";
import {
  ANNEES_PERIODE,
  BORNES_VARIABLES,
  cleMois,
  libelleMois,
  lireSaisie,
  TAUX_HEURES_SUP_DEFAUT,
  VARIABLES_VIDES,
  type EtatAction,
  type PeriodePaie,
  type Previsualisation,
  type SaisieVariables,
  type SalariePaie,
  type Variables,
} from "./types";

/*
 * Actions du module Paie, réservées aux RH / Admin (`exigerRhAdmin`, rôle relu en base). Tout ce qui vient du navigateur
 * est recontrôlé : salarié éligible sur le mois, bornes, heures sup fermées aux forfaits jours et aux stagiaires.
 */

const ok = (message: string): EtatAction => ({ ok: true, message, jeton: Date.now() });
const refus = (erreur: string, matricule?: number): EtatAction => ({ ok: false, erreur, matricule });
const nomDe = (s: SalariePaie) => `${s.prenom} ${nomPropre(s.nom)}`;
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/** Ouvre une période de paie (mois et année) au statut EN_COURS, puis l'affiche. */
export async function ouvrirPeriode(_p: EtatAction, f: FormData): Promise<EtatAction> {
  await exigerRhAdmin();
  const mois = idPositif(f.get("mois"));
  const annee = idPositif(f.get("annee"));
  if (!mois || mois > 12 || !annee || annee < ANNEES_PERIODE.min || annee > ANNEES_PERIODE.max) return refus("Choisissez un mois et une année valides.");
  const { rowCount } = await db().query("insert into public.paie_periodes (annee, mois) values ($1, $2) on conflict (annee, mois) do nothing", [annee, mois]);
  if (!rowCount) return refus(`La période de ${libelleMois({ annee, mois })} est déjà ouverte.`);
  revalidatePath("/paie");
  redirect(`/paie?periode=${cleMois({ annee, mois })}`);
}

/**
 * Exécute une modification des variables sur une période verrouillée le temps de la transaction : deux enregistrements
 * simultanés se suivent, et une période validée entre-temps est refusée.
 */
async function modifierPeriode(id: unknown, travail: (periode: PeriodePaie, client: PoolClient) => Promise<EtatAction>): Promise<EtatAction> {
  const idPeriode = idPositif(id);
  if (!idPeriode) return refus("Période introuvable : rechargez la page.");
  let r: EtatAction;
  try {
    r = await enTransaction(async (client) => {
      const { rows } = await client.query<PeriodePaie>("select id, annee, mois, statut from public.paie_periodes where id = $1 for update", [idPeriode]);
      if (!rows[0]) return refus("Période introuvable : rechargez la page.");
      if (rows[0].statut !== "EN_COURS") return refus("Cette période est validée : ses variables ne sont plus modifiables.");
      return travail(rows[0], client);
    });
  } catch (e) {
    console.error("Variables de paie non enregistrées :", e instanceof Error ? e.message : "erreur inconnue");
    return refus("Enregistrement impossible, rien n'a été modifié. Réessayez.");
  }
  if (r?.ok) revalidatePath("/paie");
  return r;
}

const identiques = (a: Variables, b: Variables) => (Object.keys(VARIABLES_VIDES) as (keyof Variables)[]).every((c) => a[c] === b[c]);

/** Écrit les lignes modifiées et leur trace. */
async function ecrire(client: PoolClient, periode: PeriodePaie, origine: "SAISIE" | "IMPORT_GTA", changements: Changement[]) {
  if (!changements.length) return;
  await client.query(
    `insert into public.paie_variables (id_periode, id_collaborateur, heures_sup_nb, heures_sup_taux, prime_ponctuelle_montant,
                                        prime_ponctuelle_libelle, jours_absence_non_remuneree, source_gta)
     select $1::integer, l.matricule, l."heuresSup", l."tauxHeuresSup", l.prime, nullif(l."libellePrime", ''), l.absences, l."sourceGta"
       from jsonb_to_recordset($2::jsonb) as l (matricule integer, "heuresSup" numeric, "tauxHeuresSup" numeric, prime numeric,
                                                "libellePrime" text, absences numeric, "sourceGta" boolean)
     on conflict (id_periode, id_collaborateur) do update
       set heures_sup_nb = excluded.heures_sup_nb, heures_sup_taux = excluded.heures_sup_taux,
           prime_ponctuelle_montant = excluded.prime_ponctuelle_montant, prime_ponctuelle_libelle = excluded.prime_ponctuelle_libelle,
           jours_absence_non_remuneree = excluded.jours_absence_non_remuneree, source_gta = excluded.source_gta, updated_at = now()`,
    [periode.id, JSON.stringify(changements.map((c) => ({ matricule: c.matricule, ...c.apres })))],
  );
  await tracerVariables(client, periode, origine, changements);
}

const CLES_TEXTE = ["heuresSup", "tauxHeuresSup", "prime", "libellePrime", "absences"] as const;
const estSaisie = (l: unknown): l is SaisieVariables =>
  typeof l === "object" && l !== null && idPositif((l as SaisieVariables).matricule) !== null && CLES_TEXTE.every((c) => typeof (l as SaisieVariables)[c] === "string");

/** Enregistre les lignes modifiées à l'écran : toutes, ou aucune si l'une d'elles est refusée. */
export async function enregistrerVariables(idPeriode: number, lignes: SaisieVariables[]): Promise<EtatAction> {
  await exigerRhAdmin();
  if (!Array.isArray(lignes) || !lignes.length || lignes.length > 1000 || !lignes.every(estSaisie)) return refus("Saisie invalide : rechargez la page.");
  if (new Set(lignes.map((l) => l.matricule)).size !== lignes.length) return refus("Saisie invalide : un salarié apparaît deux fois.");
  return modifierPeriode(idPeriode, async (periode, client) => {
    const salaries = new Map((await lireSalaries(periode, client)).map((s) => [s.matricule, s]));
    const enBase = await lireVariables(periode.id, client);
    const changements: Changement[] = [];
    for (const l of lignes) {
      const s = salaries.get(l.matricule);
      if (!s) return refus(`Le matricule ${l.matricule} n'est pas à payer sur ce mois : rechargez la page.`, l.matricule);
      const r = lireSaisie(l, s.blocageHeuresSup);
      if ("erreur" in r) return refus(`${nomDe(s)} : ${r.erreur}.`, l.matricule);
      const avant = enBase.get(l.matricule) ?? VARIABLES_VIDES;
      // Heures sup ou absences corrigées à la main : la ligne ne vient plus de la GTA. La prime, elle, n'en vient jamais.
      const intacte = (["heuresSup", "tauxHeuresSup", "absences"] as const).every((c) => avant[c] === r.valeurs[c]);
      const apres: Variables = { ...r.valeurs, sourceGta: avant.sourceGta && intacte };
      if (!identiques(avant, apres)) changements.push({ matricule: l.matricule, avant, apres });
    }
    await ecrire(client, periode, "SAISIE", changements);
    return ok(changements.length ? `${pluriel(changements.length, "ligne")} enregistrée${changements.length > 1 ? "s" : ""}.` : "Aucune modification à enregistrer.");
  });
}

/**
 * Reprend de la GTA (lecture seule) les heures sup et les absences non rémunérées validées du mois. Les primes ne changent
 * jamais. Une ligne saisie à la main est conservée si elle diffère de la GTA ; une ligne déjà importée est mise à jour, ou
 * remise à zéro si la demande a été annulée depuis.
 */
export async function importerDepuisGta(idPeriode: number): Promise<EtatAction> {
  await exigerRhAdmin();
  return modifierPeriode(idPeriode, async (periode, client) => {
    const salaries = await lireSalaries(periode, client);
    const enBase = await lireVariables(periode.id, client);
    const gta = await lireVariablesGta(periode, client);
    const changements: Changement[] = [];
    const conservees: string[] = [];
    let reprises = 0;
    for (const s of salaries) {
      const lu = gta.get(s.matricule);
      const heuresSup = s.blocageHeuresSup ? 0 : (lu?.heuresSup ?? 0);
      const absences = lu?.absences ?? 0;
      const avant = enBase.get(s.matricule) ?? VARIABLES_VIDES;
      const trouve = heuresSup > 0 || absences > 0;
      if (!trouve && !avant.sourceGta) continue;
      if (heuresSup > BORNES_VARIABLES.heuresSup.max)
        return refus(`${nomDe(s)} : plus de ${BORNES_VARIABLES.heuresSup.max} heures sup validées dans la GTA sur ce mois. Vérifiez ses demandes.`, s.matricule);
      const apres: Variables = {
        ...avant,
        heuresSup,
        tauxHeuresSup: heuresSup > 0 ? lu!.tauxHeuresSup : TAUX_HEURES_SUP_DEFAUT,
        absences,
        sourceGta: trouve,
      };
      const aLaMain = !avant.sourceGta && (avant.heuresSup > 0 || avant.absences > 0);
      if (aLaMain && !identiques({ ...avant, sourceGta: true }, apres)) {
        conservees.push(nomDe(s));
        continue;
      }
      if (trouve) reprises++;
      if (!identiques(avant, apres)) changements.push({ matricule: s.matricule, avant, apres });
    }
    await ecrire(client, periode, "IMPORT_GTA", changements);
    const garde = conservees.length ? ` Saisie manuelle conservée, différente de la GTA : ${conservees.join(", ")}.` : "";
    if (!reprises && !changements.length) return ok(`Aucune heure sup ni absence non rémunérée validée à reprendre pour ${libelleMois(periode)}.${garde}`);
    const etat = changements.length ? `${pluriel(changements.length, "ligne")} mise${changements.length > 1 ? "s" : ""} à jour` : "tableau déjà à jour";
    return ok(`Import GTA : ${pluriel(reprises, "salarié")} avec des variables, ${etat}.${garde}`);
  });
}

/** Calcule les bulletins d'une période en cours sans rien écrire ni verrouiller. */
export async function previsualiserPeriode(idPeriode: number): Promise<Previsualisation> {
  await exigerRhAdmin();
  const id = idPositif(idPeriode);
  try {
    const { rows } = await db().query<PeriodePaie>("select id, annee, mois, statut from public.paie_periodes where id = $1", [id]);
    if (!rows[0]) return { ok: false, erreur: "Période introuvable : rechargez la page." };
    if (rows[0].statut !== "EN_COURS") return { ok: false, erreur: "Cette période est déjà validée : rechargez la page." };
    const { bulletins, sansSalaire } = await calculerPeriode(rows[0], await lireParametresCalcul(db()), db());
    return { ok: true, lignes: bulletins.map((b) => versRecapitulatif(b.salarie, b)), sansSalaire: sansSalaire.map(nomDe) };
  } catch (e) {
    console.error("Prévisualisation de la paie impossible :", e instanceof Error ? e.message : "erreur inconnue");
    return { ok: false, erreur: "Calcul impossible. Réessayez." };
  }
}

const CLES_MONTANTS = Object.keys(COLONNES_MONTANTS) as (keyof Montants)[];
const COLONNES = CLES_MONTANTS.map((c) => COLONNES_MONTANTS[c]);

/**
 * Valide définitivement une période : réglages figés, bulletins enregistrés et trace, dans une seule transaction (tout ou
 * rien). Les bulletins sont recalculés ici : aucun montant ne vient du navigateur. Après le commit, chaque salarié
 * présent est prévenu que son bulletin est disponible.
 */
export async function validerPeriode(idPeriode: number): Promise<EtatAction> {
  const u = await exigerRhAdmin();
  const valides: { periode: PeriodePaie; bulletins: BulletinDisponible[] }[] = [];
  const r = await modifierPeriode(idPeriode, async (periode, client) => {
    const parametres = await lireParametresCalcul(client, true);
    const { bulletins, sansSalaire } = await calculerPeriode(periode, parametres, client);
    if (sansSalaire.length) return refus(`Salaire manquant dans le contrat, période non validée : ${sansSalaire.map(nomDe).join(", ")}.`);
    if (!bulletins.length) return refus("Aucun salarié à payer sur ce mois : période non validée.");

    const { rows: enregistres } = await client.query<BulletinDisponible>(
      `insert into public.paie_bulletins (id_periode, id_collaborateur, ${COLONNES.join(", ")}, detail_json)
       select $1::integer, l.id_collaborateur, ${COLONNES.map((c) => `l.${c}`).join(", ")}, l.detail_json
         from jsonb_to_recordset($2::jsonb) as l (id_collaborateur integer, ${COLONNES.map((c) => `${c} numeric`).join(", ")}, detail_json jsonb)
       on conflict (id_periode, id_collaborateur) do update
         set ${[...COLONNES, "detail_json"].map((c) => `${c} = excluded.${c}`).join(", ")}, created_at = now()
       returning id, id_collaborateur as matricule`,
      [
        periode.id,
        JSON.stringify(
          bulletins.map((b) => ({
            id_collaborateur: b.salarie.matricule,
            ...Object.fromEntries(CLES_MONTANTS.map((c) => [COLONNES_MONTANTS[c], b.montants[c]])),
            detail_json: b.detail,
          })),
        ),
      ],
    );
    await client.query(
      `update public.paie_periodes set statut = 'VALIDEE', date_validation = now(), id_valideur = $2, parametres_snapshot_json = $3::jsonb
        where id = $1`,
      [periode.id, u.id, JSON.stringify(parametres)],
    );
    const total = (c: keyof Montants) => bulletins.reduce((t, b) => t + Math.round(b.montants[c] * 100), 0) / 100;
    await journaliserAction(
      {
        action: "PAYROLL_PERIOD_VALIDATED",
        ressource: { type: "paie_periodes", id: cleMois(periode) },
        metadata: { bulletins: bulletins.length, totalBrut: total("brutTotal"), totalNet: total("netAPayer"), totalCoutEmployeur: total("coutEmployeur") },
      },
      client,
    );
    valides.push({ periode, bulletins: enregistres });
    return ok(`Paie de ${libelleMois(periode)} validée : ${pluriel(bulletins.length, "bulletin")} enregistré${bulletins.length > 1 ? "s" : ""}.`);
  });
  if (!r?.ok || !valides[0]) return r;
  const { envoyees, echecs } = await alerterBulletinsDisponibles(valides[0].periode, valides[0].bulletins);
  const prevenus = envoyees ? ` ${pluriel(envoyees, "salarié")} prévenu${envoyees > 1 ? "s" : ""}.` : "";
  const manques = echecs ? ` ${pluriel(echecs, "alerte")} non envoyée${echecs > 1 ? "s" : ""} : les bulletins restent consultables dans « Mes bulletins ».` : "";
  return { ...r, message: `${r.message}${prevenus}${manques}` };
}
