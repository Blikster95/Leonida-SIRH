import { Hourglass } from "lucide-react";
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
};

/**
 * 3 jauges en dégradé signature. CP et RTT : la barre entière est le solde acquis, la partie pleine
 * ce qui reste disponible, la partie hachurée ce qui est déjà demandé. Récupération : la partie pleine
 * est le solde acquis, la partie hachurée les heures supplémentaires déclarées en attente de validation.
 */
export function Jauges({ soldes: s }: { soldes: Soldes }) {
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
    {
      titre: "RTT",
      unite: "j",
      valeur: s.rtt - s.enAttente.rtt,
      attente: s.enAttente.rtt,
      total: s.rtt,
      legende: `disponibles sur ${formaterNombre(s.rtt)} j acquis`,
      detailAttente: "demandés",
    },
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
    <div className="grid gap-4 md:grid-cols-3">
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
    </CarteVerre>
  );
}
