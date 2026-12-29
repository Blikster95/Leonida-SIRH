"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { annulerLien, creerLien, recalerLien, RefusActivation } from "@/core/auth/activation";
import { debutEmploi, journaliserAction, type Role } from "@/core/auth/session";
import { db, enTransaction } from "@/core/db";
import { DATE_ISO, idPositif } from "@/core/outils";
import { salarieConserve } from "@/core/securite";
import {
  RefusEmbauche,
  creerFicheSalarie,
  deplacerArrivee,
  calculerFinEssai,
  libelleEssai,
  proposerEmail,
  verrouillerCandidatRetenu,
  type Homonyme,
  type SaisieEmbauche,
} from "@/workflows/embauche";
import { embauchesMigrees, exigerParcours } from "./embauches";
import { decalerIntegration, prevenirManagers, programmerDans } from "./integration";
import { proposerFiches, type FicheProposee } from "./rattachement";

type Refus = { ok: false; erreur: string };
export type ResultatCreation = { ok: true; id: number; email: string } | Refus | { ok: false; homonymes: Homonyme[] };
export type ResultatEmbauche = { ok: true; message: string } | Refus;

const refus = (erreur: string): Refus => ({ ok: false, erreur });
const NON_MIGRE = "La base de données n'est pas encore à jour : cette action n'est pas disponible.";
const fr = (iso: string) => iso.split("-").reverse().join("/");

/** L'effectif, les listes et les fiches de tous les modules changent. */
const rafraichir = () => revalidatePath("/", "layout");

/** Un refus annule la transaction et devient un message ; toute autre erreur remonte, sans rien avoir enregistré. */
async function tenter<T>(travail: () => Promise<T>): Promise<T | Refus> {
  try {
    return await travail();
  } catch (e) {
    if (e instanceof RefusEmbauche || e instanceof RefusActivation) return refus(e.message);
    throw e;
  }
}

/** Adresse proposée pendant la saisie ; recalculée à la création si le RH ne l'a pas modifiée. */
export async function suggererEmail(prenom: string, nom: string): Promise<string> {
  await exigerParcours();
  return proposerEmail(db(), String(prenom ?? "").slice(0, 80), String(nom ?? "").slice(0, 80));
}

export type EssaiSimule = { fin: string | null; regle: string };
/** Fin d'essai affichée pendant la saisie : même règle qu'à l'enregistrement du contrat. */
export async function simulerEssai(s: Pick<SaisieEmbauche, "type_contrat" | "date_debut" | "date_fin" | "categorie">): Promise<EssaiSimule | null> {
  await exigerParcours();
  if (!s || (s.date_debut && !DATE_ISO.test(s.date_debut)) || (s.date_fin && !DATE_ISO.test(s.date_fin))) return null;
  const { prevue } = await calculerFinEssai({ ...s, essai_conserve: false, essai_fin_prevue: "" });
  return { fin: prevue, regle: libelleEssai(s.type_contrat, s.categorie) };
}

/**
 * Candidature à transformer en fiche : encore « Recrutement finalisé », et jamais transformée, ni elle ni une candidature qu'elle a reprise
 * par fusion. Verrouillée jusqu'à la fin de la transaction : un double envoi attend, puis trouve la fiche. L'unicité est aussi en base.
 */
async function reserverCandidature(c: PoolClient, id: number) {
  const k = await verrouillerCandidatRetenu(c, id);
  if (!k) throw new RefusEmbauche("Cette candidature n'est plus au statut « Recrutement finalisé » : rien n'a été enregistré.");
  if (k.candidat.offre?.typeContrat === "Freelance") throw new RefusEmbauche("Une mission freelance ne crée pas de fiche salarié.");
  const { rows } = await c.query<{ matricule: number }>("select id_collaborateur as matricule from public.parcours_embauches where id_candidature = any($1::bigint[]) limit 1", [k.lignee]);
  if (rows[0]) throw new RefusEmbauche(`Cette candidature a déjà une fiche salarié : matricule ${rows[0].matricule}.`);
}

