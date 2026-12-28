import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { CalendarClock, CalendarDays, ChevronLeft, ChevronRight, Crown, MousePointerClick, ShieldCheck, Star, UserRound, UsersRound } from "lucide-react";
import {
  aujourdhui,
  bornesMois,
  decalerMois,
  estMois,
  estWeekEnd,
  libelleMois,
  moisCourant,
  nomJourFerme,
  numeroJour,
  rangSemaine,
  versFermetures,
  versIso,
  type Fermetures,
} from "../donnees/calendrier";
import { lireFermetures } from "../donnees/parametrage";
import { lireMonPlanning, lirePlanningEquipe, type CasePlanning, type MembreEquipe } from "../donnees/planning";
import { LIBELLES_COURTS, couleurMotifEquipe, libelleMotifEquipe, preavisEnDernier, type MotifEquipe } from "../donnees/types";
import type { RendezVous } from "@/workflows/rendez-vous-planning";
import { CarteVerre } from "./CarteVerre";
import { CaseDemande, CaseLibre } from "./DemandesInteractives";

export type ParamsPlanning = { planning?: string; mois?: string };
type Mode = "moi" | "equipe";

const JOUR_MS = 86_400_000;
const date = (n: number) => new Date(n * JOUR_MS);
const JOUR_LONG = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const JOUR_COURT = new Intl.DateTimeFormat("fr-FR", { weekday: "narrow", timeZone: "UTC" });
const JOURS_SEMAINE = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

/** « /gta?planning=equipe&mois=2026-12#planning » : mode et mois par défaut omis. */
function lienPlanning(mode: Mode, mois: string): string {
  const q = new URLSearchParams();
  if (mode === "equipe") q.set("planning", "equipe");
  if (mois !== moisCourant()) q.set("mois", mois);
  const s = q.toString();
  return `/gta${s ? `?${s}` : ""}#planning`;
}

/** Créneaux [début, fin] d'une demande en demi-journées (2 par jour : matin, après-midi), comme le planning Expert. */
function creneauxDe(c: CasePlanning): [number, number] {
  return [
    numeroJour(c.dateDebut)! * 2 + (c.demiJourneeDebut === "APRES_MIDI" ? 1 : 0),
    numeroJour(c.dateFin)! * 2 + (c.demiJourneeFin === "MATIN" ? 0 : 1),
  ];
}

/** Occupant de chaque créneau, par collaborateur. */
function indexer(cases: CasePlanning[]) {
  const parPersonne = new Map<number, { c: CasePlanning; de: number; a: number }[]>();
  for (const c of preavisEnDernier(cases, (c) => c.motif)) {
    const [de, a] = creneauxDe(c);
    const l = parPersonne.get(c.idCollaborateur) ?? [];
    l.push({ c, de, a });
    parPersonne.set(c.idCollaborateur, l);
  }
  return (id: number, creneau: number) => parPersonne.get(id)?.find((x) => x.de <= creneau && creneau <= x.a)?.c;
}

/** Fond d'une case : plein si validée, hachuré si en attente (même rendu que le planning de l'Espace Expert). */
function fond(c: CasePlanning): React.CSSProperties {
  const k = couleurMotifEquipe(c.motif);
  return c.statut === "VALIDEE"
    ? { backgroundColor: k }
    : { backgroundImage: `repeating-linear-gradient(135deg, ${k} 0 3px, ${k}40 3px 6px)`, boxShadow: `inset 0 0 0 1px ${k}` };
}

/** Le jour `n` est-il concerné par une annulation en attente (de toute la demande, ou de ce jour) ? */
const annulationLe = (c: CasePlanning, n: number) => !!c.annulation && (!c.annulation.jours || c.annulation.jours.includes(versIso(n)));

const decrire = (c: CasePlanning, n: number) =>
  `${libelleMotifEquipe(c.motif)}${c.statut === "EN_ATTENTE" ? " (en attente)" : annulationLe(c, n) ? " (annulation en attente)" : ""}`;

/** Jours du mois (numéros de jour). */
function joursDuMois(mois: string): number[] {
  const { debut, fin } = bornesMois(mois);
  const jours: number[] = [];
  for (let n = numeroJour(debut)!; n <= numeroJour(fin)!; n++) jours.push(n);
  return jours;
}

