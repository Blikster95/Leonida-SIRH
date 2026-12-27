import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { journaliserAction, sessionCourante } from "@/core/auth/session";
import { db } from "@/core/db";
import { aujourdhuiParis, idPositif } from "@/core/outils";
import type { ExportRgpd } from "./exportRgpd";

/*
 * Droit d'accès et à la portabilité (RGPD, art. 15 et 20).
 *   - MOI : la personne connectée, pour elle-même ; jamais en mode proxy.
 *   - SALARIE (matricule) et CANDIDAT (e-mail) : RH_ADMIN seulement, hors mode proxy, pour répondre à une demande.
 * NIR et IBAN ne sortent jamais ici (seule la route `donnees-sensibles` les déchiffre). Les données de tiers, comme l'identité
 * d'un candidat coopté, sont exclues (art. 15 §4 et 20 §4).
 */

type Section = {
  titre: string;
  /** Requête sur `$1` (matricule). Sans date convertie par le pilote : PostgreSQL produit lui-même le JSON. */
  sql: string;
  /** Réservée à l'export préparé par un RH_ADMIN, qui la relit avant remise. */
  relire?: boolean;
  /** Table d'une migration récente : section omise tant qu'elle n'existe pas. */
  siTable?: string;
};

const MASQUE = "Enregistré, masqué dans cet export";
const masque = (colonne: string) => `case when ${colonne} is not null then '${MASQUE}' end as ${colonne}`;
/** Évaluation du manager : communiquée au salarié une fois l'entretien finalisé. */
const FINALISE = "d.finalise_manager_le is not null";

