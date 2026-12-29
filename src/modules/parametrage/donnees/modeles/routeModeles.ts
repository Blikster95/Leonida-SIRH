import "server-only";
import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { utilisateurCourant } from "@/core/auth/session";
import { enTransaction } from "@/core/db";
import { journaliser } from "../historique";
import type { EtatAction } from "../types";
import { apercuModele, fusionnerEnPdf, lireModeleActif, modeleRemplacable } from "./generation";
import { erreurFichierModele, estTypeModele, TYPES_MODELES, variablesDe, type ValeursDocument } from "./variables";
import { ModeleInvalide } from "./word";

const SANS_CACHE = { "Cache-Control": "no-store" };
const repondre = (corps: EtatAction, status = 200) => NextResponse.json(corps, { status, headers: SANS_CACHE });
const refus = (erreur: string, status: number) => repondre({ ok: false, erreur }, status);
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** RH / Admin, relu en base ; `null` sinon. */
async function admin() {
  const u = await utilisateurCourant();
  return u?.role === "RH_ADMIN" ? u : null;
}

/** `GET /api/parametrage/modeles?type=…` : modèle Word actif ; `&apercu=1` : son aperçu PDF, avec des valeurs d'exemple. */
export async function telechargerModele(request: NextRequest) {
  if (!(await admin())) return refus("Accès réservé aux RH / Admin.", 403);
  const type = request.nextUrl.searchParams.get("type");
  if (!estTypeModele(type)) return refus("Modèle inconnu.", 400);
  try {
    const apercu = request.nextUrl.searchParams.get("apercu") === "1";
    const { nom, contenu } = apercu ? { nom: `Apercu_${type}.pdf`, contenu: await apercuModele(type) } : await lireModeleActif(type);
    return new NextResponse(new Uint8Array(contenu), {
      headers: { ...SANS_CACHE, "Content-Type": apercu ? "application/pdf" : DOCX, "Content-Disposition": `${apercu ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(nom)}` },
    });
  } catch (e) {
    if (e instanceof ModeleInvalide) return refus(e.message, 422);
    console.error("telechargerModele :", e instanceof Error ? e.message : "erreur inconnue");
    return refus("Modèle illisible : erreur technique.", 500);
  }
}

/**
 * `POST /api/parametrage/modeles` (formulaire : `type`, `fichier`) : nouveau modèle actif, une fois ouvert, contrôlé et mis en page à blanc.
 * Route plutôt que Server Action : un modèle peut dépasser la limite de 1 Mo de ces dernières.
 */
export async function importerModele(request: NextRequest) {
  const u = await admin();
  if (!u) return refus("Accès réservé aux RH / Admin.", 403);
  // Formulaire envoyé par un autre site : refusé.
  const origine = request.headers.get("origin");
  if (origine && URL.canParse(origine) && new URL(origine).host !== request.headers.get("host")) return refus("Envoi refusé.", 403);
  const f = await request.formData().catch(() => null);
  const type = f?.get("type");
  const fichier = f?.get("fichier");
  if (!estTypeModele(type) || !(fichier instanceof File)) return refus("Choisissez un fichier Word.", 400);
  if (!(await modeleRemplacable(type))) return refus("Import indisponible : la base n'est pas à jour (migrations 0065 et 0066).", 409);
  const erreur = erreurFichierModele(fichier);
  if (erreur) return refus(erreur, 400);
  const contenu = Buffer.from(await fichier.arrayBuffer());
  const { libelle } = TYPES_MODELES[type];
  try {
    const exemples = Object.fromEntries(variablesDe(type).flatMap((g) => g.variables).map((v) => [v.nom, v.exemple])) as ValeursDocument;
    const { remplaces } = await fusionnerEnPdf(type, contenu, exemples, libelle);
    const nom = fichier.name.replace(/[\\/\p{Cc}]/gu, "_").slice(-200);
    await enTransaction(async (c) => {
      await c.query("insert into public.modeles_documents (type_document, nom_fichier, contenu, auteur) values ($1, $2, $3, $4)", [type, nom, contenu, u.id]);
      await journaliser(u, "Documents", "MODIFICATION", `a remplacé le modèle Word « ${libelle} » (${nom})`, c);
    });
    revalidatePath("/parametrage");
    const avis = remplaces.length ? ` Attention : ${remplaces.map((c) => `« ${c} »`).join(", ")} n'existe pas dans les polices du PDF et sera remplacé au plus proche.` : "";
    return repondre({ ok: true, message: `Modèle « ${libelle} » remplacé : il servira aux prochaines générations.${avis}`, jeton: Date.now() });
  } catch (e) {
    if (e instanceof ModeleInvalide) return refus(e.message, 422);
    console.error("importerModele :", e instanceof Error ? e.message : "erreur inconnue");
    return refus("Import impossible : erreur technique. Rien n'a été enregistré.", 500);
  }
}
