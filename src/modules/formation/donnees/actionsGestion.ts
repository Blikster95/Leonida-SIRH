"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PoolClient } from "pg";
import { SERVICES } from "@/core/auth/identite";
import { db } from "@/core/db";
import { DATE_ISO, idPositif } from "@/core/outils";
import { lireCatalogue, lireFiltres } from "./catalogue";
import { rejouerAutomatismes } from "./automatismes";
import { lireAcces } from "./droits";
import { tracer } from "./historique";
import { erreursPublication } from "./publication";
import { notifier } from "./notifications";
import { decimal, echec, prochaineReference, RefusMetier, texte, transaction } from "./transaction";
import {
  LIBELLES_MODALITE,
  LIBELLES_ORIGINE,
  LIBELLES_STATUT_FORMATION,
  MODALITES,
  ORIGINES,
  STATUTS_FORMATION,
  TYPES_CONTRAT,
  TYPES_LISTE,
  type EtatAction,
  type Modalite,
  type Origine,
  type StatutFormation,
  type TypeListe,
} from "./types";

/*
 * Gestion du catalogue par l'équipe formation (F1-10 à F1-15) : fiches, statuts (brouillon, publiée, suspendue,
 * archivée), sessions, listes paramétrables et export. Droits recalculés à chaque appel ; chaque action clé est
 * tracée (auteur, date, ancienne et nouvelle valeur, commentaire).
 */

const CHEMIN = "/formation";

async function exiger(droit: "gestion" | "parametrage") {
  const a = await lireAcces();
  if (!a[droit]) throw new Error("Action réservée à l’équipe formation.");
  return a;
}

// --- Fiche formation ----------------------------------------------------------------------------------
type Saisie = {
  intitule: string;
  idTheme: number | null;
  certifiante: boolean;
  certifIntitule: string | null;
  certifOrganisme: string | null;
  certifValiditeMois: number | null;
  origine: Origine;
  modalite: Modalite;
  idModaliteDetail: number | null;
  idLangue: number | null;
  dureeHeures: number | null;
  description: string;
  publicCible: string;
  prerequis: string;
  competences: string[];
  niveauCible: number | null;
  idOrganisme: number | null;
  formateur: string | null;
  coutParticipant: number | null;
  servicesCibles: string[];
  contratsCibles: string[];
};

const LIBELLES_CHAMPS: Record<keyof Saisie, string> = {
  intitule: "Intitulé",
  idTheme: "Thème",
  idModaliteDetail: "Modalité détaillée",
  certifiante: "Certifiante",
  certifIntitule: "Certification",
  certifOrganisme: "Organisme certificateur",
  certifValiditeMois: "Validité de la certification",
  origine: "Origine",
  modalite: "Modalité",
  idLangue: "Langue",
  dureeHeures: "Durée",
  description: "Description et objectifs",
  publicCible: "Public cible",
  prerequis: "Prérequis",
  competences: "Compétences visées",
  niveauCible: "Niveau cible",
  idOrganisme: "Organisme",
  formateur: "Formateur ou auteur",
  coutParticipant: "Coût par participant",
  servicesCibles: "Services visés",
  contratsCibles: "Contrats visés",
};

