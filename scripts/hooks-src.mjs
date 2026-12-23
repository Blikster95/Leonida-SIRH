// Charge les fichiers TypeScript de src/ dans un script Node : alias « @/ », extensions, et modules réduits à leurs fiches d'utilisation
// (leur index.ts importe des pages React et la base).
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = path.join(import.meta.dirname, "..", "src");

registerHooks({
  resolve(demande, contexte, suivant) {
    const nomModule = /^@\/modules\/([\w-]+)$/.exec(demande)?.[1];
    let fichier = null;
    if (nomModule) fichier = path.join(SRC, "modules", nomModule, "donnees", "fichesUtilisation.ts");
    else if (demande.startsWith("@/")) fichier = path.join(SRC, demande.slice(2));
    else if (demande.startsWith(".") && contexte.parentURL?.startsWith(pathToFileURL(SRC).href)) fichier = path.resolve(path.dirname(fileURLToPath(contexte.parentURL)), demande);
    if (!fichier) return suivant(demande, contexte);
    const trouve = [fichier, `${fichier}.ts`, path.join(fichier, "index.ts")].find((f) => path.extname(f) && existsSync(f));
    const url = pathToFileURL(trouve ?? fichier).href;
    return { url: nomModule === "communication" ? `${url}?assistant` : url, format: "module-typescript", shortCircuit: true };
  },
  load(url, contexte, suivant) {
    // Seul nom que l'index de la Communication change à l'export.
    if (!url.endsWith("?assistant")) return suivant(url, contexte);
    const lu = suivant(url.replace("?assistant", ""), contexte);
    return { ...lu, source: `${lu.source}\nexport { ADRESSES as ADRESSES_COMMUNICATION };` };
  },
});
