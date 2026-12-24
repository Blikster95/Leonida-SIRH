import { Suspense } from "react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ArrowLeft, CalendarDays, ListChecks, Plus } from "lucide-react";
import { SERVICES } from "@/core/auth/identite";
import { lireCatalogue, lireCompetences, lireDemandesTransmises, lireFiche, lireFiltres, lireListes, estStatutFormation } from "../../donnees/catalogue";
import type { AccesFormation } from "../../donnees/droits";
import { LIBELLES_ACTION, lireHistorique, lireJournalConsultations } from "../../donnees/historique";
import type { ParamsFormation } from "../../donnees/liens";
import { lireToutesPropositions } from "../../donnees/propositions";
import { LIBELLES_STATUT_FORMATION, LIBELLES_STATUT_PROPOSITION, LIBELLES_TYPE_LISTE, STATUTS_FORMATION, STATUTS_PROPOSITION, TYPES_LISTE, type StatutProposition } from "../../donnees/types";
import { BadgeEtatSession } from "../Badges";
import { CarteFormation } from "../Catalogue";
import { Historique } from "../Historique";
import { TableDemandes } from "../MesDemandes";
import { ListePropositions } from "../Propositions";
import { BOUTON, BOUTON_PRINCIPAL, CARTE, date, dateHeure } from "../styles";
import { AnnulationSession, ElementListeForm, Exports, FormulaireSession, StatutFormation } from "./ActionsGestion";
import { FormulaireFormation } from "./FormulaireFormation";
import { erreursPublication } from "../../donnees/publication";

const VUES = { formations: "Formations", demandes: "Demandes transmises", propositions: "Propositions e-learning", listes: "Listes paramétrables", journal: "Journal des consultations" } as const;
type Vue = keyof typeof VUES;

/**
 * Gestion du catalogue (équipe formation, écran de bureau) : formations par statut, fiche et sessions, demandes
 * transmises (en attente du Lot 2), suivi des propositions, listes paramétrables et export (F1-10 à F1-15).
 */
export async function Gestion({ acces, params }: { acces: AccesFormation; params: ParamsFormation }) {
  const vue: Vue = params.vue && params.vue in VUES ? (params.vue as Vue) : "formations";
  const idFormation = Number(params.formation);
  return (
    <div className="space-y-4">
      <nav aria-label="Vues de gestion" data-tour="formation-gestion-vues" className="flex flex-wrap gap-2">
        {(Object.keys(VUES) as Vue[])
          .filter((v) => acces.gestion || v === "listes")
          .map((v) => (
            <Link key={v} href={`/formation?onglet=gestion&vue=${v}`} aria-current={vue === v ? "page" : undefined} className={`${BOUTON} ${vue === v ? "bg-surface-2 font-medium" : ""}`}>
              {VUES[v]}
            </Link>
          ))}
      </nav>
      <Suspense key={`${vue}-${params.formation ?? ""}-${params.nouvelle ?? ""}`} fallback={<ChargementContenu />}>
        {vue === "listes" || !acces.gestion ? (
          <Listes />
        ) : vue === "journal" ? (
          <Journal />
        ) : vue === "demandes" ? (
          <Demandes />
        ) : vue === "propositions" ? (
          <SuiviPropositions statut={params.statut} />
        ) : Number.isSafeInteger(idFormation) && idFormation > 0 ? (
          <EditionFormation acces={acces} id={idFormation} />
        ) : params.nouvelle === "1" ? (
          <Creation />
        ) : (
          <ListeGestion acces={acces} statut={params.statut} />
        )}
      </Suspense>
    </div>
  );
}