const SECTIONS_SALARIE: Section[] = [
  {
    titre: "Identité et contrat",
    sql: `select id_collaborateur as matricule, nom, prenom, email, date_naissance, date_embauche, date_anciennete, date_fin_contrat, type_contrat,
                 statut_cadre, code_service, intitule_poste, niveau_classification, lieu_travail, salaire_brut_mensuel, taux_temps_travail, solde_cp, solde_rtt,
                 id_manager as matricule_manager, profil_acces, niveau_formation, competences_cles
            from public.collaborateurs where id_collaborateur = $1`,
  },
  {
    titre: "Dossier personnel",
    sql: `select civilite, nom_jeune_fille, situation_familiale, conjoint_nom, ${masque("numero_secu")}, departement_naissance, ville_naissance,
                 pays_naissance, adresse_1, adresse_2, code_postal, ville, telephone_perso, email_perso, urgence_nom, urgence_lien, urgence_telephone,
                 methode_remuneration, ${masque("iban")}, nom_banque, modifie_le
            from public.adp_dossiers_personnels where id_collaborateur = $1`,
  },
  { titre: "Personnes à charge", sql: "select nom, prenom, date_naissance from public.adp_personnes_a_charge where id_collaborateur = $1 order by id" },
  {
    titre: "Périodes de contrat",
    sql: `select type_contrat, date_debut, date_fin, code_service, intitule_poste, categorie, statut_cadre, etp, salaire_brut, essai_fin_prevue, lieu_travail, avenant_motif
            from public.adp_periodes_contrat where id_collaborateur = $1 order by date_debut`,
  },
  {
    titre: "Préparation de l'embauche",
    siTable: "public.parcours_embauches",
    // `rattache_le` vient de la migration 0061, appliquée avec la 0060.
    sql: `select date_initiale as arrivee_prevue_a_la_creation, cree_le, reporte_le, rattache_le as candidature_rattachee_le from public.parcours_embauches where id_collaborateur = $1`,
  },
  {
    titre: "Sorties",
    siTable: "public.parcours_sorties",
    sql: `select motif, statut, date_saisie, date_fin_saisie, ancienne_date_fin, annulee_le from public.parcours_sorties where id_collaborateur = $1 order by id`,
  },
  {
    titre: "Mutuelle et prévoyance",
    sql: `select date_debut, date_fin, mutuelle, motif_dispense, contrat_mutuelle, option_mutuelle, prevoyance, formule_prevoyance
            from public.adp_protection_periodes where id_collaborateur = $1 order by date_debut`,
  },
  {
    titre: "Documents (liste ; fichiers dans Mon dossier > Mes documents)",
    sql: `select categorie, libelle_autre, nom_fichier, taille_octets, message_salarie, statut, motif_refus, date_depot, date_validation, date_refus
            from public.adp_documents where matricule = $1 and statut <> 'TELEVERSEMENT' order by date_depot`,
  },
  {
    titre: "Demandes de documents",
    sql: `select type_document_code, libelle_autre, instructions, reponse_salarie, fichier_nom, statut, motif_refus, created_at, date_depot, date_traitement
            from public.adp_demandes_documents where salarie_id = $1 order by created_at`,
  },
  {
    titre: "Tickets RH",
    sql: "select numero_ticket, categorie, objet, statut, date_creation, date_cloture from public.adp_tickets where matricule_salarie = $1 order by date_creation",
  },
  {
    titre: "Échanges des tickets",
    sql: `select t.numero_ticket, case when m.auteur = $1 then 'Salarié' else 'Service RH' end as auteur, m.date_envoi, m.corps,
                 (select json_agg(p.nom_fichier) from public.adp_tickets_pieces p where p.id_message = m.id and p.complet) as pieces
            from public.adp_tickets_messages m join public.adp_tickets t on t.id = m.id_ticket
           where t.matricule_salarie = $1 order by m.date_envoi`,
  },
  {
    titre: "Absences et demandes",
    sql: `select d.type_demande, d.date_debut, d.demi_journee_debut, d.date_fin, d.demi_journee_fin, d.nb_jours_ouvres, d.nb_heures, d.statut, d.commentaire,
                 d.motif_refus, d.created_at, d.decided_at,
                 (select json_agg(j.nom_fichier) from public.gta_justificatifs j where j.id_demande = d.id) as justificatifs
            from public.gta_demandes d where d.id_collaborateur = $1 order by d.created_at`,
  },
  {
    titre: "Annulations d'absence",
    sql: `select a.motif, a.statut, a.motif_refus, a.demandee_le, a.decidee_le
            from public.gta_annulations a join public.gta_demandes d on d.id = a.id_demande where d.id_collaborateur = $1 order by a.demandee_le`,
  },
  {
    titre: "Compteurs de repos",
    sql: "select compteur, periode_debut, periode_fin, expire_le, acquis, ajustement, consomme, reprise, perdu from public.gta_compteurs_repos where id_collaborateur = $1 order by periode_debut, compteur",
  },
  {
    titre: "Compte épargne-temps et récupération",
    sql: `select (select solde_jours_cet from public.gta_compteurs_cet where id_collaborateur = $1) as solde_jours_cet,
                 (select solde_heures_recup from public.gta_compteurs_recup where id_collaborateur = $1) as solde_heures_recup`,
  },
  {
    titre: "Transferts vers le compte épargne-temps",
    sql: "select annee, jours_rtt, jours_jdr, jours_cp, total, cet_avant, cet_apres, created_at from public.gta_transferts_cet where id_collaborateur = $1 order by created_at",
  },
  {
    titre: "Régularisations de compteurs",
    sql: "select compteur, ancienne_valeur, nouvelle_valeur, ecart, motif, created_at from public.gta_regularisations where id_collaborateur = $1 order by created_at",
  },
  {
    titre: "Paie : variables des périodes validées (simulation pédagogique)",
    sql: `select p.annee, p.mois, v.heures_sup_nb, v.heures_sup_taux, v.prime_ponctuelle_montant, v.prime_ponctuelle_libelle,
                 v.jours_absence_non_remuneree, v.source_gta as importe_de_la_gta, v.updated_at as modifie_le
            from public.paie_variables v join public.paie_periodes p on p.id = v.id_periode and p.statut = 'VALIDEE'
           where v.id_collaborateur = $1 order by p.annee, p.mois`,
  },
  {
    // Le détail du calcul est mis à plat, sans les réglages de l'entreprise.
    titre: "Paie : bulletins des périodes validées (simulation pédagogique, sans valeur légale)",
    sql: `select p.annee, p.mois, p.date_validation, b.salaire_base, b.prime_anciennete, b.indemnite_transport, b.montant_heures_sup, b.prime_ponctuelle,
                 b.retenue_absences, b.brut_total, b.cotisations_salariales, b.cotisations_patronales, b.mutuelle_salariale, b.prevoyance_salariale,
                 b.tr_part_salariale, b.tr_part_employeur, b.net_a_payer, b.cout_employeur,
                 b.detail_json #>> '{contrat,type}' as type_contrat, b.detail_json #>> '{contrat,cycle}' as cycle, b.detail_json #> '{contrat,etp}' as etp,
                 b.detail_json #> '{contrat,salaireMensuel}' as salaire_mensuel_contrat, b.detail_json #> '{contrat,tauxHoraire}' as taux_horaire,
                 b.detail_json #>> '{contrat,ancienneteDepuis}' as anciennete_depuis, b.detail_json #> '{anciennete,annees}' as anciennete_annees,
                 b.detail_json #> '{anciennete,taux}' as anciennete_taux, b.detail_json #> '{presence,prorata}' as prorata_presence,
                 b.detail_json #> '{heuresSup,nombre}' as heures_sup_nb, b.detail_json #> '{heuresSup,majoration}' as heures_sup_taux,
                 b.detail_json #>> '{prime,libelle}' as prime_ponctuelle_libelle, b.detail_json #> '{absences,jours}' as jours_absence_non_remuneree,
                 b.detail_json #>> '{protection,mutuelle,option}' as mutuelle_option, b.detail_json #> '{protection,mutuelle,famille}' as mutuelle_famille,
                 b.detail_json #>> '{protection,prevoyance}' as prevoyance, b.detail_json #> '{titresRestaurant,nombre}' as titres_restaurant_nb,
                 b.detail_json #> '{bases_dsn,base_02}' as base_dsn_02, b.detail_json #> '{bases_dsn,base_03}' as base_dsn_03,
                 b.detail_json #> '{bases_dsn,base_31}' as base_dsn_31
            from public.paie_bulletins b join public.paie_periodes p on p.id = b.id_periode and p.statut = 'VALIDEE'
           where b.id_collaborateur = $1 order by p.annee, p.mois`,
  },
  {
    titre: "Entretiens",
    sql: `select k.nom as campagne, k.type_campagne, k.date_debut, k.date_cloture, d.statut, d.bilan_collaborateur, d.souhaits_mobilite, d.souhaits_formation,
                 d.souhaits_evolution, d.commentaire_collaborateur, d.vu_collaborateur_le, d.finalise_manager_le,
                 case when ${FINALISE} then d.bilan_manager end as bilan_manager, case when ${FINALISE} then d.note_globale end as note_globale
            from public.entretiens_dossiers d join public.entretiens_campagnes k on k.id = d.id_campagne where d.id_collaborateur = $1 order by k.date_debut`,
  },
  {
    titre: "Entretiens : compétences",
    sql: `select k.nom as campagne, r.libelle as competence, n.note_brute, n.commentaire
            from public.entretiens_notes_competences n join public.entretiens_dossiers d on d.id = n.id_entretien
            join public.entretiens_campagnes k on k.id = d.id_campagne join public.entretiens_competences_ref r on r.id = n.id_competence
           where d.id_collaborateur = $1 and ${FINALISE} order by k.date_debut, r.libelle`,
  },
  {
    titre: "Entretiens : objectifs",
    sql: `select k.nom as campagne, o.intitule, o.indicateur, o.echeance, o.poids_pct, o.statut, o.commentaire
            from public.entretiens_objectifs o join public.entretiens_dossiers d on d.id = o.id_entretien join public.entretiens_campagnes k on k.id = d.id_campagne
           where d.id_collaborateur = $1 and ${FINALISE} order by k.date_debut, o.id`,
  },
  {
    titre: "Entretiens non finalisés : évaluation provisoire du manager",
    relire: true,
    sql: `select k.nom as campagne, d.bilan_manager, d.note_globale
            from public.entretiens_dossiers d join public.entretiens_campagnes k on k.id = d.id_campagne
           where d.id_collaborateur = $1 and not (${FINALISE}) and (d.bilan_manager is not null or d.note_globale is not null)`,
  },
  {
    titre: "Potentiel (matrice 9-box)",
    relire: true,
    sql: "select potentiel, motif, updated_at from public.entretiens_potentiels where id_collaborateur = $1",
  },
  {
    titre: "Formation : demandes d'inscription",
    sql: `select f.reference, f.intitule as formation, s.date_debut as session_du, s.date_fin as session_au, d.statut, d.commentaire, d.created_at as demandee_le
            from public.formation_demandes_inscription d join public.formation_formations f on f.id = d.id_formation
            left join public.formation_sessions s on s.id = d.id_session where d.id_collaborateur = $1 order by d.created_at`,
  },
  {
    titre: "Formation : souhaits",
    sql: `select f.reference, f.intitule as formation, w.ajoute_le
            from public.formation_souhaits w join public.formation_formations f on f.id = w.id_formation where w.id_collaborateur = $1 order by w.ajoute_le`,
  },
  {
    // Coûts jamais communiqués au salarié. Besoin partagé : ses textes peuvent parler d'autres bénéficiaires, ils ne sortent pas.
    titre: "Formation : besoins (sans le nom ni les textes concernant d'autres salariés)",
    sql: `select b.reference, case when b.id_demandeur is distinct from $1 then 'Bénéficiaire' when x.moi then 'Demandeur et bénéficiaire' else 'Demandeur' end as role,
                 b.source, coalesce(f.intitule, b.intitule_libre) as formation, b.competence, b.motif, b.priorite, b.periode, b.statut, b.soumis_le, b.created_at,
                 case when not x.autres then b.justification end as justification, case when not x.autres then b.commentaire_manager end as commentaire_manager,
                 case when not x.autres then b.commentaire_rh end as commentaire_rh
            from public.formation_besoins b left join public.formation_formations f on f.id = b.id_formation
           cross join lateral (select coalesce(bool_or(z.id_collaborateur = $1), false) as moi, coalesce(bool_or(z.id_collaborateur <> $1), false) as autres
                                 from public.formation_besoins_beneficiaires z where z.id_besoin = b.id) x
           where b.id_demandeur = $1 or (x.moi and b.statut <> 'BROUILLON') order by b.created_at`,
  },
  {
    titre: "Formation : formations planifiées et suivies (attestations dans Formation > Mes formations)",
    sql: `select r.intitule as formation, r.statut, r.date_debut, r.date_fin_prevue, r.termine_le, r.annule_le, r.motif_arret, r.presence, r.resultat,
                 r.certification_obtenue, f.duree_heures,
                 (select json_agg(j.nom_fichier order by j.ajoute_le) from public.formation_justificatifs j where j.id_realisation = r.id) as justificatifs
            from public.formation_realisations r left join public.formation_formations f on f.id = r.id_formation
           where r.id_collaborateur = $1 and not r.liste_attente order by r.created_at`,
  },
  {
    titre: "Formation : notes de compétences",
    sql: "select competence, niveau as note_sur_10, source, motif, valide_le from public.formation_niveaux where id_collaborateur = $1 and valide order by competence",
  },
  {
    titre: "Formation : historique des notes de compétences",
    sql: `select competence, ancienne, nouvelle, source, motif, date_effet
            from public.formation_notes_historique where id_collaborateur = $1 order by date_effet, id`,
  },
  {
    titre: "Formation : auto-évaluations",
    sql: "select competence, niveau as note_sur_10, commentaire, modifie_le from public.formation_auto_evaluations where id_collaborateur = $1 order by competence",
  },
  {
    titre: "Formation : modules e-learning proposés",
    sql: `select p.reference, p.titre, p.competence, p.niveau_atteste, p.objectifs, p.public_cible, p.prerequis, p.duree_minutes, p.format, p.plan, p.evaluation,
                 p.temps_prepa_estime, p.temps_prepa_consomme, p.date_cible, p.statut, p.commentaire_manager, p.commentaire_rh, p.soumise_le, p.created_at,
                 (select json_agg(s.nom_fichier order by s.ajoute_le) from public.formation_supports s where s.id_proposition = p.id) as supports
            from public.formation_propositions p where p.id_auteur = $1 order by p.created_at`,
  },
  { titre: "Formation : rôle dans l'équipe formation", sql: "select role, ajoute_le from public.formation_equipe where id_collaborateur = $1" },
  {
    // Jamais montrées au salarié dans l'application : décision en cours, ou refusée.
    titre: "Formation : notes proposées non validées",
    relire: true,
    sql: `select competence, ancienne, nouvelle, source, motif, commentaire, statut, commentaire_validation, created_at
            from public.formation_notes_demandes where id_collaborateur = $1 and statut <> 'VALIDEE' order by created_at`,
  },
  {
    titre: "Formation : inscriptions en liste d'attente",
    relire: true,
    sql: "select intitule as formation, statut, created_at from public.formation_realisations where id_collaborateur = $1 and liste_attente order by created_at",
  },
  {
    titre: "Cooptations déposées (sans l'identité des candidats)",
    sql: `select o.intitule as offre, c.relation, c.statut, c.prime_montant, c.depose_le
            from public.recrutement_cooptations c join public.recrutement_offres o on o.id = c.id_offre where c.id_coopteur = $1 order by c.depose_le`,
  },
  {
    titre: "Demandes de recrutement",
    sql: "select reference, intitule, code_service, statut, justification, informations, reponse_manager, created_at from public.recrutement_demandes where id_demandeur = $1 order by created_at",
  },
  { titre: "Messages envoyés", sql: "select objet, corps, envoye_le from public.messages_envois where id_expediteur = $1 order by envoye_le" },
  {
    titre: "Notifications reçues (sans leur texte, qui peut citer d'autres personnes)",
    sql: "select module, genere_le, lu from public.alertes where id_destinataire = $1 and id_expediteur is null order by genere_le",
  },
  {
    titre: "Compte d'accès",
    sql: `select a.created_at as cree_le, exists (select 1 from public.comptes_2fa f where f.id_collaborateur = $1 and f.active_le is not null) as double_authentification
            from public.comptes_acces a where a.id_collaborateur = $1`,
  },
  {
    titre: "Liens d'activation du compte",
    siTable: "public.comptes_activations",
    sql: "select cree_le, expire_le, utilise_le, annule_le from public.comptes_activations where id_collaborateur = $1 order by cree_le",
  },
];

