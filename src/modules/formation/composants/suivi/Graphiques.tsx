import "./viz.css";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { EyeOff } from "lucide-react";
import type { Enveloppe } from "../../donnees/typesSuivi";
import { BadgeJauge } from "../BadgesSuivi";
import { euros } from "../styles";
import { ExportImage } from "./ExportImage";

/*
 * Graphiques du module (SVG rendus côté serveur) : chaque graphique a un titre, une infobulle par marque,
 * un export image et une alternative en tableau (RGAA 1.x / WCAG 1.1.1, 1.4.1).
 */

const pct = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;

function TableauAlternatif({ titre, entetes, lignes, ouvert = false }: { titre: string; entetes: string[]; lignes: (string | number)[][]; ouvert?: boolean }) {
  return (
    <details className="mt-2 text-sm" open={ouvert}>
      <summary className="min-h-10 cursor-pointer py-2 text-texte-2 hover:text-texte">Voir les données en tableau</summary>
      <div className="relative overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{titre}</caption>
          <thead>
            <tr className="border-b border-bord text-texte-2">
              {entetes.map((e) => (
                <th key={e} scope="col" className="px-2 py-1.5 font-medium">
                  {e}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={i} className="border-b border-bord/50">
                {l.map((v, j) =>
                  j === 0 ? (
                    <th key={j} scope="row" className="px-2 py-1.5 font-normal">
                      {v}
                    </th>
                  ) : (
                    <td key={j} className="px-2 py-1.5 tabular-nums">
                      {v}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Jauge d'enveloppe (RG-07) : barre + repère 100 %, état en icône et libellé, montants en clair. */
export function Jauge({ e }: { e: Enveloppe }) {
  const largeur = Math.min(100, e.pourcentage);
  const couleur = e.etat === "DEPASSE" ? "var(--statut-depasse)" : e.etat === "ATTENTION" ? "var(--statut-attention)" : "var(--statut-ok)";
  return (
    <div className="viz-formation">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{e.service}</span>
        <BadgeJauge e={e.etat} />
      </div>
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(e.pourcentage)}
        aria-valuetext={`${pct(e.pourcentage)} consommés, ${euros(e.consomme)} sur ${euros(e.disponible)}`}
        aria-label={`Enveloppe ${e.service} ${e.annee}`}
        className="relative h-3 overflow-hidden rounded-full bg-surface-2"
      >
        <div className="h-full rounded-full" style={{ width: `${largeur}%`, background: couleur }} />
      </div>
      <p className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-texte-2">
        <span>
          <strong className="text-texte">{pct(e.pourcentage)}</strong> · {euros(e.consomme)} / {euros(e.disponible)}
        </span>
        <span>Solde {euros(e.solde)}</span>
      </p>
    </div>
  );
}

/** Barres horizontales (une série) : magnitude par catégorie, valeur affichée en bout de barre. */
export function Barres({ id, titre, donnees, format = (v: number) => v.toLocaleString("fr-FR"), lien }: { id: string; titre: string; donnees: { cle: string; valeur: number }[]; format?: (v: number) => string; lien?: (cle: string) => string }) {
  const max = Math.max(1, ...donnees.map((d) => d.valeur));
  const H = 26;
  const G = 170;
  const L = 620;
  const zone = L - G - 90;
  return (
    <figure className="viz-formation">
      <figcaption className="mb-2 flex items-center justify-between gap-2">
        <span className="font-medium">{titre}</span>
        <ExportImage cible={id} nom={titre} />
      </figcaption>
      {donnees.length === 0 ? (
        <p className="text-sm text-texte-2">Aucune donnée.</p>
      ) : (
        <svg id={id} viewBox={`0 0 ${L} ${donnees.length * H + 8}`} className="w-full" role="img" aria-label={`${titre} : ${donnees.map((d) => `${d.cle} ${format(d.valeur)}`).join(", ")}`}>
          {donnees.map((d, i) => {
            const w = Math.max(2, (d.valeur / max) * zone);
            const y = i * H + 4;
            const barre = (
              <g className="marque" tabIndex={lien ? undefined : 0}>
                <title>{`${d.cle} : ${format(d.valeur)}`}</title>
                <text x={G - 8} y={y + 13} textAnchor="end" fontSize="12" fill="var(--texte-2)">
                  {d.cle.length > 24 ? `${d.cle.slice(0, 23)}…` : d.cle}
                </text>
                <rect x={G} y={y + 3} width={w} height={H - 10} rx="4" fill="var(--serie-1)" />
                <text x={G + w + 6} y={y + 13} fontSize="12" fill="var(--texte)">
                  {format(d.valeur)}
                </text>
              </g>
            );
            return lien ? (
              <a key={d.cle} href={lien(d.cle)}>
                {barre}
              </a>
            ) : (
              <g key={d.cle}>{barre}</g>
            );
          })}
        </svg>
      )}
      <TableauAlternatif titre={titre} entetes={["Catégorie", "Valeur"]} lignes={donnees.map((d) => [d.cle, format(d.valeur)])} />
    </figure>
  );
}

/** Classe séquentielle (1 à 6) d'une moyenne sur 10. */
const pas = (m: number) => Math.min(6, Math.max(1, Math.ceil((m / 10) * 6)));

/** Carte de chaleur services × familles (F3-30) ; une cellule sous l'effectif minimal est masquée. */
export function CarteChaleur({
  services,
  familles,
  cellules,
  seuil,
  lien,
  mesure = "moyenne",
  titreColonne = "famille",
}: {
  services: { code: string; libelle: string }[];
  familles: string[];
  cellules: { codeService: string; famille: string; valeur: number | null; personnes: number; masque: boolean }[];
  seuil: number;
  lien: (codeService: string, famille: string) => string;
  mesure?: "moyenne" | "experts" | "ecart";
  titreColonne?: string;
}) {
  const C = 62;
  const R = 30;
  const G = 170;
  const T = 130;
  const W = G + familles.length * C + 90;
  const Ht = T + services.length * R + 4;
  const cellule = (s: string, f: string) => cellules.find((c) => c.codeService === s && c.famille === f);
  const titre = `${mesure === "experts" ? "Nombre d’experts" : mesure === "ecart" ? "Écart moyen au niveau attendu" : "Moyenne des notes validées"} par service et ${titreColonne}`;
  const fmt = (v: number) => (mesure === "ecart" && v > 0 ? `+${v.toLocaleString("fr-FR")}` : v.toLocaleString("fr-FR"));
  const maxExperts = Math.max(1, ...cellules.map((c) => (mesure === "experts" ? (c.valeur ?? 0) : 0)));
  // Classe séquentielle 1-6 : moyenne sur 10, experts rapportés au maximum, écart de -4 (1) à +1 et plus (6).
  const classe = (v: number) => (mesure === "experts" ? Math.min(6, Math.max(1, Math.ceil((v / maxExperts) * 6))) : mesure === "ecart" ? Math.min(6, Math.max(1, Math.round(v + 5))) : pas(v));
  const unite = mesure === "moyenne" ? "/10" : mesure === "experts" ? " expert(s)" : " pt";
  return (
    <figure className="viz-formation">
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{titre}</span>
        <ExportImage cible="carte-chaleur" nom="carte-competences" />
      </figcaption>
      <div className="relative overflow-x-auto">
        <svg id="carte-chaleur" viewBox={`0 0 ${W} ${Ht}`} style={{ minWidth: W }} className="w-full" role="group" aria-label={titre}>
          {familles.map((f, j) => (
            <text key={f} transform={`translate(${G + j * C + C / 2 + 4},${T - 8}) rotate(-45)`} fontSize="11" fill="var(--texte-2)">
              {f.length > 22 ? `${f.slice(0, 21)}…` : f}
            </text>
          ))}
          {services.map((s, i) => (
            <g key={s.code}>
              <text x={G - 8} y={T + i * R + R / 2 + 4} textAnchor="end" fontSize="12" fill="var(--texte)">
                {s.libelle}
              </text>
              {familles.map((f, j) => {
                const c = cellule(s.code, f);
                const x = G + j * C;
                const y = T + i * R;
                if (!c)
                  return (
                    <rect key={f} x={x + 1} y={y + 1} width={C - 2} height={R - 2} rx="4" fill="none" stroke="var(--grille)" strokeDasharray="3 3">
                      <title>{`${s.libelle} · ${f} : aucune note`}</title>
                    </rect>
                  );
                if (c.masque || c.valeur === null)
                  return (
                    <g key={f}>
                      <title>{c.masque ? `${s.libelle} · ${f} : masqué (${c.personnes} personne(s), seuil ${seuil})` : `${s.libelle} · ${f} : aucun niveau attendu`}</title>
                      <rect x={x + 1} y={y + 1} width={C - 2} height={R - 2} rx="4" fill="var(--seq-0)" />
                      <text x={x + C / 2} y={y + R / 2 + 4} textAnchor="middle" fontSize="10" fill="var(--texte-2)">
                        {c.masque ? "masqué" : "—"}
                      </text>
                    </g>
                  );
                const k = classe(c.valeur);
                return (
                  <a key={f} href={lien(s.code, f)} className="marque" aria-label={`${s.libelle}, ${f} : ${fmt(c.valeur)}${unite}, ${c.personnes} personnes. Ouvrir le détail.`}>
                    <title>{`${s.libelle} · ${f} : ${fmt(c.valeur)}${unite} (${c.personnes} pers.)`}</title>
                    <rect x={x + 1} y={y + 1} width={C - 2} height={R - 2} rx="4" fill={`var(--seq-${k})`} />
                    <text x={x + C / 2} y={y + R / 2 + 4} textAnchor="middle" fontSize="12" fontWeight="600" fill={`var(--seq-txt-${k})`}>
                      {fmt(c.valeur)}
                    </text>
                  </a>
                );
              })}
            </g>
          ))}
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-texte-2" aria-hidden="true">
        <span>{mesure === "moyenne" ? "Moyenne /10" : mesure === "experts" ? "Experts" : "Écart à l’attendu"} (valeur écrite dans chaque case) :</span>
        {[1, 2, 3, 4, 5, 6].map((k) => (
          <span key={k} className="inline-flex items-center gap-1">
            <span className="inline-block h-3 w-5 rounded" style={{ background: `var(--seq-${k})` }} />
            {mesure === "experts"
              ? `≤ ${Math.ceil((k * maxExperts) / 6)}`
              : mesure === "ecart"
                ? k === 1 ? "≤ -4" : k === 6 ? "≥ +1" : String(k - 5)
                : k === 1 ? "≤ 1,7" : k === 6 ? "> 8,3" : `≤ ${((k * 10) / 6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}`}
          </span>
        ))}
        <span className="inline-flex items-center gap-1">
          <EyeOff size={14} /> masqué sous {seuil} personnes
        </span>
      </div>
      <TableauAlternatif
        titre={titre}
        entetes={["Service", ...familles]}
        lignes={services.map((s) => [
          s.libelle,
          ...familles.map((f) => {
            const c = cellule(s.code, f);
            return !c ? "—" : c.masque ? `masqué (${c.personnes})` : c.valeur === null ? "—" : `${fmt(c.valeur)} (${c.personnes} pers.)`;
          }),
        ])}
      />
    </figure>
  );
}

/** Radar (diagramme de Kiviat) comparant jusqu'à 3 profils sur les familles de compétences (F3-33). */
export function Radar({ axes, series, axesTableau, libelleAxe = "Famille" }: { axes: string[]; series: { nom: string; valeurs: Map<string, number> }[]; axesTableau?: string[]; libelleAxe?: string }) {
  const S = 420;
  const c = S / 2;
  const r = 140;
  const angle = (i: number) => (Math.PI * 2 * i) / axes.length - Math.PI / 2;
  const point = (i: number, v: number) => [c + Math.cos(angle(i)) * (r * v) / 10, c + Math.sin(angle(i)) * (r * v) / 10];
  const titre = `Profil moyen par ${libelleAxe.toLowerCase()} : ${series.map((s) => s.nom).join(" / ")}`;
  const tableau = axesTableau ?? axes;
  const lignesTableau = tableau.map((a) => [a, ...series.map((s) => s.valeurs.get(a)?.toLocaleString("fr-FR") ?? "—")]);
  if (axes.length < 3)
    return (
      <div>
        <p className="text-sm text-texte-2">Le radar demande au moins 3 axes renseignés dans tous les profils : comparaison en tableau.</p>
        <TableauAlternatif titre={titre} entetes={[libelleAxe, ...series.map((s) => s.nom)]} lignes={lignesTableau} ouvert />
      </div>
    );
  return (
    <figure className="viz-formation">
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{titre}</span>
        <ExportImage cible="radar-competences" nom="radar-competences" />
      </figcaption>
      <ul className="mb-2 flex flex-wrap gap-3 text-sm" aria-label="Légende">
        {series.map((s, k) => (
          <li key={s.nom} className="inline-flex items-center gap-1.5">
            <svg width="22" height="10" aria-hidden="true">
              <line x1="0" y1="5" x2="22" y2="5" stroke={`var(--serie-${k + 1})`} strokeWidth="2" strokeDasharray={k === 1 ? "5 3" : k === 2 ? "2 2" : undefined} />
            </svg>
            {s.nom}
          </li>
        ))}
      </ul>
      <svg id="radar-competences" viewBox={`-110 0 ${S + 220} ${S}`} className="mx-auto w-full max-w-2xl" role="img" aria-label={`${titre}. Données détaillées dans le tableau ci-dessous.`}>
        {[2, 4, 6, 8, 10].map((n) => (
          <polygon key={n} points={axes.map((_, i) => point(i, n).join(",")).join(" ")} fill="none" stroke="var(--grille)" strokeWidth="1" />
        ))}
        {axes.map((a, i) => {
          const [x, y] = point(i, 10.9);
          return (
            <g key={a}>
              <line x1={c} y1={c} x2={point(i, 10)[0]} y2={point(i, 10)[1]} stroke="var(--grille)" />
              <text x={x} y={y} fontSize="10" fill="var(--texte-2)" textAnchor={Math.abs(x - c) < 10 ? "middle" : x > c ? "start" : "end"} dominantBaseline="middle">
                {a.length > 26 ? `${a.slice(0, 25)}…` : a}
              </text>
            </g>
          );
        })}
        {series.map((s, k) => (
          <g key={s.nom}>
            <polygon
              points={axes.map((a, i) => point(i, s.valeurs.get(a) ?? 0).join(",")).join(" ")}
              fill={`var(--serie-${k + 1})`}
              fillOpacity="0.12"
              stroke={`var(--serie-${k + 1})`}
              strokeWidth="2"
              strokeDasharray={k === 1 ? "6 3" : k === 2 ? "2 2" : undefined}
            />
            {axes.map((a, i) => {
              const v = s.valeurs.get(a);
              if (v === undefined) return null;
              const [x, y] = point(i, v);
              return (
                <circle key={a} cx={x} cy={y} r="4.5" fill={`var(--serie-${k + 1})`} stroke="var(--surface)" strokeWidth="2" className="marque">
                  <title>{`${s.nom} · ${a} : ${v.toLocaleString("fr-FR")}/10`}</title>
                </circle>
              );
            })}
          </g>
        ))}
      </svg>
      <TableauAlternatif titre={titre} entetes={[libelleAxe, ...series.map((s) => s.nom)]} lignes={lignesTableau} />
    </figure>
  );
}

export function LienFiltre({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="underline-offset-2 hover:underline">
      {children}
    </Link>
  );
}
