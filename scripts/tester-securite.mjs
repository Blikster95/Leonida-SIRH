// Tentatives de contournement contre le build de production (npm run build avant).
// Ne modifie aucune donnée RH (un candidat fictif est créé puis effacé pour l'article 17) ; remet à zéro le compteur d'échecs du compte testé. Ses connexions et simulations
// s'inscrivent au journal d'audit, avec le navigateur « leonida-test-securite ».
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { SignJWT } from "jose";
import { connecter } from "./db.mjs";
import { verifierAccesDirect, verifierEffacement, verifierMigrations } from "./tester-rgpd.mjs";

const db = await connecter();
const { rows: gens } = await db.query(
  `select c.id_collaborateur id, c.email, c.profil_acces role, c.id_manager m, c.date_naissance::text dn,
          c.salaire_brut_mensuel::float8 sal, c.code_service = 'RH' rh, a.version_session v,
          coalesce(c.date_fin_contrat < (now() at time zone 'Europe/Paris')::date, false) sorti
     from collaborateurs c join comptes_acces a using (id_collaborateur) order by 1`,
);
const parId = new Map(gens.map((g) => [g.id, g]));
const attendu = (u, c) => u.role === "RH_ADMIN" || u.id === c.id || (u.role === "MANAGER" && c.m === u.id);

let ko = 0, ok = 0;
const verif = (nom, cond, detail = "") => {
  if (cond) ok++;
  else { ko++; if (ko < 25) console.log("ÉCHEC :", nom, detail); }
};

const AGENT = "leonida-test-securite";
const fetchNatif = globalThis.fetch;
const fetch = (url, o = {}) => fetchNatif(url, { ...o, headers: { "user-agent": AGENT, ...o.headers } });

async function serveur(port, env) {
  const p = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    env: { ...process.env, ...env }, stdio: "ignore",
  });
  for (let i = 0; i < 60; i++) {
    try { await fetch(`http://localhost:${port}/icon.svg`); break; } catch { await new Promise((r) => setTimeout(r, 250)); }
  }
  return p;
}

const secret = new TextEncoder().encode(process.env.SESSION_SECRET);
const jeton = (u, { v = u.v, cle = secret, exp = "1h", alg = "HS256", sid = randomUUID(), inactif = 0 } = {}) =>
  new SignJWT({ v, sid, act: Math.floor(Date.now() / 1000) - inactif }).setProtectedHeader({ alg }).setSubject(String(u.id)).setIssuer("leonida-sirh")
    .setIssuedAt().setExpirationTime(exp).sign(cle);

const B = "http://localhost:3120";
const appel = (chemin, cookie, o = {}) =>
  fetch(B + chemin, { redirect: "manual", ...o, headers: { ...(cookie && { cookie: `leonida_session=${cookie}` }), ...o.headers } });

const manifeste = JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8"));
const actions = Object.entries(manifeste.node);
const idAction = (nom) => actions.find(([, a]) => a.exportedName === nom)?.[0];

/** Soumet un formulaire de « / » comme un navigateur sans JavaScript. */
async function formulaire(base, contient, champs) {
  const html = await (await fetch(base + "/")).text();
  const form = html.match(/<form[\s\S]*?<\/form>/g)?.find((f) => f.includes(contient));
  if (!form) return null;
  const fd = new FormData();
  for (const [, balise] of form.matchAll(/<input([^>]*type="hidden"[^>]*)>/g)) {
    const val = (k) => (balise.match(new RegExp(`${k}="([^"]*)"`))?.[1] ?? "").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
    fd.append(val("name"), val("value"));
  }
  for (const [k, v] of Object.entries(champs)) fd.append(k, v);
  return fetch(base + "/", { method: "POST", body: fd, redirect: "manual", headers: { origin: base } });
}