/** Sur `$1` (candidatures) et `$2` (cooptations). La personne à l'origine d'une cooptation n'est pas nommée. */
const SECTIONS_CANDIDAT: Section[] = [
  {
    titre: "Candidatures",
    sql: `select k.id as numero, o.intitule as offre, k.nom, k.prenom, k.email, k.telephone, k.linkedin, k.source, k.plateforme, k.origine_donnees, k.information_le,
                 k.information_moyen, k.statut, k.motif_refus, k.motif_refus_code, k.decision_validee_le as decision_humaine_le, k.date_prise_poste, k.created_at,
                 k.dernier_contact_le
            from public.recrutement_candidatures k left join public.recrutement_offres o on o.id = k.id_offre where k.id = any ($1::bigint[]) order by k.id`,
  },
  {
    titre: "Cooptations",
    sql: `select c.id as numero, o.intitule as offre, c.candidat_nom as nom, c.candidat_prenom as prenom, c.candidat_email as email, c.candidat_telephone as telephone,
                 c.candidat_linkedin as linkedin, c.statut, c.motif_refus, c.depose_le, c.dernier_contact_le
            from public.recrutement_cooptations c join public.recrutement_offres o on o.id = c.id_offre where c.id = any ($2::bigint[]) order by c.id`,
  },
  {
    titre: "Fichiers (à joindre depuis la fiche du candidat)",
    sql: `select * from (select 'Candidature ' || id_candidature as dossier, type, nom_fichier, ajoute_le from public.recrutement_documents where id_candidature = any ($1::bigint[])
          union all select 'Cooptation ' || id_cooptation, 'CV', nom_fichier, created_at from public.recrutement_cv where id_cooptation = any ($2::bigint[])) f order by ajoute_le`,
  },
  {
    titre: "Entretiens",
    sql: "select id_candidature as candidature, type, debut, duree_minutes, modalite, lieu, statut from public.recrutement_entretiens where id_candidature = any ($1::bigint[]) order by debut",
  },
  {
    titre: "Évaluations et avis",
    relire: true,
    sql: `select * from (select 'Candidature ' || id as dossier, evaluation as texte, null::text as avis from public.recrutement_candidatures where id = any ($1::bigint[]) and evaluation is not null
          union all select 'Cooptation ' || id, evaluation, null from public.recrutement_cooptations where id = any ($2::bigint[]) and evaluation is not null
          union all select 'Candidature ' || id_candidature || ', entretien', compte_rendu, null from public.recrutement_entretiens
                     where id_candidature = any ($1::bigint[]) and compte_rendu is not null
          union all select 'Candidature ' || e.id_candidature || ', intervenant', i.evaluation, i.avis
                      from public.recrutement_entretien_intervenants i join public.recrutement_entretiens e on e.id = i.id_entretien
                     where e.id_candidature = any ($1::bigint[]) and (i.evaluation is not null or i.avis is not null)) v order by dossier`,
  },
  {
    titre: "Présentation par la personne qui a coopté",
    relire: true,
    sql: "select id as cooptation, relation, relation_precision, motivation, commentaire from public.recrutement_cooptations where id = any ($2::bigint[]) order by id",
  },
  {
    titre: "Commentaires et échanges",
    relire: true,
    sql: "select id_candidature as candidature, type, contenu, cree_le from public.recrutement_candidature_notes where id_candidature = any ($1::bigint[]) order by cree_le",
  },
  {
    titre: "Historique des étapes",
    sql: `select objet, id_objet as numero, action, ancienne_valeur, nouvelle_valeur, cree_le from public.recrutement_historique
           where (objet = 'CANDIDATURE' and id_objet = any ($1::bigint[])) or (objet = 'COOPTATION' and id_objet = any ($2::bigint[])) order by cree_le`,
  },
];