async function ListeGestion({ acces, statut }: { acces: AccesFormation; statut?: string }) {
  const filtre = statut && estStatutFormation(statut) ? statut : null;
  const cartes = await lireCatalogue(acces, lireFiltres({}), { tous: true, statut: filtre });
  return (
    <section aria-labelledby="titre-gestion" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titre-gestion" className="font-titre text-lg font-semibold">
          Formations ({cartes.length})
        </h2>
        <div data-tour="formation-gestion-actions" className="flex flex-wrap gap-2">
          <Link href="/formation?onglet=gestion&nouvelle=1" className={BOUTON_PRINCIPAL}>
            <Plus size={16} aria-hidden="true" />
            Nouvelle formation
          </Link>
          <Exports />
        </div>
      </div>
      <nav aria-label="Filtrer par statut" data-tour="formation-gestion-statuts" className="flex flex-wrap gap-1 text-sm">
        <Filtre href="/formation?onglet=gestion" actif={!filtre} libelle="Tous" />
        {STATUTS_FORMATION.map((s) => (
          <Filtre key={s} href={`/formation?onglet=gestion&statut=${s}`} actif={filtre === s} libelle={LIBELLES_STATUT_FORMATION[s]} />
        ))}
      </nav>
      {cartes.length === 0 ? (
        <p data-tour="formation-gestion-liste" className={`${CARTE} text-sm text-texte-2`}>Aucune formation pour ce statut.</p>
      ) : (
        <ul data-tour="formation-gestion-liste" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {cartes.map((c) => (
            <li key={c.id}>
              <CarteFormation c={c} gestion />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

async function donneesFormulaire() {
  const [listes, competences] = await Promise.all([lireListes(false), lireCompetences()]);
  const services = Object.entries(SERVICES).map(([code, s]) => ({ code, libelle: s.libelle }));
  return { listes, competences, services };
}

async function Creation() {
  const d = await donneesFormulaire();
  return (
    <section aria-labelledby="titre-creation" className="space-y-3">
      <Retour />
      <h2 id="titre-creation" className="font-titre text-lg font-semibold">
        Nouvelle formation
      </h2>
      <div className={CARTE} data-tour="formation-edition-fiche">
        <FormulaireFormation f={null} {...d} />
      </div>
    </section>
  );
}

async function EditionFormation({ acces, id }: { acces: AccesFormation; id: number }) {
  const [f, d, historique] = await Promise.all([lireFiche(id, acces), donneesFormulaire(), lireHistorique("FORMATION", id)]);
  if (!f)
    return (
      <div className="space-y-3">
        <Retour />
        <p className={`${CARTE} text-sm`}>Formation introuvable.</p>
      </div>
    );
  const motifs = d.listes.MOTIF_ANNULATION.filter((m) => m.actif);
  return (
    <article aria-labelledby="titre-edition" className="space-y-4">
      <Retour />
      <header data-tour="formation-edition-statut" className={`${CARTE} flex flex-wrap items-start justify-between gap-3`}>
        <div>
          <p className="text-xs text-texte-2">
            {f.reference} · version {f.version} · mise à jour le {date(f.misAJourLe)}
          </p>
          <h2 id="titre-edition" className="font-titre text-xl font-semibold">
            {f.intitule}
          </h2>
          <p className="mt-1 text-sm">
            Statut : <strong>{LIBELLES_STATUT_FORMATION[f.statut]}</strong>
            {f.moduleInterne && ` · module interne de ${f.auteur ?? "un ancien salarié"}`}
          </p>
          {f.statut === "PUBLIEE" && (
            <Link href={`/formation?formation=${f.id}`} className="text-sm underline">
              Voir la fiche comme un salarié
            </Link>
          )}
        </div>
        <div className="w-full max-w-md">
          <StatutFormation id={f.id} statut={f.statut} />
        </div>
      </header>

      {f.statut !== "ARCHIVEE" && (
        <section className={CARTE} aria-labelledby="titre-fiche-edition" data-tour="formation-edition-fiche">
          <h3 id="titre-fiche-edition" className="mb-3 font-medium">
            Fiche formation
          </h3>
          <FormulaireFormation f={f} {...d} aCompleter={f.statut === "PUBLIEE" ? {} : erreursPublication({ ...f, formateur: f.formateur })} />
        </section>
      )}

      <section className={CARTE} aria-labelledby="titre-sessions-gestion" data-tour="formation-edition-sessions">
        <h3 id="titre-sessions-gestion" className="mb-3 flex items-center gap-2 font-medium">
          <CalendarDays size={16} aria-hidden="true" />
          Sessions ({f.sessions.length})
        </h3>
        <ul className="mb-4 space-y-3">
          {f.sessions.map((s) => (
            <li key={s.id} className="rounded-xl border border-bord p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium">
                  {date(s.dateDebut)}
                  {s.dateFin !== s.dateDebut && ` au ${date(s.dateFin)}`} · {s.places - s.placesRestantes}/{s.places} place(s) prise(s)
                </span>
                <BadgeEtatSession e={s.etat} />
              </div>
              {s.etat === "ANNULEE" ? (
                <p className="text-sm text-texte-2">Motif : {s.motifAnnulation}</p>
              ) : s.etat !== "TERMINEE" ? (
                <details>
                  <summary className="inline-flex min-h-10 cursor-pointer items-center text-sm underline">Modifier ou annuler</summary>
                  <div className="mt-2 space-y-4">
                    <FormulaireSession idFormation={f.id} s={s} />
                    <AnnulationSession id={s.id} motifs={motifs} />
                  </div>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
        {f.statut !== "ARCHIVEE" && (
          <details>
            <summary className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
              <Plus size={16} aria-hidden="true" />
              Ajouter une session
            </summary>
            <div className="mt-2">
              <FormulaireSession idFormation={f.id} />
            </div>
          </details>
        )}
      </section>
      <Historique evenements={historique} titre="Historique des modifications" />
    </article>
  );
}

async function Demandes() {
  const demandes = await lireDemandesTransmises();
  return (
    <section aria-labelledby="titre-demandes-rh" data-tour="formation-gestion-demandes-liste" className="space-y-3">
      <h2 id="titre-demandes-rh" className="font-titre text-lg font-semibold">
        Demandes d’inscription transmises ({demandes.length})
      </h2>
      <p className={`${CARTE} text-sm text-texte-2`}>Ces demandes deviennent des besoins de formation : leur arbitrage (validation, budget, convocation) sera traité dans le Lot 2 – Besoins et suivi.</p>
      <TableDemandes demandes={demandes} salarie vide="Aucune demande en attente." />
    </section>
  );
}

async function SuiviPropositions({ statut }: { statut?: string }) {
  const filtre = (STATUTS_PROPOSITION as readonly string[]).includes(statut ?? "") ? (statut as StatutProposition) : null;
  const liste = await lireToutesPropositions(filtre);
  return (
    <section aria-labelledby="titre-suivi" data-tour="formation-gestion-propositions-liste" className="space-y-3">
      <h2 id="titre-suivi" className="flex items-center gap-2 font-titre text-lg font-semibold">
        <ListChecks size={18} aria-hidden="true" />
        Suivi des propositions ({liste.length})
      </h2>
      <nav aria-label="Filtrer par statut" className="flex flex-wrap gap-1 text-sm">
        <Filtre href="/formation?onglet=gestion&vue=propositions" actif={!filtre} libelle="Toutes" />
        {STATUTS_PROPOSITION.filter((s) => s !== "BROUILLON").map((s) => (
          <Filtre key={s} href={`/formation?onglet=gestion&vue=propositions&statut=${s}`} actif={filtre === s} libelle={LIBELLES_STATUT_PROPOSITION[s]} />
        ))}
      </nav>
      {liste.length ? <ListePropositions liste={liste} auteur /> : <p className={`${CARTE} text-sm text-texte-2`}>Aucune proposition.</p>}
    </section>
  );
}

/** Journal RGPD (CF-60, BS-48, RC-49) : consultations des données d'autres salariés et exports, 200 derniers. */
async function Journal() {
  const lignes = await lireJournalConsultations();
  return (
    <section aria-labelledby="titre-journal" data-tour="formation-gestion-journal-bloc" className="space-y-3">
      <h2 id="titre-journal" className="font-titre text-lg font-semibold">
        Journal des consultations et exports ({lignes.length})
      </h2>
      <p className="text-sm text-texte-2">
        Consultations des formations, besoins et notes de compétences d’un autre salarié (une ligne par salarié consulté et par période de 30 minutes) et exports de données.
      </p>
      {lignes.length === 0 ? (
        <p className={`${CARTE} text-sm text-texte-2`}>Aucune consultation enregistrée.</p>
      ) : (
        <div className="relative overflow-x-auto rounded-2xl border border-bord">
          <table className="w-full text-sm">
            <caption className="sr-only">Journal des consultations et exports</caption>
            <thead className="bg-surface-2 text-left">
              <tr>
                <th scope="col" className="px-3 py-2">Date</th>
                <th scope="col" className="px-3 py-2">Auteur</th>
                <th scope="col" className="px-3 py-2">Action</th>
                <th scope="col" className="px-3 py-2">Salarié consulté</th>
                <th scope="col" className="px-3 py-2">Détail</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.id} className="border-t border-bord">
                  <td className="px-3 py-2 whitespace-nowrap">{dateHeure(l.creeLe)}</td>
                  <td className="px-3 py-2">{l.auteur}</td>
                  <td className="px-3 py-2">{LIBELLES_ACTION[l.action] ?? l.action}</td>
                  <td className="px-3 py-2">{l.salarie ?? "—"}</td>
                  <td className="px-3 py-2 text-texte-2">{l.nouvelle ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

async function Listes() {
  const listes = await lireListes(false);
  return (
    <section aria-labelledby="titre-listes" data-tour="formation-gestion-listes-bloc" className="space-y-4">
      <h2 id="titre-listes" className="font-titre text-lg font-semibold">
        Listes paramétrables
      </h2>
      <p className="text-sm text-texte-2">Une valeur désactivée n’est plus proposée à la saisie ; les formations qui l’utilisent la conservent. Les modalités sont fixes (présentiel, à distance en direct, e-learning, mixte).</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {TYPES_LISTE.map((t) => (
          <section key={t} className={CARTE} aria-labelledby={`titre-liste-${t}`}>
            <h3 id={`titre-liste-${t}`} className="mb-2 font-medium">
              {LIBELLES_TYPE_LISTE[t]} ({listes[t].length})
            </h3>
            <ul className="mb-3 space-y-2">
              {listes[t].map((e) => (
                <li key={e.id}>
                  <ElementListeForm type={t} e={e} />
                </li>
              ))}
            </ul>
            <ElementListeForm type={t} />
          </section>
        ))}
      </div>
    </section>
  );
}

function Filtre({ href, actif, libelle }: { href: string; actif: boolean; libelle: string }) {
  return (
    <Link href={href} aria-current={actif ? "true" : undefined} className={`rounded-lg px-2 py-1 ${actif ? "bg-surface-2 font-medium" : "text-texte-2 hover:text-texte"}`}>
      {libelle}
    </Link>
  );
}

function Retour() {
  return (
    <Link href="/formation?onglet=gestion" className="inline-flex min-h-10 items-center gap-1 text-sm text-texte-2 hover:text-texte">
      <ArrowLeft size={16} aria-hidden="true" />
      Formations
    </Link>
  );
}
