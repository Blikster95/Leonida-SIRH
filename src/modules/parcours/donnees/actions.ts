"use server";

import { revalidatePath } from "next/cache";
import { db, enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { RefusEmbauche, creerFicheSalarie, deplacerArrivee, proposerEmail, type Homonyme, type SaisieEmbauche } from "@/workflows/embauche";
import { embauchesMigrees, exigerParcours } from "./embauches";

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
    if (e instanceof RefusEmbauche) return refus(e.message);
    throw e;
  }
}

/** Adresse proposée pendant la saisie ; recalculée à la création si le RH ne l'a pas modifiée. */
export async function suggererEmail(prenom: string, nom: string): Promise<string> {
  await exigerParcours();
  return proposerEmail(db(), String(prenom ?? "").slice(0, 80), String(nom ?? "").slice(0, 80));
}

/** « Nouvelle embauche » : fiche, premier contrat, protection sociale et suivi, ensemble ou pas du tout. */
export async function creerEmbauche(saisie: SaisieEmbauche, confirme: boolean): Promise<ResultatCreation> {
  const u = await exigerParcours();
  if (!(await embauchesMigrees())) return refus(NON_MIGRE);
  const r = await tenter<ResultatCreation>(() =>
    enTransaction(async (c) => {
      const fiche = await creerFicheSalarie(c, u, saisie, confirme === true);
      if ("homonymes" in fiche) return { ok: false as const, homonymes: fiche.homonymes };
      await c.query(
        `insert into public.parcours_embauches (id_collaborateur, date_initiale, cree_par)
         select id_collaborateur, date_embauche, $2 from public.collaborateurs where id_collaborateur = $1`,
        [fiche.id, u.id],
      );
      return { ok: true as const, ...fiche };
    }),
  );
  if (r.ok) rafraichir();
  return r;
}

/** « Reporter l'arrivée » (ou l'avancer), jusqu'à la veille : fiche, contrat et protection sociale ensemble. */
export async function reporterArrivee(salarie: number, date: string, fin: string): Promise<ResultatEmbauche> {
  const u = await exigerParcours();
  const id = idPositif(salarie);
  if (id === null) return refus("Embauche introuvable.");
  if (!(await embauchesMigrees())) return refus(NON_MIGRE);
  const r = await tenter<ResultatEmbauche>(() =>
    enTransaction(async (c) => {
      const { rowCount } = await c.query("update public.parcours_embauches set reporte_par = $2, reporte_le = now() where id_collaborateur = $1", [id, u.id]);
      if (!rowCount) throw new RefusEmbauche("Embauche introuvable : rechargez la page.");
      const { ancienne } = await deplacerArrivee(c, id, String(date ?? ""), String(fin ?? ""));
      return { ok: true as const, message: ancienne === date ? "Fin de contrat modifiée." : `Arrivée déplacée du ${fr(ancienne)} au ${fr(date)}.` };
    }),
  );
  if (r.ok) rafraichir();
  return r;
}

const REFUS_ANNULATION: Record<string, string> = {
  EMBAUCHE_INTROUVABLE: "Embauche introuvable : elle a peut-être déjà été annulée. Rechargez la page.",
  EMBAUCHE_COMMENCEE: "Ce salarié est déjà arrivé : l'embauche ne peut plus être annulée. Enregistrez sa sortie dans son contrat.",
  EMBAUCHE_RATTACHEMENTS: "D'autres salariés sont déjà rattachés à cette personne : changez d'abord leur manager ou leur référent.",
};

/** « Annuler l'embauche », jusqu'à la veille : supprime la fiche et ses données ; le matricule n'est jamais redonné. */
export async function annulerEmbauche(salarie: number): Promise<ResultatEmbauche> {
  await exigerParcours();
  const id = idPositif(salarie);
  if (id === null) return refus("Embauche introuvable.");
  if (!(await embauchesMigrees())) return refus(NON_MIGRE);
  try {
    await enTransaction((c) => c.query("select public.parcours_annuler_embauche($1::int)", [id]));
  } catch (e) {
    const { message = "", code } = e as { message?: string; code?: string };
    if (Object.hasOwn(REFUS_ANNULATION, message)) return refus(REFUS_ANNULATION[message]);
    if (code === "23503") return refus("D'autres données sont déjà rattachées à cette personne dans un autre module : retirez-les d'abord.");
    throw e;
  }
  rafraichir();
  return { ok: true, message: "Embauche annulée : la fiche a été supprimée." };
}
