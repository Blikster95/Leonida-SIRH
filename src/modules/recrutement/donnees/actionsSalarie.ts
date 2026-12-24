"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { candidatureConservee, cooptationConservee } from "@/core/securite";
import { exigerUtilisateur } from "@/core/auth/session";
import { lireEquipe } from "./droits";
import { lireCv } from "./fichier";
import { tracer } from "./historique";
import { alerterDepot, alerterEquipeDoublon, alerterEquipeNouvelle } from "./notifications";
import { VISIBLE } from "./offres";
import { lireParametres } from "./parametres";
import { cleNom, estRelationAutre, normaliserEmail, verifierSaisie, type SaisieCooptation } from "./regles";
import { montantPrime, type EtatDepot, type TypeContrat } from "./types";

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();

/**
 * L1-04 / L1-05 : dépôt d'une cooptation par le salarié connecté. Tout est recontrôlé ici (le navigateur
 * ne prouve rien) : champs, offre toujours ouverte, interdiction de se coopter soi-même, CV.
 * Puis confirmation au salarié, transmission à l'équipe RH et alerte en cas de doublon (L1-G08).
 */
export async function deposerCooptation(_precedent: EtatDepot, f: FormData): Promise<EtatDepot> {
  const u = await exigerUtilisateur();
  const p = await lireParametres();
  const s: SaisieCooptation = {
    idOffre: texte(f, "idOffre"),
    nom: texte(f, "nom"),
    prenom: texte(f, "prenom"),
    email: texte(f, "email"),
    telephone: texte(f, "telephone"),
    linkedin: texte(f, "linkedin"),
    relation: texte(f, "relation"),
    relationPrecision: texte(f, "relationPrecision"),
    motivation: texte(f, "motivation"),
    commentaire: texte(f, "commentaire"),
    information: f.get("information") === "on",
  };
  const erreursChamps = verifierSaisie(s, p);
  const { cv, erreur: erreurCv } = await lireCv(f, p.cvTailleMaxKo, p.cvFormats);
  if (erreurCv) erreursChamps.cv = erreurCv;
  if (Object.keys(erreursChamps).length > 0)
    return { ok: false, erreur: "Certains champs sont à corriger.", erreursChamps };

  const idOffre = Number(s.idOffre);
  if (!Number.isSafeInteger(idOffre) || idOffre <= 0) return { ok: false, erreur: "Offre inconnue.", erreursChamps: { idOffre: "Offre inconnue." } };
  const email = normaliserEmail(s.email);
  const cle = cleNom(s.prenom, s.nom);

  const client = await db().connect();
  let idCooptation = 0;
  let offre: { intitule: string; idCharge: number | null };
  let motifsDoublon: string[] = [];
  try {
    await client.query("begin");
    // Verrou partagé : l'offre ne peut pas être retirée entre le contrôle et l'enregistrement.
    const o = await client.query<{ intitule: string; idCharge: number | null; typeContrat: TypeContrat; posteManager: boolean }>(
      `select o.intitule, o.id_charge_recrutement as "idCharge", o.type_contrat as "typeContrat", o.poste_manager as "posteManager"
         from public.recrutement_offres o where o.id = $1 and ${VISIBLE} for share`,
      [idOffre],
    );
    if (!o.rows[0]) {
      await client.query("rollback");
      return { ok: false, erreur: "Cette offre n’est plus ouverte à la cooptation.", erreursChamps: { idOffre: "Offre plus ouverte à la cooptation." } };
    }
    offre = o.rows[0];

    // Règle § 6.2 : impossible de se coopter soi-même (même e-mail, ou mêmes prénom et nom).
    const moi = await client.query<{ email: string; prenom: string; nom: string }>(
      "select email, prenom, nom from public.collaborateurs where id_collaborateur = $1",
      [u.id],
    );
    if (moi.rows[0] && (normaliserEmail(moi.rows[0].email) === email || cleNom(moi.rows[0].prenom, moi.rows[0].nom) === cle)) {
      await client.query("rollback");
      return { ok: false, erreur: "Vous ne pouvez pas vous coopter vous-même.", erreursChamps: { email: "Vous ne pouvez pas vous coopter vous-même." } };
    }

    const doublons = await client.query<{ candidat: boolean; coopte: boolean }>(
      `select exists (select 1 from public.recrutement_candidatures k where k.id_offre = $1 and ${candidatureConservee("k")} and (k.email = $2 or k.cle_nom = $3)) as candidat,
              exists (select 1 from public.recrutement_cooptations k where k.id_offre = $1 and k.anonymisee_le is null and ${cooptationConservee("k")}
                         and (k.candidat_email = $2 or k.cle_nom = $3)) as coopte`,
      [idOffre, email, cle],
    );
    if (doublons.rows[0].candidat) motifsDoublon.push("déjà candidate");
    if (doublons.rows[0].coopte) motifsDoublon.push("déjà recommandée");

    // Prime par personne figée au dépôt (information pour le suivi, versement après la période d'essai).
    const prime = montantPrime(o.rows[0], p.primeMontants);
    const ins = await client.query<{ id: string }>(
      `insert into public.recrutement_cooptations
         (id_offre, id_coopteur, candidat_nom, candidat_prenom, candidat_email, cle_nom, candidat_telephone, candidat_linkedin,
          relation, relation_precision, motivation, commentaire, offre_eligible_prime, prime_montant, information_attestee)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, true) returning id`,
      [
        idOffre, u.id, s.nom, s.prenom, email, cle, s.telephone || null, s.linkedin || null, s.relation,
        estRelationAutre(s.relation) ? s.relationPrecision : null, s.motivation, s.commentaire, prime !== null && prime > 0, prime,
      ],
    );
    idCooptation = Number(ins.rows[0].id);
    if (cv)
      await client.query("insert into public.recrutement_cv (id_cooptation, nom_fichier, type_mime, contenu) values ($1, $2, $3, $4)", [
        idCooptation,
        cv.nom,
        cv.type,
        cv.contenu,
      ]);
    await tracer({ objet: "COOPTATION", idObjet: idCooptation, action: "DEPOT", auteur: u.id, nouvelle: "Reçue" }, client);
    if (motifsDoublon.length)
      await tracer({ objet: "COOPTATION", idObjet: idCooptation, action: "ALERTE_DOUBLON", auteur: null, commentaire: `Personne ${motifsDoublon.join(" et ")} sur cette offre` }, client);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    console.error("Dépôt de cooptation impossible :", e instanceof Error ? e.message : e);
    motifsDoublon = [];
    return { ok: false, erreur: "La cooptation n’a pas pu être enregistrée. Réessayez dans un instant." };
  } finally {
    client.release();
  }

  // Après le commit : confirmation au salarié, transmission à l'équipe RH (portefeuille si paramétré).
  const equipe = await lireEquipe();
  const destinataires = equipe
    .filter((m) => p.perimetreCharge === "GLOBAL" || offre.idCharge === null || m.role === "RESPONSABLE" || m.id === offre.idCharge)
    .map((m) => m.id);
  const candidat = { prenom: s.prenom, nom: s.nom };
  await alerterDepot(u.id, offre.intitule, candidat);
  await alerterEquipeNouvelle(destinataires, u.id, idCooptation, offre.intitule, u, candidat);
  if (motifsDoublon.length) await alerterEquipeDoublon(destinataires.filter((id) => id !== u.id), idCooptation, offre.intitule, candidat, motifsDoublon);

  revalidatePath("/recrutement");
  return {
    ok: true,
    idCooptation,
    message: `Votre recommandation de ${s.prenom} ${s.nom} pour « ${offre.intitule} » a bien été transmise à l’équipe recrutement.`,
  };
}
