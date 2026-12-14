"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PoolClient } from "pg";
import { SERVICES } from "@/core/auth/identite";
import { analyseEnCours } from "./compatibilite";
import { exigerProduction, type AccesRecrutement } from "./droits";
import { tracer } from "./historique";
import { lienProduction } from "./liens";
import { alerterOffreManager } from "./notificationsPilotage";
import { lireParametresPilotage } from "./parametresPilotage";
import { echec, lireId, prochaineReference, RefusMetier, texte, transaction } from "./transaction";
import { LIBELLES_STATUT_OFFRE, TYPES_CONTRAT, type EtatAction, type StatutOffre } from "./types";
import { LIBELLES_EXPERIENCE, PLATEFORMES_DIFFUSION, type NiveauExperience } from "./typesPilotage";

/*
 * Cycle de vie des offres (L2-O02) : Brouillon -> Publiée -> Suspendue -> Clôturée (une offre suspendue peut
 * être republiée). Toute offre naît d'une demande validée (préremplie) ou d'une exception autorisée par un
 * responsable RH, motivée et tracée. Suspendre ou clôturer retire automatiquement l'offre de la cooptation
 * (déclencheur SQL du Lot 1). Chaque action relit profil, rôle et portefeuille côté serveur.
 */

const CHEMIN = "/recrutement";

/** Transitions autorisées du cycle de vie. */
const TRANSITIONS: Record<StatutOffre, StatutOffre[]> = {
  BROUILLON: ["PUBLIEE", "CLOTUREE"],
  PUBLIEE: ["SUSPENDUE", "CLOTUREE"],
  SUSPENDUE: ["PUBLIEE", "CLOTUREE"],
  CLOTUREE: [],
};

type OffreV = {
  id: number;
  intitule: string;
  statut: StatutOffre;
  idDemande: number | null;
  statutDemande: string | null;
  exception: boolean;
  missions: string;
  idManager: number | null;
  ouverte: boolean;
};

async function verrouiller(c: PoolClient, id: number, a: AccesRecrutement): Promise<OffreV> {
  const { rows } = await c.query<OffreV>(
    `select o.id::int as id, o.intitule, o.statut, o.id_demande::int as "idDemande", d.statut as "statutDemande",
            o.exception_sans_demande as exception, o.missions, coalesce(o.id_manager, d.id_manager_equipe) as "idManager",
            o.ouverte_cooptation as ouverte
       from public.recrutement_offres o left join public.recrutement_demandes d on d.id = o.id_demande
      where o.id = $1 and ($2::int is null or o.id_charge_recrutement = $2 or o.id_charge_recrutement is null)
      for update of o`,
    [id, a.idPortefeuille],
  );
  if (!rows[0]) throw new RefusMetier("Offre introuvable ou hors de votre portefeuille.");
  return rows[0];
}

/**
 * Crée une offre en brouillon : préremplie depuis une demande validée, ou (responsable RH seulement) par
 * exception sans demande, avec un motif obligatoire.
 */
