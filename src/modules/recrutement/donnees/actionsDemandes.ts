"use server";

import { revalidatePath } from "next/cache";
import { SERVICES } from "@/core/auth/identite";
import { moteurParDefaut } from "./compatibilite";
import { exigerProduction, lireAcces, lireEquipe } from "./droits";
import { tracer } from "./historique";
import { alerterAffectation, alerterDecision, alerterPropositionValidation, alerterSoumission } from "./notificationsPilotage";
import { lireParametresPilotage } from "./parametresPilotage";
import { lireEquipesDemande } from "./perimetre";
import { verifierDemande } from "./reglesPilotage";
import { echec, lireId, prochaineReference, RefusMetier, texte, transaction } from "./transaction";
import type { EtatAction } from "./types";
import {
  LIBELLES_STATUT_DEMANDE,
  STATUTS_DEMANDE_A_TRAITER,
  STATUTS_DEMANDE_MODIFIABLES,
  type EtatFormulaireDemande,
  type SaisieDemande,
  type StatutDemande,
} from "./typesPilotage";

/*
 * Actions des demandes de recrutement (L2-B, L2-D). Chaque action relit l'identité, le rôle et le périmètre
 * côté serveur, et trace (auteur, date, ancienne / nouvelle valeur, commentaire). Notifications après commit.
 */

const CHEMIN = "/recrutement";
type Notif = () => Promise<void>;

type DemandeVerrouillee = {
  id: number;
  reference: string;
  intitule: string;
  statut: StatutDemande;
  idDemandeur: number;
  idManagerEquipe: number;
  idCharge: number | null;
};

async function verrouiller(c: import("pg").PoolClient, id: number): Promise<DemandeVerrouillee> {
  const { rows } = await c.query<DemandeVerrouillee>(
    `select id::int as id, reference, intitule, statut, id_demandeur as "idDemandeur", id_manager_equipe as "idManagerEquipe",
            id_charge as "idCharge"
       from public.recrutement_demandes where id = $1 for update`,
    [id],
  );
  if (!rows[0]) throw new RefusMetier("Demande introuvable.");
  return rows[0];
}

const lireSaisie = (f: FormData): SaisieDemande => ({
  intitule: texte(f, "intitule"),
  idManagerEquipe: texte(f, "idManagerEquipe"),
  codeService: texte(f, "codeService"),
  lieu: texte(f, "lieu"),
  typeContrat: texte(f, "typeContrat"),
  nbPostes: texte(f, "nbPostes"),
  motif: texte(f, "motif"),
  motifPrecision: texte(f, "motifPrecision"),
  datePrisePoste: texte(f, "datePrisePoste"),
  missions: texte(f, "missions"),
  competences: [...new Set(f.getAll("competences").map((v) => String(v).trim()).filter(Boolean))],
  qualifications: texte(f, "qualifications"),
  niveauExperience: texte(f, "niveauExperience"),
  priorite: texte(f, "priorite") || "NORMALE",
  justification: texte(f, "justification"),
  informations: texte(f, "informations"),
});

/**
 * L2-B02 à B06 : enregistre un brouillon ou envoie la demande aux RH (création ou modification).
 * Une demande refusée ou en attente de complément est modifiée puis renvoyée avec une réponse du manager.
 */