/** « Nouvelle embauche », ou « Préparer l'embauche » d'une candidature retenue : fiche, premier contrat, protection sociale et suivi, ensemble ou pas du tout. */
export async function creerEmbauche(saisie: SaisieEmbauche, confirme: boolean, candidature: number | null = null): Promise<ResultatCreation> {
  const u = await exigerParcours();
  const idCandidature = candidature === null ? null : idPositif(candidature);
  if (candidature !== null && idCandidature === null) return refus("Candidature invalide.");
  if (!(await embauchesMigrees())) return refus(NON_MIGRE);
  let programmes: number[] = [];
  const r = await tenter<ResultatCreation>(() =>
    enTransaction(async (c) => {
      if (idCandidature !== null) await reserverCandidature(c, idCandidature);
      const fiche = await creerFicheSalarie(c, u, saisie, confirme === true);
      if ("homonymes" in fiche) return { ok: false as const, homonymes: fiche.homonymes };
      await c.query(
        `insert into public.parcours_embauches (id_collaborateur, date_initiale, cree_par, id_candidature)
         select id_collaborateur, date_embauche, $2, $3 from public.collaborateurs where id_collaborateur = $1`,
        [fiche.id, u.id, idCandidature],
      );
      await journaliserAction(
        {
          action: "EMPLOYEE_CREATED",
          ressource: { type: "salarie", id: fiche.id },
          metadata: { profil: saisie.profil_acces, candidature: idCandidature },
          // Un compte à privilèges se repère d'emblée dans le journal.
          severite: saisie.profil_acces === "COLLABORATEUR" ? "info" : "critical",
        },
        c,
      );
      // Entretiens de période d'essai (« Intégration ») ; sans effet si la migration 0064 n'est pas appliquée.
      programmes = await programmerDans(c, fiche.id);
      return { ok: true as const, ...fiche };
    }),
  );
  if (r.ok) {
    await prevenirManagers(programmes);
    rafraichir();
  }
  return r;
}

/** « Générer le contrat de travail » d'une embauche (CDI ou CDD), par l'Administration du personnel, qui revérifie les droits. */
export async function genererContrat(salarie: number, motifCdd: string): Promise<{ ok: true; id: number; message: string } | Refus> {
  await exigerParcours();
  const { genererContratEmbauche } = await import("@/workflows/suivi-signature");
  return genererContratEmbauche(salarie, motifCdd);
}

/** « Reporter l'arrivée » (ou l'avancer), jusqu'à la veille : fiche, contrat et protection sociale ensemble. */
export async function reporterArrivee(salarie: number, date: string, fin: string): Promise<ResultatEmbauche> {
  const u = await exigerParcours();
  const id = idPositif(salarie);
  if (id === null) return refus("Embauche introuvable.");
  if (!(await embauchesMigrees())) return refus(NON_MIGRE);
  let programmes: number[] = [];
  const r = await tenter<ResultatEmbauche>(() =>
    enTransaction(async (c) => {
      const { rowCount } = await c.query("update public.parcours_embauches set reporte_par = $2, reporte_le = now() where id_collaborateur = $1", [id, u.id]);
      if (!rowCount) throw new RefusEmbauche("Embauche introuvable : rechargez la page.");
      const { ancienne } = await deplacerArrivee(c, id, String(date ?? ""), String(fin ?? ""));
      await recalerLien(c, id);
      const integration = await decalerIntegration(c, id, date);
      programmes = integration.programmes;
      const message = ancienne === date ? "Fin de contrat modifiée." : `Arrivée déplacée du ${fr(ancienne)} au ${fr(date)}.`;
      return { ok: true as const, message: integration.journeeRetiree ? `${message} La journée d'intégration, prévue avant cette date, est à replanifier.` : message };
    }),
  );
  if (r.ok) {
    await prevenirManagers(programmes);
    rafraichir();
  }
  return r;
}

