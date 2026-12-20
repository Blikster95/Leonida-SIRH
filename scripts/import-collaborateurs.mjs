// Importe BDD.xlsx dans public.collaborateurs. Tout ou rien (transaction unique).
// Relançable : les collaborateurs déjà présents ne sont jamais écrasés.
// Les messages citent la ligne et la colonne, jamais une valeur : ils finissent dans des journaux ou des captures.
import ExcelJS from "exceljs";
import { connecter } from "./db.mjs";

const classeur = new ExcelJS.Workbook();
await classeur.xlsx.readFile("BDD.xlsx"); // lecture seule
const feuille = classeur.worksheets[0];

const COLONNES = [
  "id_collaborateur", "nom", "prenom", "email", "date_naissance", "date_embauche",
  "type_contrat", "code_service", "intitule_poste", "niveau_classification",
  "salaire_brut_mensuel", "taux_temps_travail", "solde_cp", "solde_rtt", "id_manager",
  "profil_acces", "niveau_formation", "competences_cles", "date_fin_contrat",
];
const entetes = feuille.getRow(1).values.slice(1);
const manquantes = COLONNES.filter((c) => !entetes.includes(c));
if (manquantes.length) throw new Error(`Colonnes absentes : ${manquantes.join(", ")}`);

const NOMBRES = new Set([
  "id_collaborateur", "salaire_brut_mensuel", "taux_temps_travail",
  "solde_cp", "solde_rtt", "id_manager",
]);

function convertir(colonne, brut, ligne) {
  if (brut === null || brut === undefined || String(brut).trim() === "") {
    return colonne === "competences_cles" ? [] : null;
  }
  if (colonne.startsWith("date_")) {
    // Excel fournit des dates UTC : on garde le jour, sans décalage de fuseau.
    if (!(brut instanceof Date)) throw new Error(`Ligne ${ligne}, ${colonne} : date invalide`);
    return brut.toISOString().slice(0, 10);
  }
  if (NOMBRES.has(colonne)) {
    const n = Number(brut);
    if (!Number.isFinite(n)) throw new Error(`Ligne ${ligne}, ${colonne} : nombre invalide`);
    return n;
  }
  if (colonne === "competences_cles") {
    return String(brut).split(";").map((s) => s.trim()).filter(Boolean);
  }
  return String(brut).trim();
}

const lignes = [];
feuille.eachRow((row, n) => {
  if (n === 1) return;
  lignes.push(COLONNES.map((c) => convertir(c, row.getCell(entetes.indexOf(c) + 1).value, n)));
});

const db = await connecter();
let ligne = null;
try {
  await db.query("begin");
  const params = COLONNES.map((_, i) => `$${i + 1}`).join(", ");
  let inseres = 0;
  for (const [i, valeurs] of lignes.entries()) {
    ligne = i + 2;
    const r = await db.query(
      `insert into public.collaborateurs (${COLONNES.join(", ")}) values (${params})
       on conflict (id_collaborateur) do nothing`,
      valeurs,
    );
    inseres += r.rowCount;
  }
  await db.query("commit");
  console.log(`${lignes.length} lignes lues, ${inseres} insérées, ${lignes.length - inseres} déjà présentes.`);
  console.log("Après vérification (npm run db:verify), supprimez le fichier de ce poste : npm run db:purger-fichiers");
} catch (e) {
  await db.query("rollback");
  // Ni message ni détail PostgreSQL : ils peuvent contenir la ligne refusée.
  const contexte = [ligne && `ligne ${ligne}`, e.column && `colonne ${e.column}`, e.constraint && `contrainte ${e.constraint}`].filter(Boolean).join(", ");
  console.error(`Import annulé, rien n'a été enregistré : erreur ${e.code ?? "inconnue"}${contexte ? ` (${contexte})` : ""}.`);
  process.exitCode = 1;
} finally {
  await db.end();
}
