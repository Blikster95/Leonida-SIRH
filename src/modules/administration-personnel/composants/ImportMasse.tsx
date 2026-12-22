"use client";

import { Fragment, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, CheckCircle2, CircleSlash, Download, Info, Lock, RefreshCw, Save, Upload, XCircle } from "lucide-react";
import { analyserImport, enregistrerImport } from "../donnees/actionsImportMasse";
import { CATEGORIES_IMPORT, CHAMPS_IMPORT, type CategorieImport, type ChampImport } from "../donnees/configImportMasse";
import {
  CLE_MATRICULE,
  LIGNES_MAX,
  NOM_MATRICE,
  colonnesMatrice,
  estVide,
  reconnaitreColonne,
  type Analyse,
  type CleImport,
  type LigneAnalysee,
  type LigneFichier,
  type Rejet,
} from "../donnees/reglesImportMasse";

const bouton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const principal = `${bouton} bg-accent text-white hover:opacity-90`;
const secondaire = `${bouton} border border-bord-champ bg-surface hover:bg-surface-2`;
const carte = "rounded-2xl border border-bord bg-surface p-5";

const LIBELLE = Object.fromEntries(CHAMPS_IMPORT.map((c) => [c.id, c.label])) as Record<CleImport, string>;
/** Colonne ajoutée au fichier des lignes en erreur ; ignorée sans avertissement au réimport. */
const COLONNE_ERREUR = "Erreur_a_corriger";
const estColonneErreur = (entete: string) => entete.trim().toLowerCase() === COLONNE_ERREUR.toLowerCase();
/** Champs de type date (la cellule Excel contient alors un numéro de série). */
const DATES = new Set(CHAMPS_IMPORT.filter((c) => !c.required && c.controle.type === "date").map((c) => c.id));
/** Lignes préparées au format Texte dans la matrice (zéro initial d'un téléphone ou d'un code postal conservé). */
const LIGNES_TEXTE = 500;

