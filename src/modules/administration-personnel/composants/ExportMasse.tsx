"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, FileDown, LoaderCircle, Plus, Search, UsersRound, X } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { aujourdhuiParis } from "@/core/outils";
import { exporterSalaries } from "../donnees/actionsExportMasse";
import { CHAMPS_IMPORT } from "../donnees/configImportMasse";
import type { SalarieExport } from "../donnees/contrats";
import { formaterDateCourte, normaliser } from "../donnees/formats";
import { DATE_MAX, DATE_MIN, estDateExport, moisDe, refusPeriode, type PeriodeExport } from "../donnees/periodeExport";
import { colonnesDeLExport, IDENTITE_EXPORT } from "../donnees/reglesImportMasse";
import { colonnesExport, telechargerClasseur } from "./classeurExcel";
import { AUCUNE_CASE, SelecteurColonnes } from "./SelecteurColonnes";

const MAX_RESULTATS = 8;
const CHAMP = "mt-1 block h-10 w-full min-w-0 rounded-xl border border-bord-champ bg-surface px-2 text-sm font-medium text-texte";
const pluriel = (n: number) => (n > 1 ? "s" : "");

/** « Export de données » : colonnes de la configuration partagée avec l'import, et salariés choisis un par un ou, sans choix, les présents de la période qui ont toutes les informations cochées. */
export function ExportMasse({ salaries }: { salaries: SalarieExport[] }) {
  const [coches, setCoches] = useState(AUCUNE_CASE);
  const [retenus, setRetenus] = useState<ReadonlySet<number>>(new Set());
  const [periode, setPeriode] = useState(() => moisDe(aujourdhuiParis()));
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const [fait, setFait] = useState<string | null>(null);

  const sensibles = CHAMPS_IMPORT.filter((c) => !c.required && c.sensible && coches.has(c.id));
  const refus = retenus.size === 0 ? refusPeriode(periode) : null;
  const pret = coches.size > 0 && refus === null;
  const enClair = `du ${formaterDateCourte(periode.debut)} au ${formaterDateCourte(periode.fin)}`;
  const sorties = CHAMPS_IMPORT.some((c) => !c.required && c.sortie && coches.has(c.id));
  const changerPeriode = (p: PeriodeExport) => {
    setPeriode(p);
    setErreur(null);
    setFait(null);
  };
  // Début choisi, ou en vigueur à l'entrée dans « Date de fin » : une date de passage pendant la frappe (« 1 » avant « 11 ») ne le recule pas pour de bon.
  const debutInitial = useRef(periode.debut);
  const changerDebut = (debut: string) => {
    debutInitial.current = debut;
    changerPeriode({ ...periode, debut });
  };
  /** Une fin antérieure au début ramène le début à cette date. */
  const changerFin = (fin: string) => {
    const debut = debutInitial.current;
    changerPeriode({ debut: estDateExport(fin) && fin < debut ? fin : debut, fin });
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
        const r = await exporterSalaries([...coches], [...retenus], periode);
        if (!r.ok) return setErreur(r.erreur);
        const colonnes = r.colonnes.flatMap((id) => colonnesExport(CHAMPS_IMPORT.find((c) => c.id === id)!));
        await telechargerClasseur(retenus.size ? `export_salaries_${aujourdhuiParis()}.xlsx` : `export_salaries_${periode.debut}_${periode.fin}.xlsx`, [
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
        setFait(`${r.lignes.length} salarié${pluriel(r.lignes.length)} exporté${pluriel(r.lignes.length)}${retenus.size ? "" : `, période ${enClair}`}.`);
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
        cle={IDENTITE_EXPORT}
        coches={coches}
        total={colonnesDeLExport(coches).flatMap(colonnesExport).length}
        filtres={
          <div data-tour="vue-globale-export-periode" className="grid grid-cols-2 gap-2 sm:col-span-2">
            <label className="text-xs font-medium text-texte-2">
              Date de début
              <input type="date" className={CHAMP} value={periode.debut} min={DATE_MIN} max={DATE_MAX} onChange={(e) => changerDebut(e.target.value)} />
            </label>
            <label className="text-xs font-medium text-texte-2">
              Date de fin
              <input type="date" className={CHAMP} value={periode.fin} min={DATE_MIN} max={DATE_MAX} onFocus={() => (debutInitial.current = periode.debut)} onChange={(e) => changerFin(e.target.value)} />
            </label>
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
            ? (refus ?? `Aucun salarié choisi : le fichier contiendra les salariés ${sorties ? "sortis" : "présents"} ${enClair}${coches.size > (sorties ? 1 : 0) ? ", si toutes les informations cochées sont renseignées" : ""}.`)
            : `Seul${pluriel(retenus.size)} ${retenus.size > 1 ? `les ${retenus.size} salariés choisis seront exportés` : "le salarié choisi sera exporté"}, quelles que soient les dates.`}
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
