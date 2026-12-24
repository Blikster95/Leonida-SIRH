import { Suspense } from "react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { Info, Lightbulb } from "lucide-react";
import { aujourdhuiParis } from "@/core/outils";
import { exporterRealisations, lireJustificatif } from "../../donnees/actionsSuivi";
import { lireListes } from "../../donnees/catalogue";
import { lireValideursRh, type AccesFormation } from "../../donnees/droits";
import type { ParamsFormation } from "../../donnees/liens";
import { tracerConsultation } from "../../donnees/historique";
import { libelleService } from "../../donnees/services";
import { lireBesoins, lireEnveloppes, lireIndicateurs, lireJustificatifs, lireOptionsFormations, lirePropositionsEquipe, lireRealisations, lireServicesEquipe } from "../../donnees/suivi";
import { lireSalariesPerimetre } from "../../donnees/competences";
import { lireParametresFormation } from "../../donnees/parametres";
import { LIBELLES_STATUT_BESOIN, LIBELLES_STATUT_REALISATION, NATURES_JUSTIFICATIF, PRESENCES, SOURCES_BESOIN, STATUTS_REALISATION, type Justificatif, type Realisation, type StatutRealisation } from "../../donnees/typesSuivi";
import { LIBELLES_STATUT_PROPOSITION } from "../../donnees/types";
import { BadgeStatutRealisation } from "../BadgesSuivi";
import { BoutonFichier } from "../Telechargement";
import { CARTE, date, euros, heures } from "../styles";
import { AjouterJustificatif, ChangerEtat, FormulairePlanification, SupprimerJustificatif, TerminerModule } from "./ActionsRealisation";
import { FiltresGet } from "./FiltresGet";
import { ListeBesoins } from "./Besoins";
import { Barres, Jauge } from "./Graphiques";
import { Filtre, SousNav } from "./SousNav";

/*
 * Onglet « Suivi » (Lot 2, F2-10 à F2-19, F2-28 à F2-31) :
 *   - Mes formations (salarié, sans aucun coût) ;
 *   - Mon équipe (manager : formations de ses N-1, coût par participant, indicateurs) ;
 *   - Pilotage (équipe formation : regroupement en sessions, liste d'attente, états, indicateurs, exports).
 */

type Vue = "mes" | "equipe" | "pilotage";
const dateFiltre = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const statutFiltre = (v?: string) => (STATUTS_REALISATION.includes(v as StatutRealisation) ? (v as StatutRealisation) : null);
const lien = (p: Record<string, string | number | undefined>) =>
  `/formation?${new URLSearchParams(Object.entries({ onglet: "suivi", ...p }).filter(([, v]) => v !== undefined && v !== "") as [string, string][])}`;

export async function Suivi({ acces, params }: { acces: AccesFormation; params: ParamsFormation }) {
  const vues: { cle: Vue; libelle: string; ok: boolean }[] = [
    { cle: "mes", libelle: "Mes formations", ok: true },
    { cle: "equipe", libelle: "Mon équipe", ok: acces.manager },
    { cle: "pilotage", libelle: "Pilotage", ok: acces.gestion },
  ];
  const vue = vues.find((v) => v.cle === params.vue && v.ok)?.cle ?? "mes";
  const annee = Number(params.annee) || Number(aujourdhuiParis().slice(0, 4));
  return (
    <div>
      <SousNav libelle="Rubriques du suivi" tour="formation-suivi" liens={vues.filter((v) => v.ok).map((v) => ({ cle: v.cle, href: lien({ vue: v.cle }), libelle: v.libelle, actif: v.cle === vue }))} />
      <Suspense key={vue} fallback={<ChargementContenu />}>
        {vue === "mes" ? <MesFormations acces={acces} /> : vue === "equipe" ? <MonEquipe acces={acces} annee={annee} params={params} /> : <Pilotage acces={acces} params={params} annee={annee} />}
      </Suspense>
    </div>
  );
}

