import "server-only";
import { BLOCAGE_MINUTES, demoActive, ECHECS_MAX } from "@/core/auth/connexion";
import { DUREE_S, INACTIVITE_S } from "@/core/auth/jeton";
import { RESUME_POLITIQUE } from "@/core/auth/politiqueMotDePasse";
import { PRESENT } from "@/core/auth/session";
import { db } from "@/core/db";
import { chiffrementConfigure } from "@/core/securite";
import { exigerSecurite } from "./droitsSecurite";

export type EtatControle = "ACTIF" | "A_VERIFIER" | "INFO";
export type Controle = { titre: string; etat: EtatControle; valeur: string; detail: string };

/** État réel des contrôles : constantes appliquées par le code, variables d'environnement de ce serveur et base. */
export async function lirePosture(): Promise<Controle[]> {
  await exigerSecurite();
  const { rows } = await db().query<{ bloques: number; comptes: number; admins: number; admins_2fa: number }>(
    `select count(*)::int as comptes,
            count(*) filter (where a.bloque_jusqua > now())::int as bloques,
            count(*) filter (where c.profil_acces = 'RH_ADMIN')::int as admins,
            count(*) filter (where c.profil_acces = 'RH_ADMIN' and f.active_le is not null)::int as admins_2fa
       from public.comptes_acces a join public.collaborateurs c using (id_collaborateur)
       left join public.comptes_2fa f using (id_collaborateur)
      where ${PRESENT}`,
  );
  const n = rows[0];
  const chiffre = chiffrementConfigure();
  const production = process.env.NODE_ENV === "production";
  const demo = demoActive();
  return [
    { titre: "Politique de mot de passe", etat: "ACTIF", valeur: RESUME_POLITIQUE, detail: "Contrôlée par le serveur à chaque changement. Un mot de passe plus ancien reste valable jusqu'à son remplacement." },
    {
      titre: "Verrouillage des comptes",
      etat: "ACTIF",
      valeur: `${BLOCAGE_MINUTES} minutes après ${ECHECS_MAX} échecs consécutifs`,
      detail: `${n.bloques} compte(s) bloqué(s) en ce moment sur ${n.comptes}.`,
    },
    {
      titre: "Expiration des sessions",
      etat: "ACTIF",
      valeur: `${INACTIVITE_S / 60} minutes d'inactivité, ${DUREE_S / 3600} heures au maximum`,
      detail: "Vérifiée par le serveur à chaque requête.",
    },
    {
      titre: "Chiffrement du NIR et de l'IBAN",
      etat: chiffre ? "ACTIF" : "A_VERIFIER",
      valeur: chiffre ? "ENCRYPTION_KEY configurée (AES-256-GCM)" : "ENCRYPTION_KEY absente ou invalide",
      detail: chiffre ? "La clé n'est jamais affichée." : "Aucun NIR ni IBAN ne peut être enregistré ou révélé sur ce serveur.",
    },
    {
      titre: "Connexion de démonstration",
      etat: demo ? "A_VERIFIER" : "ACTIF",
      valeur: demo ? "DEMO_LOGIN active sur ce serveur de développement" : production ? "Bloquée : serveur en production" : "Désactivée sur ce serveur de développement",
      detail: "Toujours bloquée en production, même si DEMO_LOGIN vaut « true ».",
    },
    {
      titre: "Double authentification des RH / Admin",
      etat: n.admins_2fa === n.admins ? "ACTIF" : "INFO",
      valeur: `${n.admins_2fa} compte(s) sur ${n.admins} avec la double authentification`,
      detail: "Facultative : chaque administrateur l'active pour son propre compte.",
    },
  ];
}