/**
 * Planning de l'Espace Utilisateur : « Mon planning » (calendrier du mois, motifs réels) ou « Planning de mon équipe »
 * (collègues du même manager, motifs sensibles affichés « Absent »). Jours fériés, ponts et fermetures paramétrés
 * (module Paramétrage) et fériés légaux calculés, comme partout dans le module.
 */
export async function PlanningUtilisateur({ idCollaborateur, params }: { idCollaborateur: number; params: ParamsPlanning }) {
  const mode: Mode = params.planning === "equipe" ? "equipe" : "moi";
  const mois = estMois(params.mois) ? params.mois : moisCourant();
  const { debut, fin } = bornesMois(mois);
  const [joursFermes, perso, equipe, rendezVous] = await Promise.all([
    lireFermetures(),
    mode === "moi" ? lireMonPlanning(idCollaborateur, mois) : null,
    mode === "equipe" ? lirePlanningEquipe(idCollaborateur, mois) : null,
    // Entretiens de période d'essai et journée d'intégration : jamais montrés aux collègues. Chargé à la demande, Parcours dépend de la GTA.
    mode === "moi" ? import("@/workflows/rendez-vous-planning").then((w) => w.lireRendezVous(idCollaborateur, debut, fin)) : [],
  ]);
  const fermetures = versFermetures(joursFermes);
  const jours = joursDuMois(mois);
  const feries = jours.map((n) => ({ n, nom: nomJourFerme(n, fermetures) })).filter((f): f is { n: number; nom: string } => !!f.nom);
  const cases = perso ?? equipe!.cases;
  // Légende compacte : seulement les motifs présents ce mois-ci.
  const motifs = [...new Set(cases.map((c) => c.motif))];

  return (
    <section id="planning" data-tour="planning" aria-labelledby="titre-planning" className="scroll-mt-6 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="titre-planning" className="font-titre text-xl font-semibold">
          Planning
        </h2>
        <nav aria-label="Vue du planning">
          <ul className="flex flex-wrap gap-2">
            {(
              [
                ["moi", "Mon planning", UserRound],
                ["equipe", "Planning de mon équipe", UsersRound],
              ] as const
            ).map(([cle, libelle, Icone]) => {
              const actif = cle === mode;
              return (
                <li key={cle}>
                  <Link
                    href={lienPlanning(cle, mois)}
                    scroll={false}
                    aria-current={actif ? "page" : undefined}
                    className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm ${
                      actif ? "degrade-action border-transparent font-medium text-white" : "border-bord-champ text-texte-2 hover:text-texte"
                    }`}
                  >
                    <Icone size={16} aria-hidden="true" />
                    {libelle}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Changer de mois" className="flex items-center gap-1">
          <Link
            href={lienPlanning(mode, decalerMois(mois, -1))}
            scroll={false}
            aria-label="Mois précédent"
            className="grid size-9 place-items-center rounded-lg border border-bord-champ text-texte-2 hover:text-texte"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </Link>
          <Link
            href={lienPlanning(mode, moisCourant())}
            scroll={false}
            aria-current={mois === moisCourant() ? "date" : undefined}
            className="inline-flex h-9 items-center rounded-lg border border-bord-champ px-3 text-sm text-texte-2 hover:text-texte aria-[current=date]:border-accent/60 aria-[current=date]:text-texte"
          >
            Aujourd’hui
          </Link>
          <Link
            href={lienPlanning(mode, decalerMois(mois, 1))}
            scroll={false}
            aria-label="Mois suivant"
            className="grid size-9 place-items-center rounded-lg border border-bord-champ text-texte-2 hover:text-texte"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
          <span aria-live="polite" className="ml-2 font-titre text-base font-medium first-letter:uppercase">
            {libelleMois(mois)}
          </span>
        </div>
        <Legende motifs={motifs} equipe={mode === "equipe"} rendezVous={rendezVous.length > 0} />
      </div>

      {mode === "moi" ? (
        <>
          <p className="flex items-start gap-2 text-xs text-texte-2">
            <MousePointerClick size={14} aria-hidden="true" className="mt-px shrink-0 text-accent" />
            Cliquez sur un jour libre pour créer une demande, sur une demande en attente pour la consulter / l’annuler, ou sur une demande
            validée pour demander son annulation, totale ou de certains jours. Sur « Annulation en attente », le clic permet de retirer
            cette demande d’annulation.
          </p>
          <CalendrierPerso idCollaborateur={idCollaborateur} mois={mois} jours={jours} cases={cases} fermetures={fermetures} rendezVous={rendezVous} />
        </>
      ) : (
        <GrilleEquipe membres={equipe!.membres} jours={jours} cases={cases} fermetures={fermetures} mois={mois} sansManager={equipe!.sansManager} />
      )}

      {feries.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-texte-2">
          <span>Jours fériés et fermetures du mois :</span>
          {feries.map((f) => (
            <BadgeFerie key={f.n} nom={`${f.nom} · ${date(f.n).getUTCDate()}`} />
          ))}
        </p>
      )}
    </section>
  );
}

function BadgeFerie({ nom, compact = false }: { nom: string; compact?: boolean }) {
  return (
    <span
      title={nom}
      className={`inline-flex max-w-full gap-1 border border-accent/40 bg-accent/10 text-texte ${
        compact ? "items-start rounded-lg px-1.5 py-0.5 text-[10px] leading-3.5" : "items-center rounded-full px-2 py-0.5 text-xs"
      }`}
    >
      <Star size={compact ? 9 : 11} aria-hidden="true" fill="currentColor" className={`shrink-0 text-accent ${compact ? "mt-0.5" : ""}`} />
      {/* Dans une case du calendrier : jusqu'à 2 lignes, sans couper de mot (« Lundi de Pentecôte »). */}
      <span className={compact ? "line-clamp-2 break-words" : "truncate"}>{nom}</span>
    </span>
  );
}

/** Légende compacte : motifs du mois, en attente (hachuré), férié, repos. */
function Legende({ motifs, equipe, rendezVous }: { motifs: MotifEquipe[]; equipe: boolean; rendezVous: boolean }) {
  return (
    <ul aria-label="Légende" className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-texte-2">
      {motifs.map((m) => (
        <li key={m} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm" style={{ backgroundColor: couleurMotifEquipe(m) }} />
          {libelleMotifEquipe(m)}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="size-3 rounded-sm"
          style={{ backgroundImage: "repeating-linear-gradient(135deg, #a3abcd 0 2px, transparent 2px 4px)", boxShadow: "inset 0 0 0 1px #a3abcd" }}
        />
        En attente
      </li>
      <li className="flex items-center gap-1.5">
        <Star size={11} aria-hidden="true" fill="currentColor" className="text-accent" />
        Férié / fermeture
      </li>
      {!equipe && (
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2 rounded-full bg-[#2ee6a6]/70" />
          Travaillé
        </li>
      )}
      {rendezVous && (
        <li className="flex items-center gap-1.5">
          <CalendarClock size={12} aria-hidden="true" className="text-accent" />
          Rendez-vous (pointillés : à valider)
        </li>
      )}
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="size-3 rounded-sm bg-fond/80 ring-1 ring-bord" />
        Week-end
      </li>
    </ul>
  );
}

/**
 * « Mon planning » : calendrier du mois, semaines du lundi au dimanche, une case par jour. Un jour ouvré libre ouvre
 * « Nouvelle demande » sur ce jour ; une demande en attente ou validée s'ouvre en consultation (voir `DemandesInteractives`).
 */
function CalendrierPerso({
  idCollaborateur,
  mois,
  jours,
  cases,
  fermetures,
  rendezVous,
}: {
  idCollaborateur: number;
  mois: string;
  jours: number[];
  cases: CasePlanning[];
  fermetures: Fermetures;
  rendezVous: RendezVous[];
}) {
  const occupant = indexer(cases);
  const auj = aujourdhui();
  // Cases vides avant le 1er (le calendrier commence un lundi) et après le dernier jour.
  const avant = rangSemaine(jours[0]);
  const apres = 6 - rangSemaine(jours[jours.length - 1]);
  const cellules: (number | null)[] = [...Array(avant).fill(null), ...jours, ...Array(apres).fill(null)];
  const semaines: (number | null)[][] = [];
  for (let i = 0; i < cellules.length; i += 7) semaines.push(cellules.slice(i, i + 7));

  return (
    <CarteVerre className="overflow-x-auto p-3">
      <table className="w-full min-w-[42rem] table-fixed border-separate border-spacing-1.5 text-sm">
        <caption className="sr-only">Mon planning, {libelleMois(mois)}</caption>
        <thead>
          <tr>
            {JOURS_SEMAINE.map((j, i) => (
              <th key={j} scope="col" className={`pb-1 text-center text-xs font-medium ${i >= 5 ? "text-texte-2/60" : "text-texte-2"}`}>
                {j}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {semaines.map((s, i) => (
            <tr key={i}>
              {s.map((n, j) =>
                n === null ? (
                  <td key={`v${j}`} aria-hidden="true" />
                ) : (
                  <CaseJour key={n} n={n} auj={auj} matin={occupant(idCollaborateur, n * 2)} apresMidi={occupant(idCollaborateur, n * 2 + 1)} ferie={nomJourFerme(n, fermetures)} rendezVous={rendezVous.filter((r) => r.date === versIso(n))} />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </CarteVerre>
  );
}

function CaseJour({ n, auj, ferie, rendezVous, ...occupe }: { n: number; auj: number; matin?: CasePlanning; apresMidi?: CasePlanning; ferie?: string; rendezVous: RendezVous[] }) {
  const weekEnd = estWeekEnd(n);
  const travaille = !weekEnd && !ferie;
  // Une demande ne compte que sur les jours ouvrés : rien n'est posé un week-end ou un jour férié.
  const matin = travaille ? occupe.matin : undefined;
  const apresMidi = travaille ? occupe.apresMidi : undefined;
  const libelles = [
    ferie,
    matin && matin === apresMidi ? decrire(matin, n) : null,
    matin && matin !== apresMidi ? `Matin : ${decrire(matin, n)}` : null,
    apresMidi && matin !== apresMidi ? `Après-midi : ${decrire(apresMidi, n)}` : null,
    travaille && !matin && !apresMidi ? "Travaillé" : null,
    weekEnd && !ferie ? "Week-end" : null,
  ].filter(Boolean);

  // Demandes de la case : une seule couvre toute la case, deux demi-journées se partagent la hauteur.
  // Pendant un préavis, le clic crée une demande, comme sur un jour travaillé : le préavis se consulte dans « Mes demandes ».
  const demandes = [...new Set([matin, apresMidi])].filter((c) => c !== undefined && c.motif !== "PREAVIS") as CasePlanning[];

  return (
    <td
      className={`relative h-24 rounded-xl border p-1.5 align-top ${weekEnd ? "border-transparent bg-fond/60" : "border-bord bg-surface-2/40"} ${
        n === auj ? "ring-2 ring-accent/70" : ""
      }`}
    >
      <span className="sr-only">{`${JOUR_LONG.format(date(n))} : ${libelles.join(", ")}`}</span>
      <div aria-hidden="true" className={`flex flex-col gap-1 ${rendezVous.length ? "" : "h-full"}`}>
        <div className="flex items-center justify-between gap-1">
          <span className={`text-xs font-medium ${weekEnd ? "text-texte-2/60" : "text-texte"} ${n === auj ? "rounded-md bg-accent px-1.5 text-white" : ""}`}>
            {date(n).getUTCDate()}
          </span>
          {travaille && !matin && !apresMidi && <span title="Jour travaillé" className="size-2 rounded-full bg-[#2ee6a6]/70" />}
        </div>
        {ferie && <BadgeFerie nom={ferie} compact />}
        {matin && matin === apresMidi ? (
          <Pastille c={matin} n={n} />
        ) : (
          <>
            {matin && <Pastille c={matin} n={n} demi="Matin" />}
            {apresMidi && <Pastille c={apresMidi} n={n} demi="Après-midi" />}
          </>
        )}
      </div>
      {rendezVous.length > 0 && (
        // Au-dessus de la zone cliquable de la case, qui crée une demande.
        <ul className="relative z-10 mt-1 space-y-1">
          {rendezVous.map((r) => <li key={r.cle}><PastilleRendezVous r={r} /></li>)}
        </ul>
      )}
      {travaille && demandes.length === 0 && <CaseLibre jour={versIso(n)} />}
      {demandes.map((c, i) => (
        <CaseDemande
          key={c.id}
          id={c.id}
          jour={versIso(n)}
          libelle={decrire(c, n)}
          moitie={demandes.length === 1 ? undefined : i === 0 ? "haut" : "bas"}
        />
      ))}
    </td>
  );
}

const CRENEAUX_RENDEZ_VOUS = { MATIN: ["AM", "Matin"], APRES_MIDI: ["PM", "Après-midi"], JOURNEE: ["", "Journée"] } as const;

/** Entretien de période d'essai ou journée d'intégration : une présence, sans effet sur les compteurs. En pointillés : à valider par le manager. */
function PastilleRendezVous({ r }: { r: RendezVous }) {
  const [court, long] = CRENEAUX_RENDEZ_VOUS[r.creneau];
  const texte = `${long} : ${r.titre}${r.enAttente ? " (à valider)" : ""}`;
  return (
    <Link
      href={r.lien}
      title={texte}
      aria-label={texte}
      className={`flex min-w-0 items-center gap-1 rounded-md border border-accent/60 bg-surface px-1.5 py-0.5 text-[11px] leading-4 font-medium text-texte hover:bg-accent/15 ${r.enAttente ? "border-dashed" : ""}`}
    >
      <CalendarClock size={11} aria-hidden="true" className="shrink-0 text-accent" />
      {court && <span className="shrink-0 opacity-80">{court}</span>}
      <span className="truncate">{r.titre}</span>
    </Link>
  );
}

/** Pastille d'une demande dans le calendrier perso : couleur du motif, hachurée si en attente. */
function Pastille({ c, n, demi }: { c: CasePlanning; n: number; demi?: "Matin" | "Après-midi" }) {
  const enAttente = c.statut === "EN_ATTENTE";
  const libelle = c.motif === "ABSENT" ? "Absent" : LIBELLES_COURTS[c.motif];
  return (
    <>
      <span
        title={`${demi ? `${demi} : ` : ""}${decrire(c, n)}`}
        className={`flex min-w-0 items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-medium ${enAttente ? "text-texte" : "text-white"}`}
        style={fond(c)}
      >
        {demi && <span className="shrink-0 opacity-80">{demi === "Matin" ? "AM" : "PM"}</span>}
        <span className={`truncate ${enAttente ? "rounded bg-fond/70 px-1" : ""}`}>{libelle}</span>
      </span>
      {annulationLe(c, n) && (
        <span className="rounded-md border border-[#ff7a59]/60 bg-[#ff7a59]/15 px-1 py-px text-[10px] leading-3 font-medium text-texte">
          Annulation en attente
        </span>
      )}
    </>
  );
}

/** « Planning de mon équipe » : collègues en lignes, tous les jours du mois en colonnes (week-ends et fériés grisés). */
function GrilleEquipe({
  membres,
  jours,
  cases,
  fermetures,
  mois,
  sansManager,
}: {
  membres: MembreEquipe[];
  jours: number[];
  cases: CasePlanning[];
  fermetures: Fermetures;
  mois: string;
  sansManager: boolean;
}) {
  const occupant = indexer(cases);
  const auj = aujourdhui();
  return (
    <>
      <p className="flex items-start gap-2 text-xs text-texte-2">
        <ShieldCheck size={14} aria-hidden="true" className="mt-px shrink-0 text-accent" />
        {sansManager && !membres.some((m) => m.subordonne)
          ? "Aucun manager n’est rattaché à votre fiche : seul votre planning est affiché."
          : `${sansManager ? "Vous" : "Votre manager, vous et les collègues qui lui sont rattachés"}${
              membres.some((m) => m.subordonne) ? `${sansManager ? " et" : ", puis"} vos subordonnés directs (N-1)` : ""
            }. Par confidentialité, les absences de nature personnelle ou médicale des autres s’affichent « Absent ».`}
      </p>
      <CarteVerre className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">
            Planning de mon équipe, {libelleMois(mois)} : {membres.length} personnes
          </caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 min-w-40 border-b border-bord bg-surface px-4 py-2 text-left text-xs font-medium text-texte-2">
                Collaborateur
              </th>
              {jours.map((n) => {
                const ferie = nomJourFerme(n, fermetures);
                const repos = estWeekEnd(n);
                return (
                  <th
                    key={n}
                    scope="col"
                    className={`min-w-7 border-b border-bord px-0.5 py-2 text-center text-xs font-medium ${
                      ferie ? "bg-accent/10 text-texte" : repos ? "bg-fond/50 text-texte-2/60" : "text-texte-2"
                    } ${n === auj ? "text-accent" : ""}`}
                  >
                    <abbr title={`${JOUR_LONG.format(date(n))}${ferie ? ` — ${ferie}` : ""}`} className="block no-underline">
                      <span className="block uppercase">{JOUR_COURT.format(date(n))}</span>
                      <span className={`block ${n === auj ? "font-semibold" : "text-texte"}`}>{date(n).getUTCDate()}</span>
                      {ferie && <Star size={9} aria-label={ferie} fill="currentColor" className="mx-auto mt-0.5 text-accent" />}
                    </abbr>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {membres.map((m) => (
              <tr key={m.id} className="group">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-b border-bord bg-surface px-4 py-1.5 text-left font-normal whitespace-nowrap group-hover:bg-surface-2"
                >
                  {m.nom}
                  {m.manager && (
                    <span
                      title="Responsable hiérarchique (N+1)"
                      className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#ffbd62]/20 px-1.5 align-[1px] text-[11px] font-medium text-[#ffbd62]"
                    >
                      <Crown size={11} aria-hidden="true" />
                      Manager
                    </span>
                  )}
                  {m.moi && <span className="ml-2 rounded-full bg-accent/15 px-1.5 text-[11px] text-accent">vous</span>}
                  {m.subordonne && (
                    <span title="Subordonné direct" className="ml-2 rounded-full bg-surface-2 px-1.5 text-[11px] text-texte-2">
                      N-1
                    </span>
                  )}
                </th>
                {jours.map((n) => {
                  const ferie = nomJourFerme(n, fermetures);
                  const repos = estWeekEnd(n) || !!ferie;
                  const matin = repos ? undefined : occupant(m.id, n * 2);
                  const apresMidi = repos ? undefined : occupant(m.id, n * 2 + 1);
                  const libelle =
                    matin && matin === apresMidi
                      ? decrire(matin, n)
                      : [matin && `Matin : ${decrire(matin, n)}`, apresMidi && `Après-midi : ${decrire(apresMidi, n)}`].filter(Boolean).join(", ");
                  return (
                    <td
                      key={n}
                      className={`border-b border-bord px-0.5 py-1.5 text-center ${ferie ? "bg-accent/5" : estWeekEnd(n) ? "bg-fond/50" : "group-hover:bg-surface-2/60"}`}
                    >
                      {matin || apresMidi ? (
                        <span
                          role="img"
                          aria-label={`${m.nom}, ${JOUR_LONG.format(date(n))} : ${libelle}`}
                          title={`${JOUR_LONG.format(date(n))} — ${libelle}`}
                          className="mx-auto flex h-6 w-6 overflow-hidden rounded-md"
                        >
                          {matin === apresMidi ? (
                            <span className="h-full w-full" style={fond(matin!)} />
                          ) : (
                            <>
                              <span className="h-full w-1/2" style={matin ? fond(matin) : undefined} />
                              <span className="h-full w-1/2" style={apresMidi ? fond(apresMidi) : undefined} />
                            </>
                          )}
                        </span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`mx-auto block h-6 w-6 rounded-md ${ferie ? "border border-dashed border-accent/40" : estWeekEnd(n) ? "" : "bg-surface-2/50"}`}
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </CarteVerre>
      <p className="text-xs text-texte-2">
        <CalendarDays size={12} aria-hidden="true" className="mr-1 inline align-[-2px]" />
        Une case coupée en deux indique une demi-journée : matin à gauche, après-midi à droite.
      </p>
    </>
  );
}