export async function enregistrerDemande(_p: EtatFormulaireDemande, f: FormData): Promise<EtatFormulaireDemande> {
  const a = await lireAcces();
  if (!a.manager && !a.production) return echec("Seuls les managers et l’équipe recrutement peuvent créer une demande.");
  const id = texte(f, "id") ? lireId(texte(f, "id")) : null;
  const envoi = texte(f, "operation") === "envoyer";
  const reponse = texte(f, "reponse");
  const s = lireSaisie(f);

  const erreursChamps = verifierDemande(s, envoi);
  if (Object.keys(erreursChamps).length) return { ok: false, erreur: "Certains champs sont à corriger.", erreursChamps };
  if (reponse.length > 2000) return echec("Réponse limitée à 2 000 caractères.");

  // Équipe et service : seulement dans le périmètre (tous les managers pour le profil recrutement).
  const equipes = await lireEquipesDemande(a.utilisateur.id, a.production);
  const idEquipe = s.idManagerEquipe ? lireId(s.idManagerEquipe) : a.manager ? a.utilisateur.id : null;
  if (s.idManagerEquipe && !equipes.some((e) => e.id === idEquipe))
    return { ok: false, erreur: "Certains champs sont à corriger.", erreursChamps: { idManagerEquipe: "Cette équipe n’est pas dans votre périmètre." } };
  if (!idEquipe) return { ok: false, erreur: "Certains champs sont à corriger.", erreursChamps: { idManagerEquipe: "Choisissez l’équipe concernée." } };
  const service = s.codeService || equipes.find((e) => e.id === idEquipe)?.codeService || a.utilisateur.code_service;
  if (!SERVICES[service]) return { ok: false, erreur: "Certains champs sont à corriger.", erreursChamps: { codeService: "Service inconnu." } };

  const competences = s.competences;
  const valeurs = [
    idEquipe,
    service,
    s.intitule,
    s.lieu,
    s.typeContrat || "CDI",
    Number(s.nbPostes) || 1,
    s.motif || "AUTRE",
    s.motifPrecision || (s.motif ? null : "À préciser"),
    s.datePrisePoste || null,
    s.missions,
    competences,
    s.qualifications,
    s.niveauExperience || null,
    s.priorite,
    s.justification,
    s.informations,
  ];

  const apres: Notif[] = [];
  const r = await transaction(async (c) => {
    let idDemande: number;
    let reference: string;
    let ancien: StatutDemande = "BROUILLON";
    let renvoi = false;
    let idCharge: number | null = null;
    if (id) {
      const d = await verrouiller(c, id);
      if (d.idDemandeur !== a.utilisateur.id) throw new RefusMetier("Seul l’auteur de la demande peut la modifier.");
      if (!STATUTS_DEMANDE_MODIFIABLES.includes(d.statut)) throw new RefusMetier(`Une demande « ${LIBELLES_STATUT_DEMANDE[d.statut]} » n’est plus modifiable.`);
      renvoi = d.statut !== "BROUILLON";
      if (renvoi && !envoi) throw new RefusMetier("Une demande déjà envoyée se renvoie directement, sans repasser en brouillon.");
      if (renvoi && !reponse) throw new RefusMetier("Répondez au commentaire de l’équipe recrutement avant de renvoyer la demande.");
      await c.query(
        `update public.recrutement_demandes set id_manager_equipe = $2, code_service = $3, intitule = $4, lieu = $5, type_contrat = $6,
                nb_postes = $7, motif = $8, motif_precision = $9, date_prise_poste = $10, missions = $11, competences = $12,
                qualifications = $13, niveau_experience = $14, priorite = $15, justification = $16, informations = $17,
                updated_at = now(), derniere_action_le = now()
          where id = $1`,
        [id, ...valeurs],
      );
      idDemande = id;
      reference = d.reference;
      ancien = d.statut;
      idCharge = d.idCharge;
      await tracer({ objet: "DEMANDE", idObjet: id, action: "MODIFICATION", auteur: a.utilisateur.id }, c);
    } else {
      reference = await prochaineReference(c, "DEM", "recrutement_demandes");
      const ins = await c.query<{ id: string }>(
        `insert into public.recrutement_demandes
           (reference, id_demandeur, id_manager_equipe, code_service, intitule, lieu, type_contrat, nb_postes, motif, motif_precision,
            date_prise_poste, missions, competences, qualifications, niveau_experience, priorite, justification, informations)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) returning id`,
        [reference, a.utilisateur.id, ...valeurs],
      );
      idDemande = Number(ins.rows[0].id);
      await tracer({ objet: "DEMANDE", idObjet: idDemande, action: "CREATION", auteur: a.utilisateur.id, nouvelle: "Brouillon" }, c);
    }

    if (envoi) {
      // Une demande renvoyée reprend là où elle était : chez son chargé (analyse RH) s'il y en a un.
      const nouveau: StatutDemande = renvoi && idCharge ? "ANALYSE_RH" : "SOUMISE";
      await c.query(
        `update public.recrutement_demandes set statut = $2, soumise_le = coalesce(soumise_le, now()), reponse_manager = $3,
                derniere_action_le = now() where id = $1`,
        [idDemande, nouveau, renvoi ? reponse : null],
      );
      await tracer(
        {
          objet: "DEMANDE",
          idObjet: idDemande,
          action: renvoi ? "REPONSE_COMPLEMENT" : "SOUMISSION",
          auteur: a.utilisateur.id,
          ancienne: LIBELLES_STATUT_DEMANDE[ancien],
          nouvelle: LIBELLES_STATUT_DEMANDE[nouveau],
          commentaire: renvoi ? reponse : null,
        },
        c,
      );
      const equipeRh = idCharge ? [idCharge] : (await lireEquipe()).map((m) => m.id);
      const notif = { id: idDemande, reference, intitule: s.intitule, idDemandeur: a.utilisateur.id, idManagerEquipe: idEquipe };
      apres.push(() => alerterSoumission(notif, equipeRh, renvoi));
    }
    return {
      ok: true as const,
      idDemande,
      envoyee: envoi,
      message: envoi
        ? `Demande ${reference} ${renvoi ? "renvoyée" : "envoyée"} à l’équipe recrutement. Accusé de réception : vous serez notifié·e de sa décision.`
        : `Brouillon ${reference} enregistré.`,
    };
  });
  for (const n of apres) await n();
  revalidatePath(CHEMIN);
  return r;
}

