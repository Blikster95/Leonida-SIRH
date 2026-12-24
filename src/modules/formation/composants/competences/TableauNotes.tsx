"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ArrowDown, ArrowUp, ArrowUpDown, Hourglass, MessageSquareQuote, PenLine, Plus, RotateCcw, X } from "lucide-react";
import { exporterNotes } from "../../donnees/actionsCompetences";
import { FILTRES_VIDES, filtrerNotes, normaliserFiltres, STATUTS_FILTRE_NOTE, type FiltresNotes } from "../../donnees/filtresNotes";
import { paliersDe, type Seuils } from "../../donnees/types";
import type { LigneNote } from "../../donnees/typesSuivi";
import { BadgeEcart, BadgePalier } from "../BadgesSuivi";
import { BoutonFichier } from "../Telechargement";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP, LIBELLE } from "../styles";
import { TiroirNote, type CibleNote } from "./TiroirNote";

/*
 * Tableau salariés × compétences (F3-20 à F3-24) : tri sur une ou plusieurs colonnes (Maj + clic ajoute un critère),
 * filtres croisés avec compteurs en direct, puces des filtres actifs retirables, derniers filtres mémorisés dans le
 * navigateur, vue « matrice » par famille, édition rapide dans un tiroir latéral, export de la vue filtrée.
 */

type Tri = { col: string; sens: 1 | -1 };
const CLE_MEMOIRE = "formation.competences.filtres";