async function lireSaisie(f: FormData): Promise<{ s: Saisie; erreurs: Record<string, string> }> {
  const erreurs: Record<string, string> = {};
  const opt = (k: string) => texte(f, k) || null;
  const idListe = (k: string) => (texte(f, k) ? idPositif(texte(f, k)) : null);
  const s: Saisie = {
    intitule: texte(f, "intitule").slice(0, 150),
    idTheme: idListe("theme"),
    certifiante: f.get("certifiante") === "on",
    certifIntitule: opt("certifIntitule")?.slice(0, 150) ?? null,
    certifOrganisme: opt("certifOrganisme")?.slice(0, 120) ?? null,
    certifValiditeMois: texte(f, "certifValiditeMois") ? Number(texte(f, "certifValiditeMois")) : null,
    origine: (ORIGINES as readonly string[]).includes(texte(f, "origine")) ? (texte(f, "origine") as Origine) : "EXTERNE",
    modalite: (MODALITES as readonly string[]).includes(texte(f, "modalite")) ? (texte(f, "modalite") as Modalite) : "PRESENTIEL",
    idModaliteDetail: idListe("modaliteDetail"),
    idLangue: idListe("langue"),
    dureeHeures: decimal(texte(f, "duree")),
    description: texte(f, "description").slice(0, 4000),
    publicCible: texte(f, "publicCible").slice(0, 1000),
    prerequis: texte(f, "prerequis").slice(0, 1000),
    competences: [...new Set(f.getAll("competences").map((x) => String(x).trim()).filter(Boolean))].slice(0, 15),
    niveauCible: texte(f, "niveauCible") ? Number(texte(f, "niveauCible")) : null,
    idOrganisme: idListe("organisme"),
    formateur: opt("formateur")?.slice(0, 120) ?? null,
    coutParticipant: decimal(texte(f, "cout")),
    servicesCibles: [...new Set(f.getAll("services").map(String).filter((x) => /^[A-Z0-9_-]{1,20}$/.test(x)))],
    contratsCibles: f.getAll("contrats").map(String).filter((x) => (TYPES_CONTRAT as readonly string[]).includes(x)),
  };
  if (s.intitule.length < 3) erreurs.intitule = "Intitulé obligatoire (3 caractères au moins).";
  if (s.dureeHeures !== null && (!Number.isFinite(s.dureeHeures) || s.dureeHeures <= 0 || s.dureeHeures > 999)) erreurs.duree = "Durée en heures entre 0,5 et 999.";
  if (s.niveauCible !== null && !(Number.isInteger(s.niveauCible) && s.niveauCible >= 1 && s.niveauCible <= 10)) erreurs.niveauCible = "Niveau cible entre 1 et 10.";
  if (s.certifValiditeMois !== null && !(Number.isInteger(s.certifValiditeMois) && s.certifValiditeMois >= 1 && s.certifValiditeMois <= 240))
    erreurs.certifValiditeMois = "Validité en mois entre 1 et 240.";
  if (s.coutParticipant !== null && (!Number.isFinite(s.coutParticipant) || s.coutParticipant < 0 || s.coutParticipant > 99999999)) erreurs.cout = "Coût invalide.";
  if (s.certifiante && (!s.certifIntitule || !s.certifOrganisme)) erreurs.certifIntitule = "Une formation certifiante indique sa certification et l’organisme certificateur (RG-02).";
  if (s.competences.length) {
    const { rows } = await db().query<{ n: number }>("select count(*)::int as n from public.formation_competences where competence = any($1)", [s.competences]);
    if (rows[0].n !== s.competences.length) erreurs.competences = "Choisissez les compétences dans le référentiel.";
  }
  return { s, erreurs };
}


const COLONNES_SAISIE = `intitule, id_theme, certifiante, certif_intitule, certif_organisme, certif_validite_mois, origine, modalite, id_langue,
  duree_heures, description, public_cible, prerequis, competences, niveau_cible, id_organisme, formateur, cout_participant,
  services_cibles, contrats_cibles, id_modalite_detail`;
const valeursSaisie = (s: Saisie) => [
  s.intitule, s.idTheme, s.certifiante, s.certifiante ? s.certifIntitule : null, s.certifiante ? s.certifOrganisme : null,
  s.certifiante ? s.certifValiditeMois : null, s.origine, s.modalite, s.idLangue, s.dureeHeures, s.description, s.publicCible,
  s.prerequis, s.competences, s.niveauCible, s.idOrganisme, s.formateur, s.coutParticipant, s.servicesCibles, s.contratsCibles,
  s.idModaliteDetail,
];