/** Fiches proposées au rattachement d'un candidat retenu. */
export async function chercherFiches(candidature: number, saisie: string): Promise<FicheProposee[]> {
  await exigerParcours();
  const id = idPositif(candidature);
  return id === null || !(await embauchesMigrees()) ? [] : proposerFiches(id, String(saisie ?? "").slice(0, 80));
}

/**
 * « Rattacher à une fiche existante » : la candidature retenue rejoint une fiche créée, ou reprise, sans elle. Mêmes contrôles et même
 * verrou que « Préparer l'embauche » : une candidature n'a qu'une fiche, une fiche n'a qu'une candidature. La fiche n'est pas modifiée.
 */
export async function rattacherCandidature(candidature: number, salarie: number): Promise<ResultatEmbauche> {
  const u = await exigerParcours();
  const [idCandidature, id] = [idPositif(candidature), idPositif(salarie)];
  if (idCandidature === null || id === null) return refus("Candidature ou fiche invalide.");
  if (!(await embauchesMigrees())) return refus(NON_MIGRE);
  const r = await tenter<ResultatEmbauche>(() =>
    enTransaction(async (c) => {
      await reserverCandidature(c, idCandidature);
      const { rowCount: existe } = await c.query(`select 1 from public.collaborateurs c where c.id_collaborateur = $1 and ${salarieConserve("c")} for update`, [id]);
      if (!existe) throw new RefusEmbauche("Fiche introuvable : rechargez la page.");
      const { rowCount } = await c.query(
        `insert into public.parcours_embauches (id_collaborateur, id_candidature, date_initiale, cree_par, rattache_par, rattache_le)
         select c.id_collaborateur, $2, ${debutEmploi("c")}, $3, $3, now() from public.collaborateurs c where c.id_collaborateur = $1
         on conflict (id_collaborateur) do update
           set id_candidature = excluded.id_candidature, rattache_par = excluded.rattache_par, rattache_le = excluded.rattache_le
         where parcours_embauches.id_candidature is null`,
        [id, idCandidature, u.id],
      );
      if (!rowCount) throw new RefusEmbauche("Cette fiche est déjà rattachée à une autre candidature.");
      return { ok: true as const, message: `Candidature n° ${idCandidature} rattachée à la fiche ${id}.` };
    }),
  );
  if (r.ok) rafraichir();
  return r;
}

/** Corrige un rattachement fait par erreur : le candidat revient dans la liste, la fiche reste. Sans effet sur une fiche créée depuis la candidature. */
export async function detacherCandidature(salarie: number): Promise<ResultatEmbauche> {
  await exigerParcours();
  const id = idPositif(salarie);
  if (id === null) return refus("Fiche invalide.");
  if (!(await embauchesMigrees())) return refus(NON_MIGRE);
  const { rowCount } = await db().query(
    "update public.parcours_embauches set id_candidature = null, rattache_par = null, rattache_le = null where id_collaborateur = $1 and rattache_le is not null",
    [id],
  );
  if (!rowCount) return refus("Cette fiche n'a pas de candidature rattachée : rechargez la page.");
  rafraichir();
  return { ok: true, message: "Candidature détachée : le candidat est de nouveau dans la liste." };
}

export type ResultatActivation = { ok: true; jeton: string; jusquAu: string } | Refus;

/** Embauche suivie dans Parcours : les liens d'activation ne concernent qu'elles. */
async function exigerEmbauche(c: PoolClient, id: number) {
  const { rowCount } = await c.query("select 1 from public.parcours_embauches where id_collaborateur = $1", [id]);
  if (!rowCount) throw new RefusEmbauche("Embauche introuvable : rechargez la page.");
}

