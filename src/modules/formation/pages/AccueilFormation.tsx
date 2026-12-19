import type { Metadata } from "next";
import { BookOpen, ChartNoAxesCombined, Check, Hourglass, Network, type LucideIcon } from "lucide-react";
import { exigerUtilisateur } from "@/core/auth/session";

export const metadata: Metadata = { title: "Formation" };

type Lot = { titre: string; resume: string; icone: LucideIcon; points: string[]; etiquettes: { libelle: string; valeurs: string[] } };

const LOTS: Lot[] = [
  {
    titre: "Catalogue Formation & E-learning interne",
    resume: "Trouver une formation, ou partager son savoir-faire.",
    icone: BookOpen,
    points: [
      "Des formations sur des thèmes variés",
      "Des modules e-learning créés par des salariés « experts »",
      "Une validation de ces modules par le manager et les RH",
    ],
    etiquettes: { libelle: "Types de formation", valeurs: ["Certifiante", "Non certifiante", "Interne", "Externe"] },
  },
  {
    titre: "Besoins & Suivi",
    resume: "Du besoin exprimé à la formation terminée.",
    icone: ChartNoAxesCombined,
    points: ["La remontée des besoins par le manager", "Un suivi daté de chaque formation", "Le pilotage du budget, par équipe et global"],
    etiquettes: { libelle: "Étapes du suivi", valeurs: ["Planifié", "En cours", "Terminé"] },
  },
  {
    titre: "Référentiel de compétences & Cartographie",
    resume: "Voir les forces de l'entreprise et les écarts à combler.",
    icone: Network,
    points: ["Des compétences regroupées par famille", "Des filtres par niveau de maîtrise", "Une cartographie visuelle des forces et des écarts"],
    etiquettes: { libelle: "Exemples de familles", valeurs: ["IT", "RH", "Gestion de projet", "Communication"] },
  },
];

/** Page d'annonce du module Formation, en lecture pour tous les rôles : aucune action, aucune donnée métier. */
export default async function AccueilFormation() {
  await exigerUtilisateur();
  return (
    <div className="max-w-6xl">
      <header
        className="relative overflow-hidden rounded-2xl border border-bord bg-surface/70 p-6 backdrop-blur-md sm:p-8"
        style={{
          backgroundImage:
            "radial-gradient(40rem 12rem at 15% 130%, rgb(59 92 205 / 0.22), transparent 70%), radial-gradient(36rem 12rem at 60% 140%, rgb(218 78 198 / 0.18), transparent 70%), radial-gradient(30rem 10rem at 100% 120%, rgb(255 189 98 / 0.16), transparent 70%)",
        }}
      >
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: "var(--degrade)" }} />
        <p className="inline-flex items-center gap-2 rounded-full border border-bord bg-surface-2/70 px-3 py-1 text-xs font-medium text-alerte">
          <Hourglass size={14} className="shrink-0" aria-hidden="true" />
          Module en cours de développement — Bientôt disponible
        </p>
        <h1 className="mt-4 font-titre text-2xl font-semibold">Formation</h1>
        <p className="mt-1 max-w-2xl text-sm text-texte-2">
          Cet espace réunira le catalogue de formations, le suivi des besoins et les compétences de l&apos;entreprise. Voici les trois lots prévus.
        </p>
      </header>

      <h2 className="mt-8 mb-3 font-titre text-xl font-semibold">Feuille de route</h2>
      <ol className="grid gap-4 lg:grid-cols-3">
        {LOTS.map(({ titre, resume, icone: Icone, points, etiquettes }, i) => (
          <li key={titre} className="relative flex flex-col overflow-hidden rounded-2xl border border-bord bg-surface/70 p-5 backdrop-blur-md">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5" style={{ background: "var(--degrade)" }} />
            <div className="flex items-center justify-between gap-3">
              <span className="degrade-action grid size-11 place-items-center rounded-xl text-white">
                <Icone size={22} aria-hidden="true" />
              </span>
              <span className="rounded-full border border-bord bg-surface-2/70 px-3 py-1 text-xs font-medium text-texte-2">Lot {i + 1}</span>
            </div>
            <h3 className="mt-4 font-titre text-base font-semibold">{titre}</h3>
            <p className="mt-1 text-sm text-texte-2">{resume}</p>
            <ul className="mt-4 mb-5 flex flex-col gap-2 text-sm">
              {points.map((p) => (
                <li key={p} className="flex gap-2">
                  <Check size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                  {p}
                </li>
              ))}
            </ul>
            <div className="mt-auto border-t border-bord pt-4">
              <p className="text-xs text-texte-2">{etiquettes.libelle}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {etiquettes.valeurs.map((v) => (
                  <li key={v} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs">
                    {v}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
