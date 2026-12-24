import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { lireEvolution } from "../donnees/lecture";
import { evalueLeTravail, EVOLUTION_MAX, formaterPoids, NOTES, tendance, type EntretienSigne, type TypeCampagne } from "../donnees/types";
import { BadgeObjectif, CARTE } from "./commun";

const CELLULE = "px-3 py-2.5 text-center tabular-nums";

/**
 * « Évolution & historique » : entretiens signés du collaborateur jusqu'au dossier affiché (droits relus par `lireEvolution`).
 * Parcours professionnel : compétences des seuls entretiens de parcours, sans évaluation globale ni objectifs.
 */
export async function Evolution({ dossier, type, mappingSur10 }: { dossier: number; type: TypeCampagne; mappingSur10: boolean }) {
  const e = await lireEvolution(dossier);
  if (!e) return null;
  const { entretiens, competences, precedent } = e;
  const evalue = evalueLeTravail(type);
  return (
    <section aria-labelledby="evolution-titre" className={`${CARTE} space-y-5 p-5`}>
      <div>
        <h2 id="evolution-titre" className="font-titre text-xl font-semibold">Évolution & historique</h2>
        <p className="text-sm text-texte-2">
          {entretiens.length === 0
            ? `Aucun entretien ${evalue ? "" : "de parcours professionnel "}signé pour l'instant : la comparaison commencera avec le premier.`
            : !evalue && competences.length === 0
              ? "Aucune compétence notée dans les entretiens de parcours professionnel signés."
              : `Entretiens ${evalue ? "" : "de parcours professionnel "}signés jusqu'à cette campagne, ${EVOLUTION_MAX} au plus`}
        </p>
      </div>

      {evalue && entretiens.length > 1 && <Courbe entretiens={entretiens} />}

      {entretiens.length > 0 && (evalue || competences.length > 0) && (
        <div className="overflow-x-auto rounded-xl border border-bord">
          <table className="w-full min-w-max text-sm">
            <caption className="sr-only">Notes sur 5 par entretien signé, et tendance entre les deux dernières notes</caption>
            <thead className="bg-surface-2/40 text-xs text-texte-2">
              <tr>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">Note sur 5</th>
                {entretiens.map((x) => (
                  <th key={x.id} scope="col" className="max-w-40 px-3 py-2.5 font-medium" aria-current={x.id === dossier ? "true" : undefined}>
                    <span className="block text-sm font-semibold text-texte">{x.annee}</span>
                    <span className="block font-normal break-words">{x.id === dossier ? "Cet entretien" : x.campagne}</span>
                  </th>
                ))}
                <th scope="col" className="px-3 py-2.5 font-medium">Tendance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-bord">
              {evalue && <Ligne libelle="Évaluation globale" notes={entretiens.map((x) => x.noteGlobale)} mappingSur10={mappingSur10} forte />}
              {competences.map((c) => (
                <Ligne key={c.id} libelle={c.libelle} famille={c.famille} notes={c.notes} mappingSur10={mappingSur10} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {precedent && (
        <div>
          <h3 className="font-titre text-base font-semibold">Objectifs du précédent entretien signé</h3>
          <p className="mb-2 text-sm text-texte-2">{precedent.campagne}</p>
          {precedent.objectifs.length === 0 ? (
            <p className="text-sm text-texte-2">Aucun objectif n&apos;y a été enregistré.</p>
          ) : (
            <ul className="divide-y divide-bord rounded-xl border border-bord">
              {precedent.objectifs.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5 text-sm">
                  <span className="min-w-40 grow basis-0 break-words">{o.intitule}</span>
                  {o.poids !== null && <span className="text-texte-2 tabular-nums">{formaterPoids(o.poids)}</span>}
                  <BadgeObjectif statut={o.statut} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function Ligne({
  libelle,
  famille,
  notes,
  mappingSur10,
  forte = false,
}: {
  libelle: string;
  famille?: string;
  notes: (number | null)[];
  mappingSur10: boolean;
  forte?: boolean;
}) {
  return (
    <tr className={forte ? "bg-surface-2/30 font-semibold" : ""}>
      <th scope="row" className={`px-3 py-2.5 text-left ${forte ? "font-semibold" : "font-medium"}`}>
        {libelle}
        {famille && <span className="block text-xs font-normal text-texte-2">{famille}</span>}
      </th>
      {notes.map((n, i) => (
        <td key={i} className={CELLULE}>
          {n === null ? (
            <span className="font-normal text-texte-2">
              <span aria-hidden="true">–</span>
              <span className="sr-only">Non évalué</span>
            </span>
          ) : (
            <>
              {n}
              {mappingSur10 && <span className="block text-xs font-normal text-texte-2">{n * 2}/10</span>}
            </>
          )}
        </td>
      ))}
      <td className={CELLULE}>
        <Tendance ecart={tendance(notes)} />
      </td>
    </tr>
  );
}

/** ↗ en hausse, → stable, ↘ en baisse, avec l'écart entre les deux dernières notes. */
function Tendance({ ecart }: { ecart: number | null }) {
  if (ecart === null)
    return (
      <span className="inline-flex items-center text-texte-2">
        <Minus size={14} aria-hidden="true" />
        <span className="sr-only">Pas encore de comparaison</span>
      </span>
    );
  const classe = "inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap";
  if (ecart === 0) return <span className={`${classe} text-texte-2`}><span aria-hidden="true">→</span> Stable</span>;
  const Icone = ecart > 0 ? TrendingUp : TrendingDown;
  return (
    <span className={classe}>
      <Icone size={16} aria-hidden="true" className={ecart > 0 ? "text-[#2ec48f]" : "text-erreur"} />
      <span aria-hidden="true">{ecart > 0 ? "↗ +" : "↘ −"}{Math.abs(ecart)}</span>
      <span className="sr-only">{ecart > 0 ? "En hausse de" : "En baisse de"} {Math.abs(ecart)}</span>
    </span>
  );
}

/** Bleu de la charte, contrasté sur les deux thèmes. */
const TRAIT = "#5f7ff0";
const PAS = 130;
const HAUT = 16;
const ECART = 32;

/** Courbe de l'évaluation globale. Les valeurs sont toutes dans le tableau qui suit : seul le dernier point est étiqueté. */
function Courbe({ entretiens }: { entretiens: EntretienSigne[] }) {
  const points = entretiens.flatMap((e, i) =>
    e.noteGlobale === null ? [] : [{ ...e, note: e.noteGlobale, x: 70 + i * PAS, y: HAUT + (5 - e.noteGlobale) * ECART }],
  );
  if (points.length < 2) return null;
  const largeur = 70 + (entretiens.length - 1) * PAS + 70;
  const bas = HAUT + 4 * ECART;
  const dernier = points[points.length - 1];
  return (
    <figure>
      <figcaption className="mb-2 text-sm font-medium">Évaluation globale, sur 5</figcaption>
      <div className="overflow-x-auto">
        <svg
          width={largeur}
          height={bas + 34}
          role="img"
          aria-label={`Évaluation globale : ${points.map((p) => `${p.annee}, ${p.note} sur 5`).join(" ; ")}`}
        >
          {NOTES.map((n) => {
            const y = HAUT + (5 - n) * ECART;
            return (
              <g key={n}>
                <line x1={30} x2={largeur} y1={y} y2={y} stroke="var(--bord)" strokeWidth={1} />
                <text x={12} y={y + 4} fontSize={12} fill="var(--texte-2)" className="tabular-nums">{n}</text>
              </g>
            );
          })}
          <polyline
            points={points.map((p) => `${p.x},${p.y}`).join(" ")}
            fill="none"
            stroke={TRAIT}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {entretiens.map((e, i) => (
            <text key={e.id} x={70 + i * PAS} y={bas + 26} fontSize={12} textAnchor="middle" fill="var(--texte-2)">{e.annee}</text>
          ))}
          {points.map((p) => (
            <g key={p.id}>
              <title>{`${p.campagne} : ${p.note} / 5`}</title>
              <circle cx={p.x} cy={p.y} r={16} fill="transparent" />
              <circle cx={p.x} cy={p.y} r={5} fill={TRAIT} stroke="var(--surface)" strokeWidth={2} />
            </g>
          ))}
          <text x={dernier.x + 12} y={dernier.y + (dernier.note === 5 ? 18 : -8)} fontSize={14} fontWeight={600} fill="var(--texte)">
            {dernier.note} / 5
          </text>
        </svg>
      </div>
    </figure>
  );
}
