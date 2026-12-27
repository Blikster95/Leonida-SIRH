import "./graphiques.css";
import { CONTRATS, type Courbe, type Pyramide, type Repartition } from "../donnees/calculs";
import { formaterDate } from "../donnees/filtres";

/*
 * Graphiques du tableau de bord (SVG rendus côté serveur) : un titre, une infobulle par marque au survol, et le tableau de la
 * page comme alternative textuelle. L'export PDF les convertit en image (`imageGraphique.ts`) : garder le
 * balisage `figure`, `figcaption` et `data-legende`, et des couleurs en attributs SVG, non en classes.
 */

const decimal = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const couper = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1)}…` : t);

/** Un type de contrat garde sa couleur quels que soient les filtres ; gris pour ce qui n'est pas une catégorie à part entière. */
const NEUTRE = "var(--bord-champ)";
const couleur = (nom: string, rang: number) => {
  if (nom.startsWith("Autres")) return NEUTRE;
  const fixe = CONTRATS.indexOf(nom);
  return `var(--serie-${(fixe >= 0 ? fixe : rang) + 1})`;
};

function Cadre({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <figure className="viz-rh min-w-0">
      <figcaption className="mb-3 font-medium">{titre}</figcaption>
      {children}
    </figure>
  );
}

/** Rectangle à bout arrondi côté valeur, droit sur la ligne de base. `sens` -1 : vers la gauche. */
function barre(x: number, y: number, l: number, h: number, sens: 1 | -1 = 1) {
  const r = Math.min(4, l);
  return `M${x},${y} h${sens * (l - r)} q${sens * r},0 ${sens * r},${r} v${h - 2 * r} q0,${r} ${-sens * r},${r} h${-sens * (l - r)} z`;
}

/** Barres horizontales : une ligne par catégorie, valeur en bout de barre. */
export function Barres({ r }: { r: Repartition }) {
  const max = Math.max(1, ...r.donnees.map((d) => d.valeur));
  const [L, G, H] = [720, 200, 30];
  const zone = L - G - 80;
  return (
    <Cadre titre={r.titre}>
      <svg viewBox={`0 0 ${L} ${r.donnees.length * H}`} className="w-full" role="img" aria-label={`${r.titre} : ${r.donnees.map((d) => `${d.cle} ${decimal(d.valeur)}${r.unite}`).join(", ")}`}>
        <line x1={G} y1={0} x2={G} y2={r.donnees.length * H} stroke="var(--bord)" />
        {r.donnees.map((d, i) => {
          const l = (d.valeur / max) * zone;
          const y = i * H;
          return (
            <g key={d.cle} className="marque">
              <title>{`${d.cle} : ${decimal(d.valeur)}${r.unite}`}</title>
              <rect x={0} y={y} width={L} height={H} fill="transparent" />
              <text x={G - 10} y={y + H / 2 + 4} textAnchor="end" fontSize="13" fill="var(--texte-2)">{couper(d.cle, 27)}</text>
              {l > 0 && <path d={barre(G, y + 6, l, H - 12)} fill="var(--serie-1)" />}
              <text x={G + l + 8} y={y + H / 2 + 4} fontSize="13" fill="var(--texte)">{`${decimal(d.valeur)}${r.unite}`}</text>
            </g>
          );
        })}
      </svg>
    </Cadre>
  );
}

const PARTS_MAX = 5;

/** Donut : 5 parts nommées au plus, le reste réuni dans « Autres ». Valeurs et parts écrites dans la légende. */
export function Donut({ r }: { r: Repartition }) {
  const reelles = r.donnees.filter((d) => d.valeur > 0);
  const nommees = reelles.length > PARTS_MAX + 1 ? reelles.slice(0, PARTS_MAX) : reelles;
  const reste = reelles.slice(nommees.length);
  const parts = reste.length ? [...nommees, { cle: `Autres (${reste.length})`, valeur: reste.reduce((s, d) => s + d.valeur, 0) }] : nommees;
  const total = parts.reduce((s, d) => s + d.valeur, 0);
  const [R, epaisseur] = [80, 30];
  const tour = 2 * Math.PI * R;
  const debuts = parts.map((_, i) => parts.slice(0, i).reduce((s, d) => s + d.valeur, 0) / total);
  const part = (v: number) => `${decimal((v / total) * 100)} %`;
  // Un contrat garde sa couleur ; sinon, au-delà de 5 parts, la dernière est neutre.
  const teinte = (nom: string, i: number) => (i >= PARTS_MAX && !CONTRATS.includes(nom) ? NEUTRE : couleur(nom, i));
  return (
    <Cadre titre={r.titre}>
      <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
        <svg viewBox="0 0 200 200" className="w-56 shrink-0" role="img" aria-label={`${r.titre} : ${parts.map((d) => `${d.cle} ${decimal(d.valeur)} (${part(d.valeur)})`).join(", ")}`}>
          {parts.map((d, i) => {
            // 2 unités d'écart entre les parts, prises sur la part elle-même ; une seule part : anneau complet.
            const longueur = Math.max(1, (d.valeur / total) * tour - (parts.length > 1 ? 2 : 0));
            return (
              <circle
                key={d.cle}
                className="marque"
                cx="100"
                cy="100"
                r={R}
                fill="none"
                stroke={teinte(d.cle, i)}
                strokeWidth={epaisseur}
                strokeDasharray={`${longueur} ${tour - longueur}`}
                transform={`rotate(${debuts[i] * 360 - 90} 100 100)`}
              >
                <title>{`${d.cle} : ${decimal(d.valeur)} (${part(d.valeur)})`}</title>
              </circle>
            );
          })}
          <text x="100" y="102" textAnchor="middle" fontSize="30" fontWeight="600" fill="var(--texte)">{decimal(total)}</text>
          <text x="100" y="120" textAnchor="middle" fontSize="12" fill="var(--texte-2)">{`${r.compte ?? "salarié"}${total > 1 ? "s" : ""}`}</text>
        </svg>
        <ul data-legende="colonne" className="min-w-56 flex-1 space-y-2 text-sm">
          {parts.map((d, i) => (
            <li key={d.cle} className="flex items-center gap-2">
              <span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ background: teinte(d.cle, i) }} />
              <span className="min-w-0 flex-1">{d.cle}</span>
              <span className="tabular-nums">{decimal(d.valeur)}</span>
              <span className="w-16 text-right text-texte-2 tabular-nums">{part(d.valeur)}</span>
            </li>
          ))}
        </ul>
      </div>
    </Cadre>
  );
}

/** Pyramide : une ligne par tranche d'âge (la plus élevée en haut), deux groupes de part et d'autre de l'axe. */
export function GraphiquePyramide({ p }: { p: Pyramide }) {
  const lignes = [...p.lignes].reverse();
  const max = Math.max(1, ...lignes.flatMap((l) => [l.gauche, l.droite]));
  const [L, H, C, T] = [720, 30, 130, 26];
  const zone = (L - C) / 2 - 36;
  const [xg, xd] = [(L - C) / 2, (L + C) / 2];
  return (
    <Cadre titre={p.titre}>
      <svg viewBox={`0 0 ${L} ${T + lignes.length * H}`} className="w-full" role="img" aria-label={`${p.titre} : ${p.lignes.map((l) => `${l.cle}, ${l.gauche} ${p.gauche.toLowerCase()} et ${l.droite} ${p.droite.toLowerCase()}`).join(" ; ")}`}>
        <g fontSize="13" fontWeight="600" fill="var(--texte)">
          <rect x={xg - 12} y={3} width={12} height={12} rx="2" fill="var(--serie-1)" />
          <text x={xg - 18} y={14} textAnchor="end">{p.gauche}</text>
          <rect x={xd} y={3} width={12} height={12} rx="2" fill="var(--serie-2)" />
          <text x={xd + 18} y={14}>{p.droite}</text>
        </g>
        {lignes.map((l, i) => {
          const y = T + i * H;
          const [lg, ld] = [(l.gauche / max) * zone, (l.droite / max) * zone];
          return (
            <g key={l.cle} className="marque">
              <title>{`${l.cle} : ${l.gauche} ${p.gauche.toLowerCase()}, ${l.droite} ${p.droite.toLowerCase()}`}</title>
              <rect x={0} y={y} width={L} height={H} fill="transparent" />
              {lg > 0 && <path d={barre(xg, y + 4, lg, H - 8, -1)} fill="var(--serie-1)" />}
              {ld > 0 && <path d={barre(xd, y + 4, ld, H - 8)} fill="var(--serie-2)" />}
              <text x={L / 2} y={y + H / 2 + 4} textAnchor="middle" fontSize="12" fill="var(--texte-2)">{l.cle}</text>
              <text x={xg - lg - 6} y={y + H / 2 + 4} textAnchor="end" fontSize="13" fill="var(--texte)">{l.gauche}</text>
              <text x={xd + ld + 6} y={y + H / 2 + 4} fontSize="13" fill="var(--texte)">{l.droite}</text>
            </g>
          );
        })}
      </svg>
    </Cadre>
  );
}

/** Pas « rond » (1, 2, 5 × 10ⁿ, au moins `mini`) pour 5 graduations au plus. */
function pasAxe(max: number, mini: number): number {
  const brut = Math.max(max / 5, mini);
  const puissance = 10 ** Math.floor(Math.log10(brut));
  return [1, 2, 5, 10].map((m) => m * puissance).find((p) => p >= brut - 1e-9)!;
}

/** Courbe : aires empilées (effectifs par contrat) ou une seule ligne. Détail de chaque date au survol ou au clavier. */
export function GraphiqueCourbe({ c }: { c: Courbe }) {
  const [L, H, G, B, T, D] = [720, 300, 48, 30, 12, 20];
  const n = c.dates.length;
  const instants = c.dates.map((d) => Date.parse(`${d}T00:00:00Z`));
  const x = (i: number) => G + ((instants[i] - instants[0]) / (instants[n - 1] - instants[0])) * (L - G - D);
  // Bas et haut de chaque série : cumulés si les aires sont empilées.
  const cumul = (k: number, i: number) => c.series.slice(0, k).reduce((s, serie) => s + (serie.valeurs[i] ?? 0), 0);
  const haut = (k: number, i: number) => (c.empile ? cumul(k + 1, i) : (c.series[k].valeurs[i] ?? 0));
  const bas = (k: number, i: number) => (c.empile ? cumul(k, i) : 0);
  const max = Math.max(0, ...c.series.flatMap((_, k) => c.dates.map((_, i) => haut(k, i))));
  const pas = pasAxe(max, c.empile ? 1 : 0.1);
  const crans = Array.from({ length: Math.max(1, Math.ceil(max / pas - 1e-9)) + 1 }, (_, i) => i * pas);
  const sommet = crans[crans.length - 1];
  const y = (v: number) => T + (1 - v / sommet) * (H - T - B);
  const etiquettes = c.dates.map((_, i) => i).filter((i) => (n - 1 - i) % Math.ceil(n / 6) === 0);
  const mois = (d: string) => `${d.slice(5, 7)}/${d.slice(0, 4)}`;
  /** Tronçons continus : une date sans valeur (aucun salarié) coupe la ligne. */
  const troncons = (k: number) =>
    c.dates.reduce<number[][]>((t, _, i) => {
      if (c.series[k].valeurs[i] === null) return [...t, []];
      return [...t.slice(0, -1), [...t[t.length - 1], i]];
    }, [[]]).filter((t) => t.length);
  const detail = (i: number) => {
    const v = c.series.map((s) => `${s.nom} : ${s.valeurs[i] === null ? "—" : `${decimal(s.valeurs[i]!)}${c.unite}`}`);
    return [formaterDate(c.dates[i]), ...v, ...(c.empile && c.series.length > 1 ? [`Total : ${cumul(c.series.length, i)}`] : [])].join("\n");
  };
  return (
    <Cadre titre={c.titre}>
      {c.series.length > 1 && (
        <ul data-legende="ligne" className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texte-2">
          {c.series.map((s, k) => (
            <li key={s.nom} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: couleur(s.nom, k) }} />
              {s.nom}
            </li>
          ))}
        </ul>
      )}
      <svg viewBox={`0 0 ${L} ${H}`} className="w-full" role="group" aria-label={`${c.titre}. Données détaillées dans le tableau.`}>
        {crans.map((v) => (
          <g key={v}>
            <line x1={G} x2={L - D} y1={y(v)} y2={y(v)} stroke="var(--bord)" />
            <text x={G - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--texte-2)">{`${decimal(v)}${c.unite.trim() === "%" ? " %" : ""}`}</text>
          </g>
        ))}
        {etiquettes.map((i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor={i === n - 1 ? "end" : "middle"} fontSize="12" fill="var(--texte-2)">{mois(c.dates[i])}</text>
        ))}
        {c.series.map((s, k) => (
          <g key={s.nom}>
            {troncons(k).map((t) => {
              const ligne = t.map((i) => `${x(i)},${y(haut(k, i))}`);
              return (
                <g key={t[0]}>
                  <polygon points={[...ligne, ...[...t].reverse().map((i) => `${x(i)},${y(bas(k, i))}`)].join(" ")} fill={couleur(s.nom, k)} fillOpacity={c.empile ? 0.35 : 0.12} />
                  <polyline points={ligne.join(" ")} fill="none" stroke={couleur(s.nom, k)} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                </g>
              );
            })}
          </g>
        ))}
        {c.dates.map((d, i) => {
          const debut = i === 0 ? x(0) : (x(i - 1) + x(i)) / 2;
          const fin = i === n - 1 ? x(i) + D : (x(i) + x(i + 1)) / 2;
          return (
            <g key={d} className="point" tabIndex={0} role="img" aria-label={detail(i).replaceAll("\n", ", ")}>
              <title>{detail(i)}</title>
              <rect x={debut} y={T} width={Math.max(0, fin - debut)} height={H - T - B} fill="transparent" />
              <line className="repere" x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="var(--texte-2)" />
              {c.series.map((s, k) => s.valeurs[i] !== null && <circle key={s.nom} className="repere" cx={x(i)} cy={y(haut(k, i))} r="4.5" fill={couleur(s.nom, k)} stroke="var(--surface)" strokeWidth="2" />)}
            </g>
          );
        })}
      </svg>
    </Cadre>
  );
}
