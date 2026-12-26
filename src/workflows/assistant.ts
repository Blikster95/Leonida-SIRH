import "server-only";
import { utilisateurCourant } from "@/core/auth/session";
import { repondre } from "@/core/assistant/moteur";
import { QUESTION_MAX, type ProfilAssistant } from "@/core/assistant/types";
import { droitsFichesEntretiens } from "@/modules/entretiens";
import { droitsFichesFormation } from "@/modules/formation";
import { droitsFichesGta } from "@/modules/gta";
import { droitsFichesRecrutement } from "@/modules/recrutement";
import { droitsFichesVueGlobale } from "@/modules/vue-globale";
import { CORPUS } from "./assistant-fiches";

const SANS_CACHE = { headers: { "Cache-Control": "private, no-store" } };

/** Droits réels, recalculés en base par chaque module. Un module en erreur n'ouvre rien : ses écrans réservés ne sont pas cités. */
async function lireDroits(): Promise<string[]> {
  const lus = await Promise.allSettled([droitsFichesFormation(), droitsFichesRecrutement(), droitsFichesGta(), droitsFichesEntretiens(), droitsFichesVueGlobale()]);
  return lus.flatMap((r) => {
    if (r.status === "fulfilled") return r.value;
    console.error("Droits de l'assistant illisibles :", r.reason instanceof Error ? r.reason.message : r.reason);
    return [];
  });
}

/**
 * `POST /api/assistant` `{ question }` : réponse tirée des fiches d'utilisation ouvertes au compte effectif (simulé en mode proxy).
 * Lecture seule : aucune donnée salarié lue, aucune écriture, question ni conservée ni transmise à un service extérieur.
 */
export async function interrogerAssistant(requete: Request): Promise<Response> {
  const u = await utilisateurCourant();
  if (!u) return Response.json({ erreur: "Authentification requise" }, { ...SANS_CACHE, status: 401 });
  const corps: unknown = await requete.json().catch(() => null);
  const question = corps && typeof corps === "object" && "question" in corps ? corps.question : null;
  if (typeof question !== "string" || question.length > QUESTION_MAX) return Response.json({ erreur: "Question invalide" }, { ...SANS_CACHE, status: 400 });
  const profil: ProfilAssistant = { role: u.role, service: u.code_service, droits: await lireDroits() };
  return Response.json(repondre(CORPUS, profil, question), SANS_CACHE);
}
