import type { ReactNode } from "react";
import { CalendarClock, Hourglass } from "lucide-react";
import { compterJoursOuvres, formaterDate, versFermetures, type Fermetures, type JourFerme } from "../donnees/calendrier";
import { aujourdhuiParis } from "../donnees/eligibilite";
import { PLAFOND_ANNUEL_CET, type TransfertCet as EtatTransfert } from "../donnees/reglesCet";
import type { EtatRepos } from "../donnees/repos";
import { formaterNombre, type Demande, type Soldes, type TypeDemande } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";
import { StylesGraphiques } from "./StylesGraphiques";
import { TransfertCet } from "./TransfertCet";

/** Carte CET : aperçu du transfert (`calculerTransfertCet`) et cumul déjà transféré sur l'année civile. */
export type DonneesCet = { transfert: EtatTransfert; annee: number; transfere: number };

/** Jours consommés (demandes validées) sur la période en cours, comparés au solde restant. */
export type Consommation = { consommes: number; restants: number; debut: string; fin: string };

/**
 * Période en cours : CP sur la période de référence (1er juin N → 31 mai N+1) ;
 * RTT et Jours de repos (forfait jours) sur l'année civile (1er janvier → 31 décembre).
 */
export function periodeEnCours(civile: boolean): { debut: string; fin: string } {
  const jour = aujourdhuiParis();
  const a = Number(jour.slice(0, 4));
  if (civile) return { debut: `${a}-01-01`, fin: `${a}-12-31` };
  const n = jour.slice(5) >= "06-01" ? a : a - 1;
  return { debut: `${n}-06-01`, fin: `${n + 1}-05-31` };
}

/** Jours ouvrés des demandes validées du type, coupés aux bornes de la période (fériés et fermetures exclus). */
export function consommation(
  demandes: Demande[],
  type: TypeDemande,
  restants: number,
  periode: { debut: string; fin: string },
  f: Fermetures,
): Consommation {
  let consommes = 0;
  for (const d of demandes) {
    if (d.type !== type || d.statut !== "VALIDEE" || d.dateFin < periode.debut || d.dateDebut > periode.fin) continue;
    const coupeDebut = d.dateDebut < periode.debut;
    const coupeFin = d.dateFin > periode.fin;
    consommes += compterJoursOuvres(
      {
        dateDebut: coupeDebut ? periode.debut : d.dateDebut,
        demiJourneeDebut: coupeDebut ? "JOURNEE" : d.demiJourneeDebut,
        dateFin: coupeFin ? periode.fin : d.dateFin,
        demiJourneeFin: coupeFin ? "JOURNEE" : d.demiJourneeFin,
      },
      f,
    ).jours;
  }
  return { consommes, restants: Math.max(0, restants), ...periode };
}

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
  /** CP et RTT / JDR : consommé sur la période en cours face au solde restant. */
  consommation?: Consommation;
  /** CET : suivi annuel des transferts et bouton « Transférer vers mon CET ». */
  pied?: ReactNode;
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
    // Année civile : une tranche close expire avec l'année ; la ligne N-1 ne reste que pour un reliquat encore valide.
    if (acquis.length > 0)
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
 * déclarées en attente de validation. `recuperation` à false (forfait jours, sans heures supplémentaires ni
 * repos compensateur en heures) : la jauge Récupération n'est pas affichée. `cpRtt` à false (stagiaires et
 * freelances, sans congés payés légaux ni RTT) : les jauges Congés payés et RTT / JDR ne sont pas affichées ;
 * sans aucune jauge (Récupération également masquée), seul le message sur le suivi déclaratif s'affiche.
 * `cet` (null pour les stagiaires et les freelances : carte masquée) : 4e carte « Compte épargne-temps (CET) »,
 * solde disponible, jours CET demandés, suivi annuel des transferts et bouton « Transférer vers mon CET ».
 */