/** L2-B03 : supprime un brouillon (auteur seulement). */
export async function supprimerBrouillon(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = lireId(texte(f, "id"));
  if (!id) return echec("Demande invalide.");
  const r = await transaction(async (c) => {
    const d = await verrouiller(c, id);
    if (d.idDemandeur !== a.utilisateur.id) throw new RefusMetier("Seul l’auteur peut supprimer ce brouillon.");
    if (d.statut !== "BROUILLON") throw new RefusMetier("Seul un brouillon peut être supprimé.");
    await c.query("delete from public.recrutement_demandes where id = $1", [id]);
    await tracer({ objet: "DEMANDE", idObjet: id, action: "SUPPRESSION", auteur: a.utilisateur.id, ancienne: `${d.reference} · ${d.intitule}` }, c);
    return { ok: true as const, message: `Brouillon ${d.reference} supprimé.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

// ------------------------------------------------------------------------------------------------
// Traitement RH (L2-D03).
// ------------------------------------------------------------------------------------------------

/** Périmètre du chargé en mode portefeuille : demandes qui lui sont affectées ou non affectées. */
function verifierPortefeuille(d: DemandeVerrouillee, idPortefeuille: number | null) {
  if (idPortefeuille && d.idCharge && d.idCharge !== idPortefeuille) throw new RefusMetier("Cette demande est hors de votre portefeuille.");
  if (d.statut === "BROUILLON") throw new RefusMetier("Demande introuvable.");
}

/** Prise en charge : la demande passe « en cours d'analyse RH » et revient au chargé qui la prend. */
export async function prendreEnCharge(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = lireId(texte(f, "id"));
  if (!id) return echec("Demande invalide.");
  const r = await transaction(async (c) => {
    const d = await verrouiller(c, id);
    verifierPortefeuille(d, a.idPortefeuille);
    if (d.statut !== "SOUMISE") throw new RefusMetier("Seule une demande soumise peut être prise en charge.");
    await c.query(
      "update public.recrutement_demandes set statut = 'ANALYSE_RH', id_charge = coalesce(id_charge, $2), derniere_action_le = now() where id = $1",
      [id, a.utilisateur.id],
    );
    await tracer({ objet: "DEMANDE", idObjet: id, action: "PRISE_EN_CHARGE", auteur: a.utilisateur.id, ancienne: "Soumise", nouvelle: "En cours d’analyse RH" }, c);
    return { ok: true as const, message: "Demande prise en charge : elle est en cours d’analyse RH." };
  });
  revalidatePath(CHEMIN);
  return r;
}

/**
 * Décision sur une demande : valider, refuser (motif obligatoire), demander un complément (commentaire
 * obligatoire) ou, dans le circuit RESPONSABLE_RH, proposer à la validation du responsable RH.
 * Personne ne décide de sa propre demande (EB § 6).
 */
export async function deciderDemande(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = lireId(texte(f, "id"));
  const decision = texte(f, "decision") as "VALIDER" | "REFUSER" | "COMPLEMENT" | "PROPOSER";
  const commentaire = texte(f, "commentaire");
  if (!id || !["VALIDER", "REFUSER", "COMPLEMENT", "PROPOSER"].includes(decision)) return echec("Décision invalide.");
  if (commentaire.length > 2000) return echec("Commentaire limité à 2 000 caractères.");
  if (decision === "REFUSER" && !commentaire) return echec("Le motif du refus est obligatoire : il sera visible du manager.");
  if (decision === "COMPLEMENT" && !commentaire) return echec("Précisez le complément attendu : il sera visible du manager.");
  const { circuitValidation } = await lireParametresPilotage();

  const apres: Notif[] = [];
  const r = await transaction(async (c) => {
    const d = await verrouiller(c, id);
    verifierPortefeuille(d, a.idPortefeuille);
    if (d.idDemandeur === a.utilisateur.id) throw new RefusMetier("Vous ne pouvez pas décider de votre propre demande.");
    if (!STATUTS_DEMANDE_A_TRAITER.includes(d.statut)) throw new RefusMetier(`Une demande « ${LIBELLES_STATUT_DEMANDE[d.statut]} » n’est plus à traiter.`);
    const reserveResponsable = circuitValidation === "RESPONSABLE_RH" && a.role !== "RESPONSABLE";
    if (decision === "VALIDER" && reserveResponsable) throw new RefusMetier("Dans le circuit paramétré, seul le responsable RH valide : proposez la demande à la validation.");
    if (decision === "PROPOSER" && d.statut === "EN_ATTENTE_VALIDATION") throw new RefusMetier("La demande attend déjà la validation.");

    const nouveau: StatutDemande = { VALIDER: "VALIDEE", REFUSER: "REFUSEE", COMPLEMENT: "COMPLEMENT", PROPOSER: "EN_ATTENTE_VALIDATION" }[decision] as StatutDemande;
    const finale = decision === "VALIDER" || decision === "REFUSER";
    await c.query(
      `update public.recrutement_demandes
          set statut = $2, commentaire_rh = case when $3::text <> '' then $3 else commentaire_rh end,
              id_charge = coalesce(id_charge, $4), derniere_action_le = now(),
              decidee_le = case when $5 then now() else decidee_le end, id_decideur = case when $5 then $4 else id_decideur end
        where id = $1`,
      [id, nouveau, decision === "VALIDER" || decision === "PROPOSER" ? commentaire : commentaire, a.utilisateur.id, finale],
    );
    const action = { VALIDER: "VALIDATION", REFUSER: "REFUS", COMPLEMENT: "DEMANDE_COMPLEMENT", PROPOSER: "PROPOSITION_VALIDATION" }[decision];
    await tracer(
      { objet: "DEMANDE", idObjet: id, action, auteur: a.utilisateur.id, ancienne: LIBELLES_STATUT_DEMANDE[d.statut], nouvelle: LIBELLES_STATUT_DEMANDE[nouveau], commentaire },
      c,
    );
    if (decision === "PROPOSER") {
      const responsables = (await lireEquipe()).filter((m) => m.role === "RESPONSABLE").map((m) => m.id);
      apres.push(() => alerterPropositionValidation(d, responsables, a.utilisateur.id));
    } else apres.push(() => alerterDecision(d, nouveau as "VALIDEE" | "REFUSEE" | "COMPLEMENT", commentaire || null));
    return {
      ok: true as const,
      message: {
        VALIDER: "Demande validée : vous pouvez lancer l’analyse de compatibilité interne puis créer l’offre.",
        REFUSER: "Demande refusée : le manager voit votre motif et peut répondre.",
        COMPLEMENT: "Complément demandé au manager.",
        PROPOSER: "Demande proposée à la validation du responsable RH.",
      }[decision],
    };
  });
  for (const n of apres) await n();
  revalidatePath(CHEMIN);
  return r;
}

/** L2-D03 : affecte un chargé de recrutement (responsable : tout membre ; chargé : lui-même). */
export async function affecterDemande(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = lireId(texte(f, "id"));
  const idCharge = lireId(texte(f, "idCharge"));
  if (!id || !idCharge) return echec("Choisissez un chargé de recrutement.");
  if (a.role !== "RESPONSABLE" && idCharge !== a.utilisateur.id) return echec("Un chargé ne peut affecter une demande qu’à lui-même.");
  const equipe = await lireEquipe();
  if (!equipe.some((m) => m.id === idCharge)) return echec("Cette personne ne fait pas partie de l’équipe recrutement.");
  const apres: Notif[] = [];
  const r = await transaction(async (c) => {
    const d = await verrouiller(c, id);
    verifierPortefeuille(d, a.idPortefeuille);
    if (d.idCharge === idCharge) throw new RefusMetier("Cette personne est déjà affectée.");
    await c.query("update public.recrutement_demandes set id_charge = $2, derniere_action_le = now() where id = $1", [id, idCharge]);
    // L'offre liée suit le même chargé (portefeuille).
    await c.query("update public.recrutement_offres set id_charge_recrutement = $2 where id_demande = $1", [id, idCharge]);
    const nomDe = (x: number | null) => equipe.find((m) => m.id === x);
    const libelle = (x: number | null) => (nomDe(x) ? `${nomDe(x)!.prenom} ${nomDe(x)!.nom}` : "Aucun");
    await tracer({ objet: "DEMANDE", idObjet: id, action: "AFFECTATION", auteur: a.utilisateur.id, ancienne: libelle(d.idCharge), nouvelle: libelle(idCharge) }, c);
    apres.push(() => alerterAffectation(d, idCharge, a.utilisateur.id));
    return { ok: true as const, message: "Chargé de recrutement affecté." };
  });
  for (const n of apres) await n();
  revalidatePath(CHEMIN);
  return r;
}

/** L2-N04 / Lot 3 : lance l'analyse de compatibilité interne depuis une demande validée ou en analyse RH. */
export async function lancerAnalyseCompatibilite(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = lireId(texte(f, "id"));
  if (!id) return echec("Demande invalide.");
  const r = await transaction(async (c) => {
    const d = await verrouiller(c, id);
    verifierPortefeuille(d, a.idPortefeuille);
    if (d.statut !== "VALIDEE" && d.statut !== "ANALYSE_RH") throw new RefusMetier("L’analyse se lance depuis une demande validée ou en cours d’analyse RH.");
    const enCours = await c.query("select 1 from public.recrutement_analyses_compatibilite where id_demande = $1 and statut in ('DEMANDEE', 'EN_COURS')", [id]);
    if (enCours.rowCount) throw new RefusMetier("Une analyse est déjà en cours pour cette demande.");
    const idAnalyse = await moteurParDefaut.lancer(c, id, a.utilisateur.id);
    await c.query("update public.recrutement_demandes set derniere_action_le = now() where id = $1", [id]);
    await tracer({ objet: "DEMANDE", idObjet: id, action: "ANALYSE_COMPATIBILITE", auteur: a.utilisateur.id, nouvelle: `Analyse n° ${idAnalyse}` }, c);
    return { ok: true as const, message: "Analyse de compatibilité interne demandée. Les résultats s’afficheront ici avec le Lot 3." };
  });
  revalidatePath(CHEMIN);
  return r;
}