const DROITS =
  "Vous pouvez demander la rectification, l'effacement ou la limitation de vos données, vous opposer à leur traitement, et réclamer auprès de la CNIL (cnil.fr). Adressez-vous au service RH.";

/** `condition` : toujours vraie ; elle donne un type à chaque paramètre, même à celui qu'une section n'utilise pas. */
async function lire(sections: Section[], valeurs: unknown[], condition = "true") {
  const donnees: ExportRgpd["donnees"] = [];
  for (const { titre, sql, relire, siTable } of sections) {
    if (siTable && !(await db().query<{ ok: boolean }>("select to_regclass($1) is not null as ok", [siTable])).rows[0].ok) continue;
    const { rows } = await db().query<{ j: Record<string, unknown>[] }>(`select coalesce(json_agg(row_to_json(t)), '[]'::json) as j from (${sql}) t where ${condition}`, valeurs);
    donnees.push({ titre, ...(relire && { relire }), lignes: rows[0].j });
  }
  return donnees;
}

async function exporterSalarie(id: number, parRh: boolean): Promise<ExportRgpd | null> {
  const { rowCount } = await db().query("select 1 from public.collaborateurs where id_collaborateur = $1", [id]);
  if (!rowCount) return null;
  return {
    format: "leonida-rgpd-1",
    genere_le: new Date().toISOString(),
    personne: `Salarié, matricule ${id}`,
    information: {
      finalites: "Gestion administrative du personnel, des temps, de la paie (simulation pédagogique), des entretiens, de la formation et du recrutement.",
      base_legale: "Exécution du contrat de travail et obligations légales de l'employeur.",
      destinataires: "Vous-même, votre manager pour ce qui concerne l'équipe, le service RH et les hébergeurs Supabase et Vercel.",
      conservation: "Durée du contrat, puis 3 ans après la sortie.",
      source: "Vous-même et votre employeur.",
      droits: DROITS,
    },
    donnees: await lire(SECTIONS_SALARIE.filter((s) => parRh || !s.relire), [id]),
  };
}

