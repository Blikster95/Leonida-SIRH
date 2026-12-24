"use client";

import { useId, useState } from "react";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import {
  BedDouble,
  Bell,
  BookOpen,
  ChevronDown,
  ClipboardList,
  Clock,
  ExternalLink,
  Factory,
  FileWarning,
  MessagesSquare,
  Search,
  UserCog,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  RUBRIQUES,
  correspond,
  textePoint,
  texteLigne,
  texteRubrique,
  type CleRubrique,
  type LigneAbsence,
  type Rubrique,
} from "../donnees/infosUtiles";
import { justificatifPour, type Justificatif } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";
import { BandeauLoiCcn } from "./ReperesIdcc";

const ICONES: Record<CleRubrique, LucideIcon> = {
  duree: Clock,
  repos: BedDouble,
  regimes: UserCog,
  compteurs: Wallet,
  absences: ClipboardList,
  arret: FileWarning,
  alertes: Bell,
  echanges: MessagesSquare,
  convention: Factory,
};

/** Badge du justificatif, aux couleurs normalisées des statuts (rouge, orange, gris). */
const JUSTIFICATIFS: Record<Justificatif, { libelle: string; couleur: string }> = {
  OBLIGATOIRE: { libelle: "Obligatoire", couleur: "#ff4d6d" },
  FACULTATIF: { libelle: "Facultatif", couleur: "#ffbd62" },
  AUCUN: { libelle: "Non requis", couleur: "#a3abcd" },
};

function BadgeJustificatif({ ligne }: { ligne: LigneAbsence }) {
  const { libelle, couleur } = JUSTIFICATIFS[justificatifPour(ligne.types[0])];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-texte"
      style={{ borderColor: `${couleur}80`, backgroundColor: `${couleur}26` }}
    >
      <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: couleur }} />
      {libelle}
    </span>
  );
}

