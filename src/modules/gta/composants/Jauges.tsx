import { CalendarClock, Hourglass } from "lucide-react";
import { formaterDate } from "../donnees/calendrier";
import type { EtatRepos } from "../donnees/repos";
import { formaterNombre, type Soldes } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";

type Jauge = {
  titre: string;
  unite: "j" | "h";
  /** Partie pleine (dégradé). */
  valeur: number;
  /** Partie hachurée ambre, à la suite de la partie pleine. */
  attente: number;
  /** 100 % de la barre. */
  total: number;
  legende: string;
  detailAttente: string;
  /** Détail par tranche (RTT / JDR) : libellé, volume, validité. */
  details?: { libelle: string; valeur: number; note?: string }[];
};

const somme = (xs: { solde: number }[]) => Math.round(xs.reduce((t, x) => t + x.solde, 0) * 100) / 100;
const jusquau = (iso: string) => `jusqu’au ${formaterDate(iso, { day: "2-digit", month: "2-digit", year: "numeric" })}`;

/**
 * Carte RTT / JDR selon le cycle de travail : RTT (cycle horaire à RTT) avec « Acquis (N-1) » et « En cours (N) »,
 * Jours de repos (forfait jours) par année civile. Null en temps plein 35h sans reliquat : la carte est masquée.
 */
function jaugeRepos(s: Soldes, r: EtatRepos): Jauge | null {
  if (!r.droits) return null;
  const rtt = r.tranches.filter((t) => t.compteur === "RTT");
  const jdr = r.tranches.filter((t) => t.compteur === "JDR");
  const avecRtt = r.cycle === "RTT" || rtt.length > 0;
  const avecJdr = r.cycle === "JDR" || jdr.length > 0;
  const details: NonNullable<Jauge["details"]> = [];
  if (avecRtt) {
    const acquis = rtt.filter((t) => !t.enCours);
    const premiere = acquis.find((t) => t.solde > 0) ?? acquis[0];
    details.push({ libelle: "RTT Acquis (N-1)", valeur: somme(acquis), note: premiere ? jusquau(premiere.expireLe) : undefined });
    const enCours = rtt.filter((t) => t.enCours);
    details.push({ libelle: "RTT En cours (N)", valeur: somme(enCours), note: enCours[0] ? jusquau(enCours[0].expireLe) : undefined });
  }
  for (const t of jdr) details.push({ libelle: `JDR ${t.periodeDebut.slice(0, 4)}`, valeur: t.solde, note: jusquau(t.expireLe) });
  if (avecJdr && jdr.length === 0) details.push({ libelle: "JDR", valeur: 0 });
  return {
    titre: avecRtt && avecJdr ? "RTT / Jours de repos" : avecJdr ? "Jours de repos (JDR)" : "RTT",
    unite: "j",
    valeur: s.rtt - s.enAttente.rtt,
    attente: s.enAttente.rtt,
    total: s.rtt,
    legende: `disponibles sur ${formaterNombre(s.rtt)} j acquis`,
    detailAttente: "demandés",
    details,
  };
}

/**
 * Jauges en dégradé signature : CP, RTT / JDR (masquée en temps plein 35h) et récupération. CP et RTT / JDR :
 * la barre entière est le solde acquis, la partie pleine ce qui reste disponible, la partie hachurée ce qui est
 * déjà demandé. Récupération : la partie pleine est le solde acquis, la partie hachurée les heures supplémentaires
 * déclarées en attente de validation.
 */
export function Jauges({ soldes: s, repos }: { soldes: Soldes; repos: EtatRepos }) {
  const rttJdr = jaugeRepos(s, repos);
  const jauges: Jauge[] = [
    {
      titre: "Congés payés",
      unite: "j",
      valeur: s.cp - s.enAttente.cp,
      attente: s.enAttente.cp,
      total: s.cp,
      legende: `disponibles sur ${formaterNombre(s.cp)} j acquis`,
      detailAttente: "demandés",
    },
    ...(rttJdr ? [rttJdr] : []),
    {
      titre: "Récupération",
      unite: "h",
      valeur: s.recupHeures,
      attente: s.enAttente.heuresSup,
      total: s.recupHeures + s.enAttente.heuresSup,
      legende: "acquises",
      detailAttente: "d'heures sup à valider",
    },
  ];

  return (
    <div className={`grid gap-4 ${jauges.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
      {jauges.map((j) => (
        <CarteJauge key={j.titre} j={j} />
      ))}
    </div>
  );
}

const pourcent = (x: number, total: number) => (total > 0 ? Math.min(100, Math.max(0, (x / total) * 100)) : 0);

function CarteJauge({ j }: { j: Jauge }) {
  const plein = pourcent(j.valeur, j.total);
  const attente = Math.min(100 - plein, pourcent(j.attente, j.total));
  const texte = `${j.titre} : ${formaterNombre(j.valeur)} ${j.unite} ${j.legende}, ${formaterNombre(j.attente)} ${j.unite} en attente`;
  return (
    <CarteVerre as="article" className="p-5">
      <h3 className="text-sm font-medium text-texte-2">{j.titre}</h3>
      <p className="mt-1 flex items-baseline gap-1.5">
        <span className="font-titre text-2xl font-semibold">{formaterNombre(j.valeur)}</span>
        <span className="text-sm text-texte-2">
          {j.unite} {j.legende}
        </span>
      </p>
      <div role="img" aria-label={texte} className="mt-4 flex h-3 overflow-hidden rounded-full bg-surface-2">
        {/* Le dégradé garde toute sa largeur : une jauge partielle montre le début du spectre. */}
        <span
          className="h-full rounded-l-full"
          style={{ width: `${plein}%`, backgroundImage: "var(--degrade)", backgroundSize: plein > 0 ? `${10000 / plein}% 100%` : undefined }}
        />
        <span
          className="h-full"
          style={{
            width: `${attente}%`,
            backgroundImage: "repeating-linear-gradient(135deg, #ffbd62 0 4px, rgb(255 189 98 / 0.35) 4px 8px)",
          }}
        />
      </div>
      <p className="mt-3 text-xs text-texte-2">
        <Hourglass size={14} aria-hidden="true" className="mr-1.5 inline align-[-3px] text-alerte" />
        En attente :{" "}
        <span className="font-medium text-texte">
          {formaterNombre(j.attente)} {j.unite}
        </span>{" "}
        {j.detailAttente}
      </p>
      {j.details && j.details.length > 0 && (
        <dl className="mt-3 space-y-1 border-t border-bord pt-3 text-xs text-texte-2">
          {j.details.map((d) => (
            <div key={d.libelle} className="flex flex-wrap items-baseline justify-between gap-x-3">
              <dt className="flex items-center gap-1.5">
                <CalendarClock size={13} aria-hidden="true" className="text-accent" />
                {d.libelle}
              </dt>
              <dd>
                <span className="font-medium text-texte">{formaterNombre(d.valeur)} j</span>
                {d.note && <span className="ml-1.5">· {d.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </CarteVerre>
  );
}
