"use server";

import { revalidatePath } from "next/cache";
import { creerAlerte } from "@/core/alertes";
import { nomPropre } from "@/core/auth/identite";
import { PRESENT } from "@/core/auth/session";
import { db, enTransaction } from "@/core/db";
import { aujourdhuiParis, idPositif } from "@/core/outils";
import { exigerCampagnes } from "./droits";
import { ACTIF } from "./lecture";
import { COMMENTAIRE_MAX, dateValide, formaterDate, NIVEAUX, NOM_CAMPAGNE, pluriel, POPULATIONS, TYPES_CAMPAGNE, type EtatAction } from "./types";

/*
 * Actions des campagnes et de la matrice 9-box, réservées à RH_ADMIN : `exigerCampagnes()` relit le rôle en base et renvoie tout autre
 * profil vers `/entretiens` avant la moindre lecture des données reçues.
 */

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim().replace(/\s+/g, " ");
const ok = (message: string): EtatAction => ({ ok: true, message, jeton: Date.now() });
const refus = (erreur: string): EtatAction => ({ ok: false, erreur });

/**
 * Crée une campagne ouverte et, dans la même transaction, un dossier BROUILLON par salarié actif de la population
 * cible, avec son manager actuel comme évaluateur.
 */
export async function creerCampagne(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerCampagnes();
  const nom = texte(f, "nom");
  const type = texte(f, "type");
  const debut = texte(f, "debut");
  const cloture = texte(f, "cloture");
  const population = texte(f, "population");
  const valeur = population === "TOUS" ? null : texte(f, "valeur");

  if (nom.length < NOM_CAMPAGNE.min || nom.length > NOM_CAMPAGNE.max)
    return refus(`Le nom de la campagne compte ${NOM_CAMPAGNE.min} à ${NOM_CAMPAGNE.max} caractères.`);
  if (!Object.hasOwn(TYPES_CAMPAGNE, type)) return refus("Choisissez le type de campagne.");
  if (!dateValide(debut) || !dateValide(cloture)) return refus("Indiquez des dates de début et de clôture valides.");
  if (cloture < debut) return refus("La date de clôture doit suivre la date de début.");
  if (cloture < aujourdhuiParis()) return refus("La date de clôture est déjà passée.");
  if (!Object.hasOwn(POPULATIONS, population) || valeur === "") return refus("Choisissez la population concernée.");

  const r = await enTransaction<EtatAction>(async (c) => {
    // Une création à la fois : un double envoi du formulaire ne crée pas deux campagnes.
    await c.query("lock table public.entretiens_campagnes in share row exclusive mode");
    const { rowCount: doublon } = await c.query("select 1 from public.entretiens_campagnes where lower(nom) = lower($1)", [nom]);
    if (doublon) return refus(`Une campagne « ${nom} » existe déjà.`);

    const cible = `from public.collaborateurs c
      where ${ACTIF} and ($1::text = 'TOUS' or ($1 = 'SERVICE' and c.code_service = $2) or ($1 = 'CONTRAT' and c.type_contrat = $2))`;
    const { rows: salaries } = await c.query<{ id: number; manager: number | null }>(
      `select c.id_collaborateur as id, c.id_manager as manager ${cible}`,
      [population, valeur],
    );
    if (salaries.length === 0) return refus("Aucun salarié actif dans cette population : la campagne n'a pas été créée.");

    const { rows } = await c.query<{ id: number }>(
      `insert into public.entretiens_campagnes (nom, type_campagne, date_debut, date_cloture, population_type, population_valeur, statut, id_createur)
       values ($1, $2, $3, $4, $5, $6, 'OUVERTE', $7) returning id`,
      [nom, type, debut, cloture, population, valeur, u.id],
    );
    await c.query(
      `insert into public.entretiens_dossiers (id_campagne, id_collaborateur, id_manager_evaluateur)
       select $1, s.id, s.manager from unnest($2::int[], $3::int[]) as s (id, manager)`,
      [rows[0].id, salaries.map((s) => s.id), salaries.map((s) => s.manager)],
    );
    return ok(`Campagne « ${nom} » créée : ${pluriel(salaries.length, "dossier généré", "dossiers générés")}.`);
  });
  if (r?.ok) revalidatePath("/entretiens");
  return r;
}

/** Clôt une campagne ouverte : ses dossiers non signés ne peuvent plus être modifiés. */
export async function cloturerCampagne(campagne: number): Promise<EtatAction> {
  await exigerCampagnes();
  const id = idPositif(campagne);
  if (id === null) return refus("Demande invalide.");
  const { rows } = await db().query<{ nom: string }>(
    "update public.entretiens_campagnes set statut = 'CLOTUREE' where id = $1 and statut = 'OUVERTE' returning nom",
    [id],
  );
  if (rows.length === 0) return refus("Cette campagne n'est plus ouverte : rechargez la page.");
  revalidatePath("/entretiens", "layout");
  return ok(`Campagne « ${rows[0].nom} » clôturée.`);
}