/** Contenu d'une rubrique ; sous une recherche, seuls les éléments qui correspondent restent (sauf si le titre correspond). */
function Contenu({ rubrique, recherche }: { rubrique: Rubrique; recherche: string }) {
  const tout = !recherche || correspond(`${rubrique.titre} ${rubrique.resume} ${rubrique.motsCles ?? ""}`, recherche);
  const points = tout ? rubrique.points : rubrique.points.filter((p) => correspond(textePoint(p), recherche));
  const lignes = (rubrique.tableau ?? []).filter((l) => tout || correspond(texteLigne(l), recherche));
  const etapes = rubrique.etapes && (tout || rubrique.etapes.some((e) => correspond(e, recherche))) ? rubrique.etapes : [];

  return (
    <div className="space-y-4 border-t border-bord px-5 py-5">
      {points.length > 0 && (
        <dl className="grid gap-3 sm:grid-cols-2">
          {points.map((p) => (
            <div key={p.libelle} className="rounded-xl border border-bord bg-surface-2/50 p-4">
              <dt className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{p.libelle}</span>
                {p.valeur && (
                  <span className="rounded-full border border-accent/50 bg-accent/10 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-accent">
                    {p.valeur}
                  </span>
                )}
              </dt>
              <dd className="mt-1.5 text-sm text-texte-2">
                {p.detail}
                {p.lienLegifrance && (
                  <a
                    href={p.lienLegifrance.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 flex w-fit items-center gap-1 text-xs text-accent hover:underline"
                  >
                    {p.lienLegifrance.label} · Légifrance
                    <ExternalLink size={12} aria-hidden="true" />
                    <span className="sr-only">(nouvel onglet)</span>
                  </a>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {etapes.length > 0 && (
        <ol className="space-y-2.5">
          {etapes.map((e, i) => (
            <li key={e} className="flex items-start gap-3 text-sm">
              <span
                aria-hidden="true"
                className="degrade-action grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-white"
              >
                {i + 1}
              </span>
              <span className="pt-0.5">{e}</span>
            </li>
          ))}
        </ol>
      )}
      {rubrique.cle === "arret" && etapes.length > 0 && (
        <Link
          href="/gta"
          className="degrade-action inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-white"
        >
          Aller à « Nouvelle demande »
        </Link>
      )}
      {rubrique.cle === "echanges" && points.length > 0 && (
        <Link
          href="/mes-echanges"
          className="degrade-action inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-white"
        >
          Ouvrir « Mes échanges »
        </Link>
      )}

      {lignes.length > 0 && (
        <div className="-mx-5 overflow-x-auto px-5">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">Familles d’absences, durée de référence et justificatif</caption>
            <thead className="text-xs text-texte-2">
              <tr className="border-b border-bord">
                <th scope="col" className="py-2 pr-4 font-medium">Famille</th>
                <th scope="col" className="py-2 pr-4 font-medium">Motif</th>
                <th scope="col" className="py-2 pr-4 font-medium">Durée de référence</th>
                <th scope="col" className="py-2 font-medium">Justificatif</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.motif} className="border-b border-bord last:border-0">
                  <td className="py-2.5 pr-4 text-texte-2">{l.famille}</td>
                  <th scope="row" className="py-2.5 pr-4 font-medium">{l.motif}</th>
                  <td className="py-2.5 pr-4 text-texte-2">{l.duree}</td>
                  <td className="py-2.5"><BadgeJustificatif ligne={l} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * Onglet « Infos utiles », ouvert à tous les profils : guide pratique RH en rubriques dépliables,
 * sommaire latéral et recherche rapide par mot-clé (sans casse ni accents, tous les mots requis).
 * `horaire` : horaire collectif (ou forfait) du salarié connecté, null s'il n'en a pas.
 */
export function InfosUtiles({ horaire }: { horaire: string | null }) {
  const idRecherche = useId();
  const [recherche, setRecherche] = useState("");
  // Toutes les rubriques repliées à l'ouverture de l'onglet (sommaire et « Tout déplier » pour les ouvrir).
  const [ouvertes, setOuvertes] = useState<Set<CleRubrique>>(() => new Set());

  const actif = recherche.trim().length > 0;
  const visibles = actif ? RUBRIQUES.filter((r) => correspond(texteRubrique(r), recherche)) : RUBRIQUES;
  const estOuverte = (cle: CleRubrique) => actif || ouvertes.has(cle);

  const basculer = (cle: CleRubrique) =>
    setOuvertes((o) => {
      const n = new Set(o);
      if (n.has(cle)) n.delete(cle);
      else n.add(cle);
      return n;
    });
  const ouvrir = (cle: CleRubrique) => setOuvertes((o) => new Set(o).add(cle));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-titre text-xl font-semibold">
            <BookOpen size={20} aria-hidden="true" className="text-accent" />
            Infos utiles
          </h2>
          <p className="text-sm text-texte-2">Guide pratique des règles de temps de travail, de repos, d’absences et du circuit de validation.</p>
          {horaire && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-texte-2">
              <Clock size={13} aria-hidden="true" className="shrink-0 text-accent" />
              Votre horaire collectif : <span className="font-medium text-texte">{horaire}</span>
            </p>
          )}
        </div>
        {!actif && (
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setOuvertes(new Set(RUBRIQUES.map((r) => r.cle)))}
              className="inline-flex h-9 items-center rounded-xl px-3 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte"
            >
              Tout déplier
            </button>
            <button
              type="button"
              onClick={() => setOuvertes(new Set())}
              className="inline-flex h-9 items-center rounded-xl px-3 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte"
            >
              Tout replier
            </button>
          </div>
        )}
      </div>

      {!actif && <BandeauLoiCcn />}

      <div role="search" data-tour="infos-recherche" className="relative">
        <label htmlFor={idRecherche} className="sr-only">
          Rechercher dans les infos utiles
        </label>
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-texte-2" />
        <input
          id={idRecherche}
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Rechercher un mot-clé : repos, forfait, CET, justificatif…"
          className="h-11 w-full rounded-xl border border-bord-champ bg-surface/70 pr-10 pl-10 text-sm text-texte backdrop-blur-md placeholder:text-texte-2 [&::-webkit-search-cancel-button]:hidden"
        />
        {actif && (
          <button
            type="button"
            onClick={() => setRecherche("")}
            aria-label="Effacer la recherche"
            className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-texte-2 hover:bg-surface-2 hover:text-texte"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <p role="status" className="sr-only">
        {actif ? `${visibles.length} rubrique${visibles.length > 1 ? "s" : ""} trouvée${visibles.length > 1 ? "s" : ""}` : ""}
      </p>

      <div className="grid items-start gap-6 lg:grid-cols-[15rem_1fr]">
        <nav aria-label="Rubriques" data-tour="infos-sommaire" className="lg:sticky lg:top-4">
          <CarteVerre className="p-2">
            <ul className="space-y-0.5">
              {RUBRIQUES.map((r) => {
                const Icone = ICONES[r.cle];
                const trouvee = visibles.includes(r);
                return (
                  <li key={r.cle}>
                    <a
                      href={`#rubrique-${r.cle}`}
                      onClick={() => ouvrir(r.cle)}
                      aria-disabled={!trouvee || undefined}
                      className={`flex items-start gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-surface-2 hover:text-texte ${
                        trouvee ? "text-texte-2" : "pointer-events-none text-texte-2/40"
                      }`}
                    >
                      <Icone size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                      {r.titre}
                    </a>
                  </li>
                );
              })}
            </ul>
          </CarteVerre>
        </nav>

        <div data-tour="infos-rubriques" className="scroll-mt-6 space-y-3">
          {visibles.length === 0 && (
            <CarteVerre className="p-6 text-sm text-texte-2">
              Aucune information ne correspond à « {recherche.trim()} ». Essayez un autre mot-clé.
            </CarteVerre>
          )}
          {visibles.map((r) => {
            const Icone = ICONES[r.cle];
            const ouverte = estOuverte(r.cle);
            const idContenu = `contenu-${r.cle}`;
            return (
              <CarteVerre as="section" key={r.cle} id={`rubrique-${r.cle}`} aria-labelledby={`titre-${r.cle}`} className="scroll-mt-4 overflow-hidden">
                <h3 id={`titre-${r.cle}`}>
                  <button
                    type="button"
                    onClick={() => basculer(r.cle)}
                    aria-expanded={ouverte}
                    aria-controls={idContenu}
                    disabled={actif}
                    className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-surface-2/40 disabled:cursor-default disabled:hover:bg-transparent"
                  >
                    <span aria-hidden="true" className="degrade-action grid size-10 shrink-0 place-items-center rounded-xl text-white">
                      <Icone size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-titre text-base font-semibold">{r.titre}</span>
                      <span className="block text-sm text-texte-2">{r.resume}</span>
                    </span>
                    {!actif && (
                      <ChevronDown
                        size={18}
                        aria-hidden="true"
                        className={`shrink-0 text-texte-2 transition-transform ${ouverte ? "rotate-180" : ""}`}
                      />
                    )}
                  </button>
                </h3>
                <div id={idContenu} hidden={!ouverte}>
                  {ouverte && <Contenu rubrique={r} recherche={actif ? recherche : ""} />}
                </div>
              </CarteVerre>
            );
          })}
        </div>
      </div>
    </div>
  );
}
