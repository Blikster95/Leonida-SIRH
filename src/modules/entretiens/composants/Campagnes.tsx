import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { CalendarRange, CheckCircle2, Megaphone, Users } from "lucide-react";
import { service } from "@/core/auth/identite";
import { aujourdhuiParis } from "@/core/outils";
import { lireCampagnes, lireChoixPopulation, lireDossiers, lireEvaluateurs } from "../donnees/lecture";
import {
  avancement,
  formaterDate,
  ORDRE_STATUTS,
  pluriel,
  STATUTS_CAMPAGNE,
  STATUTS_DOSSIER,
  TYPES_CAMPAGNE,
  type Campagne,
  type ChoixEvaluateur,
  type DossierSuivi,
} from "../donnees/types";
import { BoutonCloturer } from "./BoutonCloturer";
import { NouvelleCampagne } from "./NouvelleCampagne";
import { RestantsASigner } from "./RestantsASigner";
import { BadgeRetard, BadgeStatut, CARTE, EtatVide, LienSalarie, PointStatut } from "./commun";

const population = (c: Campagne) =>
  c.population === "TOUS"
    ? "Tous les salariés"
    : c.population === "SERVICE"
      ? `Service ${service(c.populationValeur ?? "").libelle}`
      : `Contrats ${c.populationValeur}`;

const estEnRetard = (c: Campagne, aujourdhui: string) => c.statut === "OUVERTE" && c.cloture < aujourdhui && c.nombres.SIGNE < c.total;

/** Dossier à confier à un nouvel évaluateur : aucun, ou pas en poste (parti, ou pas encore arrivé), et l'entretien n'est ni finalisé ni signé. */
const estOrphelin = (d: DossierSuivi) => d.statut !== "SIGNE" && !d.finalise && !d.evaluateurPresent;

/** Écran « Campagnes » (RH_ADMIN) : création, liste des campagnes et suivi de celle choisie (`?campagne=`). */
export async function Campagnes({ choisie }: { choisie: number | null }) {
  const [campagnes, choix] = await Promise.all([lireCampagnes(), lireChoixPopulation()]);
  const aujourdhui = aujourdhuiParis();
  const campagne = campagnes.find((c) => c.id === choisie) ?? campagnes[0];
  const dossiers = campagne ? await lireDossiers(campagne.id) : [];
  const evaluateurs = campagne?.statut === "OUVERTE" && dossiers.some(estOrphelin) ? await lireEvaluateurs() : null;
  return (
    <div className="space-y-6">
      <div data-tour="nouvelle-campagne" className="scroll-mt-6">
        <NouvelleCampagne choix={choix} aujourdhui={aujourdhui} />
      </div>
      {!campagne ? (
        <EtatVide icone={<Megaphone size={26} aria-hidden="true" />} titre="Aucune campagne">
          Créez une première campagne : un dossier d&apos;entretien sera généré pour chaque salarié concerné.
        </EtatVide>
      ) : (
        <>
          <ul data-tour="liste-campagnes" className="grid scroll-mt-6 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {campagnes.map((c) => (
              <li key={c.id}>
                <CarteCampagne campagne={c} active={c.id === campagne.id} retard={estEnRetard(c, aujourdhui)} />
              </li>
            ))}
          </ul>
          <Suivi campagne={campagne} dossiers={dossiers} evaluateurs={evaluateurs} retard={estEnRetard(campagne, aujourdhui)} />
        </>
      )}
    </div>
  );
}

function Barre({ campagne }: { campagne: Campagne }) {
  const pct = avancement(campagne);
  return (
    <div
      role="progressbar"
      aria-label={`Avancement de ${campagne.nom}`}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1.5 overflow-hidden rounded-full bg-surface-2"
    >
      <div className="h-full rounded-full bg-(image:--degrade)" style={{ width: `${pct}%` }} />
    </div>
  );
}

function CarteCampagne({ campagne: c, active, retard }: { campagne: Campagne; active: boolean; retard: boolean }) {
  return (
    <Link
      href={`/entretiens?onglet=campagnes&campagne=${c.id}`}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={`carte-module flex h-full flex-col gap-3 rounded-2xl p-4 ${active ? "est-ouverte" : ""}`}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 font-titre text-base font-semibold break-words">{c.nom}</span>
        {retard ? (
          <BadgeRetard />
        ) : (
          <span className="rounded-full border border-bord bg-surface-2 px-2 py-0.5 text-xs whitespace-nowrap text-texte-2">
            {STATUTS_CAMPAGNE[c.statut]}
          </span>
        )}
      </span>
      <span className="text-xs text-texte-2">
        {TYPES_CAMPAGNE[c.type]} · {formaterDate(c.debut)} – {formaterDate(c.cloture)}
      </span>
      <span className="mt-auto block space-y-1.5">
        <span className="flex justify-between text-xs">
          <span className="text-texte-2">
            {c.nombres.SIGNE} / {pluriel(c.total, "dossier signé", "dossiers signés")}
          </span>
          <span className="font-semibold tabular-nums">{avancement(c)} %</span>
        </span>
        <Barre campagne={c} />
      </span>
    </Link>
  );
}

