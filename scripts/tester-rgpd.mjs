// Contrôles RGPD de tester-securite.mjs : cohérence code / migrations, accès direct à la base et effacement (art. 17).
// Les essais portent sur un candidat fictif (@example.invalid), supprimé à la fin quoi qu'il arrive.
import { readdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const DOSSIER = "supabase/migrations";
const sansCommentaires = (sql) => sql.replace(/--.*$/gm, "");
export const lireMigrations = () =>
  readdirSync(DOSSIER).filter((f) => f.endsWith(".sql")).sort().map((f) => [f, sansCommentaires(readFileSync(`${DOSSIER}/${f}`, "utf8"))]);

/** Boucle « foreach t in array array['a', 'b'] loop … end loop » dont le corps active la RLS de chaque table citée, sans condition. */
const BOUCLE_RLS =
  /foreach (\w+) in array array\s*\[([^\]]+)\]\s*loop\s(?:(?!\bend loop\b|\bif\b)[\s\S])*?execute format\('alter table public\.%I enable row level security', \1\);/gi;

/**
 * Tables créées par les migrations sans que rien n'y active la RLS. `sql` : [fichier, contenu sans commentaires], dans l'ordre d'application.
 * Trois écritures reconnues : table par table, boucle sur une liste de tables (seules celles qu'elle cite), et boucle de la migration 0048,
 * qui couvre toutes les tables existant à ce moment.
 */