async function MesFormations({ acces }: { acces: AccesFormation }) {
  const [lignes, besoins] = await Promise.all([lireRealisations(acces, "mes"), lireBesoins(acces, "mes")]);
  const justificatifs = await lireJustificatifs(lignes.map((r) => r.id));
  const aVenir = lignes.filter((r) => ["A_PLANIFIER", "PLANIFIE", "EN_COURS", "REPORTE"].includes(r.statut));
  const passees = lignes.filter((r) => !aVenir.includes(r));
  return (
    <div className="space-y-6">
      <p className="flex items-start gap-2 text-sm text-texte-2">
        <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        Vos formations acceptées, leur planification et votre historique. Une formation terminée ne modifie pas vos notes de compétences.
      </p>
      <section aria-labelledby="titre-mes-besoins" data-tour="formation-suivi-besoins" className="space-y-2">
        <h2 id="titre-mes-besoins" className="font-titre text-lg font-semibold">
          Mes besoins et demandes ({besoins.length})
        </h2>
        <ListeBesoins besoins={besoins} couts={false} vide="Aucun besoin vous concernant. Utilisez « Demander à m’inscrire » depuis le catalogue." />
      </section>
      <Bloc tour="formation-suivi-a-venir" titre="En cours et à venir" lignes={aVenir} vide="Aucune formation planifiée. Vos demandes acceptées apparaîtront ici." salarie />
      <Bloc tour="formation-suivi-historique" titre="Historique" lignes={passees} vide="Aucune formation terminée pour le moment." salarie justificatifs={justificatifs} />
    </div>
  );
}

