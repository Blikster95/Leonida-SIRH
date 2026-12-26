// Migrations : actions d'audit identiques partout et RLS prévue pour chaque table. Fichiers seuls, sans base ni serveur.
// Vérifie aussi le contrôle lui-même : une table réellement sans RLS doit rester signalée.
import { lireMigrations, tablesSansRls, verifierMigrations } from "./tester-rgpd.mjs";

let ok = 0, ko = 0;
const verif = (nom, cond, detail = "") => {
  if (cond) ok++;
  else { ko++; console.log("ÉCHEC :", nom, detail); }
};

await verifierMigrations(verif);

const sql = lireMigrations();
const signalees = (ajout) => tablesSansRls([...sql, ["9999_essai.sql", ajout]]).sansRls.join();
const CREATION = "create table if not exists public.zz_essai (id int);\n";
const boucle = (liste, corps) => `do $$ declare t text; begin foreach t in array array[${liste}] loop ${corps} end loop; end $$;`;
const ACTIVE = "execute format('alter table public.%I enable row level security', t);";

// Tables fictives, ajoutées après toutes les migrations.
for (const [cas, ajout, attendu] of [
  ["sans aucune RLS", CREATION, "zz_essai"],
  ["RLS table par table", `${CREATION}alter table public.zz_essai enable row level security;`, ""],
  ["RLS par une boucle", CREATION + boucle("'zz_autre', 'zz_essai'", ACTIVE), ""],
  ["boucle qui ne cite pas la table", CREATION + boucle("'zz_autre'", ACTIVE), "zz_essai"],
  ["boucle qui cite un nom proche", CREATION + boucle("'zz_essai_bis'", ACTIVE), "zz_essai"],
  ["boucle sans activation", CREATION + boucle("'zz_essai'", "execute format('revoke all on public.%I from anon', t);"), "zz_essai"],
  ["boucle qui désactive", CREATION + boucle("'zz_essai'", ACTIVE.replace("enable", "disable")), "zz_essai"],
  ["boucle sous condition", CREATION + boucle("'zz_essai'", `if false then ${ACTIVE} end if;`), "zz_essai"],
  ["activation dans une autre boucle", CREATION + boucle("'zz_essai'", "null;") + boucle("'zz_autre'", ACTIVE), "zz_essai"],
]) verif(`contrôle RLS, ${cas}`, signalees(ajout) === attendu, `signalé : « ${signalees(ajout)} »`);

// Vraies tables créées après la boucle générale (migration 0048) : retirer leur nom de l'activation doit les faire signaler, elles seules.
const generale = sql.findIndex(([f]) => f.startsWith("0048"));
const recentes = tablesSansRls(sql.slice(generale + 1)).tables.filter((t) => !tablesSansRls(sql.slice(0, generale + 1)).tables.includes(t));
verif("tables récentes trouvées", recentes.length >= 16, recentes.length);
for (const t of recentes) {
  const sansActivation = sql.map(([f, s]) => [f, s.replaceAll(`'${t}'`, "'zz_retiree'").replaceAll(`alter table public.${t} enable row level security`, "")]);
  verif(`contrôle RLS, ${t} sans son activation`, tablesSansRls(sansActivation).sansRls.join() === t, tablesSansRls(sansActivation).sansRls.join());
}

console.log(`${ok} contrôles réussis, ${ko} échec${ko > 1 ? "s" : ""}.`);
process.exit(ko ? 1 : 0);
