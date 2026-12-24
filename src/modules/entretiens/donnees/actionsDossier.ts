"use server";

import type { PoolClient } from "pg";
import { revalidatePath } from "next/cache";
import { acquitterPourTous, creerAlerte, type NouvelleAlerte } from "@/core/alertes";
import { nomPropre } from "@/core/auth/identite";
import { exigerUtilisateur, type Utilisateur } from "@/core/auth/session";
import { enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { roleDossier } from "./droits";
import {
  COMMENTAIRE_MAX,
  dateValide,
  droitsDossier,
  evalueLeTravail,
  lienDossier,
  NOTES,
  objectifVide,
  OBJECTIFS,
  STATUTS_OBJECTIF,
  obstaclesSoumission,
  TEXTE_MAX,
  type EtatAction,
  type Objectif,
  type SaisieCollaborateur,
  type SaisieEvaluateur,
  type StatutCampagne,
  type StatutDossier,
  type StatutObjectif,
  type TypeCampagne,
} from "./types";

/*
 * Saisie, soumission et signature d'un dossier. Chaque action relit l'utilisateur en base, verrouille le dossier, puis
 * applique `droitsDossier` : l'évaluateur et le collaborateur n'écrivent que leurs propres champs, et rien ne change
 * après la signature ou la clôture de la campagne, hormis le suivi des objectifs signés. Les alertes partent une fois la transaction validée.
 */

/** Saisie refusée : message affiché tel quel, transaction annulée. */
class Refus extends Error {}

const ok = (message: string): EtatAction => ({ ok: true, message, jeton: Date.now() });
const estNote = (v: unknown): v is number => (NOTES as readonly unknown[]).includes(v);

function texte(v: unknown, max: number, libelle: string): string {
  const s = (typeof v === "string" ? v : "").replace(/\r\n?/g, "\n").replaceAll("\0", "").trim();
  if (s.length > max) throw new Refus(`${libelle} : ${max.toLocaleString("fr-FR")} caractères au plus.`);
  return s;
}

type Verrou = {
  idCollaborateur: number;
  idEvaluateur: number | null;
  nom: string;
  prenom: string;
  statut: StatutDossier;
  campagne: string;
  type: TypeCampagne;
  statutCampagne: StatutCampagne;
  vu: boolean;
  finalise: boolean;
};

/** Verrouille le dossier (et l'état de sa campagne) jusqu'à la fin de la transaction, et vérifie le droit demandé. */
async function verrouiller(c: PoolClient, u: Utilisateur, id: number, droit: keyof ReturnType<typeof droitsDossier>): Promise<Verrou> {
  const { rows } = await c.query<Verrou>(
    `select d.id_collaborateur as "idCollaborateur", d.id_manager_evaluateur as "idEvaluateur", s.nom, s.prenom, d.statut,
            k.nom as campagne, k.type_campagne as type, k.statut as "statutCampagne", d.vu_collaborateur_le is not null as vu,
            d.finalise_manager_le is not null as finalise
       from public.entretiens_dossiers d
       join public.entretiens_campagnes k on k.id = d.id_campagne
       join public.collaborateurs s on s.id_collaborateur = d.id_collaborateur
      where d.id = $1
        for update of d for share of k`,
    [id],
  );
  const d = rows[0];
  const role = d ? roleDossier(u, d) : null;
  if (!role) throw new Refus("Dossier introuvable.");
  if (droitsDossier({ ...d, role })[droit]) return d;
  if (d.statut === "SIGNE") throw new Refus("Cet entretien est signé : il ne peut plus être modifié.");
  if (d.statutCampagne !== "OUVERTE") throw new Refus("La campagne est clôturée : cet entretien ne peut plus être modifié.");
  throw new Refus("Cette action n'est pas possible à cette étape : rechargez la page.");
}

/** Contexte commun : utilisateur, transaction et refus lisibles. */
async function surDossier(dossier: number, travail: (c: PoolClient, u: Utilisateur, id: number) => Promise<EtatAction>): Promise<EtatAction> {
  const u = await exigerUtilisateur();
  const id = idPositif(dossier);
  if (id === null) return { ok: false, erreur: "Demande invalide." };
  try {
    return await enTransaction((c) => travail(c, u, id));
  } catch (e) {
    if (e instanceof Refus) return { ok: false, erreur: e.message };
    throw e;
  }
}

/** L'entretien est déjà enregistré : une alerte qui échoue est journalisée, sans annoncer à tort un échec. */
async function prevenir(alertes: NouvelleAlerte[]) {
  for (const a of alertes) await creerAlerte(a).catch((e) => console.error("Alerte d'entretien non envoyée :", e));
}

function lireSaisieEvaluateur(type: TypeCampagne, s: SaisieEvaluateur) {
  const bilan = texte(s?.bilan, TEXTE_MAX, "Bilan du manager");
  const noteGlobale = s?.noteGlobale ?? null;
  if (noteGlobale !== null && !estNote(noteGlobale)) throw new Refus("L'évaluation globale va de 1 à 5.");

  const notes = new Map<number, { note: number; commentaire: string }>();
  for (const n of Array.isArray(s?.notes) ? s.notes : []) {
    const id = idPositif(n?.id);
    if (id === null) throw new Refus("Compétence inconnue : rechargez la page.");
    const commentaire = texte(n.commentaire, COMMENTAIRE_MAX, "Commentaire d'une compétence");
    if (n.note == null) {
      if (commentaire) throw new Refus("Attribuez une note à chaque compétence commentée.");
      continue;
    }
    if (!estNote(n.note)) throw new Refus("Les notes de compétences vont de 1 à 5.");
    notes.set(id, { note: n.note, commentaire });
  }

  const objectifs: Objectif[] = [];
  for (const o of Array.isArray(s?.objectifs) ? s.objectifs : []) {
    const poids = o?.poids ?? null;
    if (poids !== null && !(typeof poids === "number" && poids >= 0 && poids <= 100))
      throw new Refus("Le poids d'un objectif va de 0 à 100 %.");
    const objectif: Objectif = {
      intitule: texte(o?.intitule, OBJECTIFS.intituleMax, "Intitulé d'un objectif").replace(/\s+/g, " "),
      indicateur: texte(o?.indicateur, OBJECTIFS.indicateurMax, "Indicateur d'un objectif"),
      echeance: texte(o?.echeance, 10, "Échéance d'un objectif"),
      poids: poids === null ? null : Math.round(poids * 100) / 100,
    };
    if (objectifVide(objectif)) continue;
    if (objectif.intitule.length < OBJECTIFS.intituleMin) throw new Refus("Donnez un intitulé à chaque objectif commencé.");
    if (objectif.echeance && !dateValide(objectif.echeance)) throw new Refus("L'échéance d'un objectif n'est pas une date valide.");
    objectifs.push(objectif);
  }
  if (objectifs.length > OBJECTIFS.max) throw new Refus(`${OBJECTIFS.max} objectifs au plus.`);
  if (!evalueLeTravail(type) && (noteGlobale !== null || objectifs.length > 0))
    throw new Refus("Un entretien de parcours professionnel ne comporte ni évaluation globale ni objectifs : rechargez la page.");
  return { bilan, noteGlobale, notes, objectifs };
}

/** Enregistre le bilan du manager, les compétences, les objectifs et l'évaluation globale. La première sauvegarde passe le dossier « En cours ». */
async function ecrireEvaluation(c: PoolClient, id: number, s: ReturnType<typeof lireSaisieEvaluateur>) {
  const ids = [...s.notes.keys()];
  const notes = [...s.notes.values()];
  const { rowCount: connues } = await c.query(
    `select 1 from public.entretiens_competences_ref r
      where r.id = any ($2::int[])
        and (r.actif or exists (select 1 from public.entretiens_notes_competences n where n.id_competence = r.id and n.id_entretien = $1))`,
    [id, ids],
  );
  if (connues !== ids.length) throw new Refus("Le référentiel de compétences a changé : rechargez la page.");

  await c.query(
    `update public.entretiens_dossiers
        set bilan_manager = nullif($2, ''), note_globale = $3, updated_at = now(),
            statut = case when statut = 'BROUILLON' then 'EN_COURS' else statut end
      where id = $1`,
    [id, s.bilan, s.noteGlobale],
  );
  await c.query("delete from public.entretiens_notes_competences where id_entretien = $1 and not (id_competence = any ($2::int[]))", [id, ids]);
  // `note_sur_10` est une colonne calculée par la base (note × 10 / échelle) : elle suit chaque note, sans écriture ici.
  await c.query(
    `insert into public.entretiens_notes_competences (id_entretien, id_competence, note_brute, echelle_ref, commentaire)
     select $1::int, n.id, n.note, 5, nullif(n.commentaire, '')
       from unnest($2::int[], $3::int[], $4::text[]) as n (id, note, commentaire)
     on conflict (id_entretien, id_competence) do update
        set note_brute = excluded.note_brute, echelle_ref = excluded.echelle_ref, commentaire = excluded.commentaire`,
    [id, ids, notes.map((n) => n.note), notes.map((n) => n.commentaire)],
  );
  // Avant la soumission, aucun suivi n'est rattaché aux objectifs : la liste est remplacée d'un bloc, dans son ordre.
  await c.query("delete from public.entretiens_objectifs where id_entretien = $1", [id]);
  for (const o of s.objectifs)
    await c.query(
      `insert into public.entretiens_objectifs (id_entretien, intitule, indicateur, echeance, poids_pct)
       values ($1, $2, nullif($3, ''), nullif($4, '')::date, $5)`,
      [id, o.intitule, o.indicateur, o.echeance, o.poids],
    );
}

/** Évaluateur : enregistre un brouillon, même incomplet. */
export async function enregistrerEvaluation(dossier: number, saisie: SaisieEvaluateur): Promise<EtatAction> {
  const r = await surDossier(dossier, async (c, u, id) => {
    const d = await verrouiller(c, u, id, "evaluer");
    await ecrireEvaluation(c, id, lireSaisieEvaluateur(d.type, saisie));
    return ok("Entretien enregistré.");
  });
  if (r?.ok) revalidatePath("/entretiens", "layout");
  return r;
}

/** Évaluateur : enregistre puis soumet au collaborateur, si le dossier est complet (`obstaclesSoumission`, selon le type de campagne). */
export async function soumettreEvaluation(dossier: number, saisie: SaisieEvaluateur): Promise<EtatAction> {
  const alertes: NouvelleAlerte[] = [];
  const r = await surDossier(dossier, async (c, u, id) => {
    const d = await verrouiller(c, u, id, "evaluer");
    const s = lireSaisieEvaluateur(d.type, saisie);
    const obstacles = obstaclesSoumission(d.type, s);
    if (obstacles.length) throw new Refus(obstacles.join(" "));
    await ecrireEvaluation(c, id, s);
    await c.query("update public.entretiens_dossiers set statut = 'SOUMIS' where id = $1", [id]);
    alertes.push({
      destinataire: d.idCollaborateur,
      // Le socle des alertes ne connaît pas encore ce module : « ADP » est l'origine autorisée la plus proche.
      module: "ADP",
      niveau: "ORANGE",
      intitule: `Entretien à valider : ${d.campagne}`,
      lien: lienDossier(id),
      corps: [
        `${u.prenom} ${nomPropre(u.nom)} a soumis votre entretien « ${d.campagne} ».`,
        `Lisez ${evalueLeTravail(d.type) ? "l'évaluation" : "le bilan du manager"}, complétez votre bilan, vos souhaits d'évolution et votre commentaire, puis cliquez sur « Vu et pris connaissance ».`,
      ].join("\n"),
      pastille: true,
    });
    return ok("Entretien soumis au collaborateur.");
  });
  if (r?.ok) {
    await prevenir(alertes);
    revalidatePath("/entretiens", "layout");
  }
  return r;
}

/** Champs du collaborateur uniquement ; le commentaire n'est accepté qu'une fois l'évaluation soumise. */
async function ecrireComplement(c: PoolClient, id: number, s: SaisieCollaborateur, soumis: boolean) {
  await c.query(
    `update public.entretiens_dossiers
        set bilan_collaborateur = nullif($2, ''), souhaits_mobilite = nullif($3, ''), souhaits_formation = nullif($4, ''),
            souhaits_evolution = nullif($5, ''), updated_at = now(),
            commentaire_collaborateur = case when $7::boolean then nullif($6, '') else commentaire_collaborateur end,
            statut = case when statut = 'BROUILLON' then 'EN_COURS' else statut end
      where id = $1`,
    [
      id,
      texte(s?.bilan, TEXTE_MAX, "Bilan du collaborateur"),
      texte(s?.mobilite, TEXTE_MAX, "Mobilité interne"),
      texte(s?.formation, TEXTE_MAX, "Formation souhaitée"),
      texte(s?.evolution, TEXTE_MAX, "Évolution de poste"),
      texte(s?.commentaire, TEXTE_MAX, "Commentaire"),
      soumis,
    ],
  );
}

/** Collaborateur : enregistre son bilan, ses souhaits et son commentaire. */
export async function enregistrerComplement(dossier: number, saisie: SaisieCollaborateur): Promise<EtatAction> {
  const r = await surDossier(dossier, async (c, u, id) => {
    const d = await verrouiller(c, u, id, "completer");
    await ecrireComplement(c, id, saisie, d.statut === "SOUMIS");
    return ok("Vos réponses sont enregistrées.");
  });
  if (r?.ok) revalidatePath("/entretiens", "layout");
  return r;
}

/**
 * Pose l'une des deux validations, horodatée par la base. La seconde, quel que soit l'ordre, signe le dossier ; les
 * alertes vertes des deux parties sont alors ajoutées à `alertes`.
 */
async function poserValidation(
  c: PoolClient,
  id: number,
  d: Verrou,
  colonne: "vu_collaborateur_le" | "finalise_manager_le",
  alertes: NouvelleAlerte[],
): Promise<boolean> {
  const autre = colonne === "vu_collaborateur_le" ? "finalise_manager_le" : "vu_collaborateur_le";
  const { rows } = await c.query<{ signe: boolean }>(
    `update public.entretiens_dossiers
        set ${colonne} = now(), updated_at = now(), statut = case when ${autre} is not null then 'SIGNE' else statut end
      where id = $1 returning statut = 'SIGNE' as signe`,
    [id],
  );
  if (!rows[0].signe) return false;
  for (const destinataire of [d.idCollaborateur, d.idEvaluateur])
    if (destinataire !== null)
      alertes.push({
        destinataire,
        module: "ADP",
        niveau: "VERT",
        intitule: `Entretien signé : ${d.campagne}`,
        lien: lienDossier(id),
        corps:
          `L'entretien « ${d.campagne} » de ${d.prenom} ${nomPropre(d.nom)} est signé par les deux parties. ` +
          "Il n'est plus modifiable et son PDF officiel est disponible.",
      });
  return true;
}

/** Collaborateur : enregistre ses réponses et signe « Vu et pris connaissance ». Ses champs sont ensuite figés. */
export async function validerConnaissance(dossier: number, saisie: SaisieCollaborateur): Promise<EtatAction> {
  const alertes: NouvelleAlerte[] = [];
  const r = await surDossier(dossier, async (c, u, id) => {
    const d = await verrouiller(c, u, id, "valider");
    await ecrireComplement(c, id, saisie, true);
    const signe = await poserValidation(c, id, d, "vu_collaborateur_le", alertes);
    return ok(
      signe
        ? "Entretien signé par les deux parties."
        : "Prise de connaissance enregistrée. Il reste à votre évaluateur à finaliser l'entretien.",
    );
  });
  if (r?.ok) {
    // L'action attendue est faite : la notification orange et sa pastille s'éteignent.
    await acquitterPourTous("ADP", [lienDossier(Number(dossier))]).catch((e) => console.error("Alerte d'entretien non acquittée :", e));
    await prevenir(alertes);
    revalidatePath("/", "layout");
  }
  return r;
}

/** Évaluateur : finalise un entretien soumis. */
export async function finaliserEntretien(dossier: number): Promise<EtatAction> {
  const alertes: NouvelleAlerte[] = [];
  const r = await surDossier(dossier, async (c, u, id) => {
    const d = await verrouiller(c, u, id, "finaliser");
    const signe = await poserValidation(c, id, d, "finalise_manager_le", alertes);
    return ok(
      signe ? "Entretien signé par les deux parties." : "Entretien finalisé. Il sera signé dès que le collaborateur en aura pris connaissance.",
    );
  });
  if (r?.ok) {
    await prevenir(alertes);
    revalidatePath("/", "layout");
  }
  return r;
}

/**
 * Point d'avancement sur un objectif d'un entretien signé, par le collaborateur, son évaluateur ou RH_ADMIN. Le statut
 * courant de l'objectif suit le dernier point ; le reste du dossier signé n'est jamais touché.
 */
export async function ajouterPointSuivi(dossier: number, objectif: number, statut: StatutObjectif, commentaire: string): Promise<EtatAction> {
  const r = await surDossier(dossier, async (c, u, id) => {
    await verrouiller(c, u, id, "suivre");
    const idObjectif = idPositif(objectif);
    if (idObjectif === null || typeof statut !== "string" || !Object.hasOwn(STATUTS_OBJECTIF, statut)) throw new Refus("Demande invalide.");
    const note = texte(commentaire, COMMENTAIRE_MAX, "Commentaire");
    const { rows } = await c.query<{ statut: StatutObjectif }>(
      "select statut from public.entretiens_objectifs where id = $1 and id_entretien = $2",
      [idObjectif, id],
    );
    if (!rows[0]) throw new Refus("Objectif introuvable dans cet entretien.");
    if (rows[0].statut === statut && !note) throw new Refus("Changez le statut ou ajoutez un commentaire.");
    await c.query(
      "insert into public.entretiens_objectifs_suivi (id_objectif, id_auteur, statut, commentaire) values ($1, $2, $3, nullif($4, ''))",
      [idObjectif, u.id, statut, note],
    );
    await c.query("update public.entretiens_objectifs set statut = $2, updated_at = now() where id = $1", [idObjectif, statut]);
    return ok("Point d'avancement ajouté.");
  });
  if (r?.ok) revalidatePath("/entretiens", "layout");
  return r;
}