/** Tableau de suivi : part complétée, nombre par statut, puis dossiers non signés par évaluateur. */
function Suivi({
  campagne: c,
  dossiers,
  evaluateurs,
  retard,
}: {
  campagne: Campagne;
  dossiers: DossierSuivi[];
  evaluateurs: ChoixEvaluateur[] | null;
  retard: boolean;
}) {
  const restants = dossiers.filter((d) => d.statut !== "SIGNE");
  const signes = dossiers.filter((d) => d.statut === "SIGNE");
  const dus = restants.filter((d) => d.parcours).length;

  return (
    <section aria-labelledby="suivi-titre" className="space-y-4">
      <div data-tour="suivi-campagne" className="scroll-mt-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="suivi-titre" className="font-titre text-xl font-semibold">{c.nom}</h2>
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-texte-2">
              <span className="flex items-center gap-1.5">
                <CalendarRange size={16} aria-hidden="true" />
                Du {formaterDate(c.debut)} au {formaterDate(c.cloture)}
              </span>
              <span className="flex items-center gap-1.5">
                <Users size={16} aria-hidden="true" />
                {population(c)}
              </span>
            </p>
          </div>
          {c.statut === "OUVERTE" && <BoutonCloturer key={c.id} campagne={c.id} nom={c.nom} restants={restants.length} />}
        </div>

        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className={`${CARTE} col-span-2 p-4 lg:col-span-1`}>
            <dt className="text-xs text-texte-2">Complété</dt>
            <dd className="mt-1 mb-2 font-titre text-2xl font-semibold tabular-nums">{avancement(c)} %</dd>
            <dd>
              <Barre campagne={c} />
            </dd>
          </div>
          {ORDRE_STATUTS.map((s) => (
            <div key={s} className={`${CARTE} p-4`}>
              <dt className="flex items-center gap-1.5 text-xs text-texte-2">
                <PointStatut statut={s} />
                {STATUTS_DOSSIER[s]}
              </dt>
              <dd className="mt-1 font-titre text-2xl font-semibold tabular-nums">{c.nombres[s]}</dd>
            </div>
          ))}
        </dl>
      </div>

      {restants.length === 0 ? (
        <p className={`${CARTE} flex items-center gap-2 p-4 text-sm`}>
          <CheckCircle2 size={18} aria-hidden="true" className="text-[#2ec48f]" />
          Tous les entretiens de cette campagne sont signés.
        </p>
      ) : (
        <div data-tour="restants-campagne" className="scroll-mt-6">
          <h3 className="font-titre text-base font-semibold">
            {retard ? "Retardataires" : "Entretiens restant à signer"}{" "}
            <span className="text-sm font-normal text-texte-2">({restants.length})</span>
          </h3>
          <p className="mb-3 text-sm text-texte-2">
            {retard
              ? `La campagne devait se terminer le ${formaterDate(c.cloture)}.`
              : c.statut === "OUVERTE"
                ? `Aucun retard avant la clôture du ${formaterDate(c.cloture)}.`
                : "Dossiers non signés à la clôture."}
            {dus > 0 && ` ${pluriel(dus, "entretien de parcours professionnel est dû", "entretiens de parcours professionnel sont dus")} d'ici la clôture.`}
          </p>
          <RestantsASigner
            key={c.id}
            campagne={c.id}
            ouverte={c.statut === "OUVERTE"}
            dossiers={restants}
            aAssigner={restants.filter(estOrphelin).map((d) => d.id)}
            evaluateurs={evaluateurs}
          />
        </div>
      )}

      {signes.length > 0 && (
        <details className={`${CARTE} overflow-hidden`}>
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold hover:bg-surface-2/60">
            {pluriel(signes.length, "entretien signé", "entretiens signés")}
          </summary>
          <ul className="divide-y divide-bord border-t border-bord">
            {signes.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
                <LienSalarie dossier={d} />
                <BadgeStatut statut={d.statut} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