export async function creerOffre(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const idDemande = texte(f, "idDemande") ? lireId(texte(f, "idDemande")) : null;
  const motif = texte(f, "exceptionMotif");
  const intituleLibre = texte(f, "intitule");
  if (!idDemande) {
    if (a.role !== "RESPONSABLE") return echec("Sans demande validée, seule une exception autorisée par un responsable RH permet de créer une offre.");
    if (!motif || motif.length > 500) return echec("Motivez l’exception (500 caractères au maximum) : elle est tracée.");
    if (intituleLibre.length < 3 || intituleLibre.length > 150) return echec("Indiquez l’intitulé de l’offre (3 à 150 caractères).");
  }
  let cree = 0;
  const r = await transaction(async (c) => {
    const reference = await prochaineReference(c, "OFF", "recrutement_offres");
    let id: number;
    if (idDemande) {
      const { rows } = await c.query<{
        statut: string;
        intitule: string;
        codeService: string;
        lieu: string;
        typeContrat: string;
        missions: string;
        competences: string[];
        qualifications: string;
        niveau: NiveauExperience | null;
        idManager: number;
        idCharge: number | null;
      }>(
        `select statut, intitule, code_service as "codeService", lieu, type_contrat as "typeContrat", missions, competences, qualifications,
                niveau_experience as niveau, id_manager_equipe as "idManager", id_charge as "idCharge"
           from public.recrutement_demandes where id = $1 for update`,
        [idDemande],
      );
      const d = rows[0];
      if (!d) throw new RefusMetier("Demande introuvable.");
      if (d.statut !== "VALIDEE") throw new RefusMetier("Une offre se crée depuis une demande validée.");
      const existe = await c.query("select 1 from public.recrutement_offres where id_demande = $1 and statut <> 'CLOTUREE'", [idDemande]);
      if (existe.rowCount) throw new RefusMetier("Une offre en cours existe déjà pour cette demande.");
      const profil = [d.niveau ? `Expérience : ${LIBELLES_EXPERIENCE[d.niveau]}.` : "", d.qualifications].filter(Boolean).join("\n");
      const ins = await c.query<{ id: string }>(
        `insert into public.recrutement_offres
           (reference, intitule, code_service, lieu, type_contrat, missions, competences, profil_recherche, statut, id_demande,
            id_manager, id_charge_recrutement, created_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8, 'BROUILLON', $9, $10, $11, $12) returning id`,
        [reference, d.intitule, d.codeService, d.lieu || "À préciser", d.typeContrat, d.missions, d.competences, profil, idDemande, d.idManager, d.idCharge ?? a.utilisateur.id, a.utilisateur.id],
      );
      id = Number(ins.rows[0].id);
      await c.query("update public.recrutement_demandes set derniere_action_le = now() where id = $1", [idDemande]);
      await tracer({ objet: "DEMANDE", idObjet: idDemande, action: "CREATION_OFFRE", auteur: a.utilisateur.id, nouvelle: reference }, c);
      await tracer({ objet: "OFFRE", idObjet: id, action: "CREATION_OFFRE", auteur: a.utilisateur.id, nouvelle: `Brouillon, depuis la demande liée` }, c);
    } else {
      const ins = await c.query<{ id: string }>(
        `insert into public.recrutement_offres
           (reference, intitule, code_service, lieu, type_contrat, statut, exception_sans_demande, exception_motif, exception_par, exception_le,
            id_charge_recrutement, created_by)
         values ($1, $2, $3, 'À préciser', 'CDI', 'BROUILLON', true, $4, $5, now(), $5, $5) returning id`,
        [reference, intituleLibre, a.utilisateur.code_service in SERVICES ? a.utilisateur.code_service : "RH", motif, a.utilisateur.id],
      );
      id = Number(ins.rows[0].id);
      await tracer({ objet: "OFFRE", idObjet: id, action: "EXCEPTION_SANS_DEMANDE", auteur: a.utilisateur.id, nouvelle: "Brouillon sans demande validée", commentaire: motif }, c);
    }
    cree = id;
    return { ok: true as const, message: `Offre ${reference} créée en brouillon.` };
  });
  revalidatePath(CHEMIN);
  if (cree) redirect(lienProduction({ onglet: "offres", offre: cree }));
  return r;
}