/** Champs pointant vers une liste paramétrable : l'historique en garde le libellé, pas l'identifiant (CF-22, CF-59). */
const CHAMPS_LISTE: (keyof Saisie)[] = ["idTheme", "idLangue", "idOrganisme", "idModaliteDetail"];

/** Libellés des éléments de liste cités par une modification (valeurs avant et après). */
async function lireLibellesListes(c: PoolClient, ids: unknown[]): Promise<Map<number, string>> {
  const valides = [...new Set(ids.map(Number).filter((x) => Number.isSafeInteger(x) && x > 0))];
  if (!valides.length) return new Map();
  const { rows } = await c.query<{ id: number; libelle: string }>("select id::int as id, libelle from public.formation_listes where id = any($1::bigint[])", [valides]);
  return new Map(rows.map((r) => [r.id, r.libelle]));
}

/** Valeur lisible d'un champ pour l'historique. */
const lisible = (k: keyof Saisie, v: unknown, listes: Map<number, string> = new Map()) => {
  if (v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length)) return "—";
  if (CHAMPS_LISTE.includes(k)) return listes.get(Number(v)) ?? `Valeur supprimée (n° ${String(v)})`;
  if (k === "servicesCibles" && Array.isArray(v)) return v.map((x) => SERVICES[String(x)]?.libelle ?? String(x)).join(", ");
  if (k === "origine") return LIBELLES_ORIGINE[v as Origine];
  if (k === "modalite") return LIBELLES_MODALITE[v as Modalite];
  if (typeof v === "boolean") return v ? "Oui" : "Non";
  if (Array.isArray(v)) return v.join(", ");
  const t = String(v);
  return t.length > 120 ? `${t.slice(0, 117)}…` : t;
};

/** Crée (brouillon) ou modifie une fiche formation ; la modification incrémente la version et trace chaque champ changé. */
export async function enregistrerFormation(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exiger("gestion");
  const id = texte(f, "id") ? idPositif(texte(f, "id")) : null;
  if (texte(f, "id") && !id) return echec("Formation invalide.");
  const { s, erreurs } = await lireSaisie(f);
  if (Object.keys(erreurs).length) return echec("Corrigez les champs signalés.", erreurs);

  const r = await transaction(async (c) => {
    if (!id) {
      const reference = await prochaineReference(c, "FOR", "formation_formations");
      const { rows } = await c.query<{ id: number }>(
        `insert into public.formation_formations (reference, ${COLONNES_SAISIE}, created_by)
         values ($1, ${valeursSaisie(s).map((_, i) => `$${i + 2}`).join(", ")}, $${valeursSaisie(s).length + 2}) returning id::int as id`,
        [reference, ...valeursSaisie(s), a.utilisateur.id],
      );
      await tracer({ objet: "FORMATION", idObjet: rows[0].id, action: "CREATION", auteur: a.utilisateur.id, nouvelle: `${reference} – ${s.intitule} (brouillon)` }, c);
      return { ok: true as const, message: `Formation ${reference} créée en brouillon.`, id: rows[0].id };
    }
    const { rows: avant } = await c.query<Record<string, unknown>>(
      `select intitule, id_theme::int as "idTheme", certifiante, certif_intitule as "certifIntitule", certif_organisme as "certifOrganisme",
              certif_validite_mois as "certifValiditeMois", origine, modalite, id_langue::int as "idLangue", duree_heures::float8 as "dureeHeures",
              description, public_cible as "publicCible", prerequis, competences, niveau_cible as "niveauCible", id_organisme::int as "idOrganisme",
              formateur, cout_participant::float8 as "coutParticipant", services_cibles as "servicesCibles", contrats_cibles as "contratsCibles", id_modalite_detail::int as "idModaliteDetail", statut
         from public.formation_formations where id = $1 for update`,
      [id],
    );
    if (!avant[0]) throw new RefusMetier("Formation introuvable.");
    if (avant[0].statut === "ARCHIVEE") throw new RefusMetier("Une formation archivée n’est plus modifiable : remettez-la en brouillon.");
    if (avant[0].statut === "PUBLIEE") {
      const manque = erreursPublication(s);
      if (Object.keys(manque).length) throw new RefusMetier(`Une formation publiée doit rester complète : ${Object.keys(manque).length} champ(s) à compléter (signalés sous chaque champ).`, manque);
    }
    const changes = (Object.keys(LIBELLES_CHAMPS) as (keyof Saisie)[]).filter((k) => {
      const x = avant[0][k];
      const y = k.startsWith("certif") && k !== "certifiante" && !s.certifiante ? null : s[k];
      return JSON.stringify(Array.isArray(x) ? [...x].sort() : (x ?? null)) !== JSON.stringify(Array.isArray(y) ? [...y].sort() : (y ?? null));
    });
    if (!changes.length) return { ok: true as const, message: "Aucune modification à enregistrer.", id };
    await c.query(
      `update public.formation_formations set (${COLONNES_SAISIE}) = (${valeursSaisie(s).map((_, i) => `$${i + 2}`).join(", ")}),
              version = version + 1, updated_at = now() where id = $1`,
      [id, ...valeursSaisie(s)],
    );
    const listes = await lireLibellesListes(c, CHAMPS_LISTE.flatMap((k) => [avant[0][k], s[k]]));
    for (const k of changes)
      await tracer({ objet: "FORMATION", idObjet: id, action: "MODIFICATION", auteur: a.utilisateur.id, ancienne: `${LIBELLES_CHAMPS[k]} : ${lisible(k, avant[0][k], listes)}`, nouvelle: lisible(k, s[k], listes) }, c);
    return { ok: true as const, message: `Fiche enregistrée (${changes.length} champ(s) modifié(s)).`, id };
  });
  revalidatePath(CHEMIN);
  if (r.ok && !id) redirect(`/formation?onglet=gestion&formation=${r.id}`);
  return r.ok ? { ok: true, message: r.message } : r;
}