/** Production : ni bloc de démonstration, ni session ouverte par l'action en un clic, même avec DEMO_LOGIN=true. */
async function demoRefusee(base, nom) {
  const html = await (await fetch(base + "/")).text();
  verif(`démo absente ${nom}`, html.includes('name="email"') && !html.includes("démonstration") && !html.includes("@leonida.fr"));
  const id = idAction("seConnecterDemo");
  for (const role of ["RH_ADMIN", "MANAGER", "COLLABORATEUR", "SUPER"]) {
    const fd = new FormData();
    fd.append("1_role", role); fd.append("0", '["$K1"]');
    const r = await fetch(base + "/", { method: "POST", body: fd, redirect: "manual", headers: { "Next-Action": id ?? "", origin: base } });
    // La redirection prouve que l'action a bien été exécutée : sans elle, l'absence de cookie ne prouverait rien.
    verif(`démo refusée ${nom} ${role}`, !!r.headers.get("x-action-redirect") && !r.headers.get("set-cookie"), r.status);
  }
}

await verifierMigrations(verif);
await verifierAccesDirect(db, verif);

const srv = await serveur(3120, { VERCEL: "", DEMO_LOGIN: "true" });
try {
  // 1. Sans session
  for (const c of ["/accueil", "/administration", "/administration/annuaire", "/administration/annuaire/1012", "/administration/mon-dossier", "/administration/1012", "/mon-dossier", "/annuaire/1012"]) {
    for (const headers of [{}, { RSC: "1" }, { "x-middleware-subrequest": "src/proxy:src/proxy:src/proxy:src/proxy:src/proxy" }]) {
      const r = await appel(c, null, { headers });
      const t = await r.text();
      if (headers.RSC) {
        const suivi = await appel(c, null, { headers, redirect: "follow" });
        // On aboutit à la page de connexion, où aucun e-mail ne doit figurer.
        const corps = await suivi.text();
        const fuite = gens.filter((g) => corps.includes(g.email) || corps.includes(g.dn) || corps.includes("mailto:"));
        verif(`anonyme RSC suivi ${c}`, new URL(suivi.url).pathname === "/" && fuite.length === 0, `${suivi.url} ${fuite.map((g) => g.id)}`);
      }
      verif(`anonyme ${c}`, r.status >= 300 && r.status < 400 && !t.includes("@leonida.fr"), r.status);
    }
  }
  for (const c of ["/api", "/api/collaborateurs", "/api/collaborateurs/1012"])
    verif(`anonyme ${c}`, (await appel(c)).status === 401);

  // 2. Jetons falsifiés
  const rh = parId.get(1012);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const bon = await jeton(parId.get(1044));
  const [h, , s] = bon.split(".");
  for (const [nom, j] of [
    ["autre clé", await jeton(rh, { cle: new TextEncoder().encode("x".repeat(40)) })],
    ["expiré", await jeton(rh, { exp: Math.floor(Date.now() / 1000) - 10 })],
    ["version révoquée", await jeton(rh, { v: rh.v - 1 })],
    ["alg none", `${b64({ alg: "none" })}.${b64({ sub: "1012", v: rh.v, iss: "leonida-sirh", exp: 4e9 })}.`],
    ["contenu modifié", `${h}.${b64({ sub: "1012", v: rh.v, iss: "leonida-sirh", exp: 4e9 })}.${s}`],
    ["n'importe quoi", "abc"],
  ]) {
    const r = await appel("/administration/annuaire/1012", j);
    verif(`jeton ${nom}`, r.status >= 300 && r.status < 400 && !(await r.text()).includes(rh.dn), r.status);
  }

  // 2 bis. Salariés sortis : jeton signé et non expiré, puis bon code, tous refusés
  const mdp = process.env.MOT_DE_PASSE_COMMUN;
  const sortis = gens.filter((g) => g.sorti);
  verif("il y a des sortis à tester", sortis.length > 0);
  for (const u of sortis) {
    const j = await jeton(u);
    for (const c of ["/accueil", "/administration/mon-dossier", "/administration/annuaire", `/administration/annuaire/${u.id}`, "/administration", `/administration/${u.id}`, "/mon-dossier"]) {
      const r = await appel(c, j);
      verif(`sorti ${u.id} ${c}`, r.status === 307 && !(await r.text()).includes("@leonida.fr"), r.status);
    }
    const s = await appel("/", j, { method: "POST", body: JSON.stringify([u.id]), headers: { "Next-Action": idAction("revelerSalaire"), "Content-Type": "text/plain;charset=UTF-8", origin: B } });
    verif(`salaire sorti ${u.id}`, !(await s.text()).includes(String(u.sal)));
    for (const ident of [String(u.id), u.email]) {
      const r = await formulaire(B, 'name="email"', { email: ident, mot_de_passe: mdp });
      verif(`connexion sorti ${u.id}`, !r.headers.get("set-cookie") && (await r.text()).includes("incorrect"));
    }
  }
  // Contre-épreuve : tous les présents se connectent avec leur code
  const presents = gens.filter((g) => !g.sorti);
  for (const u of presents) {
    const r = await formulaire(B, 'name="email"', { email: u.email, mot_de_passe: mdp });
    verif(`connexion présent ${u.id}`, !!r.headers.get("set-cookie"));
  }
  console.log(`Sortis refusés testés : ${sortis.length} ; présents testés : ${presents.length}`);

  // 3. Matrice : RH, tous les managers, tous les collaborateurs qui encadrent + un échantillon
  const encadrants = new Set(gens.map((g) => g.m));
  const testeurs = [
    parId.get(1012),
    ...gens.filter((g) => g.role === "MANAGER"),
    ...gens.filter((g) => g.role === "COLLABORATEUR" && encadrants.has(g.id)),
    ...gens.filter((g) => g.role === "COLLABORATEUR" && !encadrants.has(g.id)).slice(0, 12),
  ].filter((g) => !g.sorti);
  for (const u of testeurs) {
    const j = await jeton(u);
    const liste = await appel("/administration/annuaire", j);
    const t = await liste.text();
    // Toutes les données reçues par le navigateur, pas seulement les 10 lignes affichées.
    const vus = gens.filter((g) => t.includes(g.email)).map((g) => g.id);
    if (u.role !== "COLLABORATEUR") {
      const lignes = new Set(t.match(/href="[/]administration[/]annuaire[/][0-9]+"/g)).size;
      verif(`10 par page ${u.id}`, lignes === Math.min(10, vus.length), lignes);
    }
    const accueil = await (await appel("/accueil", j)).text();
    const menu = accueil.replace(/<script[^]*?<[/]script>/g, "");
    verif(`accueil ${u.id}`, menu.includes('href="/administration/contrats"') === (u.role === "RH_ADMIN" || u.rh) && !gens.some((g) => accueil.includes(g.email)));
    verif(`onglet annuaire ${u.id}`, menu.includes('href="/administration/annuaire"') === (u.role !== "COLLABORATEUR"));
    for (const [ancien, nouveau] of [["/administration", u.role === "RH_ADMIN" || u.rh ? "/administration/dossiers-personnels" : "/administration/annuaire"], ["/mon-dossier", "/administration/mon-dossier"], ["/administration/1012", "/administration/annuaire/1012"]]) {
      const v = await appel(ancien, j);
      verif(`ancienne adresse ${ancien}`, v.status === 307 && v.headers.get("location") === nouveau && !(await v.text()).includes("@leonida.fr"), v.status + " " + v.headers.get("location"));
    }
    if (u.role === "COLLABORATEUR") verif(`liste ${u.id}`, liste.status === 307 && !t.includes("@leonida.fr"), liste.status);
    else verif(`liste ${u.id}`, String(vus) === String(gens.filter((g) => attendu(u, g)).map((g) => g.id)), vus);

    await Promise.all(Array.from({ length: 8 }, async (_, k) => {
      for (let i = k; i < gens.length; i += 8) {
        const c = gens[i];
        for (const mode of ["html", "rsc"]) {
          // Next redirige une requête RSC brute vers la même URL avec une empreinte : on la suit.
          const r = await appel(`/administration/annuaire/${c.id}`, j, mode === "rsc" ? { headers: { RSC: "1" }, redirect: "follow" } : {});
          const corps = await r.text();
          const aEmail = corps.includes(`mailto:${c.email}`);
          if (u.role === "COLLABORATEUR") verif(`${u.id}→${c.id} ${mode}`, u.id === c.id || !aEmail, "e-mail visible");
          else verif(`${u.id}→${c.id} ${mode}`, aEmail === attendu(u, c), `${r.status} visible=${aEmail}`);
          if (mode === "html" && u.role === "MANAGER" && !attendu(u, c)) verif(`404 ${u.id}→${c.id}`, r.status === 404, r.status);
        }
        // Appel direct de l'action serveur « salaire », depuis deux URL différentes
        for (const url of ["/administration/mon-dossier", "/accueil", "/"]) {
          const r = await appel(url, j, {
            method: "POST", body: JSON.stringify([c.id]),
            headers: { "Next-Action": idAction("revelerSalaire"), "Content-Type": "text/plain;charset=UTF-8", origin: B },
          });
          const recu = (await r.text()).match(/^1:([\d.]+)\s*$/m);
          verif(`salaire ${u.id}→${c.id} ${url}`, attendu(u, c) ? Number(recu?.[1]) === c.sal : !recu, recu?.[0]);
        }
      }
    }));
    const moi = await (await appel("/administration/mon-dossier", j)).text();
    verif(`mon-dossier ${u.id}`, moi.includes(`mailto:${u.email}`) && !gens.some((g) => g.id !== u.id && moi.includes(g.email)));
    verif(`api connecté ${u.id}`, (await appel("/api/collaborateurs/1012", j)).status === 404);
  }
  console.log("Comptes testés :", testeurs.length);

  // 4. Salaire sans session
  for (const url of ["/", "/administration/mon-dossier"]) {
    const r = await appel(url, null, { method: "POST", body: "[1012]", headers: { "Next-Action": idAction("revelerSalaire"), "Content-Type": "text/plain;charset=UTF-8", origin: B } });
    verif(`salaire anonyme ${url}`, !(await r.text()).includes(String(rh.sal)));
  }

  // 5. Connexion réelle, cookie, rôles injectés, déconnexion
  for (const id of [1012, 1043, 1044]) for (const ident of [parId.get(id).email, parId.get(id).email.toUpperCase()]) {
    const r = await formulaire(B, 'name="email"', { email: ident, mot_de_passe: mdp });
    const c = r.headers.get("set-cookie") ?? "";
    verif(`connexion ${id}`, /HttpOnly/i.test(c) && /Secure/i.test(c) && /SameSite=lax/i.test(c), `${r.status} ${c.replace(/=[^;]+/, "=…")}`);
  }
  for (const [ident, code] of [["1012", mdp], [rh.email, "FAUX"], [rh.email, mdp.toLowerCase()], [rh.email, mdp.toUpperCase()], [rh.email, mdp + " "], ["inconnu@leonida.fr", "FAUX"], ["' or 1=1 --", "x"], [rh.email, ""]]) {
    const r = await formulaire(B, 'name="email"', { email: ident, mot_de_passe: code });
    verif(`refus ${ident}`, !r.headers.get("set-cookie"));
  }
  await demoRefusee(B, "en production");
  const souple = parId.get(1044).email.split("@")[0];
  for (const ident of [souple, `  ${souple.toUpperCase()} `])
    verif(`connexion souple ${ident}`, !!(await formulaire(B, 'name="email"', { email: ident, mot_de_passe: mdp })).headers.get("set-cookie"));
  const echecs = await Promise.all([souple, "personne.inconnue"].map(async (ident) => {
    const t = await (await formulaire(B, 'name="email"', { email: ident, mot_de_passe: "FAUX" })).text();
    return t.match(/role="alert"[^]*?<[/]p>/)?.[0];
  }));
  verif("même message, compte connu ou inconnu", !!echecs[0] && echecs[0] === echecs[1], echecs);
  await db.query("update comptes_acces set echecs = 0, bloque_jusqua = null where id_collaborateur = 1044");

  // 5 bis. Inactivité : refus côté serveur, fin de session journalisée une seule fois, prolongation
  const sid = randomUUID();
  const inactif = await jeton(parId.get(1044), { inactif: 30 * 60 + 5, sid });
  const refus = await appel("/accueil", inactif);
  verif("inactif 30 min refusé", refus.status === 303 && new URL(refus.headers.get("location"), B).pathname === "/session-expiree", refus.status);
  verif("inactif : prolongation refusée", (await appel("/api/session/activite", inactif, { method: "POST" })).status === 401);
  const salaireInactif = await appel("/", inactif, { method: "POST", body: "[1044]", headers: { "Next-Action": idAction("revelerSalaire"), "Content-Type": "text/plain;charset=UTF-8", origin: B } });
  verif("inactif : action refusée", !(await salaireInactif.text()).includes(String(parId.get(1044).sal)));
  const fins = await Promise.all(Array.from({ length: 5 }, () => appel("/session-expiree", inactif)));
  verif("inactif : retour à la connexion, cookie supprimé", fins.every((f) => new URL(f.headers.get("location"), B).search === "?motif=inactivite" && /leonida_session=;/.test(f.headers.get("set-cookie"))));
  const nbFins = await db.query("select 1 from security_audit_logs where action = 'LOGOUT_IDLE' and actor_user_id = 1044 and resource_id = $1", [sid]);
  verif("LOGOUT_IDLE journalisé une seule fois", nbFins.rowCount === 1, nbFins.rowCount);
  const proche = await jeton(parId.get(1044), { inactif: 29 * 60 });
  const prolonge = await appel("/api/session/activite", proche, { method: "POST" });
  verif("29 min : session prolongée", prolonge.status === 200 && (await prolonge.json()).reste > 29 * 60 && !!prolonge.headers.get("set-cookie"), prolonge.status);
  verif("prolongation anonyme refusée", (await appel("/api/session/activite", null, { method: "POST" })).status === 401);
  verif("session valide : /session-expiree sans effet", new URL((await appel("/session-expiree", proche)).headers.get("location"), B).pathname === "/accueil");

  // 5 bis 2. NIR / IBAN : révélation réservée aux RH ; en-têtes de sécurité sur toute réponse
  const reveler = (j, corps) => appel("/api/administration/donnees-sensibles", j, { method: "POST", body: JSON.stringify(corps), headers: { "Content-Type": "application/json" } });
  const nir = { matricule: 1012, champ: "numero_secu" };
  verif("révélation anonyme refusée", (await reveler(null, nir)).status === 401);
  for (const u of testeurs.filter((g) => g.role === "COLLABORATEUR" || g.role === "MANAGER")) {
    const { rows: [{ rh: estRh }] } = await db.query("select code_service = 'RH' rh from collaborateurs where id_collaborateur = $1", [u.id]);
    if (!estRh) verif(`révélation refusée ${u.id}`, (await reveler(await jeton(u), { ...nir, matricule: u.id })).status === 403);
  }
  for (const corps of [null, {}, { matricule: 1012, champ: "bic" }, { matricule: "1012", champ: "iban" }, { matricule: -1, champ: "iban" }])
    verif(`révélation invalide ${JSON.stringify(corps)}`, (await reveler(await jeton(rh), corps)).status === 400);
  for (const [nom, r] of [["connexion", await appel("/")], ["redirection", await appel("/accueil")], ["API", await reveler(null, nir)]]) {
    const h = (k) => r.headers.get(k) ?? "";
    verif(`en-têtes ${nom}`, h("x-frame-options") === "DENY" && h("x-content-type-options") === "nosniff" && h("referrer-policy") === "same-origin"
      && h("content-security-policy").includes("frame-ancestors 'none'") && ["camera=()", "microphone=()", "geolocation=()"].every((p) => h("permissions-policy").includes(p)), JSON.stringify([...r.headers]));
  }

  // 5 bis 3. Onglet Cybersécurité : journal, export et 2FA réservés aux RH_ADMIN
  const CYBER = "/parametrage?onglet=cybersecurite&sous=";
  const exporter = (j, filtres = {}) => appel("/api/parametrage/journal-audit", j, { method: "POST", body: JSON.stringify(filtres), headers: { "Content-Type": "application/json" } });
  verif("export anonyme refusé", (await exporter(null)).status === 401);
  for (const u of testeurs.filter((g) => g.role !== "RH_ADMIN")) {
    const j = await jeton(u);
    const page = await appel(CYBER + "journal", j);
    verif(`journal refusé ${u.id}`, page.status === 307 && !(await page.text()).includes("Échec de connexion"), page.status);
    verif(`export refusé ${u.id}`, (await exporter(j)).status === 403);
  }
  const jCyber = await jeton(rh);
  for (const [sous, contient] of [["synthese", "Verrouillage des comptes"], ["journal", "Échec de connexion"], ["rgpd", "Effacer les données"], ["double-auth", "usage unique"]]) {
    const r = await appel(CYBER + sous, jCyber);
    const t = await r.text();
    verif(`onglet ${sous}`, r.status === 200 && t.includes(contient), r.status);
    verif(`aucun secret ${sous}`, [process.env.ENCRYPTION_KEY, process.env.SESSION_SECRET, mdp].every((s) => !s || !t.includes(s)));
  }
  const csv = await exporter(jCyber, { action: "LOGIN_FAILED", utilisateur: "1044" });
  const lignesCsv = (await csv.text()).trim().split("\r\n");
  verif("export CSV filtré", csv.status === 200 && lignesCsv.length > 1 && lignesCsv.slice(1).every((l) => l.includes('"LOGIN_FAILED"') && l.includes('"1044"')), `${csv.status} ${lignesCsv.length}`);
  const { rows: [tr] } = await db.query("select metadata from security_audit_logs where action = 'EXPORT_AUDIT_CSV' and actor_user_id = 1012 and user_agent = $1 order by id desc limit 1", [AGENT]);
  verif("export journalisé", tr?.metadata.lignes === lignesCsv.length - 1, JSON.stringify(tr));
  for (const nom of ["preparer2fa", "activer2fa", "desactiver2fa"]) verif(`action ${nom} présente`, !!idAction(nom));

  // 5 bis 4. RGPD : accès, portabilité, effacement et décision humaine
  await verifierEffacement(db, verif, { appel, jeton, parId, idAction, base: B, agent: AGENT, mdp });

  // 5 ter. Mode proxy : réservé au vrai RH_ADMIN, lié à sa session, entièrement journalisé
  const action = (nom, j, args) => appel("/accueil", j, { method: "POST", body: JSON.stringify(args), headers: { "Next-Action": idAction(nom), "Content-Type": "text/plain;charset=UTF-8", origin: B, referer: `${B}/accueil` } });
  const simulations = async (id) => (await db.query("select id_cible from securite_simulations where id_acteur = $1 and fin_le is null", [id])).rows.map((x) => x.id_cible);
  for (const id of [1043, 1044]) {
    const j = await jeton(parId.get(id));
    await action("demarrerSimulation", j, [1012]);
    verif(`proxy refusé ${id}`, (await simulations(id)).length === 0);
    verif(`recherche proxy refusée ${id}`, !(await (await action("chercherComptes", j, ["durand"])).text()).includes('"matricule"') && !(await (await action("chercherComptes", j, [""])).text()).includes('"prenom"'));
  }
  const sidRh = randomUUID();
  const jRh = await jeton(rh, { sid: sidRh });
  const jRhAutre = await jeton(rh);
  const debut = (await db.query("select coalesce(max(id), 0)::text id from security_audit_logs")).rows[0].id;
  await action("demarrerSimulation", jRh, [1044]);
  verif("proxy ouvert", String(await simulations(1012)) === "1044", await simulations(1012));
  const simule = await (await appel("/accueil", jRh)).text();
  verif("bandeau proxy", simule.includes("Mode Proxy") && simule.includes("Quitter"));
  verif("droits du compte simulé", (await appel("/administration/annuaire", jRh)).status === 307);
  // Le journal suit le compte simulé : invisible pendant le test d'un collaborateur, même pour le vrai RH_ADMIN.
  verif("proxy collaborateur : onglet Cybersécurité refusé", (await appel(CYBER + "journal", jRh)).status === 307);
  verif("proxy collaborateur : export refusé", (await exporter(jRh)).status === 403);
  verif("autre session non simulée", !(await (await appel("/accueil", jRhAutre)).text()).includes("connecté en tant que"));
  const salaireSimule = (await (await action("revelerSalaire", jRh, [1043])).text()).match(/^1:([\d.]+)\s*$/m);
  verif("proxy : salaire d'un tiers refusé", !salaireSimule, salaireSimule?.[0]);
  await action("demarrerSimulation", jRh, [1043]);
  verif("changement de compte simulé", String(await simulations(1012)) === "1043");
  await action("quitterSimulation", jRh, []);
  verif("proxy quitté", (await simulations(1012)).length === 0);
  verif("droits RH retrouvés", (await appel("/administration/annuaire", jRh)).status === 200);
  const { rows: traces } = await db.query(
    "select action, actor_user_id a, effective_user_id e from security_audit_logs where id > $1 and user_agent = $2 and action like 'PROXY%' order by id", [debut, AGENT]);
  verif("journal du proxy", traces.map((x) => `${x.action}:${x.a}>${x.e}`).join(" ") ===
    "PROXY_START:1012>1044 PROXY_ACTION:1012>1044 PROXY_STOP:1012>1044 PROXY_START:1012>1043 PROXY_STOP:1012>1043", JSON.stringify(traces));

  const connexion = await formulaire(B, 'name="email"', { email: parId.get(1044).email, mot_de_passe: mdp });
  const cookie = connexion.headers.get("set-cookie")?.match(/leonida_session=([^;]+)/)?.[1];
  verif("session active", (await appel("/administration/mon-dossier", cookie)).status === 200);
  await appel("/administration/mon-dossier", cookie, { method: "POST", body: "[]", headers: { "Next-Action": idAction("seDeconnecter"), "Content-Type": "text/plain;charset=UTF-8", origin: B } });
  verif("cookie volé mort après déconnexion", (await appel("/administration/mon-dossier", cookie)).status === 307);
  const csrf = await appel("/", null, { method: "POST", body: "[]", headers: { "Next-Action": idAction("seDeconnecter"), origin: "https://pirate.example" } });
  verif("CSRF refusé", csrf.status >= 400, csrf.status);

  // 6. Force brute simultanée : même le bon code doit être refusé après 5 échecs
  await Promise.all(Array.from({ length: 20 }, () => formulaire(B, 'name="email"', { email: parId.get(1047).email, mot_de_passe: "FAUX" })));
  const { rows: [e] } = await db.query("select echecs, bloque_jusqua > now() as bloque from comptes_acces where id_collaborateur = 1047");
  verif("blocage à 5 essais", e.echecs === 5 && e.bloque, JSON.stringify(e));
  const { rows: [l] } = await db.query("select count(*) filter (where action = 'ACCOUNT_LOCKED')::int verrous, count(*) filter (where action = 'LOGIN_FAILED')::int echecs from security_audit_logs where resource_id = '1047' and created_at > now() - interval '2 minutes'");
  verif("blocage journalisé une fois", l.verrous === 1 && l.echecs === 20, JSON.stringify(l));
  verif("bon code refusé pendant blocage", !(await formulaire(B, 'name="email"', { email: parId.get(1047).email, mot_de_passe: mdp })).headers.get("set-cookie"));
} finally {
  srv.kill();
  await db.query("update comptes_acces set echecs = 0, bloque_jusqua = null where id_collaborateur in (1047, 1012, 1044)");
}

// 7. Démo coupée sur Vercel, même avec DEMO_LOGIN=true
const v = await serveur(3121, { VERCEL: "1", DEMO_LOGIN: "true" });
try {
  await demoRefusee("http://localhost:3121", "sur Vercel");
} finally {
  v.kill();
  await db.end();
}
console.log(`${ok} vérifications réussies, ${ko} échec(s).`);
process.exit(ko ? 1 : 0);
