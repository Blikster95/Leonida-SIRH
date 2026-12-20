"use server";

import { revalidatePath } from "next/cache";
import { confirmerIdentite } from "@/core/auth/connexion";
import { dateActivationDoubleAuth } from "@/core/auth/doubleAuth";
import { LONGUEUR_MAX } from "@/core/auth/politiqueMotDePasse";
import { sessionCourante } from "@/core/auth/session";
import { idPositif } from "@/core/outils";
import { effacer, examinerEffacement, tracerRefusEffacement, type ApercuEffacement, type CibleEffacement } from "@/core/securite/effacement";
import { LIBELLES_REFUS, MOTIFS_EFFACEMENT, type MotifEffacement } from "@/core/securite/motifsEffacement";
import type { EtatAction } from "./types";

/*
 * Effacement RGPD (art. 17). Réservé au VRAI compte RH_ADMIN, jamais en mode proxy. Toute demande refusée laisse une trace,
 * sans l'adresse e-mail saisie.
 */

const REFUS = "Réservé à un administrateur RH, hors mode proxy.";

/** Matricule de l'administrateur, ou null (refus tracé si quelqu'un est connecté). */
async function administrateur(): Promise<number | null> {
  const s = await sessionCourante();
  if (s?.reel.role === "RH_ADMIN" && !s.simulation) return s.reel.id;
  if (s) await tracerRefusEffacement(s.reel.id, s.effectif.id, "droits");
  return null;
}

function lireCible(f: FormData): CibleEffacement | string {
  if (f.get("type") === "SALARIE") {
    const matricule = idPositif(f.get("matricule"));
    return matricule && matricule <= 2_147_483_647 ? { type: "SALARIE", matricule } : "Saisissez un matricule valide.";
  }
  const email = String(f.get("email") ?? "").trim().slice(0, 254);
  return /^[^\s@]+@[^\s@]+$/.test(email) ? { type: "CANDIDAT", email } : "Saisissez une adresse e-mail valide.";
}

const technique = (nom: string, e: unknown) => {
  // Message seul : le détail PostgreSQL peut contenir des données personnelles.
  console.error(`${nom} :`, e instanceof Error ? e.message : "erreur inconnue");
  return (e as { code?: string })?.code === "23503"
    ? "Effacement annulé : ce dossier est encore utilisé par une autre table de la base. Rien n'a été supprimé ; signalez-le à l'équipe technique."
    : "Opération impossible : erreur technique (la migration 0048 est-elle appliquée ?). Rien n'a été supprimé.";
};

export type EtatExamen = { erreur: string } | { cible: CibleEffacement; apercu: Extract<ApercuEffacement, { refus: null }> } | null;

/** Étape 1 : ce qui serait effacé, sans rien supprimer. */
export async function examinerEffacementRgpd(_: EtatExamen, f: FormData): Promise<EtatExamen> {
  if (!(await administrateur())) return { erreur: REFUS };
  const cible = lireCible(f);
  if (typeof cible === "string") return { erreur: cible };
  try {
    const apercu = await examinerEffacement(cible);
    return apercu.refus !== null ? { erreur: LIBELLES_REFUS[apercu.refus] } : { cible, apercu };
  } catch (e) {
    return { erreur: technique("examinerEffacementRgpd", e) };
  }
}

/** Étape 2 : effacement définitif, après motif, vérification des exceptions et confirmation de l'identité. */
export async function effacerRgpd(_: EtatAction, f: FormData): Promise<EtatAction> {
  const id = await administrateur();
  if (!id) return { ok: false, erreur: REFUS };
  const cible = lireCible(f);
  if (typeof cible === "string") return { ok: false, erreur: cible };
  const motif = String(f.get("motif") ?? "");
  if (!Object.hasOwn(MOTIFS_EFFACEMENT, motif)) return { ok: false, erreur: "Choisissez le motif de l'effacement." };
  if (f.get("exceptions") !== "on") return { ok: false, erreur: "Confirmez avoir vérifié les exceptions de l'article 17 §3." };
  if (String(f.get("confirmation") ?? "").trim() !== "EFFACER") return { ok: false, erreur: "Saisissez EFFACER pour confirmer." };
  try {
    const code = (await dateActivationDoubleAuth(id)) ? String(f.get("code") ?? "").replace(/\s/g, "").slice(0, 6) : null;
    if (!(await confirmerIdentite(id, String(f.get("mot_de_passe") ?? "").slice(0, LONGUEUR_MAX), code, "effacement_rgpd"))) {
      await tracerRefusEffacement(id, id, "identite", cible.type === "SALARIE" ? cible.matricule : undefined);
      return { ok: false, erreur: "Mot de passe ou code incorrect. Après 5 échecs, le compte est bloqué 15 minutes." };
    }
    const r = await effacer(cible, motif as MotifEffacement, id);
    if (r !== "EFFACE") return { ok: false, erreur: LIBELLES_REFUS[r] };
  } catch (e) {
    return { ok: false, erreur: technique("effacerRgpd", e) };
  }
  revalidatePath("/parametrage");
  return {
    ok: true,
    message:
      "Données effacées de la base, fichiers compris. Exportez maintenant le journal d'audit et gardez-le hors de la base : il servira à rejouer l'effacement après une restauration.",
    jeton: Date.now(),
  };
}