/** Relance un évaluateur : une seule alerte orange, qui liste ses entretiens non signés de la campagne. */
export async function relancerEvaluateur(campagne: number, evaluateur: number): Promise<EtatAction> {
  await exigerCampagnes();
  const idCampagne = idPositif(campagne);
  const idEvaluateur = idPositif(evaluateur);
  if (idCampagne === null || idEvaluateur === null) return refus("Demande invalide.");

  const { rows } = await db().query<{ campagne: string; cloture: string; nom: string; prenom: string; present: boolean }>(
    `select k.nom as campagne, k.date_cloture::text as cloture, c.nom, c.prenom,
            exists (select 1 from public.collaborateurs c where c.id_collaborateur = $2 and ${PRESENT}) as present
       from public.entretiens_dossiers d
       join public.entretiens_campagnes k on k.id = d.id_campagne
       join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
      where d.id_campagne = $1 and d.id_manager_evaluateur = $2 and d.statut <> 'SIGNE' and k.statut = 'OUVERTE' and ${PRESENT}
      order by c.nom, c.prenom`,
    [idCampagne, idEvaluateur],
  );
  if (rows.length === 0) return refus("Plus aucun entretien à relancer : rechargez la page.");
  const { campagne: nom, cloture, present } = rows[0];
  if (!present) return refus("Cet évaluateur a quitté l'entreprise : il ne peut plus être relancé.");

  const enRetard = cloture < aujourdhuiParis();
  await creerAlerte({
    destinataire: idEvaluateur,
    // Le socle des alertes ne connaît pas encore ce module : « ADP » est l'origine autorisée la plus proche.
    module: "ADP",
    niveau: "ORANGE",
    intitule: `Entretiens à finaliser : ${nom}`,
    lien: "/entretiens?onglet=equipe",
    corps: [
      `Campagne « ${nom} », ${enRetard ? "clôturée depuis le" : "à clôturer le"} ${formaterDate(cloture)}.`,
      `${pluriel(rows.length, "entretien reste", "entretiens restent")} à finaliser dans votre équipe :`,
      ...rows.map((s) => `- ${s.prenom} ${nomPropre(s.nom)}`),
    ].join("\n"),
  });
  return ok("Relance envoyée");
}

/**
 * Désigne l'évaluateur d'un dossier qui n'en a plus : aucun évaluateur, ou évaluateur parti. Un dossier déjà finalisé
 * garde le sien : sa validation horodatée serait sinon attribuée à quelqu'un d'autre.
 */
export async function assignerEvaluateur(dossier: number, evaluateur: number): Promise<EtatAction> {
  await exigerCampagnes();
  const id = idPositif(dossier);
  const idEvaluateur = idPositif(evaluateur);
  if (id === null || idEvaluateur === null) return refus("Choisissez un évaluateur.");

  const r = await enTransaction<EtatAction>(async (c) => {
    const { rows } = await c.query<{
      idCollaborateur: number;
      statut: string;
      campagne: string;
      finalise: boolean;
      evaluateurPresent: boolean;
    }>(
      `select d.id_collaborateur as "idCollaborateur", d.statut, k.statut as campagne, d.finalise_manager_le is not null as finalise,
              exists (select 1 from public.collaborateurs c where c.id_collaborateur = d.id_manager_evaluateur and ${PRESENT}) as "evaluateurPresent"
         from public.entretiens_dossiers d
         join public.entretiens_campagnes k on k.id = d.id_campagne
        where d.id = $1
          for update of d for share of k`,
      [id],
    );
    const d = rows[0];
    if (!d) return refus("Dossier introuvable.");
    if (d.statut === "SIGNE") return refus("Cet entretien est signé : son évaluateur ne peut plus changer.");
    if (d.campagne === "CLOTUREE") return refus("La campagne est clôturée : l'évaluateur ne peut plus changer.");
    if (d.finalise) return refus("Cet entretien est déjà finalisé par son évaluateur : il n'attend plus que le salarié.");
    if (d.evaluateurPresent) return refus("Ce dossier a déjà un évaluateur en poste : rechargez la page.");
    if (d.idCollaborateur === idEvaluateur) return refus("Un salarié ne peut pas évaluer son propre entretien.");

    const { rows: choisi } = await c.query<{ nom: string; prenom: string }>(
      `select c.nom, c.prenom from public.collaborateurs c where c.id_collaborateur = $1 and ${ACTIF}`,
      [idEvaluateur],
    );
    if (!choisi[0]) return refus("Cet évaluateur n'est pas un salarié actif.");
    await c.query("update public.entretiens_dossiers set id_manager_evaluateur = $2, updated_at = now() where id = $1", [id, idEvaluateur]);
    return ok(`${choisi[0].prenom} ${nomPropre(choisi[0].nom)} est désormais l'évaluateur de ce dossier.`);
  });
  if (r?.ok) revalidatePath("/entretiens", "layout");
  return r;
}

/** Définit ou modifie le potentiel (1 à 3) d'un salarié actif, avec son motif, et retient le RH qui l'a saisi. */
export async function definirPotentiel(salarie: number, potentiel: number, motif: string): Promise<EtatAction> {
  const u = await exigerCampagnes();
  const id = idPositif(salarie);
  if (id === null) return refus("Demande invalide.");
  if (!(NIVEAUX as readonly unknown[]).includes(potentiel)) return refus("Choisissez un potentiel de 1 à 3.");
  const raison = (typeof motif === "string" ? motif : "").replace(/\r\n?/g, "\n").replaceAll("\0", "").trim();
  if (raison.length > COMMENTAIRE_MAX) return refus(`Motif : ${COMMENTAIRE_MAX.toLocaleString("fr-FR")} caractères au plus.`);

  const { rowCount } = await db().query(
    `insert into public.entretiens_potentiels (id_collaborateur, potentiel, motif, id_rh, updated_at)
     select c.id_collaborateur, $2, nullif($3, ''), $4, now() from public.collaborateurs c where c.id_collaborateur = $1 and ${ACTIF}
     on conflict (id_collaborateur) do update
        set potentiel = excluded.potentiel, motif = excluded.motif, id_rh = excluded.id_rh, updated_at = excluded.updated_at`,
    [id, potentiel, raison, u.id],
  );
  if (!rowCount) return refus("Ce salarié n'est pas actif.");
  revalidatePath("/entretiens");
  return ok("Potentiel enregistré.");
}
