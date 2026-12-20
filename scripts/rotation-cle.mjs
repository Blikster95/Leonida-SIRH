// Rotation d'ENCRYPTION_KEY : rechiffre NIR et IBAN avec NOUVELLE_ENCRYPTION_KEY (les deux dans .env.local).
// Sans option : contrôle seulement. « -- --confirmer » : écrit, en une transaction. Relançable : une valeur déjà passée à la
// nouvelle clé est laissée telle quelle. Procédure complète : README.md, « Rotation des secrets ».
import { decryptSensitive, encryptSensitive } from "../src/core/securite/chiffrement.ts";
import { connecter } from "./db.mjs";

const db = await connecter(); // charge .env.local
const ancienne = process.env.ENCRYPTION_KEY?.trim();
const nouvelle = process.env.NOUVELLE_ENCRYPTION_KEY?.trim();
const confirmer = process.argv.includes("--confirmer");

// chiffrement.ts lit la clé à chaque appel.
const avec = (cle, f) => {
  process.env.ENCRYPTION_KEY = cle;
  return f();
};
const lisible = (cle, v) => {
  try {
    return { clair: avec(cle, () => decryptSensitive(v)) };
  } catch {
    return null;
  }
};

const n = { rechiffrees: 0, deja: 0, illisibles: 0 };
try {
  if (!nouvelle || !ancienne || nouvelle === ancienne) throw new Error("ENCRYPTION_KEY et NOUVELLE_ENCRYPTION_KEY doivent être présentes et différentes.");
  avec(nouvelle, () => encryptSensitive("controle")); // clé invalide : arrêt avant toute lecture
  avec(ancienne, () => encryptSensitive("controle"));
  await db.query("begin");
  await db.query("lock table public.adp_dossiers_personnels in share row exclusive mode");
  const { rows } = await db.query("select id_collaborateur as id, numero_secu, iban from public.adp_dossiers_personnels order by 1");
  for (const r of rows) {
    for (const champ of ["numero_secu", "iban"]) {
      const v = r[champ];
      if (!v) continue;
      // Une valeur en clair (antérieure au chiffrement) est chiffrée au passage.
      if (v.startsWith("enc:v1:") && lisible(nouvelle, v)) {
        n.deja++;
        continue;
      }
      const lu = lisible(ancienne, v);
      if (!lu) {
        n.illisibles++;
        console.error(`Illisible avec les deux clés : matricule ${r.id}, ${champ}`);
        continue;
      }
      await db.query(`update public.adp_dossiers_personnels set ${champ} = $2 where id_collaborateur = $1`, [r.id, avec(nouvelle, () => encryptSensitive(lu.clair))]);
      n.rechiffrees++;
    }
  }
  if (n.illisibles) throw new Error(`${n.illisibles} valeur(s) illisible(s) : rien n'a été modifié.`);
  await db.query(confirmer ? "commit" : "rollback");
  console.log(`${n.rechiffrees} valeur(s) ${confirmer ? "rechiffrée(s)" : "à rechiffrer (contrôle seul, rien n'est écrit)"}, ${n.deja} déjà à la nouvelle clé.`);
  if (confirmer) console.log("Remplacez maintenant ENCRYPTION_KEY dans Vercel et .env.local, redéployez, puis retirez NOUVELLE_ENCRYPTION_KEY.");
} catch (e) {
  await db.query("rollback").catch(() => {});
  // Message seul : le détail PostgreSQL peut contenir la valeur.
  console.error("Rotation annulée :", e instanceof Error ? e.message : "erreur inconnue");
  process.exitCode = 1;
} finally {
  await db.end();
}
