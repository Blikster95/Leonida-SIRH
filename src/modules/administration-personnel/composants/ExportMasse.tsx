"use client";

import { useMemo, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, FileDown, LoaderCircle, Plus, Search, UsersRound, X } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { aujourdhuiParis } from "@/core/outils";
import { exporterSalaries } from "../donnees/actionsExportMasse";
import { CHAMPS_IMPORT } from "../donnees/configImportMasse";
import type { SalarieExport } from "../donnees/contrats";
import { normaliser } from "../donnees/formats";
import { colonnesMatrice } from "../donnees/reglesImportMasse";
import { colonnesExport, telechargerClasseur } from "./classeurExcel";
import { AUCUNE_CASE, SelecteurColonnes } from "./SelecteurColonnes";

const MAX_RESULTATS = 8;
const MOIS = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "UTC" }).format(Date.UTC(2000, i, 1)));
const CHAMP = "h-full min-h-10 rounded-xl border border-bord-champ bg-surface px-2 text-sm font-medium text-texte";
const pluriel = (n: number) => (n > 1 ? "s" : "");

/** « Export de données » : colonnes de la configuration partagée avec l'import, et salariés choisis un par un ou, sans choix, tous les présents du mois. `annees` : années proposées. */
export function ExportMasse({ salaries, annees }: { salaries: SalarieExport[]; annees: number[] }) {
  const [coches, setCoches] = useState(AUCUNE_CASE);
  const [retenus, setRetenus] = useState<ReadonlySet<number>>(new Set());
  const [mois, setMois] = useState(() => aujourdhuiParis().slice(0, 7));
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const [fait, setFait] = useState<string | null>(null);

  const sensibles = CHAMPS_IMPORT.filter((c) => !c.required && c.sensible && coches.has(c.id));
  const pret = coches.size > 0;
  const [annee, numero] = mois.split("-");
  const nomMois = `${MOIS[Number(numero) - 1]} ${annee}`;
  const changerMois = (m: string) => {
    setMois(m);
    setFait(null);
  };
  const changerRetenus = (s: ReadonlySet<number>) => {
    setRetenus(s);
    setFait(null);
  };

  const exporter = () => {
    setErreur(null);
    setFait(null);
    demarrer(async () => {
      try {
        const r = await exporterSalaries([...coches], [...retenus], mois);
        if (!r.ok) return setErreur(r.erreur);
        const colonnes = r.colonnes.flatMap((id) => colonnesExport(CHAMPS_IMPORT.find((c) => c.id === id)!));
        await telechargerClasseur(retenus.size ? `export_salaries_${aujourdhuiParis()}.xlsx` : `export_salaries_presents_${mois}.xlsx`, [
          {
            nom: "Donnees",
            colonnes: colonnes.map((c, i) => ({
              entete: c.label,
              format: c.format,
              largeur: Math.min(50, Math.max(14, c.label.length + 4, ...r.lignes.map((l) => String(l[i] ?? "").length + 2))),
            })),
            lignes: r.lignes,
            filtre: true,
          },
        ]);
        setFait(`${r.lignes.length} salarié${pluriel(r.lignes.length)} exporté${pluriel(r.lignes.length)}${retenus.size ? "" : `, présents en ${nomMois}`}.`);
      } catch {
        setErreur("L'export n'a pas pu être généré. Réessayez.");
      }
    });
  };

  return (
    <div data-saisie-en-cours={retenus.size > 0 || coches.size > 0 || undefined} className="grid items-start gap-5 text-sm leading-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <SelecteurColonnes
        titre="Données à exporter"
        tour="vue-globale-export-colonnes"
        aide="Cochez les informations à inclure dans le fichier Excel."
        coches={coches}
        total={colonnesMatrice(coches).flatMap(colonnesExport).length}
        filtres={
          <div data-tour="vue-globale-export-mois" className="flex gap-2">
            <select aria-label="Année" className={`${CHAMP} shrink-0`} value={annee} onChange={(e) => changerMois(`${e.target.value}-${numero}`)}>
              {annees.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
            <select aria-label="Mois" className={`${CHAMP} min-w-0 flex-1`} value={numero} onChange={(e) => changerMois(`${annee}-${e.target.value}`)}>
              {MOIS.map((m, i) => (
                <option key={m} value={String(i + 1).padStart(2, "0")}>{m[0].toUpperCase() + m.slice(1)}</option>
              ))}
            </select>
          </div>
        }
        changer={(c) => {
          setCoches(c);
          setFait(null);
        }}
      >
        {sensibles.length > 0 && (
          <p className="flex w-full items-start gap-2 rounded-xl border border-alerte/40 bg-alerte/10 px-4 py-3 text-alerte">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            Le fichier contiendra l&apos;IBAN ou le numéro de sécurité sociale en clair. Cet export est inscrit au journal d&apos;audit.
          </p>
        )}
        <button
          type="button"
          data-tour="vue-globale-export-fichier"
          onClick={exporter}
          disabled={!pret || enCours}
          className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enCours ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <FileDown size={18} aria-hidden="true" />}
          {enCours ? "Export en cours…" : "Exporter"}
        </button>
        <p className="min-w-0 flex-1 basis-64 text-texte-2">
          {retenus.size === 0
            ? `Aucun salarié choisi : le fichier contiendra tous les présents en ${nomMois}, sorties du mois comprises.`
            : `Seul${pluriel(retenus.size)} ${retenus.size > 1 ? `les ${retenus.size} salariés choisis seront exportés` : "le salarié choisi sera exporté"}, quel que soit le mois.`}
        </p>
        {erreur && (
          <p role="alert" className="flex w-full items-start gap-2 rounded-xl border border-erreur/40 bg-erreur/10 px-4 py-3 text-erreur">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> {erreur}
          </p>
        )}
        {fait && (
          <p role="status" className="flex items-center gap-2 text-succes">
            <CheckCircle2 size={18} aria-hidden="true" /> {fait}
          </p>
        )}
      </SelecteurColonnes>
      <PanneauSalaries salaries={salaries} retenus={retenus} changer={changerRetenus} />
    </div>
  );
}

