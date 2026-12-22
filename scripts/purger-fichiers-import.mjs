// Supprime du poste les fichiers d'import et d'export contenant des données RH, après import et vérification.
// Sans option : liste seulement. « -- --confirmer » : suppression définitive (sans passage par la corbeille).
// Cherche à la racine du dépôt et dans exports/ ; aucun contenu n'est lu ni affiché.
import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const confirmer = process.argv.includes("--confirmer");

const fichiers = [RACINE, path.join(RACINE, "exports")]
  .filter((d) => existsSync(d))
  .flatMap((d) => readdirSync(d, { withFileTypes: true }).filter((f) => f.isFile() && /\.(xlsx?|csv)$/i.test(f.name)).map((f) => path.join(d, f.name)));

if (!fichiers.length) console.log("Aucun fichier d'import ou d'export sur ce poste.");
let echecs = 0;
for (const f of fichiers) {
  const nom = path.relative(RACINE, f);
  if (!confirmer) {
    console.log("À supprimer :", nom);
    continue;
  }
  try {
    rmSync(f);
    console.log("Supprimé :", nom);
  } catch (e) {
    echecs++;
    console.error("Non supprimé :", nom, `(${e.code}) : fermez-le dans Excel, puis relancez.`);
  }
}
if (fichiers.length && !confirmer) {
  console.log("Rien n'a été supprimé. Gardez l'original hors du poste s'il est encore utile, puis : npm run db:purger-fichiers -- --confirmer");
}
process.exitCode = echecs ? 1 : 0;
