import fs from "node:fs";
import path from "node:path";

// Verrou de l'architecture modulaire (voir CLAUDE.md) : `npm run lint` échoue si un import la viole.
const SRC = path.join(import.meta.dirname, "src");

/** "modules/paie/x.ts" -> { zone: "modules", module: "paie", reste: "x.ts" } */
function situer(absolu) {
  const rel = path.relative(SRC, absolu).split(path.sep).join("/");
  if (rel.startsWith("../")) return null;
  const [zone, module, ...reste] = rel.split("/");
  return { zone, module, reste: reste.join("/") };
}

function violation(de, vers) {
  if (vers.zone === "modules") {
    if (de.zone === "modules" && de.module === vers.module) return null;
    if (de.zone === "modules") return "Un module ne peut pas importer un autre module : passer par src/workflows/.";
    if (de.zone !== "app" && de.zone !== "workflows") return "Le socle src/core/ ne doit dépendre d'aucun module.";
    if (!/^(index(\.tsx?)?)?$/.test(vers.reste)) return "Importer un module uniquement par son index.ts.";
  }
  if (vers.zone === "workflows" && de.zone !== "app" && de.zone !== "modules" && de.zone !== "workflows")
    return "Le socle src/core/ ne doit dépendre d'aucun workflow.";
  if (vers.zone === "app" && de.zone !== "app") return "src/app/ ne doit être importé par personne.";
  return null;
}

const regle = {
  meta: { type: "problem", schema: [] },
  create(context) {
    const de = situer(context.filename);
    if (!de) return {};
    const verifier = (source) => {
      if (!source || typeof source.value !== "string") return;
      const cible = source.value.startsWith("@/")
        ? path.join(SRC, source.value.slice(2))
        : source.value.startsWith(".")
          ? path.resolve(path.dirname(context.filename), source.value)
          : null;
      const vers = cible && situer(cible);
      const message = vers && violation(de, vers);
      if (message) context.report({ node: source, message });
    };
    return {
      ImportDeclaration: (n) => verifier(n.source),
      ExportNamedDeclaration: (n) => verifier(n.source),
      ExportAllDeclaration: (n) => verifier(n.source),
      ImportExpression: (n) => verifier(n.source),
      TSImportType: (n) => verifier(n.source ?? n.argument?.literal),
    };
  },
};

/** Dossiers directement sous src/ : toute autre zone est interdite. */
export const ZONES = new Set(["app", "core", "modules", "workflows"]);
for (const e of fs.readdirSync(SRC, { withFileTypes: true }))
  if (e.isDirectory() && !ZONES.has(e.name)) throw new Error(`Dossier non prévu par l'architecture : src/${e.name}`);

const plugin = { rules: { modules: regle } };
export default plugin;