/** Fiche de l'offre (L2-O01) et canaux de diffusion (L2-O03). Une offre clôturée n'est plus modifiable. */
export async function enregistrerFicheOffre(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = lireId(texte(f, "idOffre"));
  const v = {
    intitule: texte(f, "intitule"),
    codeService: texte(f, "codeService"),
    lieu: texte(f, "lieu"),
    typeContrat: texte(f, "typeContrat"),
    missions: texte(f, "missions"),
    competences: [...new Set(f.getAll("competences").map((x) => String(x).trim()).filter(Boolean))],
    descriptionEntreprise: texte(f, "descriptionEntreprise"),
    descriptionService: texte(f, "descriptionService"),
    profilRecherche: texte(f, "profilRecherche"),
    remuneration: texte(f, "remuneration"),
    dateCloture: texte(f, "dateCloture") || null,
    diffusionSalaries: f.get("diffusionSalaries") === "on",
    diffusionSiteCarriere: f.get("diffusionSiteCarriere") === "on",
    diffusionPlateformes: f.getAll("diffusionPlateformes").map(String).filter((p) => (PLATEFORMES_DIFFUSION as readonly string[]).includes(p)),
  };
  if (!id) return echec("Offre invalide.");
  if (v.intitule.length < 3 || v.intitule.length > 150) return echec("Intitulé : 3 à 150 caractères.");
  if (!SERVICES[v.codeService]) return echec("Service inconnu.");
  if (!v.lieu || v.lieu.length > 80) return echec("Indiquez le lieu (80 caractères au maximum).");
  if (!(TYPES_CONTRAT as readonly string[]).includes(v.typeContrat)) return echec("Type de contrat invalide.");
  if ([v.missions, v.descriptionEntreprise, v.descriptionService, v.profilRecherche].some((t) => t.length > 4000)) return echec("Textes limités à 4 000 caractères.");
  if (v.remuneration.length > 200) return echec("Rémunération limitée à 200 caractères.");
  if (v.competences.length > 15) return echec("15 compétences au maximum.");
  if (v.dateCloture && !/^\d{4}-\d{2}-\d{2}$/.test(v.dateCloture)) return echec("Date de clôture invalide.");

  const r = await transaction(async (c) => {
    const o = await verrouiller(c, id, a);
    if (o.statut === "CLOTUREE") throw new RefusMetier("Une offre clôturée n’est plus modifiable.");
    await c.query(
      `update public.recrutement_offres set intitule = $2, code_service = $3, lieu = $4, type_contrat = $5, missions = $6, competences = $7,
              description_entreprise = $8, description_service = $9, profil_recherche = $10, remuneration = $11, date_cloture = $12,
              diffusion_salaries = $13, diffusion_site_carriere = $14, diffusion_plateformes = $15
        where id = $1`,
      [id, v.intitule, v.codeService, v.lieu, v.typeContrat, v.missions, v.competences, v.descriptionEntreprise, v.descriptionService,
       v.profilRecherche, v.remuneration, v.dateCloture, v.diffusionSalaries, v.diffusionSiteCarriere, v.diffusionPlateformes],
    );
    await tracer({ objet: "OFFRE", idObjet: id, action: "MODIFICATION", auteur: a.utilisateur.id, nouvelle: "Fiche de l’offre mise à jour" }, c);
    return { ok: true as const, message: "Fiche de l’offre enregistrée." };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Publier, suspendre, republier ou clôturer (motif obligatoire pour suspendre ou clôturer). */
export async function changerCycleOffre(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = lireId(texte(f, "idOffre"));
  const statut = texte(f, "statut") as StatutOffre;
  const commentaire = texte(f, "commentaire");
  if (!id || !(statut in TRANSITIONS)) return echec("Statut invalide.");
  if ((statut === "SUSPENDUE" || statut === "CLOTUREE") && !commentaire) return echec("Indiquez la raison (tracée dans l’historique).");
  if (commentaire.length > 2000) return echec("Commentaire limité à 2 000 caractères.");
  const { compatibiliteSuspendPublication } = await lireParametresPilotage();

  let notifier: (() => Promise<void>) | null = null;
  const r = await transaction(async (c) => {
    const o = await verrouiller(c, id, a);
    if (!TRANSITIONS[o.statut].includes(statut))
      throw new RefusMetier(`Passage impossible de « ${LIBELLES_STATUT_OFFRE[o.statut]} » à « ${LIBELLES_STATUT_OFFRE[statut]} ».`);
    if (statut === "PUBLIEE") {
      if (!(o.idDemande && o.statutDemande === "VALIDEE") && !o.exception)
        throw new RefusMetier("Publication impossible : l’offre doit être liée à une demande validée ou couverte par une exception autorisée.");
      if (!o.missions.trim()) throw new RefusMetier("Complétez les missions avant de publier.");
      if (compatibiliteSuspendPublication && (await analyseEnCours(c, o.idDemande)))
        throw new RefusMetier("Une analyse de compatibilité interne est en cours : la publication attend son résultat (paramètre).");
    }
    await c.query(
      `update public.recrutement_offres set statut = $2,
              date_publication = case when $2 = 'PUBLIEE' then coalesce(date_publication, (now() at time zone 'Europe/Paris')::date) else date_publication end,
              date_cloture = case when $2 = 'CLOTUREE' then (now() at time zone 'Europe/Paris')::date else date_cloture end
        where id = $1`,
      [id, statut],
    );
    if (o.idDemande) await c.query("update public.recrutement_demandes set derniere_action_le = now() where id = $1", [o.idDemande]);
    await tracer(
      { objet: "OFFRE", idObjet: id, action: "STATUT_OFFRE", auteur: a.utilisateur.id, ancienne: LIBELLES_STATUT_OFFRE[o.statut], nouvelle: LIBELLES_STATUT_OFFRE[statut], commentaire },
      c,
    );
    if (statut === "PUBLIEE" || statut === "CLOTUREE") notifier = () => alerterOffreManager(o.idManager, o, statut, a.utilisateur.id);
    const retrait = o.ouverte && (statut === "SUSPENDUE" || statut === "CLOTUREE");
    return {
      ok: true as const,
      message: `Offre ${LIBELLES_STATUT_OFFRE[statut].toLowerCase()}${retrait ? " : elle est automatiquement retirée de la cooptation." : "."}`,
    };
  });
  if (notifier) await (notifier as () => Promise<void>)();
  revalidatePath(CHEMIN);
  return r;
}