export function Jauges({
  soldes: s,
  repos,
  demandes,
  fermetures,
  recuperation,
  cpRtt,
  cet,
}: {
  soldes: Soldes;
  repos: EtatRepos;
  demandes: Demande[];
  fermetures: readonly JourFerme[];
  recuperation: boolean;
  cpRtt: boolean;
  cet: DonneesCet | null;
}) {
  const f = versFermetures(fermetures);
  const rttJdr = cpRtt ? jaugeRepos(s, repos) : null;
  if (rttJdr) rttJdr.consommation = consommation(demandes, "RTT", s.rtt, periodeEnCours(true), f);
  const jauges: Jauge[] = [
    ...(cpRtt
      ? [
          {
            titre: "Congés payés",
            unite: "j",
            valeur: s.cp - s.enAttente.cp,
            attente: s.enAttente.cp,
            total: s.cp,
            legende: `disponibles sur ${formaterNombre(s.cp)} j acquis`,
            detailAttente: "demandés",
            consommation: consommation(demandes, "CP", s.cp, periodeEnCours(false), f),
          } satisfies Jauge,
        ]
      : []),
    ...(rttJdr ? [rttJdr] : []),
    ...(recuperation
      ? [
          {
            titre: "Récupération",
            unite: "h",
            valeur: s.recupHeures,
            attente: s.enAttente.heuresSup,
            total: s.recupHeures + s.enAttente.heuresSup,
            legende: "acquises",
            detailAttente: "d'heures sup à valider",
          } satisfies Jauge,
        ]
      : []),
    ...(cet
      ? [
          {
            titre: "Compte épargne-temps (CET)",
            unite: "j",
            valeur: s.cet - s.enAttente.cet,
            attente: s.enAttente.cet,
            total: s.cet,
            legende: `disponibles sur ${formaterNombre(s.cet)} j épargnés`,
            detailAttente: "demandés",
            pied: (
              <>
                <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 border-t border-bord pt-3 text-xs text-texte-2">
                  <span>Transféré en {cet.annee}</span>
                  <span className="tabular-nums">
                    <span className="font-medium text-texte">{formaterNombre(cet.transfere)}</span> / {PLAFOND_ANNUEL_CET} j
                  </span>
                </p>
                <TransfertCet transfert={cet.transfert} soldes={{ cp: s.cp, repos: s.rtt }} />
              </>
            ),
          } satisfies Jauge,
        ]
      : []),
  ];

  if (jauges.length === 0)
    return (
      <CarteVerre className="p-5 text-sm text-texte-2">
        Suivi uniquement déclaratif : votre statut n&apos;ouvre droit à aucun compteur (congés payés, RTT ou
        récupération). Vos déclarations sont suivies dans « Mes demandes ».
      </CarteVerre>
    );

  return (
    // 3 cartes : une ligne ; 2 ou 4 cartes (CP, RTT / JDR, Récupération et CET) : grille 2 × 2.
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
      {/* Ligne affichée seulement s'il y a au moins une demande en attente. */}
      {j.attente > 0 && (
        <p className="mt-3 text-xs text-texte-2">
          <Hourglass size={14} aria-hidden="true" className="mr-1.5 inline align-[-3px] text-alerte" />
          En attente :{" "}
          <span className="font-medium text-texte">
            {formaterNombre(j.attente)} {j.unite}
          </span>{" "}
          {j.detailAttente}
        </p>
      )}
      {j.consommation && <IndicateurConsommation c={j.consommation} />}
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
      {j.pied}
    </CarteVerre>
  );
}

const COURT = { day: "numeric", month: "short", year: "numeric" } as const;

/**
 * Indicateur compact « consommé / restant » sur la période en cours : barre fine en deux segments
 * (consommé en bleu de la palette des graphiques, restant en neutre, filet de 2 px entre eux), valeurs écrites.
 */
function IndicateurConsommation({ c }: { c: Consommation }) {
  const base = c.consommes + c.restants;
  const part = base > 0 ? (c.consommes / base) * 100 : 0;
  const pct = `${formaterNombre(Math.round(part))} %`;
  const periode = `du ${formaterDate(c.debut, COURT)} au ${formaterDate(c.fin, COURT)}`;
  return (
    <div className="gta-viz mt-3 border-t border-bord pt-3 text-xs text-texte-2">
      <StylesGraphiques />
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span>Consommation de la période</span>
        <span className="font-medium text-texte tabular-nums">{pct}</span>
      </p>
      <div
        role="img"
        aria-label={`Période ${periode} : ${formaterNombre(c.consommes)} j consommés, ${formaterNombre(c.restants)} j restants, soit ${pct} consommé`}
        className="mt-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full"
      >
        {base === 0 ? (
          <span className="h-full w-full bg-surface-2" />
        ) : (
          <>
            {c.consommes > 0 && (
              <span
                title={`${formaterNombre(c.consommes)} j consommés`}
                className="h-full"
                style={{ width: `${part}%`, backgroundColor: "var(--viz-1)" }}
              />
            )}
            {c.restants > 0 && (
              <span title={`${formaterNombre(c.restants)} j restants`} className="h-full flex-1 bg-bord-champ/60" />
            )}
          </>
        )}
      </div>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2 rounded-sm" style={{ backgroundColor: "var(--viz-1)" }} />
          <span className="font-medium text-texte">{formaterNombre(c.consommes)} j</span> consommés
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2 rounded-sm bg-bord-champ/60" />
          <span className="font-medium text-texte">{formaterNombre(c.restants)} j</span> restants
        </span>
      </p>
      <p className="mt-0.5">Période {periode}</p>
    </div>
  );
}
