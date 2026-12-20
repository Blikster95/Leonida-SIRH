// Compare cellule par cellule BDD.xlsx et la table, puis vérifie que la clé publique ne lit rien.
// Les écarts sont signalés par ligne et colonne, sans les valeurs (salaires, dates de naissance…).
import ExcelJS from "exceljs";
import { connecter } from "./db.mjs";

const classeur = new ExcelJS.Workbook();
await classeur.xlsx.readFile("BDD.xlsx");
const feuille = classeur.worksheets[0];
const entetes = feuille.getRow(1).values.slice(1);

const db = await connecter();
const { rows } = await db.query("select id_collaborateur, row_to_json(c) as j from public.collaborateurs c");
await db.end();
const parId = new Map(rows.map((r) => [r.id_collaborateur, r.j]));

let cellules = 0;
const ecarts = [];
feuille.eachRow((row, n) => {
  if (n === 1) return;
  const enBase = parId.get(row.getCell(entetes.indexOf("id_collaborateur") + 1).value);
  entetes.forEach((c, i) => {
    let attendu = row.getCell(i + 1).value ?? null;
    if (attendu instanceof Date) attendu = attendu.toISOString().slice(0, 10);
    if (/salaire|taux|solde/.test(c)) attendu = Number(attendu);
    const lu = c === "competences_cles" ? enBase?.[c].join(";") : enBase?.[c];
    cellules++;
    if (attendu !== lu) ecarts.push({ ligne: n, colonne: c });
  });
});
console.log(`${rows.length} lignes en base, ${cellules} cellules comparées, ${ecarts.length} écart(s).`);
if (ecarts.length) console.table(ecarts.slice(0, 10));
else console.log("Fichier conforme : supprimez-le de ce poste avec npm run db:purger-fichiers");

const reponse = await fetch(
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/collaborateurs?select=id_collaborateur&limit=1`,
  { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } },
);
console.log("Accès API avec la clé publique : HTTP", reponse.status, reponse.ok ? "ANORMAL : la table répond, rejouez npm run db:migrate" : "(refusé, comme attendu)");