async function exporterCandidat(email: string): Promise<{ contenu: ExportRgpd; candidatures: number; cooptations: number } | null> {
  const { rows } = await db().query<{ candidatures: string[]; cooptations: string[]; mois: number }>(
    `select d.candidatures::text[] as candidatures, d.cooptations::text[] as cooptations,
            coalesce((select (valeur #>> '{}')::int from public.recrutement_parametres where cle = 'retention_candidatures_mois'), 24) as mois
       from public.rgpd_dossiers_candidat($1) d`,
    [email],
  );
  const { candidatures, cooptations, mois } = rows[0];
  if (!candidatures.length && !cooptations.length) return null;
  return {
    candidatures: candidatures.length,
    cooptations: cooptations.length,
    contenu: {
      format: "leonida-rgpd-1",
      genere_le: new Date().toISOString(),
      personne: "Candidat",
      information: {
        finalites: "Examen des candidatures et gestion du recrutement.",
        base_legale: "Mesures précontractuelles et intérêt légitime de l'employeur à recruter.",
        destinataires: "Service recrutement, managers et intervenants des entretiens, hébergeurs Supabase et Vercel.",
        conservation: `${mois} mois après le dernier contact, puis anonymisation.`,
        source: "Indiquée pour chaque candidature (source et origine des données).",
        decision_automatisee: "Aucune : toute décision finale est prise par une personne après examen.",
        droits: DROITS,
      },
      donnees: await lire(SECTIONS_CANDIDAT, [candidatures, cooptations], "cardinality($1::bigint[]) + cardinality($2::bigint[]) > 0"),
    },
  };
}