async function MonEquipe({ acces, annee, params }: { acces: AccesFormation; annee: number; params: ParamsFormation }) {
  const statut = statutFiltre(params.statut);
  const collaborateur = Number(params.collaborateur) > 0 ? Number(params.collaborateur) : null;
  const du = dateFiltre(params.du);
  const au = dateFiltre(params.au);
  const filtresEcran = { annee: du || au ? null : annee, statut, collaborateur, du, au };
  const [toutes, lignes, personnes, servicesEquipe, p] = await Promise.all([
    lireRealisations(acces, "equipe", { annee }),
    lireRealisations(acces, "equipe", filtresEcran),
    lireSalariesPerimetre(acces, "equipe"),
    lireServicesEquipe(acces.utilisateur.id),
    lireParametresFormation(),
  ]);
  const ids = [...new Set(toutes.flatMap((r) => r.idCollaborateur ?? []))];
  const [enveloppes, indic, propositions] = await Promise.all([
    acces.voirCouts ? lireEnveloppes(annee, servicesEquipe) : [],
    lireIndicateurs(annee, ids.length ? ids : [-1]),
    lirePropositionsEquipe(acces.utilisateur.id),
    tracerConsultation({ auteur: acces.utilisateur.id, idSalaries: ids, action: "CONSULTATION_FORMATIONS", detail: `Suivi – Mon équipe (${annee})` }),
  ]);
  return (
    <div className="space-y-6">
      <Indicateurs indic={indic} lignes={toutes} voirCouts={acces.voirCouts} annee={annee} />
      {enveloppes.length > 0 && (
        <section aria-labelledby="titre-jauge-equipe" data-tour="formation-suivi-jauge" className={CARTE}>
          <h2 id="titre-jauge-equipe" className="mb-3 font-medium">
            Budget formation de mon équipe – {annee}
          </h2>
          <ul className="grid gap-5 md:grid-cols-2">
            {enveloppes.map((e) => (
              <li key={e.codeService}>
                <Jauge e={e} />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-texte-2">Attention à partir de {p.budgetSeuilAlerte} % ; au-delà de 100 %, dérogation RH.</p>
        </section>
      )}
      <FiltresGet
        libelle="Filtres des formations de mon équipe"
        fixes={{ onglet: "suivi", vue: "equipe", annee }}
        champs={[
          { type: "select", nom: "statut", libelle: "État", valeur: statut, options: STATUTS_REALISATION.map((s) => [s, LIBELLES_STATUT_REALISATION[s]]) },
          { type: "select", nom: "collaborateur", libelle: "Salarié", valeur: collaborateur ? String(collaborateur) : null, options: personnes.map((x) => [String(x.id), x.nom]) },
          { type: "date", nom: "du", libelle: "Début à partir du", valeur: du },
          { type: "date", nom: "au", libelle: "Début jusqu’au", valeur: au },
        ]}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <BoutonFichier charger={exporterRealisations.bind(null, "xlsx", "equipe", annee, filtresEcran)} libelle="Excel" />
        <BoutonFichier charger={exporterRealisations.bind(null, "csv", "equipe", annee, filtresEcran)} libelle="CSV" />
      </div>
      <Bloc tour="formation-suivi-liste" titre={`Formations de mon équipe (${annee})`} lignes={lignes} vide="Aucune formation pour votre équipe cette année." couts={acces.voirCouts} />
      <PropositionsInfo propositions={propositions} />
    </div>
  );
}

async function Pilotage({ acces, params, annee }: { acces: AccesFormation; params: ParamsFormation; annee: number }) {
  const statut = statutFiltre(params.statut);
  const attente = params.attente === "1";
  const theme = Number(params.theme) > 0 ? Number(params.theme) : null;
  const source = params.source && params.source in SOURCES_BESOIN ? params.source : null;
  const du = dateFiltre(params.du);
  const au = dateFiltre(params.au);
  const service = params.service || null;
  const filtresEcran = { statut, service, theme, source, du, au, annee: statut === "A_PLANIFIER" || attente || du || au ? null : annee, attente: attente ? true : undefined };
  const [lignes, toutes, indic, formations, propositions, listes, equipe, nomsEquipe] = await Promise.all([
    lireRealisations(acces, "tous", filtresEcran),
    lireRealisations(acces, "tous", { annee, service, theme, source }),
    lireIndicateurs(annee, null, service, { theme, source }),
    lireOptionsFormations(),
    lirePropositionsEquipe(null),
    lireListes(),
    lireValideursRh(),
    lireSalariesPerimetre(acces, "tous"),
  ]);
  const [justificatifs] = await Promise.all([
    lireJustificatifs(lignes.map((r) => r.id)),
    tracerConsultation({ auteur: acces.utilisateur.id, idSalaries: lignes.map((r) => r.idCollaborateur), action: "CONSULTATION_FORMATIONS", detail: `Suivi – Pilotage RH (${annee})` }),
  ]);
  const charges = equipe.map((x) => ({ id: x.id, nom: nomsEquipe.find((n) => n.id === x.id)?.nom ?? `#${x.id}` }));
  const filtresConserves = { theme: theme ?? undefined, source: source ?? undefined, du: du ?? undefined, au: au ?? undefined };
  const sessions = formations.filter((f) => f.sessions.length).map((f) => ({ formation: f.intitule, options: f.sessions }));
  const services = [...new Set(toutes.map((r) => r.codeService))].sort();
  return (
    <div className="space-y-6">
      <FiltresGet
        libelle="Filtres du tableau de bord et des formations"
        fixes={{ onglet: "suivi", vue: "pilotage", annee, statut: statut ?? undefined, service: service ?? undefined }}
        champs={[
          { type: "select", nom: "theme", libelle: "Thème", valeur: theme ? String(theme) : null, options: listes.THEME.map((t) => [String(t.id), t.libelle]) },
          { type: "select", nom: "source", libelle: "Source du besoin", valeur: source, options: Object.entries(SOURCES_BESOIN) },
          { type: "date", nom: "du", libelle: "Début à partir du", valeur: du },
          { type: "date", nom: "au", libelle: "Début jusqu’au", valeur: au },
        ]}
      />
      <Indicateurs indic={indic} lignes={toutes} voirCouts={acces.voirCouts} annee={annee} />
      <section className={CARTE} aria-labelledby="titre-planif" data-tour="formation-suivi-planifier">
        <h2 id="titre-planif" className="mb-2 font-medium">
          Regrouper et planifier
        </h2>
        <FormulairePlanification sessions={sessions} charges={charges} moi={acces.utilisateur.id} />
      </section>
      <section aria-labelledby="titre-pilotage" data-tour="formation-suivi-liste" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titre-pilotage" className="font-titre text-lg font-semibold">
            Formations planifiées et suivies ({lignes.length})
          </h2>
          <div className="flex gap-2">
            <BoutonFichier charger={exporterRealisations.bind(null, "xlsx", "tous", annee, filtresEcran)} libelle="Excel" />
            <BoutonFichier charger={exporterRealisations.bind(null, "csv", "tous", annee, filtresEcran)} libelle="CSV" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrer par état">
          <Filtre href={lien({ vue: "pilotage", annee, service: service ?? undefined, ...filtresConserves })} actif={!statut && !attente} libelle="Tous" />
          {STATUTS_REALISATION.map((s) => (
            <Filtre key={s} href={lien({ vue: "pilotage", statut: s, annee, service: service ?? undefined, ...filtresConserves })} actif={statut === s} libelle={LIBELLES_STATUT_REALISATION[s]} />
          ))}
          <Filtre href={lien({ vue: "pilotage", attente: 1 })} actif={attente} libelle="Liste d’attente" />
        </div>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrer par équipe">
          <Filtre href={lien({ vue: "pilotage", statut: statut ?? undefined, annee, ...filtresConserves })} actif={!params.service} libelle="Toutes les équipes" />
          {services.map((s) => (
            <Filtre key={s} href={lien({ vue: "pilotage", statut: statut ?? undefined, service: s, annee, ...filtresConserves })} actif={params.service === s} libelle={libelleService(s)} />
          ))}
        </div>
        <TableRealisations lignes={lignes} couts={acces.voirCouts} gestion justificatifs={justificatifs} />
      </section>
      <PropositionsInfo propositions={propositions} />
    </div>
  );
}

function Indicateurs({ indic, lignes, voirCouts, annee }: { indic: Awaited<ReturnType<typeof lireIndicateurs>>; lignes: Realisation[]; voirCouts: boolean; annee: number }) {
  const n = (s: StatutRealisation) => indic.realisations.find((r) => r.statut === s)?.n ?? 0;
  const besoins = indic.besoins.reduce((s, b) => s + b.n, 0);
  const cout = lignes.filter((r) => ["PLANIFIE", "EN_COURS", "TERMINE"].includes(r.statut) && !r.listeAttente).reduce((s, r) => s + (r.statut === "TERMINE" ? (r.coutReel ?? r.coutPrevu ?? 0) : (r.coutPrevu ?? 0)), 0);
  const tuiles = [
    { t: `Besoins exprimés ${annee}`, v: String(besoins) },
    { t: "À planifier", v: String(n("A_PLANIFIER")) },
    { t: "Planifiées / en cours", v: String(n("PLANIFIE") + n("EN_COURS")) },
    { t: "Terminées", v: String(n("TERMINE")) },
    { t: "Taux de réalisation", v: `${indic.tauxRealisation} %` },
    { t: "Heures de formation", v: heures(indic.heures) },
    ...(voirCouts ? [{ t: "Montant engagé", v: euros(cout) }] : []),
  ];
  return (
    <section aria-label="Indicateurs" data-tour="formation-suivi-indicateurs" className="space-y-4">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {tuiles.map((x) => (
          <li key={x.t} className={CARTE}>
            <p className="text-xs text-texte-2">{x.t}</p>
            <p className="font-titre text-2xl font-semibold tabular-nums">{x.v}</p>
          </li>
        ))}
      </ul>
      {indic.besoins.length > 0 && (
        <div className={CARTE}>
          <Barres id="graph-besoins-statut" titre={`Besoins ${annee} par statut`} donnees={indic.besoins.map((b) => ({ cle: LIBELLES_STATUT_BESOIN[b.statut], valeur: b.n }))} />
        </div>
      )}
    </section>
  );
}

function Bloc({ tour, titre, lignes, vide, salarie = false, couts = false, justificatifs }: { tour: string; titre: string; lignes: Realisation[]; vide: string; salarie?: boolean; couts?: boolean; justificatifs?: Map<number, Justificatif[]> }) {
  return (
    <section aria-label={titre} data-tour={tour} className="space-y-2">
      <h2 className="font-titre text-lg font-semibold">{titre}</h2>
      {lignes.length === 0 ? <p className={`${CARTE} text-sm text-texte-2`}>{vide}</p> : <TableRealisations lignes={lignes} couts={couts} salarie={salarie} justificatifs={justificatifs} />}
    </section>
  );
}

function TableRealisations({ lignes, couts, gestion = false, salarie = false, justificatifs }: { lignes: Realisation[]; couts: boolean; gestion?: boolean; salarie?: boolean; justificatifs?: Map<number, Justificatif[]> }) {
  if (!lignes.length) return <p className={`${CARTE} text-sm text-texte-2`}>Aucune ligne pour ces critères.</p>;
  return (
    <div className="relative overflow-x-auto rounded-2xl border border-bord">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Formations planifiées</caption>
        <thead className="bg-surface text-texte-2">
          <tr>
            {gestion && (
              <th scope="col" className="px-3 py-2 font-medium">
                <span className="sr-only">Sélection pour planification</span>
              </th>
            )}
            {!salarie && <th scope="col" className="px-3 py-2 font-medium">Salarié</th>}
            <th scope="col" className="px-3 py-2 font-medium">Formation</th>
            <th scope="col" className="px-3 py-2 font-medium">État</th>
            <th scope="col" className="px-3 py-2 font-medium">Dates</th>
            {couts && <th scope="col" className="px-3 py-2 font-medium">Coût / participant</th>}
            <th scope="col" className="px-3 py-2 font-medium">Détail</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((r) => (
            <tr key={r.id} className="border-t border-bord align-top">
              {gestion && (
                <td className="px-3 py-2">
                  {["A_PLANIFIER", "REPORTE", "PLANIFIE"].includes(r.statut) && (
                    <input type="checkbox" name="realisations" value={r.id} form="form-planif" className="size-4" aria-label={`Sélectionner ${r.salarie} – ${r.intitule}`} />
                  )}
                </td>
              )}
              {!salarie && (
                <th scope="row" className="px-3 py-2 font-normal">
                  {r.salarie}
                  <span className="block text-xs text-texte-2">{libelleService(r.codeService)}</span>
                </th>
              )}
              <td className="px-3 py-2">
                {r.idFormation ? (
                  <Link href={`/formation?formation=${r.idFormation}`} className="underline-offset-2 hover:underline">
                    {r.intitule}
                  </Link>
                ) : (
                  r.intitule
                )}
                {r.referenceBesoin && (
                  <Link href={`/formation?onglet=besoins&besoin=${r.idBesoin}`} className="block text-xs text-texte-2 underline-offset-2 hover:underline">
                    {r.referenceBesoin}
                  </Link>
                )}
              </td>
              <td className="px-3 py-2">
                <BadgeStatutRealisation s={r.statut} attente={r.listeAttente} />
                {r.motifArret && <span className="mt-1 block text-xs text-texte-2">Motif : {r.motifArret}</span>}
              </td>
              <td className="px-3 py-2 text-texte-2">
                {r.dateDebut ? `${date(r.dateDebut)}${r.dateFinPrevue && r.dateFinPrevue !== r.dateDebut ? ` → ${date(r.dateFinPrevue)}` : ""}` : "À définir"}
                {r.termineLe && <span className="block text-xs">Terminé le {date(r.termineLe)}</span>}
              </td>
              {couts && (
                <td className="px-3 py-2 tabular-nums">
                  {euros(r.coutReel ?? r.coutPrevu)}
                  {r.horsEnveloppe && <span className="block text-xs text-texte-2">Hors enveloppe</span>}
                </td>
              )}
              <td className="px-3 py-2">
                {gestion ? (
                  <div className="space-y-2">
                    <ChangerEtat id={r.id} statut={r.statut} voirCouts={couts} />
                    <ListeJustificatifs liste={justificatifs?.get(r.id) ?? []} gestion />
                    <AjouterJustificatif id={r.id} />
                  </div>
                ) : salarie && r.moduleInterne && ["PLANIFIE", "EN_COURS"].includes(r.statut) ? (
                  <TerminerModule id={r.id} />
                ) : (
                  <>
                    <span className="text-xs text-texte-2">{r.presence ? `Présence : ${PRESENCES[r.presence as keyof typeof PRESENCES] ?? r.presence}` : r.dureeHeures ? heures(r.dureeHeures) : ""}</span>
                    {salarie && <ListeJustificatifs liste={justificatifs?.get(r.id) ?? []} />}
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Justificatifs d'une formation (attestation, émargement, certificat) : téléchargement, suppression par l'équipe formation. */
function ListeJustificatifs({ liste, gestion = false }: { liste: Justificatif[]; gestion?: boolean }) {
  if (!liste.length) return null;
  return (
    <ul className="space-y-1 text-xs" aria-label="Justificatifs">
      {liste.map((j) => (
        <li key={j.id} className="flex items-center gap-1">
          <span className="text-texte-2">{NATURES_JUSTIFICATIF[j.nature]} :</span>
          <BoutonFichier charger={lireJustificatif.bind(null, j.id)} libelle={j.nom} ouvrir compact />
          {gestion && <SupprimerJustificatif id={j.id} nom={j.nom} />}
        </li>
      ))}
    </ul>
  );
}

/** Propositions e-learning d'experts, affichées pour information (lien Lot 1). */
function PropositionsInfo({ propositions }: { propositions: Awaited<ReturnType<typeof lirePropositionsEquipe>> }) {
  if (!propositions.length) return null;
  return (
    <section className={CARTE} aria-labelledby="titre-prop-info">
      <h2 id="titre-prop-info" className="mb-2 flex items-center gap-2 font-medium">
        <Lightbulb size={16} aria-hidden="true" />
        Propositions e-learning d’experts (pour information)
      </h2>
      <ul className="space-y-1 text-sm">
        {propositions.map((p) => (
          <li key={p.id}>
            <Link href={`/formation?onglet=propositions&proposition=${p.id}`} className="underline-offset-2 hover:underline">
              {p.titre}
            </Link>
            <span className="text-texte-2">
              {" "}
              · {p.auteur} · {p.competence} · {LIBELLES_STATUT_PROPOSITION[p.statut]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