/** Matrice vierge : feuille « Donnees » (en-têtes des colonnes choisies) et feuille « Notice ». Générée dans le navigateur. */
async function telechargerMatrice(colonnes: readonly ChampImport[]) {
  const XLSX = await import("xlsx");
  const donnees = XLSX.utils.aoa_to_sheet([colonnes.map((c) => c.columnKey)]);
  donnees["!cols"] = colonnes.map((c) => ({ wch: Math.max(14, c.columnKey.length + 4) }));
  colonnes.forEach((c, col) => {
    if (c.required || c.controle.type !== "dossier") return;
    for (let r = 1; r <= LIGNES_TEXTE; r++) donnees[XLSX.utils.encode_cell({ r, c: col })] = { t: "z", z: "@" };
  });
  donnees["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: LIGNES_TEXTE, c: colonnes.length - 1 } });
  const notice = XLSX.utils.aoa_to_sheet([
    ["Import en masse : mise à jour collective des fiches salariés (Administration du personnel)"],
    [],
    ["Règles"],
    ["1. Remplissez uniquement la feuille « Donnees », une ligne par salarié, sans modifier la ligne d'en-têtes."],
    ["2. La colonne « matricule » est obligatoire : c'est la clé de recherche du salarié. Elle n'est jamais modifiée."],
    ["3. Laissez VIDE toute cellule à ne pas modifier : la valeur actuelle en base est conservée (jamais remplacée par 0 ou par du vide)."],
    ["4. Les informations absentes de cette matrice ne sont ni contrôlées ni modifiées."],
    ["5. Seuls les salariés dont le matricule figure dans le fichier sont concernés ; un matricule ne doit apparaître qu'une fois."],
    ["6. Les données de contrat portent sur la période en vigueur du salarié, puis sont reportées dans son dossier."],
    ["7. Import partiel : les lignes valides sont enregistrées, les lignes en erreur sont rejetées et listées dans le bilan."],
    ["   Le bilan permet de télécharger les lignes rejetées (colonne « Erreur_a_corriger ») pour les corriger et les réimporter."],
    ["8. Une valeur ne peut pas être effacée par import (cellule vide = pas de changement) : passez par l'écran du salarié."],
    [],
    ["Colonne", "Libellé", "Format attendu"],
    ...colonnes.map((c) => [c.columnKey, c.label, c.description]),
  ]);
  notice["!cols"] = [{ wch: 22 }, { wch: 30 }, { wch: 110 }];
  const classeur = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(classeur, donnees, "Donnees");
  XLSX.utils.book_append_sheet(classeur, notice, "Notice");
  XLSX.writeFile(classeur, NOM_MATRICE);
}

type Fichier = {
  nom: string;
  lignes: LigneFichier[];
  colonnes: CleImport[];
  ignorees: string[];
  /** En-têtes et lignes d'origine (toutes colonnes), pour le fichier des lignes en erreur. */
  entetes: string[];
  brutes: Map<number, unknown[]>;
};

/** Lit la feuille « Donnees » (à défaut la première) : texte brut de chaque cellule, lignes vides ignorées. */
async function lireFichier(fichier: File): Promise<Fichier | { erreur: string }> {
  const XLSX = await import("xlsx");
  let classeur;
  try {
    classeur = XLSX.read(await fichier.arrayBuffer(), { type: "array" });
  } catch {
    return { erreur: "Fichier illisible : importez la matrice au format .xlsx." };
  }
  const feuille = classeur.Sheets["Donnees"] ?? classeur.Sheets[classeur.SheetNames[0]];
  if (!feuille) return { erreur: "Le fichier ne contient aucune feuille." };
  const tableau = XLSX.utils.sheet_to_json<unknown[]>(feuille, { header: 1, defval: "", raw: true, blankrows: true });
  const entetes = (tableau[0] ?? []).map((e) => String(e ?? ""));
  const index = new Map<CleImport, number>();
  const ignorees: string[] = [];
  entetes.forEach((e, i) => {
    if (estVide(e) || estColonneErreur(e)) return;
    const c = reconnaitreColonne(e);
    if (c && !index.has(c)) index.set(c, i);
    else ignorees.push(e.trim());
  });
  if (!index.has(CLE_MATRICULE)) return { erreur: "Colonne « matricule » absente de la ligne d'en-têtes : utilisez la matrice modèle." };
  if (index.size === 1) return { erreur: "Aucune colonne à mettre à jour n'a été reconnue : seul le matricule est présent." };

  // Classeur au calendrier 1904 (anciens Excel pour Mac) : numéros de série des dates ramenés au calendrier 1900.
  const decalage = classeur.Workbook?.WBProps?.date1904 ? 1462 : 0;
  const lignes: LigneFichier[] = [];
  const brutes = new Map<number, unknown[]>();
  tableau.slice(1).forEach((ligne, i) => {
    const cellules: LigneFichier["cellules"] = {};
    for (const [c, col] of index) {
      const v = ligne[col];
      if (!estVide(v)) cellules[c] = typeof v === "number" ? String(DATES.has(c) ? v + decalage : v) : String(v).trim();
    }
    // Ligne entièrement vide : ignorée (fréquent en fin de feuille Excel).
    if (!Object.keys(cellules).length) return;
    lignes.push({ numero: i + 2, cellules });
    brutes.set(i + 2, ligne);
  });
  if (!lignes.length) return { erreur: "Le fichier ne contient aucune ligne de données sous les en-têtes." };
  if (lignes.length > LIGNES_MAX) return { erreur: `Le fichier dépasse ${LIGNES_MAX} lignes : découpez-le en plusieurs imports.` };
  return { nom: fichier.name, lignes, colonnes: CHAMPS_IMPORT.map((c) => c.id).filter((id) => index.has(id)), ignorees, entetes, brutes };
}

/**
 * Lignes rejetées, telles qu'elles étaient dans le fichier (en-têtes d'origine, colonne d'erreur retirée),
 * suivies d'une colonne « Erreur_a_corriger » : le fichier se corrige et se réimporte directement.
 */
async function telechargerErreurs(f: Fichier, lignes: number[], rejets: Rejet[]) {
  const XLSX = await import("xlsx");
  const garder = f.entetes.map((e, i) => (estColonneErreur(e) ? -1 : i)).filter((i) => i >= 0);
  const motifs = (n: number) =>
    rejets
      .filter((r) => r.numero === n)
      .map((r) => `${r.colonne} : ${r.motif}`)
      .join(" | ");
  const feuille = XLSX.utils.aoa_to_sheet([
    [...garder.map((i) => f.entetes[i]), COLONNE_ERREUR],
    ...lignes.map((n) => [...garder.map((i) => f.brutes.get(n)?.[i] ?? ""), motifs(n)]),
  ]);
  feuille["!cols"] = [...garder.map((i) => ({ wch: Math.max(14, f.entetes[i].length + 4) })), { wch: 90 }];
  const classeur = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(classeur, feuille, "Donnees");
  XLSX.writeFile(classeur, "lignes_en_erreur_import_masse_adp.xlsx");
}

type Bilan = { misAJour: number; inchanges: number; lignesRejetees: number[]; rejets: Rejet[] };

/** Sous-onglet « Import en masse » de l'onglet Import / Export (service RH et RH_ADMIN). */
export function ImportMasse() {
  const router = useRouter();
  const choix = useRef<HTMLInputElement>(null);
  const [enCours, demarrer] = useTransition();
  const [matrice, setMatrice] = useState(false);
  /** Champs cochés (hors clé obligatoire, toujours incluse). */
  const [coches, setCoches] = useState<ReadonlySet<CleImport>>(() => new Set(AVEC_CASE.filter((c) => !c.required && c.defaultSelected).map((c) => c.id)));
  const telecharger = () => {
    setMatrice(true);
    telechargerMatrice(colonnesMatrice(coches)).catch(() => setErreur("La matrice n'a pas pu être générée. Rechargez la page et réessayez."));
  };
  const [fichier, setFichier] = useState<Fichier | null>(null);
  const [nomFichier, setNomFichier] = useState<string | null>(null);
  const [analyse, setAnalyse] = useState<Analyse | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [bilan, setBilan] = useState<Bilan | null>(null);

  const etape = bilan || (analyse && analyse.modifiees > 0) ? 3 : nomFichier || matrice ? 2 : 1;
  const enregistrable = Boolean(analyse && analyse.modifiees > 0 && !bilan);
  const lignesEnErreur = analyse?.lignes.filter((l) => l.etat === "ERREUR").length ?? 0;

  const importer = (f: File | undefined) => {
    if (!f) return;
    setNomFichier(f.name);
    setFichier(null);
    setAnalyse(null);
    setBilan(null);
    setErreur(null);
    demarrer(async () => {
      const l = await lireFichier(f);
      if ("erreur" in l) return setErreur(l.erreur);
      setFichier(l);
      const r = await analyserImport(l.lignes).catch(() => SANS_REPONSE);
      if (r.ok) setAnalyse(r);
      else setErreur(r.erreur);
    });
  };

  const enregistrer = () => {
    if (!fichier || !enregistrable) return;
    setErreur(null);
    demarrer(async () => {
      const r = await enregistrerImport(fichier.lignes).catch(() => SANS_REPONSE);
      if (r.ok) {
        setBilan(r);
        router.refresh();
      } else {
        setErreur(r.erreur);
        if ("analyse" in r && r.analyse) setAnalyse(r.analyse);
      }
    });
  };

  // Sous les deux boutons au départ ; sous le contrôle du fichier une fois celui-ci importé.
  const choixColonnes = <ChoixColonnes coches={coches} changer={setCoches} telecharger={telecharger} />;

  return (
    <div className="space-y-5 text-sm leading-6">
      <ol className="flex flex-wrap items-center gap-2 text-xs font-medium" aria-label="Étapes">
        {["Télécharger la matrice", "Importer & contrôler", "Enregistrer"].map((t, i) => (
          <Fragment key={t}>
            {i > 0 && <ArrowRight size={14} className="text-texte-2" aria-hidden="true" />}
            <li
              aria-current={etape === i + 1 ? "step" : undefined}
              className={`rounded-full px-3 py-1 ${etape === i + 1 ? "bg-accent text-white" : etape > i + 1 ? "bg-emerald-500/15 text-emerald-500" : "bg-surface-2 text-texte-2"}`}
            >
              {i + 1}. {t}
            </li>
          </Fragment>
        ))}
      </ol>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={carte}>
          <h2 className="font-medium">1. Télécharger la matrice</h2>
          <p className="mt-1 text-texte-2">
            Fichier Excel vierge, avec les colonnes cochées ci-dessous et une feuille « Notice ». Laissez vide toute cellule à ne pas modifier.
          </p>
          <BoutonMatrice nombre={coches.size} telecharger={telecharger} style={secondaire} />
        </section>

        <section className={carte}>
          <h2 className="font-medium">2. Importer &amp; contrôler</h2>
          <p className="mt-1 text-texte-2">
            Seules les colonnes présentes dans le fichier sont contrôlées, sans aucune écriture : chaque ligne est classée valide, inchangée ou en erreur.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className={principal} disabled={enCours} onClick={() => choix.current?.click()}>
              <Upload size={18} aria-hidden="true" /> {nomFichier ? "Importer un autre fichier" : "Choisir le fichier"}
            </button>
            {nomFichier && <span className="text-texte-2">{nomFichier}</span>}
          </div>
          <input
            ref={choix}
            type="file"
            accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            aria-label="Fichier Excel à importer"
            className="sr-only"
            tabIndex={-1}
            disabled={enCours}
            onChange={(e) => {
              importer(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {enCours && !analyse && <p className="mt-3 text-texte-2" role="status">Contrôle du fichier en cours…</p>}
          {fichier && (
            <p className="mt-3 text-texte-2">
              Colonnes lues : {fichier.colonnes.map((c) => LIBELLE[c]).join(", ")}. Les autres informations des salariés ne changent pas.
            </p>
          )}
          {fichier && fichier.ignorees.length > 0 && (
            <p className="mt-3 flex items-start gap-2 text-texte-2">
              <Info size={16} className="mt-1 shrink-0" aria-hidden="true" />
              Colonnes non reconnues, ignorées : {fichier.ignorees.join(", ")}.
            </p>
          )}
        </section>
      </div>

      {!fichier && choixColonnes}

      {erreur && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-erreur/40 bg-erreur/10 px-4 py-3 text-erreur">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> {erreur}
        </p>
      )}

      {bilan && fichier ? (
        <Recapitulatif
          bilan={bilan}
          enCours={enCours}
          onReimporter={() => choix.current?.click()}
          onTelechargerErreurs={() => void telechargerErreurs(fichier, bilan.lignesRejetees, bilan.rejets)}
        />
      ) : (
        analyse &&
        fichier && (
          <>
            <Previsualisation analyse={analyse} colonnes={fichier.colonnes} />
            <section className={carte}>
              <h2 className="font-medium">3. Enregistrer</h2>
              {analyse.modifiees === 0 ? (
                <p role="status" className="mt-2 flex items-start gap-2 rounded-xl border border-bord bg-surface-2 px-4 py-3 text-texte-2">
                  <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {lignesEnErreur
                    ? `Aucune ligne valide à enregistrer : ${lignesEnErreur} ligne${lignesEnErreur > 1 ? "s" : ""} en erreur, les autres sont déjà à jour.`
                    : "Aucune modification à enregistrer : toutes les données du fichier sont déjà à jour."}
                </p>
              ) : lignesEnErreur > 0 ? (
                <p role="alert" className="mt-2 flex items-start gap-2 rounded-xl border border-alerte/40 bg-alerte/10 px-4 py-3 text-alerte">
                  <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                  Import partiel : {lignesEnErreur} ligne{lignesEnErreur > 1 ? "s" : ""} en erreur ({analyse.erreurs} case
                  {analyse.erreurs > 1 ? "s" : ""} rouge{analyse.erreurs > 1 ? "s" : ""}) ne {lignesEnErreur > 1 ? "seront" : "sera"} pas
                  enregistrée{lignesEnErreur > 1 ? "s" : ""} ;{" "}
                  {analyse.modifiees > 1 ? `seules les ${analyse.modifiees} lignes vertes le seront.` : "seule la ligne verte le sera."}
                </p>
              ) : (
                <p className="mt-1 text-texte-2">
                  Seules les lignes vertes sont écrites, et seulement les colonnes qui changent ; les lignes inchangées ne sont pas réécrites.
                </p>
              )}
              <button type="button" className={`${principal} mt-3`} disabled={!enregistrable || enCours} onClick={enregistrer}>
                <Save size={18} aria-hidden="true" />
                {enCours
                  ? "Enregistrement…"
                  : `Enregistrer les modifications valides (${analyse.modifiees} salarié${analyse.modifiees > 1 ? "s" : ""})`}
              </button>
            </section>
          </>
        )
      )}

      {fichier && choixColonnes}
    </div>
  );
}

/** Champs ayant leur propre case (les autres accompagnent la case de `avec`). */
const AVEC_CASE = CHAMPS_IMPORT.filter((c) => !c.avec);
const SANS_REPONSE = { ok: false as const, erreur: "Le serveur n'a pas répondu, ou le fichier est trop volumineux. Réessayez, ou découpez-le en plusieurs imports." };

function BoutonMatrice({ nombre, telecharger, style }: { nombre: number; telecharger: () => void; style: string }) {
  return (
    <button type="button" className={`${style} mt-3`} disabled={nombre === 0} onClick={telecharger}>
      <Download size={18} aria-hidden="true" /> Télécharger la matrice
    </button>
  );
}

/** Matrice à la carte : une case par champ de `configImportMasse.ts`, par thème ; le matricule reste coché. */
function ChoixColonnes({
  coches,
  changer,
  telecharger,
}: {
  coches: ReadonlySet<CleImport>;
  changer: (coches: ReadonlySet<CleImport>) => void;
  telecharger: () => void;
}) {
  const libres = AVEC_CASE.filter((c) => !c.required);
  const basculer = (id: CleImport) => {
    const suite = new Set(coches);
    if (!suite.delete(id)) suite.add(id);
    changer(suite);
  };
  const total = colonnesMatrice(coches).length;
  return (
    <section className={carte} aria-labelledby="titre-colonnes">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="titre-colonnes" className="font-medium">Colonnes de la matrice</h2>
          <p className="mt-1 text-texte-2">Cochez les informations à mettre à jour : la matrice ne contient que ces colonnes.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondaire} disabled={coches.size === libres.length} onClick={() => changer(new Set(libres.map((c) => c.id)))}>
            Tout sélectionner
          </button>
          <button type="button" className={secondaire} disabled={coches.size === 0} onClick={() => changer(new Set())}>
            Tout désélectionner
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-5">
        {(Object.keys(CATEGORIES_IMPORT) as CategorieImport[]).map((categorie) => {
          const champs = AVEC_CASE.filter((c) => c.category === categorie);
          if (champs.length === 0) return null;
          return (
            <fieldset key={categorie}>
              <legend className="mb-2 text-xs font-medium text-texte-2">{CATEGORIES_IMPORT[categorie]}</legend>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {champs.map((c) => {
                  const coche = Boolean(c.required) || coches.has(c.id);
                  const suite = CHAMPS_IMPORT.filter((x) => x.avec === c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 ${coche ? "border-accent/60 bg-accent/5" : "border-bord"} ${c.required ? "cursor-not-allowed" : "cursor-pointer hover:bg-surface-2"}`}
                    >
                      <input
                        type="checkbox"
                        className="mt-1 size-4 shrink-0 accent-accent"
                        checked={coche}
                        disabled={c.required}
                        onChange={() => basculer(c.id)}
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 font-medium">
                          {c.label}
                          {c.required && <Lock size={14} className="shrink-0 text-texte-2" aria-label="Toujours incluse" />}
                        </span>
                        <span className="block text-xs leading-5 text-texte-2">
                          {c.description}
                          {suite.length > 0 && ` Avec : ${suite.map((x) => x.label.toLowerCase()).join(", ")}.`}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 border-t border-bord pt-1">
        <BoutonMatrice nombre={coches.size} telecharger={telecharger} style={principal} />
        <p className="mt-3 text-texte-2" role="status">
          {coches.size === 0 ? "Cochez au moins une information en plus du matricule." : `${total} colonnes dans la matrice, matricule compris.`}
        </p>
      </div>
    </section>
  );
}

/** Bilan post-import : mis à jour, inchangés, lignes rejetées avec le détail de chaque erreur. */
function Recapitulatif({
  bilan,
  enCours,
  onReimporter,
  onTelechargerErreurs,
}: {
  bilan: Bilan;
  enCours: boolean;
  onReimporter: () => void;
  onTelechargerErreurs: () => void;
}) {
  const rejetees = bilan.lignesRejetees.length;
  const pluriel = (n: number, s = "s") => (n > 1 ? s : "");
  return (
    <section className={carte} aria-labelledby="titre-bilan">
      <h2 id="titre-bilan" className="font-medium">Bilan de l&apos;import</h2>
      <ul className="mt-3 space-y-2" role="status">
        <li className="flex items-center gap-2 text-emerald-500">
          <CheckCircle2 size={18} aria-hidden="true" />
          {bilan.misAJour} salarié{pluriel(bilan.misAJour)} mis à jour avec succès
        </li>
        <li className="flex items-center gap-2 text-texte-2">
          <CircleSlash size={18} aria-hidden="true" />
          {bilan.inchanges} salarié{pluriel(bilan.inchanges)} inchangé{pluriel(bilan.inchanges)}
        </li>
        <li className={`flex items-center gap-2 ${rejetees ? "text-erreur" : "text-texte-2"}`}>
          <XCircle size={18} aria-hidden="true" />
          {rejetees} ligne{pluriel(rejetees)} rejetée{pluriel(rejetees)} en erreur
        </li>
      </ul>

      {rejetees > 0 && (
        <div className="mt-4 overflow-x-auto rounded-xl border border-bord">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-surface-2 text-texte-2">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Ligne Excel</th>
                <th scope="col" className="px-3 py-2 font-medium">Matricule</th>
                <th scope="col" className="px-3 py-2 font-medium">Colonne</th>
                <th scope="col" className="px-3 py-2 font-medium">Motif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-bord">
              {bilan.rejets.map((r, i) => (
                <tr key={`${r.numero}-${r.colonne}-${i}`} className="align-top">
                  <td className="px-3 py-2 tabular-nums">{r.numero}</td>
                  <td className="px-3 py-2 tabular-nums">{r.matricule || "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap"><code>{r.colonne}</code></td>
                  <td className="px-3 py-2 text-erreur">{r.motif}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={principal} disabled={enCours} onClick={onReimporter}>
          <RefreshCw size={18} aria-hidden="true" /> Importer un fichier corrigé
        </button>
        {rejetees > 0 && (
          <button type="button" className={secondaire} onClick={onTelechargerErreurs}>
            <Download size={18} aria-hidden="true" /> Télécharger les lignes en erreur (.xlsx)
          </button>
        )}
      </div>
    </section>
  );
}

const ETATS: Record<LigneAnalysee["etat"], { ligne: string; badge: string; texte: string }> = {
  MODIFIEE: { ligne: "bg-emerald-500/10", badge: "bg-emerald-500/15 text-emerald-500", texte: "Valide, à modifier" },
  IDENTIQUE: { ligne: "bg-surface-2 text-texte-2", badge: "bg-surface text-texte-2 border border-bord", texte: "Aucun changement" },
  ERREUR: { ligne: "", badge: "bg-erreur/15 text-erreur", texte: "Erreur, non enregistrée" },
};

/** Tableau de contrôle ligne par ligne : vert (modification), gris (inchangée), cases rouges (erreur). */
function Previsualisation({ analyse, colonnes }: { analyse: Analyse; colonnes: CleImport[] }) {
  const autres = colonnes.filter((c) => c !== CLE_MATRICULE);
  return (
    <section aria-label="Prévisualisation de l'import" className={carte}>
      <ul className="mb-3 flex flex-wrap gap-2 text-xs font-medium">
        <li className="rounded-full bg-surface-2 px-3 py-1">{analyse.lignes.length} ligne{analyse.lignes.length > 1 ? "s" : ""}</li>
        <li className={`rounded-full px-3 py-1 ${ETATS.MODIFIEE.badge}`}>{analyse.modifiees} à modifier</li>
        <li className={`rounded-full px-3 py-1 ${ETATS.IDENTIQUE.badge}`}>{analyse.identiques} sans changement</li>
        <li className={`rounded-full px-3 py-1 ${analyse.erreurs ? ETATS.ERREUR.badge : ETATS.IDENTIQUE.badge}`}>
          {analyse.erreurs} erreur{analyse.erreurs > 1 ? "s" : ""}
        </li>
      </ul>
      <div className="max-h-[32rem] overflow-auto rounded-xl border border-bord">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 bg-surface-2 text-texte-2">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Ligne</th>
              <th scope="col" className="px-3 py-2 font-medium">État</th>
              <th scope="col" className="px-3 py-2 font-medium">Matricule</th>
              <th scope="col" className="px-3 py-2 font-medium">Salarié</th>
              {autres.map((c) => (
                <th key={c} scope="col" className="px-3 py-2 font-medium whitespace-nowrap">{LIBELLE[c]}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-bord">
            {analyse.lignes.map((l) => {
              const e = ETATS[l.etat];
              return (
                <tr key={l.numero} className={`align-top ${e.ligne}`}>
                  <td className="px-3 py-2 tabular-nums">{l.numero}</td>
                  <td className="px-3 py-2">
                    <span className={`inline-block rounded-full px-2 py-0.5 font-medium whitespace-nowrap ${e.badge}`}>{e.texte}</span>
                    {l.etat === "IDENTIQUE" && (
                      <span className="mt-1 flex min-w-40 items-start gap-1">
                        <Info size={12} className="mt-1 shrink-0" aria-hidden="true" /> Aucun changement détecté (données déjà à jour)
                      </span>
                    )}
                  </td>
                  <Cellule ligne={l} cle={CLE_MATRICULE} />
                  <td className="px-3 py-2 whitespace-nowrap">{l.salarie ?? "—"}</td>
                  {autres.map((c) => (
                    <Cellule key={c} ligne={l} cle={c} />
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Cellule({ ligne, cle }: { ligne: LigneAnalysee; cle: CleImport }) {
  const c = ligne.cellules[cle];
  if (!c) return <td className="px-3 py-2 text-texte-2" title="Cellule vide : valeur actuelle conservée">·</td>;
  if (c.erreur) {
    return (
      <td className="bg-erreur/15 px-3 py-2 text-erreur ring-1 ring-erreur/60 ring-inset" title={c.erreur}>
        <span className="block font-medium">{c.valeur || "(vide)"}</span>
        <span className="mt-0.5 block min-w-48">{c.erreur}</span>
      </td>
    );
  }
  const ch = ligne.changements.find((x) => x.cle === cle);
  if (ch) {
    return (
      <td className="px-3 py-2 whitespace-nowrap" title={`${ch.libelle} : ${ch.avant} → ${ch.apres}`}>
        <span className="block text-texte-2 line-through">{ch.avant}</span>
        <span className="block font-medium text-emerald-500">→ {ch.apres}</span>
      </td>
    );
  }
  return (
    <td className="px-3 py-2 text-texte-2" title="Identique à la valeur actuelle">
      {c.valeur}
    </td>
  );
}