export function tablesSansRls(sql) {
  const tout = sql.map(([, s]) => s).join("\n");
  const creations = new Map();
  for (const [i, [, s]] of sql.entries())
    for (const [, t] of s.matchAll(/create table (?:if not exists )?public\.(\w+)/gi)) if (!creations.has(t)) creations.set(t, i);
  const generale = sql.findLastIndex(([, s]) => /relrowsecurity[\s\S]*execute format\('alter table %s enable row level security'/i.test(s));
  const activees = new Set([
    ...[...tout.matchAll(/alter table (?:if exists )?public\.(\w+) enable row level security/gi)].map((m) => m[1]),
    ...[...tout.matchAll(BOUCLE_RLS)].flatMap((m) => [...m[2].matchAll(/'(\w+)'/g)].map((x) => x[1])),
  ]);
  return { tables: [...creations.keys()], generale: generale >= 0, sansRls: [...creations].filter(([t, i]) => i > generale && !activees.has(t)).map(([t]) => t) };
}

/** Fichiers seuls, sans base : mêmes actions d'audit dans le code et toutes les migrations rejouées, RLS pour chaque table créée. */
export async function verifierMigrations(verif) {
  const { ACTIONS_SECURITE } = await import("../src/core/securite/types.ts");
  const sql = lireMigrations();

  const attendues = [...ACTIONS_SECURITE].sort().join();
  let contraintes = 0;
  for (const [f, s] of sql) {
    const m = s.match(/security_audit_logs_action_chk check \(action in \(([^)]+)\)/);
    // La migration 0044 ne crée la contrainte qu'une fois : sa liste d'origine ne revient pas quand on la rejoue.
    if (!m || f.startsWith("0044")) continue;
    contraintes++;
    verif(`actions d'audit ${f}`, [...m[1].matchAll(/'([A-Z0-9_]+)'/g)].map((x) => x[1]).sort().join() === attendues, "listes différentes de types.ts");
  }
  verif("contrainte des actions d'audit trouvée", contraintes >= 3, contraintes);

  const { tables, generale, sansRls } = tablesSansRls(sql);
  verif("boucle RLS présente", generale);
  for (const t of tables) verif(`RLS prévue ${t}`, !sansRls.includes(t));
}

/** Base réelle : la clé publique Supabase (rôles anon et authenticated) ne donne accès à rien. */
export async function verifierAccesDirect(db, verif) {
  const { rows } = await db.query(
    `select c.relname t, c.relkind in ('r', 'p') and not c.relrowsecurity sans_rls, has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate')
            or has_table_privilege('authenticated', c.oid, 'select, insert, update, delete, truncate') ouverte
       from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')`,
  );
  verif("tables lues", rows.length > 40, rows.length);
  for (const r of rows) verif(`accès direct ${r.t}`, !r.sans_rls && !r.ouverte, JSON.stringify(r));
  const { rows: regles } = await db.query("select tablename t, roles::text[] r from pg_policies where schemaname = 'public'");
  verif("aucune règle RLS publique", regles.every((p) => !p.r.some((x) => ["public", "anon", "authenticated"].includes(x))), JSON.stringify(regles));
  const { rows: fonctions } = await db.query(
    `select f.proname n from pg_proc f where f.pronamespace = 'public'::regnamespace and (f.proname like 'rgpd%' or f.proname like '%purger%' or f.proname like '%anonymiser%')
        and (has_function_privilege('anon', f.oid, 'execute') or has_function_privilege('authenticated', f.oid, 'execute'))`,
  );
  verif("fonctions RGPD fermées", fonctions.length === 0, fonctions.map((f) => f.n).join());
}

/** Art. 13-14-15-17-20-22 de bout en bout. `o` : appel, jeton, parId, idAction, base, agent, mdp. */
export async function verifierEffacement(db, verif, o) {
  const suffixe = randomUUID().slice(0, 8);
  const email = `art17-${suffixe}@example.invalid`;
  const autre = `art17-lie-${suffixe}@example.invalid`;
  const nom = `ZZART17${suffixe}`;
  const [rh, collaborateur, manager] = [1012, 1044, 1043].map((id) => o.parId.get(id));
  const compter = async (sql, p) => Number((await db.query(`select count(*) n from ${sql}`, p)).rows[0].n);
  const depuis = (await db.query("select coalesce(max(id), 0)::text id from security_audit_logs")).rows[0].id;
  const { rows: [parametre] } = await db.query("select id from recrutement_offres order by id limit 1");
  let ids = { a: null, b: null, k: null };

  const exporter = (j, corps) => o.appel("/api/rgpd/export", j, { method: "POST", body: JSON.stringify(corps), headers: { "Content-Type": "application/json" } });
  // Action serveur à état (useActionState) : arguments [état précédent, formulaire].
  const action = async (nomAction, j, champs) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(champs)) f.append(`_1_${k}`, v);
    f.append("0", '[null,"$K1"]'); // en dernier : les champs doivent déjà être lus
    const r = await o.appel("/parametrage?onglet=cybersecurite&sous=rgpd", j, { method: "POST", body: f, headers: { "Next-Action": o.idAction(nomAction) ?? "", origin: o.base } });
    return { status: r.status, texte: await r.text() };
  };
  const demande = { type: "CANDIDAT", email, motif: "OPPOSITION", exceptions: "on", confirmation: "EFFACER", mot_de_passe: o.mdp };

  try {
    await db.query("begin");
    const k = await db.query(
      `insert into recrutement_cooptations (id_offre, id_coopteur, candidat_nom, candidat_prenom, candidat_email, cle_nom, relation, motivation, information_attestee)
       values ($1, 1044, $2::text, 'Alpha', $3, $2::text, 'AUTRE', 'essai', true) returning id`, [parametre.id, nom, email]);
    ids.k = k.rows[0].id;
    const creer = async (mail, coop, fusion) => (await db.query(
      `insert into recrutement_candidatures (id_offre, nom, prenom, email, cle_nom, id_cooptation, fusionnee_dans, origine_donnees) values ($1, $2::text, 'Alpha', $3, $2::text, $4, $5, 'TIERS') returning id`,
      [parametre.id, nom, mail, coop, fusion])).rows[0].id;
    ids.a = await creer(email, ids.k, null);
    ids.b = await creer(autre, null, ids.a);
    await db.query("insert into recrutement_cv (id_cooptation, nom_fichier, type_mime, contenu) values ($1, $2, 'application/pdf', '\\x2550')", [ids.k, `${nom}.pdf`]);
    await db.query("insert into recrutement_documents (id_candidature, type, nom_fichier, type_mime, contenu) values ($1, 'CV', $2, 'application/pdf', '\\x2550')", [ids.a, `${nom}.pdf`]);
    await db.query("insert into recrutement_candidature_notes (id_candidature, type, contenu) values ($1, 'COMMENTAIRE', $2)", [ids.a, nom]);
    await db.query("insert into recrutement_historique (objet, id_objet, action, commentaire) values ('CANDIDATURE', $1, 'CREATION', $2)", [ids.b, nom]);
    await db.query(
      `insert into alertes (id_destinataire, module, niveau, intitule, lien, corps) values (1012, 'RECRUTEMENT', 'VERT', $1::text, $2, $1::text), (1044, 'RECRUTEMENT', 'VERT', 'essai', '/recrutement?onglet=mes-cooptations', 'Alpha ' || $1::text)`,
      [nom, `/recrutement?vue=production&onglet=candidatures&candidature=${ids.a}`]);
    await db.query("commit");

    // Art. 22 : aucune décision finale sans la personne qui l'a validée.
    const refuse = await db.query("update recrutement_candidatures set statut = 'REFUSEE', motif_refus_code = 'Autre' where id = $1", [ids.a]).then(() => false, (e) => e.code === "23514" && /art\. 22/.test(e.message));
    verif("art. 22 : décision sans humain refusée", refuse);

    // Art. 15 et 20 : soi-même ou RH_ADMIN.
    verif("export anonyme refusé", (await exporter(null, { type: "MOI" })).status === 401);
    const jRh = await o.jeton(rh);
    for (const u of [collaborateur, manager]) {
      const j = await o.jeton(u);
      for (const c of [{ type: "SALARIE", matricule: 1012 }, { type: "SALARIE", matricule: u.id }, { type: "CANDIDAT", email }]) {
        const r = await exporter(j, c);
        verif(`export refusé ${u.id} ${c.type}`, r.status === 403 && !(await r.text()).includes(nom), r.status);
      }
    }
    const moi = await exporter(await o.jeton(collaborateur), { type: "MOI", matricule: 1012 });
    const contenuMoi = moi.status === 200 ? await moi.json() : null;
    const texteMoi = JSON.stringify(contenuMoi);
    verif("export de soi limité à soi", texteMoi.includes(collaborateur.email) && !texteMoi.includes(rh.email) && !contenuMoi.donnees.some((s) => s.relire), moi.status);
    verif("export sans identité du candidat coopté", !texteMoi.includes(nom));
    const fichier = await exporter(jRh, { type: "CANDIDAT", email });
    const texteFichier = await fichier.text();
    verif("export candidat par RH_ADMIN", fichier.status === 200 && texteFichier.includes(nom) && texteFichier.includes(autre), fichier.status);

    // Art. 17 : refusé à tous sauf au vrai RH_ADMIN, avec toutes les confirmations.
    for (const nomAction of ["examinerEffacementRgpd", "effacerRgpd"]) verif(`action ${nomAction} présente`, !!o.idAction(nomAction));
    await action("effacerRgpd", null, demande);
    for (const u of [collaborateur, manager]) await action("effacerRgpd", await o.jeton(u), demande);
    const sid = randomUUID();
    const jProxy = await o.jeton(rh, { sid });
    try {
      await db.query("insert into securite_simulations (id_session, id_acteur, id_cible) values ($1, 1012, 1044)", [sid]);
      await action("effacerRgpd", jProxy, demande);
      verif("export refusé en mode proxy", (await exporter(jProxy, { type: "MOI" })).status === 403);
    } finally {
      await db.query("delete from securite_simulations where id_session = $1", [sid]);
    }
    // Les essais de connexion précédents ont laissé des échecs sur ce compte : un de plus le bloquerait.
    await db.query("update comptes_acces set echecs = 0, bloque_jusqua = null where id_collaborateur = 1012");
    for (const manque of ["motif", "exceptions", "confirmation"]) await action("effacerRgpd", jRh, { ...demande, [manque]: "" });
    await action("effacerRgpd", jRh, { ...demande, mot_de_passe: "FAUX" });
    const presents = () => compter("recrutement_candidatures where id in ($1, $2)", [ids.a, ids.b]);
    verif("effacement refusé sans droits ni confirmation", (await presents()) === 2);
    await action("effacerRgpd", jRh, { ...demande, type: "SALARIE", matricule: "1044" });
    verif("salarié présent non effacé", (await compter("collaborateurs where id_collaborateur = 1044")) === 1);

    const apercu = await action("examinerEffacementRgpd", jRh, { type: "CANDIDAT", email });
    verif("aperçu sans suppression", apercu.texte.includes('"candidatures":2') && (await presents()) === 2, apercu.status);
    const fait = await action("effacerRgpd", jRh, demande);
    verif("effacement accepté", fait.texte.includes("\"ok\":true"), fait.texte.slice(0, 400));

    for (const [quoi, n] of [
      ["candidatures", await presents()],
      ["cooptation", await compter("recrutement_cooptations where id = $1", [ids.k])],
      ["CV", await compter("recrutement_cv where id_cooptation = $1", [ids.k])],
      ["documents", await compter("recrutement_documents where id_candidature = $1", [ids.a])],
      ["notes", await compter("recrutement_candidature_notes where id_candidature = $1", [ids.a])],
      ["historique", await compter("recrutement_historique where commentaire like $1 or (objet = 'CANDIDATURE' and id_objet in ($2, $3))", [`%${nom}%`, ids.a, ids.b])],
      ["notifications", await compter("alertes where strpos(intitule || ' ' || corps, $1) > 0", [nom])],
    ]) verif(`effacé : ${quoi}`, n === 0, n);

    const { rows: traces } = await db.query("select action, actor_user_id a, effective_user_id e, resource_id r, metadata m from security_audit_logs where id > $1 and user_agent = $2 and action like 'RGPD%' order by id", [depuis, o.agent]);
    const efface = traces.filter((t) => t.action === "RGPD_ERASURE" && t.m.resultat === "efface");
    verif("effacement journalisé une fois", efface.length === 1 && efface[0].a === 1012 && efface[0].m.fichiers === 2 && efface[0].m.candidatures.length === 2, JSON.stringify(efface));
    const causes = traces.filter((t) => t.m.resultat === "refuse").map((t) => `${t.a}>${t.e}:${t.m.cause}`).join(" ");
    verif("refus journalisés", causes === "1044>1044:droits 1043>1043:droits 1012>1044:droits 1012>1012:identite 1012>1012:RGPD_PRESENT", causes);
    verif("exports journalisés", traces.filter((t) => t.action === "RGPD_EXPORT").length === 2);
    const journal = JSON.stringify(traces);
    verif("journal sans donnée personnelle", ![nom, email, autre, "example.invalid", "Alpha", ".pdf"].some((s) => journal.includes(s)));
  } catch (e) {
    await db.query("rollback").catch(() => {});
    verif("test RGPD exécuté", false, e.message);
  } finally {
    // Si l'effacement a échoué : rien ne doit rester du candidat fictif.
    await db.query("delete from alertes where strpos(intitule || ' ' || coalesce(corps, ''), $1) > 0", [nom]);
    await db.query("delete from recrutement_historique where commentaire like $1 or (objet = 'CANDIDATURE' and id_objet = any ($2::bigint[]))", [`%${nom}%`, [ids.a, ids.b].filter(Boolean)]);
    await db.query("delete from recrutement_candidatures where cle_nom = $1", [nom]);
    await db.query("delete from recrutement_cooptations where cle_nom = $1", [nom]);
  }
}
