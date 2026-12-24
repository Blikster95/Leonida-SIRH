"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { DOSSIERS_PERSONNELS } from "./chemins";
import { exigerAccesContrats } from "./contrats";
import { lireDossier } from "./dossiers";
import { aujourdhuiParis } from "@/core/outils";
import { encryptSensitive, salarieConserve } from "@/core/securite";
import {
  CHAMPS_DOSSIER,
  CHAMPS_SENSIBLES,
  MASQUE_SENSIBLE,
  erreurPersonne,
  erreursDossier,
  normaliserDossier,
  type PersonneACharge,
  type ResultatDossier,
  type ValeursDossier,
} from "./reglesDossier";

const entier = (v: unknown) => (Number.isSafeInteger(v) && (v as number) > 0 ? (v as number) : null);
const texte = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * Enregistre le dossier personnel et les personnes à charge en une transaction (service RH et RH_ADMIN) :
 * identité synchronisée dans la table centrale (nom, prénom, date de naissance), dossier en upsert,
 * personnes à charge remplacées par la liste reçue (mises à jour, ajouts, suppressions).
 */
export async function enregistrerDossier(idCollaborateur: number, brut: ValeursDossier, personnesBrutes: PersonneACharge[]): Promise<ResultatDossier> {
  const u = await exigerAccesContrats();
  const id = entier(idCollaborateur);
  if (!id || typeof brut !== "object" || brut === null || !Array.isArray(personnesBrutes) || personnesBrutes.length > 30) {
    return { ok: false, erreur: "Données invalides." };
  }
  const aujourdhui = aujourdhuiParis();
  const champsAttendus: (keyof ValeursDossier)[] = ["nom", "prenom", "date_naissance", ...CHAMPS_DOSSIER];
  const v = normaliserDossier(Object.fromEntries(champsAttendus.map((k) => [k, texte(brut[k])])) as ValeursDossier);
  const champs = erreursDossier(v, aujourdhui);
  if (Object.keys(champs).length) return { ok: false, erreur: "Corrigez les champs signalés avant d'enregistrer.", champs };

  const personnes = personnesBrutes.map((p) => ({
    id: entier(p?.id) ?? undefined,
    nom: texte(p?.nom).trim().toUpperCase(),
    prenom: texte(p?.prenom).trim(),
    date_naissance: texte(p?.date_naissance),
  }));
  for (const p of personnes) {
    const e = erreurPersonne(p, aujourdhui);
    if (e) return { ok: false, erreur: `Personne à charge ${p.prenom} ${p.nom} : ${e}` };
  }

  const client = await db().connect();
  try {
    await client.query("begin");
    const { rowCount } = await client.query(
      `update public.collaborateurs c set nom = $2, prenom = $3, date_naissance = $4::date, updated_at = now()
        where c.id_collaborateur = $1 and ${salarieConserve("c")}`,
      [id, v.nom, v.prenom, v.date_naissance],
    );
    if (rowCount === 0) {
      await client.query("rollback");
      return { ok: false, erreur: "Salarié introuvable (dossier peut-être purgé après la rétention de 3 ans)." };
    }

    // NIR et IBAN : chiffrés s'ils sont saisis ; masque reçu = valeur en base conservée.
    const sensible = (k: keyof ValeursDossier) => (CHAMPS_SENSIBLES as readonly string[]).includes(k);
    const conserve = (k: keyof ValeursDossier) => sensible(k) && v[k] === MASQUE_SENSIBLE;
    const nul = (k: keyof ValeursDossier) => (!v[k] || conserve(k) ? null : sensible(k) ? encryptSensitive(v[k]) : v[k]);
    await client.query(
      `insert into public.adp_dossiers_personnels (id_collaborateur, ${CHAMPS_DOSSIER.join(", ")}, id_auteur, modifie_le)
       values ($1, ${CHAMPS_DOSSIER.map((_, i) => `$${i + 2}`).join(", ")}, $${CHAMPS_DOSSIER.length + 2}, now())
       on conflict (id_collaborateur) do update set
         ${CHAMPS_DOSSIER.filter((k) => !conserve(k)).map((k) => `${k} = excluded.${k}`).join(", ")}, id_auteur = excluded.id_auteur, modifie_le = now()`,
      [id, ...CHAMPS_DOSSIER.map(nul), u.id],
    );

    const gardes = personnes.filter((p) => p.id).map((p) => p.id!);
    await client.query(`delete from public.adp_personnes_a_charge where id_collaborateur = $1 and not (id = any($2::bigint[]))`, [id, gardes]);
    for (const p of personnes) {
      if (p.id) {
        await client.query(
          `update public.adp_personnes_a_charge set nom = $3, prenom = $4, date_naissance = $5::date where id = $1 and id_collaborateur = $2`,
          [p.id, id, p.nom, p.prenom, p.date_naissance],
        );
      } else {
        await client.query(
          `insert into public.adp_personnes_a_charge (id_collaborateur, nom, prenom, date_naissance) values ($1, $2, $3, $4::date)`,
          [id, p.nom, p.prenom, p.date_naissance],
        );
      }
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    console.error("enregistrerDossier", e);
    return { ok: false, erreur: "Enregistrement impossible : erreur technique, réessayez." };
  } finally {
    client.release();
  }
  revalidatePath(`${DOSSIERS_PERSONNELS}/${id}`);
  revalidatePath("/administration", "layout");
  const dossier = await lireDossier(id);
  if (!dossier) return { ok: false, erreur: "Salarié introuvable." };
  return {
    ok: true,
    message: "Dossier personnel enregistré. L'identité est synchronisée avec la table des salariés.",
    valeurs: dossier.valeurs,
    personnes: dossier.personnes,
  };
}