/** « Créer le lien d'activation » ou « Remplacer le lien » : le jeton n'est renvoyé qu'ici, une seule fois. */
export async function creerActivation(salarie: number): Promise<ResultatActivation> {
  const u = await exigerParcours();
  const id = idPositif(salarie);
  if (id === null) return refus("Embauche introuvable.");
  if (!(await embauchesMigrees())) return refus(NON_MIGRE);
  const r = await tenter<ResultatActivation>(() =>
    enTransaction(async (c) => {
      await exigerEmbauche(c, id);
      return { ok: true as const, ...(await creerLien(c, u, id)) };
    }),
  );
  if (r.ok) revalidatePath("/parcours");
  return r;
}

export async function annulerActivation(salarie: number): Promise<ResultatEmbauche> {
  const u = await exigerParcours();
  const id = idPositif(salarie);
  if (id === null) return refus("Embauche introuvable.");
  if (!(await embauchesMigrees())) return refus(NON_MIGRE);
  const r = await tenter<ResultatEmbauche>(() =>
    enTransaction(async (c) => {
      await exigerEmbauche(c, id);
      if (!(await annulerLien(c, u, id))) throw new RefusEmbauche("Aucun lien en cours : il a peut-être déjà servi. Rechargez la page.");
      return { ok: true as const, message: "Lien d'activation annulé." };
    }),
  );
  if (r.ok) revalidatePath("/parcours");
  return r;
}

const REFUS_ANNULATION: Record<string, string> = {
  EMBAUCHE_INTROUVABLE: "Embauche introuvable : elle a peut-être déjà été annulée. Rechargez la page.",
  EMBAUCHE_COMMENCEE: "Ce salarié est déjà arrivé : l'embauche ne peut plus être annulée. Enregistrez sa sortie dans son contrat.",
  EMBAUCHE_RATTACHEMENTS: "D'autres salariés sont déjà rattachés à cette personne : changez d'abord leur manager ou leur référent.",
};

/**
 * « Annuler l'embauche », jusqu'à la veille : supprime la fiche et ses données ; le matricule n'est jamais redonné.
 * Suppression et trace vont ensemble ou pas du tout. La trace ne nomme personne : elle survit à la fiche et ne peut pas être effacée.
 */
export async function annulerEmbauche(salarie: number): Promise<ResultatEmbauche> {
  await exigerParcours();
  const id = idPositif(salarie);
  if (id === null) return refus("Embauche introuvable.");
  if (!(await embauchesMigrees())) return refus(NON_MIGRE);
  try {
    await enTransaction(async (c) => {
      // Lu avant la suppression, fiche et suivi verrouillés. Aucune ligne : la fonction SQL refuse juste après.
      const { rows } = await c.query<{ profil: Role; arrivee: string; candidature: number | null }>(
        `select c.profil_acces as profil, c.date_embauche::text as arrivee, e.id_candidature::int as candidature
           from public.collaborateurs c join public.parcours_embauches e using (id_collaborateur)
          where c.id_collaborateur = $1 for update of c, e`,
        [id],
      );
      await c.query("select public.parcours_annuler_embauche($1::int)", [id]);
      const { profil, arrivee, candidature } = rows[0];
      await journaliserAction(
        {
          action: "EMPLOYEE_HIRE_CANCELLED",
          ressource: { type: "salarie", id },
          metadata: { profil, arrivee_prevue: arrivee, candidature },
          // Même règle qu'à la création : un compte à privilèges se repère d'emblée.
          severite: profil === "COLLABORATEUR" ? "warning" : "critical",
        },
        c,
      );
    });
  } catch (e) {
    const { message = "", code, constraint } = e as { message?: string; code?: string; constraint?: string };
    if (Object.hasOwn(REFUS_ANNULATION, message)) return refus(REFUS_ANNULATION[message]);
    // Migration 0062 absente : le journal refuse la trace, donc rien n'a été supprimé.
    if (constraint === "security_audit_logs_action_chk") return refus(NON_MIGRE);
    if (code === "23503") return refus("D'autres données sont déjà rattachées à cette personne dans un autre module : retirez-les d'abord.");
    throw e;
  }
  rafraichir();
  return { ok: true, message: "Embauche annulée : la fiche a été supprimée." };
}