export function TableauNotes({
  lignes,
  editable,
  rh,
  personnes,
  competences,
  initial,
  seuils,
  moi,
  exporter,
}: {
  lignes: LigneNote[];
  editable: boolean;
  rh: boolean;
  personnes: { id: number; nom: string }[];
  competences: string[];
  initial: { service?: string; famille?: string; competence?: string; collaborateur?: string };
  seuils: Seuils;
  /** Utilisateur connecté : on ne modifie jamais ses propres notes. */
  moi: number;
  exporter: boolean;
}) {
  const depuisUrl = !!(initial.service || initial.famille || initial.competence || initial.collaborateur);
  const [f, setF] = useState<FiltresNotes>({ ...FILTRES_VIDES, ...normaliserFiltres(initial) });
  const [matrice, setMatrice] = useState(false);
  const [tris, setTris] = useState<Tri[]>([{ col: "salarie", sens: 1 }]);
  const [cible, setCible] = useState<CibleNote | null>(null);
  const maj = (k: keyof FiltresNotes, v: string | number) => setF((x) => ({ ...x, [k]: v, ...(k === "famille" ? { competence: "" } : {}) }));

  // F3-23 : derniers filtres mémorisés (sauf arrivée depuis un lien filtré, prioritaire). L'écriture attend la
  // restauration, sinon les filtres vides du premier rendu écraseraient la mémoire.
  const restaure = useRef(depuisUrl);
  useEffect(() => {
    if (depuisUrl) return;
    let memo: string | null = null;
    try {
      memo = localStorage.getItem(CLE_MEMOIRE);
    } catch {
      // Stockage indisponible : les filtres restent ceux de l'écran.
    }
    if (!memo) {
      restaure.current = true;
      return;
    }
    const valeur = memo;
    // Restauration après le premier rendu (le stockage local n'existe pas côté serveur).
    const t = setTimeout(() => {
      try {
        setF({ ...FILTRES_VIDES, ...normaliserFiltres(JSON.parse(valeur)), collaborateur: "" });
      } catch {
        // Mémoire illisible : ignorée.
      }
      restaure.current = true;
    }, 0);
    return () => clearTimeout(t);
  }, [depuisUrl]);
  useEffect(() => {
    if (!restaure.current) return;
    try {
      localStorage.setItem(CLE_MEMOIRE, JSON.stringify({ ...f, collaborateur: "" }));
    } catch {
      // idem
    }
  }, [f]);

  const services = useMemo(() => [...new Map(lignes.map((l) => [l.codeService, l.service])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr")), [lignes]);
  const managers = useMemo(
    () => [...new Map(lignes.filter((l) => l.idManager && l.manager).map((l) => [String(l.idManager), l.manager!])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr")),
    [lignes],
  );
  const familles = useMemo(() => [...new Set(lignes.map((l) => l.famille))].sort((a, b) => a.localeCompare(b, "fr")), [lignes]);
  const contrats = useMemo(() => [...new Set(lignes.map((l) => l.contrat))].sort(), [lignes]);
  const competencesVisibles = useMemo(
    () => [...new Set(lignes.filter((l) => !f.famille || l.famille === f.famille).map((l) => l.competence))].sort((a, b) => a.localeCompare(b, "fr")),
    [lignes, f.famille],
  );
  const filtrees = useMemo(() => filtrerNotes(lignes, f, seuils), [lignes, f, seuils]);

  const compteurs = useMemo(() => {
    const notes = filtrees.filter((l) => l.note !== null);
    return {
      salaries: new Set(filtrees.map((l) => l.idCollaborateur)).size,
      notes: notes.length,
      experts: notes.filter((l) => l.note! >= seuils.expert).length,
      seniors: notes.filter((l) => l.note! >= 8).length,
      attente: filtrees.filter((l) => l.enAttente).length,
      sous: filtrees.filter((l) => l.ecart !== null && l.ecart < 0).length,
      moyenne: notes.length ? Math.round((notes.reduce((s, l) => s + l.note!, 0) / notes.length) * 10) / 10 : null,
    };
  }, [filtrees, seuils]);

  // Puces des filtres actifs (F3-23), chacune retirable.
  const libelleDe = (k: keyof FiltresNotes, v: string | number): string =>
    k === "service" ? (services.find(([c]) => c === v)?.[1] ?? String(v))
    : k === "manager" ? `Manager : ${managers.find(([c]) => c === v)?.[1] ?? v}`
    : k === "min" ? `Note ≥ ${v}`
    : k === "max" ? `Note ≤ ${v}`
    : k === "statut" ? STATUTS_FILTRE_NOTE[v as keyof typeof STATUTS_FILTRE_NOTE]
    : k === "recherche" ? `« ${v} »`
    : k === "collaborateur" ? `Salarié : ${lignes.find((l) => String(l.idCollaborateur) === v)?.salarie ?? v}`
    : String(v);
  const puces = (Object.keys(f) as (keyof FiltresNotes)[]).filter((k) => f[k]).map((k) => ({ k, libelle: libelleDe(k, f[k]) }));

  const colonnesMatrice = matrice ? (f.competence ? [f.competence] : competencesVisibles.filter((c) => filtrees.some((l) => l.competence === c))) : [];
  type Ligne = { cle: string; valeurs: Record<string, string | number | null>; source: LigneNote | null; parComp: Map<string, LigneNote> };
  const affichees: Ligne[] = useMemo(() => {
    if (!matrice)
      return filtrees.map((l) => ({
        cle: `${l.idCollaborateur}-${l.competence}`,
        valeurs: { salarie: l.salarie, service: l.service, manager: l.manager, competence: l.competence, famille: l.famille, note: l.note, ecart: l.ecart, date: l.dateNote, contrat: l.contrat },
        source: l,
        parComp: new Map(),
      }));
    const parSalarie = new Map<number, Ligne>();
    for (const l of filtrees) {
      const x = parSalarie.get(l.idCollaborateur) ?? {
        cle: String(l.idCollaborateur),
        valeurs: { salarie: l.salarie, service: l.service, manager: l.manager, contrat: l.contrat } as Record<string, string | number | null>,
        source: null,
        parComp: new Map<string, LigneNote>(),
      };
      x.valeurs[`c:${l.competence}`] = l.note;
      x.parComp.set(l.competence, l);
      parSalarie.set(l.idCollaborateur, x);
    }
    return [...parSalarie.values()];
  }, [filtrees, matrice]);

  const triees = useMemo(
    () =>
      [...affichees].sort((a, b) => {
        for (const t of tris) {
          const va = a.valeurs[t.col] ?? null;
          const vb = b.valeurs[t.col] ?? null;
          if (va === vb) continue;
          if (va === null) return 1;
          if (vb === null) return -1;
          const r = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "fr");
          if (r) return r * t.sens;
        }
        return 0;
      }),
    [affichees, tris],
  );

  const trier = (col: string, ajouter: boolean) =>
    setTris((ts) => {
      const existant = ts.find((t) => t.col === col);
      const defaut: 1 | -1 = col === "note" || col.startsWith("c:") ? -1 : 1;
      if (!ajouter) return [{ col, sens: existant && ts[0]?.col === col ? ((existant.sens * -1) as 1 | -1) : defaut }];
      if (existant) return ts.map((t) => (t.col === col ? { ...t, sens: (t.sens * -1) as 1 | -1 } : t));
      return [...ts, { col, sens: defaut }];
    });

  const reinitialiser = () => {
    setF(FILTRES_VIDES);
    setTris([{ col: "salarie", sens: 1 }]);
    try {
      localStorage.removeItem(CLE_MEMOIRE);
    } catch {
      // idem
    }
  };

  const ouvrir = (l: LigneNote) => setCible({ idCollaborateur: l.idCollaborateur, salarie: l.salarie, competence: l.competence, note: l.note, enAttente: l.enAttente?.nouvelle ?? null, autoEvaluation: l.autoEvaluation });
  const notes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6" role="search" aria-label="Filtres du tableau des compétences" data-tour="formation-tableau-filtres">
        <label className="block">
          <span className={LIBELLE}>Recherche</span>
          <input type="search" value={f.recherche} onChange={(e) => maj("recherche", e.target.value)} placeholder="Nom, compétence, famille" className={CHAMP} />
        </label>
        <Choix libelle="Service" valeur={f.service} changer={(v) => maj("service", v)} options={services} />
        <Choix libelle="Manager" valeur={f.manager} changer={(v) => maj("manager", v)} options={managers} />
        <Choix libelle="Famille" valeur={f.famille} changer={(v) => maj("famille", v)} options={familles.map((x) => [x, x])} />
        <Choix libelle="Compétence" valeur={f.competence} changer={(v) => maj("competence", v)} options={competencesVisibles.map((c) => [c, c])} />
        <Choix libelle="Contrat" valeur={f.contrat} changer={(v) => maj("contrat", v)} options={contrats.map((c) => [c, c])} />
        <Choix libelle="Palier" valeur={f.palier} changer={(v) => maj("palier", v)} options={paliersDe(seuils).map((p) => [p.libelle, `${p.libelle} (${p.min}-${p.max})`])} />
        <label className="block">
          <span className={LIBELLE}>Note minimale</span>
          <select value={f.min} onChange={(e) => maj("min", Number(e.target.value))} className={CHAMP}>
            <option value={0}>Toutes</option>
            {notes.map((n) => (
              <option key={n} value={n}>
                ≥ {n}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={LIBELLE}>Note maximale</span>
          <select value={f.max} onChange={(e) => maj("max", Number(e.target.value))} className={CHAMP}>
            <option value={0}>Toutes</option>
            {notes.map((n) => (
              <option key={n} value={n}>
                ≤ {n}
              </option>
            ))}
          </select>
        </label>
        <Choix libelle="Statut de la note" valeur={f.statut} changer={(v) => maj("statut", v)} options={Object.entries(STATUTS_FILTRE_NOTE)} />
      </div>
      {puces.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Filtres actifs">
          {puces.map((p) => (
            <li key={p.k}>
              <button type="button" onClick={() => maj(p.k, p.k === "min" || p.k === "max" ? 0 : "")} className="inline-flex min-h-8 items-center gap-1 rounded-full border border-bord-champ px-3 text-xs hover:bg-surface-2" aria-label={`Retirer le filtre ${p.libelle}`}>
                {p.libelle}
                <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div data-tour="formation-tableau-actions" className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" aria-live="polite" className="text-sm">
          <strong className="tabular-nums">{compteurs.salaries}</strong> salarié(s) · <strong className="tabular-nums">{compteurs.notes}</strong> note(s) validée(s)
          {compteurs.moyenne !== null && (
            <>
              {" "}
              · moyenne <strong className="tabular-nums">{compteurs.moyenne.toLocaleString("fr-FR")}</strong>
            </>
          )}{" "}
          · <strong className="tabular-nums">{compteurs.seniors}</strong> note(s) ≥ 8 · <strong className="tabular-nums">{compteurs.experts}</strong> expert(s)
          {compteurs.attente ? <> · {compteurs.attente} en attente</> : null}
          {compteurs.sous ? <> · {compteurs.sous} sous l’attendu</> : null}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={matrice} onChange={(e) => setMatrice(e.target.checked)} className="size-4" />
            Vue matrice (salariés × compétences)
          </label>
          <button type="button" onClick={reinitialiser} className={BOUTON}>
            <RotateCcw size={16} aria-hidden="true" />
            Réinitialiser
          </button>
          {exporter && (
            <>
              <BoutonFichier charger={() => exporterNotes("xlsx", f)} libelle="Excel (vue filtrée)" />
              <BoutonFichier charger={() => exporterNotes("csv", f)} libelle="CSV" />
            </>
          )}
          {editable && (
            <button type="button" onClick={() => setCible({ idCollaborateur: null, salarie: null, competence: null, note: null, enAttente: null, autoEvaluation: null })} className={BOUTON_PRINCIPAL}>
              <Plus size={16} aria-hidden="true" />
              Ajouter une note
            </button>
          )}
        </div>
      </div>
      {matrice && colonnesMatrice.length > 15 && <p className="text-sm text-texte-2">Astuce : choisissez une famille pour une matrice plus lisible ({colonnesMatrice.length} compétences affichées).</p>}
      <div data-tour="formation-tableau-notes" className="relative max-h-[70vh] overflow-auto rounded-2xl border border-bord">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Notes de compétences, triables (Maj + clic pour un tri sur plusieurs colonnes)</caption>
          <thead className="sticky top-0 z-10 bg-surface text-texte-2">
            <tr>
              <Entete col="salarie" libelle="Salarié" tris={tris} trier={trier} />
              <Entete col="service" libelle="Service" tris={tris} trier={trier} />
              <Entete col="manager" libelle="Manager" tris={tris} trier={trier} />
              {matrice ? (
                colonnesMatrice.map((c) => <Entete key={c} col={`c:${c}`} libelle={c} tris={tris} trier={trier} />)
              ) : (
                <>
                  <Entete col="competence" libelle="Compétence" tris={tris} trier={trier} />
                  <Entete col="famille" libelle="Famille" tris={tris} trier={trier} />
                  <Entete col="note" libelle="Note et palier" tris={tris} trier={trier} />
                  <Entete col="ecart" libelle="Écart à l’attendu" tris={tris} trier={trier} />
                  <Entete col="date" libelle="Date" tris={tris} trier={trier} />
                  {editable && (
                    <th scope="col" className="px-2 py-2 font-medium">
                      Action
                    </th>
                  )}
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {triees.slice(0, 600).map((r) => {
              const id = r.source?.idCollaborateur ?? Number(r.cle);
              return (
                <tr key={r.cle} className="border-t border-bord">
                  <th scope="row" className="px-2 py-1.5 font-normal whitespace-nowrap">
                    <Link href={`/formation?onglet=competences&vue=fiche&collaborateur=${id}`} className="underline-offset-2 hover:underline">
                      {r.valeurs.salarie}
                    </Link>
                    <span className="block text-xs text-texte-2">{r.valeurs.contrat}</span>
                  </th>
                  <td className="px-2 py-1.5 text-texte-2">{r.valeurs.service}</td>
                  <td className="px-2 py-1.5 text-texte-2">{r.valeurs.manager ?? "—"}</td>
                  {matrice ? (
                    colonnesMatrice.map((c) => {
                      const l = r.parComp.get(c);
                      return (
                        <td key={c} className="px-2 py-1.5">
                          {l ? (
                            editable && l.idCollaborateur !== moi ? (
                              <button type="button" onClick={() => ouvrir(l)} className="rounded-lg hover:bg-surface-2" aria-label={`Modifier ${l.salarie}, ${c} : ${l.note ?? "non noté"}`}>
                                <Cellule l={l} seuils={seuils} />
                              </button>
                            ) : (
                              <Cellule l={l} seuils={seuils} />
                            )
                          ) : (
                            <span className="text-texte-2" aria-label="non noté">
                              ·
                            </span>
                          )}
                        </td>
                      );
                    })
                  ) : (
                    <>
                      <td className="px-2 py-1.5">{r.source!.competence}</td>
                      <td className="px-2 py-1.5 text-texte-2">{r.source!.famille}</td>
                      <td className="px-2 py-1.5">
                        <Cellule l={r.source!} seuils={seuils} />
                      </td>
                      <td className="px-2 py-1.5">
                        <BadgeEcart ecart={r.source!.ecart} attendu={r.source!.attendu} />
                      </td>
                      <td className="px-2 py-1.5 text-texte-2">{r.source!.dateNote ? new Date(r.source!.dateNote).toLocaleDateString("fr-FR") : "—"}</td>
                      {editable && (
                        <td className="px-2 py-1.5">
                          {r.source!.idCollaborateur !== moi && (
                            <button type="button" onClick={() => ouvrir(r.source!)} className={`${BOUTON} min-h-8`} aria-label={`Modifier la note de ${r.source!.salarie} en ${r.source!.competence}`}>
                              <PenLine size={14} aria-hidden="true" />
                              Modifier
                            </button>
                          )}
                        </td>
                      )}
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {triees.length > 600 && <p className="text-sm text-texte-2">600 premières lignes affichées sur {triees.length} : affinez les filtres ou exportez.</p>}
      {cible && <TiroirNote cible={cible} fermer={() => setCible(null)} rh={rh} personnes={personnes} competences={competences} seuils={seuils} />}
    </div>
  );
}

function Choix({ libelle, valeur, changer, options }: { libelle: string; valeur: string; changer: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="block">
      <span className={LIBELLE}>{libelle}</span>
      <select value={valeur} onChange={(e) => changer(e.target.value)} className={CHAMP}>
        <option value="">Tous</option>
        {options.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

function Entete({ col, libelle, tris, trier }: { col: string; libelle: string; tris: Tri[]; trier: (col: string, ajouter: boolean) => void }) {
  const i = tris.findIndex((t) => t.col === col);
  const t = tris[i];
  const Icone = !t ? ArrowUpDown : t.sens === 1 ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={i === 0 ? (t.sens === 1 ? "ascending" : "descending") : undefined} className="px-2 py-2 font-medium whitespace-nowrap">
      <button type="button" onClick={(e) => trier(col, e.shiftKey)} className="inline-flex min-h-8 items-center gap-1 hover:text-texte" title="Cliquer pour trier ; Maj + clic pour ajouter un critère">
        {libelle}
        <Icone size={14} aria-hidden="true" />
        {t && tris.length > 1 && <span className="text-xs tabular-nums">{i + 1}</span>}
        {t && <span className="sr-only">{`, tri ${i + 1} ${t.sens === 1 ? "croissant" : "décroissant"}`}</span>}
      </button>
    </th>
  );
}

function Cellule({ l, seuils }: { l: LigneNote; seuils: Seuils }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {l.note !== null ? <BadgePalier n={l.note} s={seuils} /> : <span className="text-texte-2">—</span>}
      {l.enAttente && (
        <span className="inline-flex items-center gap-0.5 text-xs text-alerte" title={`Proposition en attente : ${l.enAttente.nouvelle}/10`}>
          <Hourglass size={12} aria-hidden="true" />
          {l.enAttente.nouvelle}
          <span className="sr-only"> en attente de validation</span>
        </span>
      )}
      {l.autoEvaluation !== null && (
        <span className="inline-flex items-center gap-0.5 text-xs text-texte-2" title={`Auto-évaluation du salarié : ${l.autoEvaluation}/10 (non officielle)`}>
          <MessageSquareQuote size={12} aria-hidden="true" />
          {l.autoEvaluation}
          <span className="sr-only"> auto-évaluation, non officielle</span>
        </span>
      )}
    </span>
  );
}