/** Panneau latéral : recherche par matricule, nom ou prénom, ajout de tous les présents, liste des salariés retenus. */
function PanneauSalaries({ salaries, retenus, changer }: { salaries: SalarieExport[]; retenus: ReadonlySet<number>; changer: (s: ReadonlySet<number>) => void }) {
  const [saisie, setSaisie] = useState("");
  const presents = useMemo(() => salaries.filter((s) => s.present), [salaries]);
  const liste = salaries.filter((s) => retenus.has(s.id));
  const trouves = useMemo(() => {
    const mots = normaliser(saisie.trim()).split(/\s+/).filter(Boolean);
    if (!mots.length) return [];
    return salaries.filter((s) => {
      const cibles = [String(s.id), normaliser(s.nom), normaliser(s.prenom)];
      return !retenus.has(s.id) && mots.every((m) => cibles.some((c) => c.startsWith(m)));
    });
  }, [saisie, salaries, retenus]);

  const ajouter = (id: number) => {
    changer(new Set([...retenus, id]));
    setSaisie("");
  };
  const retirer = (id: number) => changer(new Set([...retenus].filter((x) => x !== id)));

  return (
    <section aria-labelledby="titre-salaries" data-tour="vue-globale-export-salaries" className="rounded-2xl border border-bord bg-surface p-5">
      <h2 id="titre-salaries" className="font-medium">Salariés à exporter</h2>
      <label className="relative mt-3 block">
        <span className="sr-only">Rechercher un salarié par matricule, nom ou prénom</span>
        <Search size={16} aria-hidden="true" className="absolute top-3 left-3 text-texte-2" />
        <input
          className="h-10 w-full rounded-xl border border-bord-champ bg-surface pr-3 pl-9 text-sm text-texte"
          value={saisie}
          placeholder="Matricule, nom ou prénom"
          autoComplete="off"
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && trouves.length === 1) ajouter(trouves[0].id);
          }}
        />
      </label>
      {saisie.trim() !== "" && (
        <ul aria-label="Résultats de la recherche" className="mt-2 divide-y divide-bord overflow-hidden rounded-xl border border-bord">
          {trouves.slice(0, MAX_RESULTATS).map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => ajouter(s.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface-2">
                <Identite s={s} />
                <Plus size={16} className="shrink-0 text-accent" aria-label="Ajouter" />
              </button>
            </li>
          ))}
          {trouves.length === 0 && <li className="px-3 py-2 text-texte-2">Aucun autre salarié ne correspond.</li>}
          {trouves.length > MAX_RESULTATS && <li className="px-3 py-2 text-xs text-texte-2">{trouves.length - MAX_RESULTATS} autre(s) : précisez la recherche.</li>}
        </ul>
      )}
      <button
        type="button"
        onClick={() => changer(new Set([...retenus, ...presents.map((s) => s.id)]))}
        disabled={presents.every((s) => retenus.has(s.id))}
        className="mt-3 flex w-full items-center gap-2 rounded-xl border border-bord-champ px-3 py-2 text-left font-medium hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <UsersRound size={18} className="shrink-0" aria-hidden="true" />
        Ajouter tous les salariés présents dans l&apos;entreprise
      </button>

      <div className="mt-4 flex items-center justify-between gap-2">
        <p role="status" className="font-medium">{liste.length} salarié{pluriel(liste.length)} retenu{pluriel(liste.length)}</p>
        {liste.length > 0 && (
          <button type="button" className="text-xs text-texte-2 hover:text-texte hover:underline" onClick={() => changer(new Set())}>Tout retirer</button>
        )}
      </div>
      {liste.length > 0 && (
        <ul className="mt-2 max-h-96 divide-y divide-bord overflow-y-auto rounded-xl border border-bord">
          {liste.map((s) => (
            <li key={s.id} className="flex items-center gap-2 py-1 pr-1 pl-3">
              <Identite s={s} />
              <button type="button" onClick={() => retirer(s.id)} aria-label={`Retirer ${s.prenom} ${nomPropre(s.nom)}`} className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-texte-2 hover:bg-surface-2 hover:text-erreur">
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Identite({ s }: { s: SalarieExport }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate">{nomPropre(s.nom)} {s.prenom}</span>
      <span className="block text-xs text-texte-2 tabular-nums">
        {s.id}
        {!s.present && " · Non présent"}
      </span>
    </span>
  );
}
