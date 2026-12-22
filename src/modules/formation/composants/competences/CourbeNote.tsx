import type { PointHistorique } from "../../donnees/typesSuivi";

/**
 * Courbe d'évolution d'une note (F3-17) : un point par note officielle, dans l'ordre chronologique, avec une
 * alternative textuelle (liste des valeurs) pour les technologies d'assistance. Utilisable côté serveur et navigateur.
 */
export function CourbeNote({ points, titre }: { points: PointHistorique[]; titre: string }) {
  const serie = points
    .filter((p) => p.nouvelle !== null)
    .map((p) => ({ t: new Date(p.date).getTime(), v: p.nouvelle as number, date: new Date(p.date).toLocaleDateString("fr-FR") }))
    .sort((a, b) => a.t - b.t);
  if (!serie.length) return null;
  const L = 320;
  const H = 120;
  const M = { g: 26, d: 10, h: 10, b: 22 };
  const t0 = serie[0].t;
  const t1 = serie[serie.length - 1].t;
  const x = (t: number) => (t1 === t0 ? M.g + (L - M.g - M.d) / 2 : M.g + ((t - t0) / (t1 - t0)) * (L - M.g - M.d));
  const y = (v: number) => M.h + (1 - (v - 1) / 9) * (H - M.h - M.b);
  const resume = serie.map((p) => `${p.date} : ${p.v}/10`).join(", ");
  return (
    <figure className="viz-formation mb-3">
      <svg viewBox={`0 0 ${L} ${H}`} className="w-full" role="img" aria-label={`${titre}. ${resume}.`}>
        {[1, 4, 7, 10].map((v) => (
          <g key={v}>
            <line x1={M.g} x2={L - M.d} y1={y(v)} y2={y(v)} stroke="var(--grille)" strokeWidth="1" />
            <text x={M.g - 6} y={y(v) + 3} textAnchor="end" fontSize="9" fill="var(--texte-2)">
              {v}
            </text>
          </g>
        ))}
        <polyline points={serie.map((p) => `${x(p.t)},${y(p.v)}`).join(" ")} fill="none" stroke="var(--serie-1)" strokeWidth="2" />
        {serie.map((p, i) => (
          <circle key={i} cx={x(p.t)} cy={y(p.v)} r="4" fill="var(--serie-1)" stroke="var(--surface)" strokeWidth="1.5">
            <title>{`${p.date} : ${p.v}/10`}</title>
          </circle>
        ))}
        <text x={M.g} y={H - 6} fontSize="9" fill="var(--texte-2)">
          {serie[0].date}
        </text>
        {serie.length > 1 && (
          <text x={L - M.d} y={H - 6} textAnchor="end" fontSize="9" fill="var(--texte-2)">
            {serie[serie.length - 1].date}
          </text>
        )}
      </svg>
      <figcaption className="text-xs text-texte-2">{titre}</figcaption>
    </figure>
  );
}
