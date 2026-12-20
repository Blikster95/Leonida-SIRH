"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Hourglass, PenLine, Plus, RotateCcw } from "lucide-react";
import { palier } from "../../donnees/types";
import type { LigneNote } from "../../donnees/typesSuivi";
import { BadgePalier } from "../BadgesSuivi";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP, LIBELLE } from "../styles";
import { TiroirNote, type CibleNote } from "./TiroirNote";

/*
 * Tableau salariés × compétences (F3-20 à F3-24) : tri sur une ou plusieurs colonnes (Maj + clic ajoute un critère),
 * filtres croisés avec compteurs en direct, vue « matrice » par famille, édition rapide dans un tiroir latéral.
 */

type Tri = { col: string; sens: 1 | -1 };
const NORM = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const PALIERS = ["Junior", "Confirmé", "Senior", "Expert"];

export function TableauNotes({
  lignes,
  editable,
  rh,
  personnes,
  competences,
  initial,
  palierExpert,
  moi,
}: {
  lignes: LigneNote[];
  editable: boolean;
  rh: boolean;
  personnes: { id: number; nom: string }[];
  competences: string[];
  initial: {
    service?: string;
    famille?: string;
    competence?: string;
    collaborateur?: string;
  };
  palierExpert: number;
  /** Utilisateur connecté : on ne modifie jamais ses propres notes (pas d’auto-évaluation). */
  moi: number;
}) {
  const [service, setService] = useState(initial.service ?? "");
  const [famille, setFamille] = useState(initial.famille ?? "");
  const [competence, setCompetence] = useState(initial.competence ?? "");
  const [contrat, setContrat] = useState("");
  const [niveau, setNiveau] = useState("");
  const [min, setMin] = useState(0);
  const [recherche, setRecherche] = useState("");
  const [matrice, setMatrice] = useState(false);
  const [tris, setTris] = useState<Tri[]>([{ col: "salarie", sens: 1 }]);
  const [cible, setCible] = useState<CibleNote | null>(null);

  const services = useMemo(
    () => [...new Map(lignes.map((l) => [l.codeService, l.service])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr")),
    [lignes],
  );
  const familles = useMemo(() => [...new Set(lignes.map((l) => l.famille))].sort((a, b) => a.localeCompare(b, "fr")), [lignes]);
  const contrats = useMemo(() => [...new Set(lignes.map((l) => l.contrat))].sort(), [lignes]);
  const competencesVisibles = useMemo(
    () => [...new Set(lignes.filter((l) => !famille || l.famille === famille).map((l) => l.competence))].sort((a, b) => a.localeCompare(b, "fr")),
    [lignes, famille],
  );

  const filtrees = useMemo(() => {
    const q = NORM(recherche.trim());
    return lignes.filter(
      (l) =>
        (!service || l.codeService === service) &&
        (!famille || l.famille === famille) &&
        (!competence || l.competence === competence) &&
        (!contrat || l.contrat === contrat) &&
        (!niveau || (l.note !== null && palier(l.note) === niveau)) &&
        (!min || (l.note !== null && l.note >= min)) &&
        (!q || NORM(l.salarie).includes(q) || NORM(l.competence).includes(q)) &&
        (!initial.collaborateur || String(l.idCollaborateur) === initial.collaborateur),
    );
  }, [lignes, service, famille, competence, contrat, niveau, min, recherche, initial.collaborateur]);

  const compteurs = useMemo(() => {
    const notes = filtrees.filter((l) => l.note !== null);
    return {
      salaries: new Set(filtrees.map((l) => l.idCollaborateur)).size,
      notes: notes.length,
      experts: notes.filter((l) => l.note! >= palierExpert).length,
      seniors: notes.filter((l) => l.note! >= 8).length,
      attente: filtrees.filter((l) => l.enAttente).length,
      moyenne: notes.length ? Math.round((notes.reduce((s, l) => s + l.note!, 0) / notes.length) * 10) / 10 : null,
    };
  }, [filtrees, palierExpert]);

  // Lignes affichées : format long (une ligne par note) ou matrice (une ligne par salarié, une colonne par compétence).
  const colonnesMatrice = matrice ? (competence ? [competence] : competencesVisibles.filter((c) => filtrees.some((l) => l.competence === c))) : [];
  type Ligne = {
    cle: string;
    valeurs: Record<string, string | number | null>;
    source: LigneNote | null;
    parComp: Map<string, LigneNote>;
  };
  const affichees: Ligne[] = useMemo(() => {
    if (!matrice)
      return filtrees.map((l) => ({
        cle: `${l.idCollaborateur}-${l.competence}`,
        valeurs: {
          salarie: l.salarie,
          service: l.service,
          competence: l.competence,
          famille: l.famille,
          note: l.note,
          date: l.dateNote,
          contrat: l.contrat,
        },
        source: l,
        parComp: new Map(),
      }));
    const parSalarie = new Map<number, Ligne>();
    for (const l of filtrees) {
      const x = parSalarie.get(l.idCollaborateur) ?? {
        cle: String(l.idCollaborateur),
        valeurs: {
          salarie: l.salarie,
          service: l.service,
          contrat: l.contrat,
        } as Record<string, string | number | null>,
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
      if (!ajouter)
        return [
          {
            col,
            sens: existant && ts[0]?.col === col ? ((existant.sens * -1) as 1 | -1) : defaut,
          },
        ];
      if (existant) return ts.map((t) => (t.col === col ? { ...t, sens: (t.sens * -1) as 1 | -1 } : t));
      return [...ts, { col, sens: defaut }];
    });

  const reinitialiser = () => {
    setService("");
    setFamille("");
    setCompetence("");
    setContrat("");
    setNiveau("");
    setMin(0);
    setRecherche("");
    setTris([{ col: "salarie", sens: 1 }]);
  };

  const ouvrir = (l: LigneNote) =>
    setCible({
      idCollaborateur: l.idCollaborateur,
      salarie: l.salarie,
      competence: l.competence,
      note: l.note,
      enAttente: l.enAttente?.nouvelle ?? null,
    });

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-7" role="search" aria-label="Filtres du tableau des compétences">
        <label className="block">
          <span className={LIBELLE}>Recherche</span>
          <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom ou compétence" className={CHAMP} />
        </label>
        <Choix libelle="Service" valeur={service} changer={setService} options={services.map(([k, v]) => [k, v])} />
        <Choix
          libelle="Famille"
          valeur={famille}
          changer={(v) => {
            setFamille(v);
            setCompetence("");
          }}
          options={familles.map((f) => [f, f])}
        />
        <Choix libelle="Compétence" valeur={competence} changer={setCompetence} options={competencesVisibles.map((c) => [c, c])} />
        <Choix libelle="Contrat" valeur={contrat} changer={setContrat} options={contrats.map((c) => [c, c])} />
        <Choix libelle="Palier" valeur={niveau} changer={setNiveau} options={PALIERS.map((p) => [p, p])} />
        <label className="block">
          <span className={LIBELLE}>Note minimale</span>
          <select value={min} onChange={(e) => setMin(Number(e.target.value))} className={CHAMP}>
            <option value={0}>Toutes</option>
            {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>
                ≥ {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" aria-live="polite" className="text-sm">
          <strong className="tabular-nums">{compteurs.salaries}</strong> salarié(s) · <strong className="tabular-nums">{compteurs.notes}</strong> note(s)
          validée(s)
          {compteurs.moyenne !== null && (
            <>
              {" "}
              · moyenne <strong className="tabular-nums">{compteurs.moyenne.toLocaleString("fr-FR")}</strong>
            </>
          )}{" "}
          · <strong className="tabular-nums">{compteurs.seniors}</strong> note(s) ≥ 8 · <strong className="tabular-nums">{compteurs.experts}</strong> expert(s)
          {compteurs.attente ? <> · {compteurs.attente} en attente</> : null}
        </p>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={matrice} onChange={(e) => setMatrice(e.target.checked)} className="size-4" />
            Vue matrice (salariés × compétences)
          </label>
          <button type="button" onClick={reinitialiser} className={BOUTON}>
            <RotateCcw size={16} aria-hidden="true" />
            Réinitialiser
          </button>
          {editable && (
            <button
              type="button"
              onClick={() =>
                setCible({
                  idCollaborateur: null,
                  salarie: null,
                  competence: null,
                  note: null,
                  enAttente: null,
                })
              }
              className={BOUTON_PRINCIPAL}
            >
              <Plus size={16} aria-hidden="true" />
              Ajouter une note
            </button>
          )}
        </div>
      </div>
      {matrice && colonnesMatrice.length > 15 && (
        <p className="text-sm text-texte-2">Astuce : choisissez une famille pour une matrice plus lisible ({colonnesMatrice.length} compétences affichées).</p>
      )}
      <div className="relative max-h-[70vh] overflow-auto rounded-2xl border border-bord">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Notes de compétences, triables (Maj + clic pour un tri sur plusieurs colonnes)</caption>
          <thead className="sticky top-0 z-10 bg-surface text-texte-2">
            <tr>
              <Entete col="salarie" libelle="Salarié" tris={tris} trier={trier} />
              <Entete col="service" libelle="Service" tris={tris} trier={trier} />
              {matrice ? (
                colonnesMatrice.map((c) => <Entete key={c} col={`c:${c}`} libelle={c} tris={tris} trier={trier} />)
              ) : (
                <>
                  <Entete col="competence" libelle="Compétence" tris={tris} trier={trier} />
                  <Entete col="famille" libelle="Famille" tris={tris} trier={trier} />
                  <Entete col="note" libelle="Note" tris={tris} trier={trier} />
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
            {triees.slice(0, 600).map((r) => (
              <tr key={r.cle} className="border-t border-bord">
                <th scope="row" className="px-2 py-1.5 font-normal whitespace-nowrap">
                  {r.valeurs.salarie}
                  <span className="block text-xs text-texte-2">{r.valeurs.contrat}</span>
                </th>
                <td className="px-2 py-1.5 text-texte-2">{r.valeurs.service}</td>
                {matrice ? (
                  colonnesMatrice.map((c) => {
                    const l = r.parComp.get(c);
                    return (
                      <td key={c} className="px-2 py-1.5">
                        {l ? (
                          editable && l.idCollaborateur !== moi ? (
                            <button
                              type="button"
                              onClick={() => ouvrir(l)}
                              className="rounded-lg hover:bg-surface-2"
                              aria-label={`Modifier ${l.salarie}, ${c} : ${l.note ?? "non noté"}`}
                            >
                              <Cellule l={l} />
                            </button>
                          ) : (
                            <Cellule l={l} />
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
                      <Cellule l={r.source!} />
                    </td>
                    <td className="px-2 py-1.5 text-texte-2">{r.source!.dateNote ? new Date(r.source!.dateNote).toLocaleDateString("fr-FR") : "—"}</td>
                    {editable && (
                      <td className="px-2 py-1.5">
                        {r.source!.idCollaborateur !== moi && (
                          <button
                            type="button"
                            onClick={() => ouvrir(r.source!)}
                            className={`${BOUTON} min-h-8`}
                            aria-label={`Modifier la note de ${r.source!.salarie} en ${r.source!.competence}`}
                          >
                            <PenLine size={14} aria-hidden="true" />
                            Modifier
                          </button>
                        )}
                      </td>
                    )}
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {triees.length > 600 && <p className="text-sm text-texte-2">600 premières lignes affichées sur {triees.length} : affinez les filtres ou exportez.</p>}
      {cible && <TiroirNote cible={cible} fermer={() => setCible(null)} rh={rh} personnes={personnes} competences={competences} />}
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
      <button
        type="button"
        onClick={(e) => trier(col, e.shiftKey)}
        className="inline-flex min-h-8 items-center gap-1 hover:text-texte"
        title="Cliquer pour trier ; Maj + clic pour ajouter un critère"
      >
        {libelle}
        <Icone size={14} aria-hidden="true" />
        {t && tris.length > 1 && <span className="text-xs tabular-nums">{i + 1}</span>}
        {t && <span className="sr-only">{`, tri ${i + 1} ${t.sens === 1 ? "croissant" : "décroissant"}`}</span>}
      </button>
    </th>
  );
}

function Cellule({ l }: { l: LigneNote }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {l.note !== null ? <BadgePalier n={l.note} /> : <span className="text-texte-2">—</span>}
      {l.enAttente && (
        <span className="inline-flex items-center gap-0.5 text-xs text-alerte" title={`Proposition en attente : ${l.enAttente.nouvelle}/10`}>
          <Hourglass size={12} aria-hidden="true" />
          {l.enAttente.nouvelle}
          <span className="sr-only"> en attente de validation</span>
        </span>
      )}
    </span>
  );
}