/** `POST /api/rgpd/export` : `{ type: "MOI" | "SALARIE" | "CANDIDAT", matricule?, email? }`. Sans trace `RGPD_EXPORT`, rien n'est remis. */
export async function exporterDonneesPersonnelles(request: NextRequest) {
  const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status, headers: { "Cache-Control": "no-store" } });
  const s = await sessionCourante();
  if (!s) return refus("Authentification requise.", 401);
  if (s.simulation) return refus("Export impossible en mode proxy : quittez la simulation.", 403);
  const corps = (await request.json().catch(() => null)) as { type?: unknown; matricule?: unknown; email?: unknown } | null;
  const type = ["MOI", "SALARIE", "CANDIDAT"].find((t) => t === corps?.type);
  if (!type) return refus("Demande invalide.", 400);
  if (type !== "MOI" && s.reel.role !== "RH_ADMIN") return refus("Export réservé à la personne concernée ou à un administrateur RH.", 403);
  try {
    let contenu: ExportRgpd | null;
    let trace: Parameters<typeof journaliserAction>[0];
    if (type === "CANDIDAT") {
      const email = typeof corps?.email === "string" ? corps.email.trim().slice(0, 254) : "";
      if (!email) return refus("Saisissez l'adresse e-mail du candidat.", 400);
      const r = await exporterCandidat(email);
      contenu = r?.contenu ?? null;
      trace = { action: "RGPD_EXPORT", ressource: { type: "candidat" }, metadata: { candidatures: r?.candidatures ?? 0, cooptations: r?.cooptations ?? 0 } };
    } else {
      const id = type === "MOI" ? s.reel.id : idPositif(corps?.matricule);
      if (!id) return refus("Saisissez un matricule valide.", 400);
      contenu = await exporterSalarie(id, type === "SALARIE");
      trace = { action: "RGPD_EXPORT", ressource: { type: "compte", id }, metadata: { demande: type === "MOI" ? "personne_concernee" : "service_rh" } };
    }
    if (!contenu) return refus("Aucun dossier trouvé.", 404);
    if (!(await journaliserAction(trace))) return refus("Journal d'audit indisponible : export annulé.", 503);
    return NextResponse.json(contenu, {
      headers: { "Cache-Control": "no-store", "Content-Disposition": `attachment; filename="donnees-personnelles-${aujourdhuiParis()}.json"` },
    });
  } catch (e) {
    console.error("exporterDonneesPersonnelles :", e instanceof Error ? e.message : "erreur inconnue");
    return refus("Export impossible : erreur technique.", 500);
  }
}
