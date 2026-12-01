// Compare cellule par cellule BDD.xlsx et la table, puis vérifie que la clé publique ne lit rien.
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
    if (attendu !== lu) ecarts.push({ ligne: n, colonne: c, attendu, lu });
  });
});
console.log(`${rows.length} lignes en base, ${cellules} cellules comparées, ${ecarts.length} écart(s).`);
if (ecarts.length) console.log(ecarts.slice(0, 10));

const reponse = await fetch(
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/collaborateurs?select=id_collaborateur&limit=1`,
  { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } },
);
console.log("Accès API avec la clé publique : HTTP", reponse.status, await reponse.text());