/** Transitions autorisées (EB § 4.3). L'archivage garde la formation dans l'historique des salariés. */
const TRANSITIONS: Record<StatutFormation, StatutFormation[]> = {
  BROUILLON: ["PUBLIEE", "ARCHIVEE"],
  PUBLIEE: ["SUSPENDUE", "ARCHIVEE"],
  SUSPENDUE: ["PUBLIEE", "ARCHIVEE"],
  ARCHIVEE: ["BROUILLON"],
};

export async function changerStatutFormation(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exiger("gestion");
  const id = idPositif(texte(f, "id"));
  const statut = texte(f, "statut") as StatutFormation;
  const commentaire = texte(f, "commentaire").slice(0, 1000) || null;
  if (!id || !(STATUTS_FORMATION as readonly string[]).includes(statut)) return echec("Changement de statut invalide.");
  if ((statut === "SUSPENDUE" || statut === "ARCHIVEE") && !commentaire) return echec("Indiquez le motif de la suspension ou de l’archivage.");
  const r = await transaction(async (c) => {
    const { rows } = await c.query<{ statut: StatutFormation; intitule: string; idTheme: number | null; duree: number | null; description: string; publicCible: string; origine: Origine; idOrganisme: number | null; formateur: string | null; certifiante: boolean; certifIntitule: string | null; certifOrganisme: string | null }>(
      `select statut, intitule, id_theme as "idTheme", duree_heures as duree, description, public_cible as "publicCible", origine,
              id_organisme as "idOrganisme", formateur, certifiante, certif_intitule as "certifIntitule", certif_organisme as "certifOrganisme"
         from public.formation_formations where id = $1 for update`,
      [id],
    );
    const x = rows[0];
    if (!x) throw new RefusMetier("Formation introuvable.");
    if (!TRANSITIONS[x.statut].includes(statut)) throw new RefusMetier(`Passage de « ${LIBELLES_STATUT_FORMATION[x.statut]} » à « ${LIBELLES_STATUT_FORMATION[statut]} » impossible.`);
    if (statut === "PUBLIEE") {
      const manque = erreursPublication({ idTheme: x.idTheme, dureeHeures: x.duree, description: x.description, publicCible: x.publicCible, origine: x.origine, idOrganisme: x.idOrganisme, formateur: x.formateur, certifiante: x.certifiante, certifIntitule: x.certifIntitule, certifOrganisme: x.certifOrganisme });
      if (Object.keys(manque).length) throw new RefusMetier(`Publication impossible : ${Object.keys(manque).length} champ(s) à compléter, signalés dans la fiche ci-dessous.`, manque);
    }
    await c.query(
      `update public.formation_formations set statut = $2, updated_at = now(), publiee_le = case when $2 = 'PUBLIEE' then coalesce(publiee_le, now()) else publiee_le end where id = $1`,
      [id, statut],
    );
    await tracer({ objet: "FORMATION", idObjet: id, action: "STATUT", auteur: a.utilisateur.id, ancienne: LIBELLES_STATUT_FORMATION[x.statut], nouvelle: LIBELLES_STATUT_FORMATION[statut], commentaire }, c);
    return { ok: true as const, message: `« ${x.intitule} » : ${LIBELLES_STATUT_FORMATION[statut].toLowerCase()}.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

// --- Sessions (F1-11) ---------------------------------------------------------------------------------
export async function enregistrerSession(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exiger("gestion");
  const idFormation = idPositif(texte(f, "formation"));
  const id = texte(f, "id") ? idPositif(texte(f, "id")) : null;
  const debut = texte(f, "debut");
  const fin = texte(f, "fin") || debut;
  const cloture = texte(f, "cloture") || null;
  const places = Number(texte(f, "places"));
  const lieu = texte(f, "lieu").slice(0, 150) || null;
  const lien = texte(f, "lien").slice(0, 300) || null;
  if (!idFormation || (texte(f, "id") && !id)) return echec("Session invalide.");
  const erreurs: Record<string, string> = {};
  if (!DATE_ISO.test(debut)) erreurs.debut = "Date de début obligatoire.";
  if (!DATE_ISO.test(fin) || fin < debut) erreurs.fin = "La date de fin suit la date de début.";
  if (cloture && (!DATE_ISO.test(cloture) || cloture > debut)) erreurs.cloture = "La clôture des inscriptions précède le début.";
  if (!Number.isInteger(places) || places < 1 || places > 500) erreurs.places = "Nombre de places entre 1 et 500.";
  if (lien && !/^https:\/\/[^\s]+$/i.test(lien)) erreurs.lien = "Le lien commence par https://.";
  if (!lieu && !lien) erreurs.lieu = "Indiquez un lieu ou un lien de connexion.";
  if (Object.keys(erreurs).length) return echec("Corrigez les champs signalés.", erreurs);

  const r = await transaction(async (c) => {
    const resume = `${debut}${fin !== debut ? ` au ${fin}` : ""}, ${places} places, ${lieu ?? lien}${cloture ? `, inscriptions jusqu’au ${cloture}` : ""}`;
    if (id) {
      const { rows } = await c.query<{ avant: string; reservees: number }>(
        `select concat(date_debut, case when date_fin <> date_debut then ' au ' || date_fin end, ', ', places, ' places, ', coalesce(lieu, lien), case when cloture_inscriptions is not null then ', inscriptions jusqu’au ' || cloture_inscriptions end) as avant,
                (select count(*)::int from public.formation_demandes_inscription d where d.id_session = s.id and d.statut in ('TRANSMISE', 'VALIDEE_MANAGER', 'ACCEPTEE')) as reservees
           from public.formation_sessions s where id = $1 and id_formation = $2 and not annulee for update`,
        [id, idFormation],
      );
      if (!rows[0]) throw new RefusMetier("Session introuvable ou annulée.");
      if (places < rows[0].reservees) throw new RefusMetier(`${rows[0].reservees} demande(s) déjà positionnée(s) : gardez au moins autant de places.`);
      await c.query(
        "update public.formation_sessions set date_debut = $3, date_fin = $4, lieu = $5, lien = $6, places = $7, cloture_inscriptions = $8 where id = $1 and id_formation = $2",
        [id, idFormation, debut, fin, lieu, lien, places, cloture],
      );
      await tracer({ objet: "FORMATION", idObjet: idFormation, action: "SESSION_MODIFICATION", auteur: a.utilisateur.id, ancienne: rows[0].avant, nouvelle: resume }, c);
      // CF-56 : inscrits (demandes positionnées et formations planifiées) informés d'un changement de date, de lieu ou de lien.
      if (rows[0].avant !== resume) {
        const { rows: inscrits } = await c.query<{ id: number; intitule: string }>(
          `select distinct x.id, f.intitule from (
              select d.id_collaborateur as id from public.formation_demandes_inscription d where d.id_session = $1 and d.statut in ('TRANSMISE', 'VALIDEE_MANAGER', 'ACCEPTEE')
              union select r.id_collaborateur from public.formation_realisations r where r.id_session = $1 and r.statut in ('A_PLANIFIER', 'PLANIFIE', 'EN_COURS')
            ) x cross join public.formation_formations f where f.id = $2`,
          [id, idFormation],
        );
        await c.query(
          "update public.formation_realisations set date_debut = $2, date_fin_prevue = $3, rappel_debut_le = null, updated_at = now() where id_session = $1 and statut in ('PLANIFIE', 'A_PLANIFIER')",
          [id, debut, fin],
        );
        return { ok: true as const, message: `Session modifiée.${inscrits.length ? ` ${inscrits.length} inscrit(s) informé(s).` : ""}`, inscrits, resume, avant: rows[0].avant };
      }
      return { ok: true as const, message: "Session modifiée." };
    }
    const { rowCount } = await c.query(
      `insert into public.formation_sessions (id_formation, date_debut, date_fin, lieu, lien, places, cloture_inscriptions)
       select $1, $2, $3, $4, $5, $6, $7 where exists (select 1 from public.formation_formations where id = $1 and statut <> 'ARCHIVEE')`,
      [idFormation, debut, fin, lieu, lien, places, cloture],
    );
    if (!rowCount) throw new RefusMetier("Formation introuvable ou archivée.");
    await tracer({ objet: "FORMATION", idObjet: idFormation, action: "SESSION_AJOUT", auteur: a.utilisateur.id, nouvelle: resume }, c);
    return { ok: true as const, message: "Session ajoutée." };
  });
  if (r.ok && "inscrits" in r && r.inscrits?.length)
    await notifier(
      r.inscrits.map((x) => x.id),
      "ORANGE",
      `Session modifiée : ${r.inscrits[0].intitule}`.slice(0, 120),
      `/formation?formation=${idFormation}`,
      `La session a changé.\n\nAvant : ${r.avant}\nMaintenant : ${r.resume}`,
    );
  if (r.ok) await rejouerAutomatismes();
  revalidatePath(CHEMIN);
  return r.ok ? { ok: true, message: r.message } : r;
}

/** Annulation d'une session avec motif (liste paramétrable) ; les demandes positionnées sont informées. */
export async function annulerSession(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exiger("gestion");
  const id = idPositif(texte(f, "id"));
  const idMotif = idPositif(texte(f, "motif"));
  const precision = texte(f, "precision").slice(0, 500) || null;
  if (!id) return echec("Session invalide.");
  if (!idMotif) return echec("Choisissez le motif d’annulation.");
  const r = await transaction(async (c) => {
    const { rows } = await c.query<{ idFormation: number; intitule: string; debut: string; motif: string | null }>(
      `select s.id_formation::int as "idFormation", f.intitule, s.date_debut::text as debut,
              (select libelle from public.formation_listes where id = $2 and type = 'MOTIF_ANNULATION') as motif
         from public.formation_sessions s join public.formation_formations f on f.id = s.id_formation where s.id = $1 and not s.annulee for update of s`,
      [id, idMotif],
    );
    const s = rows[0];
    if (!s) throw new RefusMetier("Session introuvable ou déjà annulée.");
    if (!s.motif) throw new RefusMetier("Motif d’annulation invalide.");
    await c.query("update public.formation_sessions set annulee = true, id_motif_annulation = $2, motif_annulation = $3 where id = $1", [id, idMotif, precision]);
    await tracer({ objet: "FORMATION", idObjet: s.idFormation, action: "SESSION_ANNULATION", auteur: a.utilisateur.id, ancienne: `Session du ${s.debut}`, nouvelle: "Annulée", commentaire: [s.motif, precision].filter(Boolean).join(" – ") }, c);
    const { rows: concernes } = await c.query<{ id: number }>(
      "select id_collaborateur as id from public.formation_demandes_inscription where id_session = $1 and statut in ('TRANSMISE', 'VALIDEE_MANAGER', 'ACCEPTEE')",
      [id],
    );
    return { ok: true as const, message: "Session annulée.", concernes: concernes.map((x) => x.id), s };
  });
  if (r.ok) {
    await notifier(r.concernes, "ORANGE", `Session annulée : ${r.s.intitule}`, `/formation?formation=${r.s.idFormation}`, `La session du ${r.s.debut} de « ${r.s.intitule} » est annulée (${r.s.motif}). Votre demande reste visible dans « Mes demandes ».`);
  }
  revalidatePath(CHEMIN);
  return r.ok ? { ok: true, message: r.message } : r;
}

// --- Listes paramétrables (F1-12) ---------------------------------------------------------------------
export async function enregistrerElementListe(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exiger("parametrage");
  const type = texte(f, "type") as TypeListe;
  const id = texte(f, "id") ? idPositif(texte(f, "id")) : null;
  const libelle = texte(f, "libelle").replace(/\s+/g, " ").slice(0, 120);
  const actif = texte(f, "actif") !== "non";
  if (!(TYPES_LISTE as readonly string[]).includes(type) || (texte(f, "id") && !id)) return echec("Liste invalide.");
  if (!libelle) return echec("Libellé obligatoire.");
  const r = await transaction(async (c) => {
    const { rows: doublon } = await c.query("select 1 from public.formation_listes where type = $1 and lower(libelle) = lower($2) and id <> coalesce($3, 0)", [type, libelle, id]);
    if (doublon.length) throw new RefusMetier("Cette valeur existe déjà dans la liste.");
    if (id) {
      const { rows } = await c.query<{ libelle: string; actif: boolean }>("select libelle, actif from public.formation_listes where id = $1 and type = $2 for update", [id, type]);
      if (!rows[0]) throw new RefusMetier("Valeur introuvable.");
      await c.query("update public.formation_listes set libelle = $2, actif = $3 where id = $1", [id, libelle, actif]);
      await tracer({ objet: "LISTE", idObjet: id, action: "LISTE_MODIFICATION", auteur: a.utilisateur.id, ancienne: `${rows[0].libelle}${rows[0].actif ? "" : " (inactive)"}`, nouvelle: `${libelle}${actif ? "" : " (inactive)"}` }, c);
      return { ok: true as const, message: "Valeur modifiée. Les formations existantes gardent leur rattachement." };
    }
    const { rows } = await c.query<{ id: number }>(
      "insert into public.formation_listes (type, libelle, ordre) values ($1, $2, (select coalesce(max(ordre), 0) + 1 from public.formation_listes where type = $1)) returning id::int as id",
      [type, libelle],
    );
    await tracer({ objet: "LISTE", idObjet: rows[0].id, action: "LISTE_AJOUT", auteur: a.utilisateur.id, nouvelle: `${type} : ${libelle}` }, c);
    return { ok: true as const, message: `« ${libelle} » ajouté.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

// --- Export (F1-14) -----------------------------------------------------------------------------------
/** Export du catalogue (tous statuts) au format Excel ou CSV ; l'export est tracé. */
export async function exporterCatalogue(format: "xlsx" | "csv"): Promise<{ ok: true; nom: string; type: string; base64: string } | { ok: false; erreur: string }> {
  const a = await lireAcces();
  if (!a.roleEquipe) return { ok: false, erreur: "Export réservé à l’équipe formation." };
  const cartes = await lireCatalogue(a, lireFiltres({}), { tous: true });
  const { rows: details } = await db().query<{ id: number; langue: string | null; cout: number | null; niveau: number | null; places: number; sessions: number; demandes: number }>(
    `select f.id::int as id, l.libelle as langue, f.cout_participant::float8 as cout, f.niveau_cible as niveau,
            coalesce((select sum(places) from public.formation_sessions s where s.id_formation = f.id and not s.annulee), 0)::int as places,
            (select count(*)::int from public.formation_sessions s where s.id_formation = f.id and not s.annulee) as sessions,
            (select count(*)::int from public.formation_demandes_inscription d where d.id_formation = f.id and d.statut not in ('ANNULEE', 'REFUSEE')) as demandes
       from public.formation_formations f left join public.formation_listes l on l.id = f.id_langue`,
  );
  const parId = new Map(details.map((d) => [d.id, d]));
  const entetes = ["Référence", "Intitulé", "Statut", "Thème", "Origine", "Modalité", "Langue", "Durée (h)", "Certifiante", "Certification", "Compétences visées", "Niveau cible /10", "Organisme / formateur", "Module interne", "Coût par participant (€)", "Sessions actives", "Places", "Demandes en cours", "Prochaine session"];
  const lignes = cartes.map((c) => {
    const d = parId.get(c.id);
    return [c.reference, c.intitule, LIBELLES_STATUT_FORMATION[c.statut], c.theme ?? "", LIBELLES_ORIGINE[c.origine], LIBELLES_MODALITE[c.modalite], d?.langue ?? "", c.dureeHeures ?? "", c.certifiante ? "Oui" : "Non", c.certifIntitule ?? "", c.competences.join(", "), d?.niveau ?? "", c.organisme ?? c.formateur ?? c.auteur ?? "", c.moduleInterne ? "Oui" : "Non", d?.cout ?? "", d?.sessions ?? 0, d?.places ?? 0, d?.demandes ?? 0, c.prochaineSession ?? ""];
  });
  await tracer({ objet: "EXPORT", idObjet: a.utilisateur.id, action: "EXPORT", auteur: a.utilisateur.id, nouvelle: `${format.toUpperCase()} : ${lignes.length} formation(s)` });
  const jour = new Date().toISOString().slice(0, 10);
  if (format === "csv") {
    const cellule = (v: unknown) => {
      const t = String(v ?? "");
      // Neutralise les formules (injection CSV) et protège les séparateurs.
      const sur = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
      return /[;"\n]/.test(sur) ? `"${sur.replace(/"/g, '""')}"` : sur;
    };
    const csv = "﻿" + [entetes, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n");
    return { ok: true, nom: `catalogue-formation-${jour}.csv`, type: "text/csv;charset=utf-8", base64: Buffer.from(csv, "utf8").toString("base64") };
  }
  const ExcelJS = (await import("exceljs")).default;
  const classeur = new ExcelJS.Workbook();
  const feuille = classeur.addWorksheet("Catalogue");
  feuille.addRow(entetes).font = { bold: true };
  for (const l of lignes) feuille.addRow(l.map((v) => (typeof v === "string" && /^[=+\-@]/.test(v) ? `'${v}` : v)));
  feuille.columns.forEach((col, i) => (col.width = Math.min(50, Math.max(12, entetes[i].length + 2))));
  feuille.views = [{ state: "frozen", ySplit: 1 }];
  const tampon = Buffer.from(await classeur.xlsx.writeBuffer());
  return { ok: true, nom: `catalogue-formation-${jour}.xlsx`, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", base64: tampon.toString("base64") };
}
