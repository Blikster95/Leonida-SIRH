import { Suspense } from "react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ArrowLeft, Info } from "lucide-react";
import { exporterBesoins } from "../../donnees/actionsBesoins";
import { lireEquipe, type AccesFormation } from "../../donnees/droits";
import { lireHistorique, tracerConsultation } from "../../donnees/historique";
import type { ParamsFormation } from "../../donnees/liens";
import { lireSalariesPerimetre } from "../../donnees/competences";
import { libelleService } from "../../donnees/services";
import { lireServicesPresents } from "../../donnees/competences";
import { lireBesoin, lireBesoins, lireBesoinsAValider, lireCompetencesActives, lireManagersPresents, lireOptionsFormations, type Perimetre } from "../../donnees/suivi";
import { MOTIFS_BESOIN, PRIORITES, SOURCES_BESOIN, STATUTS_BESOIN, LIBELLES_STATUT_BESOIN, type BesoinResume, type StatutBesoin } from "../../donnees/typesSuivi";
import { BadgePriorite, BadgeStatutBesoin } from "../BadgesSuivi";
import { Historique } from "../Historique";
import { BoutonFichier } from "../Telechargement";
import { BOUTON, BOUTON_PRINCIPAL, CARTE, date, dateHeure, euros } from "../styles";
import { AnnulerBesoin, DecisionBesoin } from "./ActionsBesoin";
import { FormulaireBesoin } from "./FormulaireBesoin";
import { FiltresGet } from "./FiltresGet";
import { Filtre, SousNav } from "./SousNav";

const dateFiltre = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

/*
 * Onglet « Besoins » (Lot 2, F2-01 à F2-09) : mes besoins, besoins de mon équipe, file « À valider »,
 * vue globale de l'équipe formation, saisie et fiche détaillée (circuit, commentaires, historique).
 */

type Vue = "mes" | "equipe" | "avalider" | "tous" | "nouveau";
const lien = (p: Record<string, string | number | undefined>) =>
  `/formation?${new URLSearchParams(Object.entries({ onglet: "besoins", ...p }).filter(([, v]) => v !== undefined && v !== "") as [string, string][])}`;

export async function Besoins({ acces, params }: { acces: AccesFormation; params: ParamsFormation }) {
  const aValider = await lireBesoinsAValider(acces);
  const peutSaisir = acces.manager || acces.gestion;
  const vues: { cle: Vue; libelle: string; ok: boolean; compteur?: number }[] = [
    { cle: "mes", libelle: "Mes besoins", ok: true },
    { cle: "equipe", libelle: "Mon équipe", ok: acces.manager },
    { cle: "avalider", libelle: "À valider", ok: acces.manager || acces.gestion, compteur: aValider.length },
    { cle: "tous", libelle: "Tous les besoins", ok: acces.gestion },
    { cle: "nouveau", libelle: "Nouveau besoin", ok: peutSaisir },
  ];
  const defaut: Vue = aValider.length ? "avalider" : "mes";
  const demandee = vues.find((v) => v.cle === params.vue && v.ok)?.cle ?? defaut;
  const idBesoin = Number(params.besoin);

  let contenu: React.ReactNode;
  const fiche = Number.isSafeInteger(idBesoin) && idBesoin > 0;
  if (fiche) contenu = <FicheBesoin acces={acces} id={idBesoin} modifier={params.nouvelle === "1"} />;
  else if (demandee === "nouveau") contenu = <NouveauBesoin acces={acces} competence={params.competence} />;
  else if (demandee === "avalider") contenu = <AValider acces={acces} besoins={aValider} />;
  else contenu = <ListeFiltree acces={acces} perimetre={demandee as Perimetre} params={params} />;

  return (
    <div>
      <SousNav
        libelle="Rubriques des besoins"
        tour="formation-besoins"
        liens={vues.filter((v) => v.ok).map((v) => ({ cle: v.cle, href: lien({ vue: v.cle }), libelle: v.libelle, actif: !idBesoin && v.cle === demandee, compteur: v.compteur }))}
      />
      <Suspense key={fiche ? `besoin-${idBesoin}` : demandee} fallback={<ChargementContenu />}>
        {contenu}
      </Suspense>
    </div>
  );
}

async function AValider({ acces, besoins }: { acces: AccesFormation; besoins: Awaited<ReturnType<typeof lireBesoinsAValider>> }) {
  await tracerConsultation({ auteur: acces.utilisateur.id, idSalaries: besoins.flatMap((b) => b.beneficiaires.map((x) => x.id)), action: "CONSULTATION_BESOIN", detail: "Besoins à valider" });
  return (
    <div data-tour="formation-besoins-a-valider">
      <ListeBesoins besoins={besoins} couts={acces.voirCouts} vide="Aucun besoin en attente de votre validation." />
    </div>
  );
}

async function ListeFiltree({ acces, perimetre, params }: { acces: AccesFormation; perimetre: Perimetre; params: ParamsFormation }) {
  const statut = STATUTS_BESOIN.includes(params.statut as StatutBesoin) ? (params.statut as StatutBesoin) : null;
  const filtres = {
    statut,
    service: params.service || null,
    manager: Number(params.manager) > 0 ? Number(params.manager) : null,
    priorite: params.priorite && params.priorite in PRIORITES ? params.priorite : null,
    source: params.source && params.source in SOURCES_BESOIN ? params.source : null,
    competence: params.competence || null,
    du: dateFiltre(params.du),
    au: dateFiltre(params.au),
  };
  const [besoins, services, managers, competences] = await Promise.all([
    lireBesoins(acces, perimetre, filtres),
    perimetre === "mes" ? [] : lireServicesPresents(),
    perimetre === "tous" ? lireManagersPresents() : [],
    perimetre === "mes" ? [] : lireCompetencesActives(),
  ]);
  const conserves = { statut: statut ?? undefined, service: filtres.service ?? undefined, manager: filtres.manager ?? undefined, priorite: filtres.priorite ?? undefined, source: filtres.source ?? undefined, competence: filtres.competence ?? undefined, du: filtres.du ?? undefined, au: filtres.au ?? undefined };
  const couts = perimetre !== "mes" && acces.voirCouts;
  await tracerConsultation({ auteur: acces.utilisateur.id, idSalaries: besoins.flatMap((b) => b.beneficiaires.map((x) => x.id)), action: "CONSULTATION_BESOIN", detail: perimetre === "equipe" ? "Liste des besoins de mon équipe" : "Liste de tous les besoins" });
  return (
    <section aria-labelledby="titre-besoins" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titre-besoins" className="font-titre text-lg font-semibold">
          {perimetre === "mes" ? "Mes besoins de formation" : perimetre === "equipe" ? "Besoins de mon équipe" : "Tous les besoins"} ({besoins.length})
        </h2>
        <div data-tour="formation-besoins-exports" className="flex gap-2">
          <BoutonFichier charger={exporterBesoins.bind(null, "xlsx", perimetre, filtres)} libelle="Excel" />
          <BoutonFichier charger={exporterBesoins.bind(null, "csv", perimetre, filtres)} libelle="CSV" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrer par statut" data-tour="formation-besoins-statuts">
        <Filtre href={lien({ ...conserves, vue: perimetre, statut: undefined })} actif={!statut} libelle="Tous" />
        {STATUTS_BESOIN.map((s) => (
          <Filtre key={s} href={lien({ ...conserves, vue: perimetre, statut: s })} actif={statut === s} libelle={LIBELLES_STATUT_BESOIN[s]} />
        ))}
      </div>
      {perimetre !== "mes" && (
        <FiltresGet
          libelle="Filtres des besoins"
          fixes={{ onglet: "besoins", vue: perimetre, statut: statut ?? undefined }}
          champs={[
            { type: "select", nom: "service", libelle: "Service", valeur: filtres.service, options: services.map((x) => [x.code, x.libelle]) },
            ...(perimetre === "tous" ? [{ type: "select" as const, nom: "manager", libelle: "Manager", valeur: filtres.manager ? String(filtres.manager) : null, options: managers.map((m) => [String(m.id), m.nom] as [string, string]) }] : []),
            { type: "select", nom: "priorite", libelle: "Priorité", valeur: filtres.priorite, options: Object.entries(PRIORITES) },
            { type: "select", nom: "source", libelle: "Source", valeur: filtres.source, options: Object.entries(SOURCES_BESOIN) },
            { type: "select", nom: "competence", libelle: "Compétence", valeur: filtres.competence, options: competences.map((c) => [c, c]), tous: "Toutes" },
            { type: "date", nom: "du", libelle: "Soumis à partir du", valeur: filtres.du },
            { type: "date", nom: "au", libelle: "Soumis jusqu’au", valeur: filtres.au },
          ]}
        />
      )}
      <div data-tour="formation-besoins-liste">
        <ListeBesoins besoins={besoins} couts={couts} vide={perimetre === "mes" ? "Aucun besoin vous concernant. Utilisez « Demander à m’inscrire » depuis le catalogue." : "Aucun besoin pour ces critères."} />
      </div>
    </section>
  );
}

export function ListeBesoins({ besoins, couts, vide }: { besoins: BesoinResume[]; couts: boolean; vide: string }) {
  if (!besoins.length) return <p className={`${CARTE} text-sm text-texte-2`}>{vide}</p>;
  return (
    <div className="relative overflow-x-auto rounded-2xl border border-bord">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Besoins de formation</caption>
        <thead className="bg-surface text-texte-2">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Besoin</th>
            <th scope="col" className="px-3 py-2 font-medium">Bénéficiaires</th>
            <th scope="col" className="px-3 py-2 font-medium">Statut</th>
            <th scope="col" className="px-3 py-2 font-medium">Priorité</th>
            <th scope="col" className="px-3 py-2 font-medium">Source</th>
            {couts && <th scope="col" className="px-3 py-2 font-medium">Coût / pers.</th>}
            <th scope="col" className="px-3 py-2 font-medium">Soumis le</th>
          </tr>
        </thead>
        <tbody>
          {besoins.map((b) => (
            <tr key={b.id} className="border-t border-bord align-top">
              <th scope="row" className="px-3 py-2 font-normal">
                <Link href={lien({ besoin: b.id })} className="font-medium underline-offset-2 hover:underline">
                  {b.intitule}
                </Link>
                <span className="block text-xs text-texte-2">
                  {b.reference}
                  {b.competence ? ` · ${b.competence}` : ""}
                </span>
              </th>
              <td className="px-3 py-2">
                {b.beneficiaires.slice(0, 3).map((x) => x.nom).join(", ")}
                {b.beneficiaires.length > 3 && <span className="text-texte-2"> +{b.beneficiaires.length - 3}</span>}
              </td>
              <td className="px-3 py-2">
                <BadgeStatutBesoin s={b.statut} />
              </td>
              <td className="px-3 py-2">
                <BadgePriorite p={b.priorite} />
              </td>
              <td className="px-3 py-2 text-texte-2">{SOURCES_BESOIN[b.source]}</td>
              {couts && <td className="px-3 py-2 tabular-nums">{euros(b.coutEstime)}</td>}
              <td className="px-3 py-2 text-texte-2">{b.soumisLe ? date(b.soumisLe) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function personnesSaisie(acces: AccesFormation) {
  if (acces.gestion) return (await lireSalariesPerimetre(acces, "tous")).map((p) => ({ id: p.id, nom: p.nom, detail: p.service }));
  const equipe = (await lireEquipe(acces.utilisateur.id)).map((p) => ({ id: p.id, nom: p.nom, detail: `${libelleService(p.codeService)} · ${p.contrat}` }));
  return [{ id: acces.utilisateur.id, nom: `${acces.utilisateur.prenom} (moi : validation par mon N+1)`, detail: libelleService(acces.codeService) }, ...equipe];
}

async function NouveauBesoin({ acces, competence }: { acces: AccesFormation; competence?: string }) {
  const [personnes, formations, competences] = await Promise.all([personnesSaisie(acces), lireOptionsFormations(), lireCompetencesActives()]);
  return (
    <section aria-labelledby="titre-nouveau" data-tour="formation-besoins-formulaire" className={CARTE}>
      <h2 id="titre-nouveau" className="mb-3 font-titre text-lg font-semibold">
        Exprimer un besoin de formation
      </h2>
      <FormulaireBesoin
        personnes={personnes}
        formations={formations}
        competences={competences}
        voirCouts={acces.voirCouts}
        prerempli={competence ? { competence, intitule: `Montée en compétence : ${competence}`.slice(0, 150), justification: `Écart constaté sur la compétence « ${competence} » (référentiel de compétences).` } : undefined}
      />
    </section>
  );
}

async function FicheBesoin({ acces, id, modifier }: { acces: AccesFormation; id: number; modifier: boolean }) {
  const b = await lireBesoin(id, acces);
  if (!b) return <p className={`${CARTE} text-sm`}>Besoin introuvable ou hors de votre périmètre.</p>;
  await tracerConsultation({ auteur: acces.utilisateur.id, idSalaries: b.beneficiaires.map((x) => x.id), action: "CONSULTATION_BESOIN", detail: `Fiche du besoin ${b.reference} « ${b.intitule} »` });
  const auteur = b.idDemandeur === acces.utilisateur.id;
  const concerne = b.beneficiaires.some((x) => x.id === acces.utilisateur.id);
  const etapeManager = b.statut === "SOUMIS" && b.idValideurManager === acces.utilisateur.id && !concerne;
  const etapeRh = acces.gestion && !concerne && (b.statut === "VALIDE_MANAGER" || (b.statut === "SOUMIS" && b.idValideurManager === null));
  const modifiable = auteur && ["BROUILLON", "A_COMPLETER"].includes(b.statut) && b.source !== "INSCRIPTION";
  const [historique, personnes, formations, competences] = await Promise.all([
    lireHistorique("BESOIN", id),
    modifier && modifiable ? personnesSaisie(acces) : Promise.resolve([]),
    modifier && modifiable ? lireOptionsFormations() : Promise.resolve([]),
    modifier && modifiable ? lireCompetencesActives() : Promise.resolve([]),
  ]);
  const circuit = b.idValideurManager ? `${b.valideurManager ?? "Manager"} puis RH` : "RH uniquement (pas de manager direct)";
  return (
    <div className="space-y-4">
      <Link href={lien({})} className="inline-flex min-h-10 items-center gap-1 text-sm text-texte-2 hover:text-texte">
        <ArrowLeft size={16} aria-hidden="true" />
        Retour aux besoins
      </Link>
      <article className={CARTE} aria-labelledby="titre-besoin" data-tour="formation-besoin-fiche">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs text-texte-2">{b.reference}</p>
            <h2 id="titre-besoin" className="font-titre text-xl font-semibold">
              {b.intitule}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <BadgeStatutBesoin s={b.statut} />
            <BadgePriorite p={b.priorite} />
          </div>
        </div>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <Ligne t="Bénéficiaires" v={b.beneficiaires.map((x) => `${x.nom} (${libelleService(x.service)})`).join(", ")} />
          <Ligne t="Demandeur" v={`${b.demandeur} · ${SOURCES_BESOIN[b.source]}`} />
          <Ligne t="Circuit de validation" v={circuit} />
          <Ligne t="Motif" v={MOTIFS_BESOIN[b.motif]} />
          <Ligne t="Compétence" v={b.competence ?? "—"} />
          <Ligne t="Période souhaitée" v={b.periode ?? "—"} />
          {b.dateSession && <Ligne t="Session demandée" v={date(b.dateSession)} />}
          {b.coutEstime !== null && <Ligne t="Coût estimé / participant" v={`${euros(b.coutEstime)}${b.horsEnveloppe ? " · hors enveloppe" : ""}`} />}
          {b.soumisLe && <Ligne t="Soumis le" v={dateHeure(b.soumisLe)} />}
          {b.charge && <Ligne t="Chargé de formation" v={b.charge} />}
        </dl>
        {b.justification && (
          <p className="mt-3 text-sm">
            <span className="font-medium">Justification : </span>
            {b.justification}
          </p>
        )}
        {(b.commentaireManager || b.commentaireRh) && (
          <div className="mt-3 space-y-1 rounded-xl border border-bord p-3 text-sm">
            {b.commentaireManager && <p><span className="font-medium">Manager :</span> {b.commentaireManager}</p>}
            {b.commentaireRh && <p><span className="font-medium">RH :</span> {b.commentaireRh}</p>}
          </div>
        )}
        {b.statut === "A_COMPLETER" && auteur && (
          <p className="mt-3 flex items-start gap-2 text-sm text-alerte">
            <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            Un complément est demandé : modifiez le besoin puis soumettez-le à nouveau.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {modifiable && !modifier && (
            <Link href={`${lien({ besoin: id })}&nouvelle=1`} className={BOUTON_PRINCIPAL}>
              Modifier / compléter
            </Link>
          )}
          {auteur && ["BROUILLON", "SOUMIS", "VALIDE_MANAGER", "A_COMPLETER"].includes(b.statut) && <AnnulerBesoin id={id} />}
          {b.statut === "ACCEPTE" && (
            <Link href="/formation?onglet=suivi" className={BOUTON}>
              Voir la planification
            </Link>
          )}
        </div>
      </article>
      {modifier && modifiable && (
        <section className={CARTE} aria-label="Modifier le besoin">
          <FormulaireBesoin personnes={personnes} formations={formations} competences={competences} besoin={b} voirCouts={acces.voirCouts} />
        </section>
      )}
      {(acces.manager || acces.gestion) && (
        <section className={etapeManager || etapeRh ? CARTE : ""} aria-labelledby={etapeManager || etapeRh ? "titre-decision" : undefined} data-tour={etapeManager || etapeRh ? "formation-besoin-decision" : undefined}>
          {(etapeManager || etapeRh) && (
            <h3 id="titre-decision" className="mb-2 font-medium">
              {etapeRh ? "Validation RH" : "Validation manager"}
            </h3>
          )}
          <DecisionBesoin id={id} etapeRh={etapeRh} coutEstime={b.coutEstime} actif={etapeManager || etapeRh} />
        </section>
      )}
      <Historique evenements={historique} />
    </div>
  );
}

function Ligne({ t, v }: { t: string; v: string }) {
  return (
    <div>
      <dt className="text-texte-2">{t}</dt>
      <dd>{v}</dd>
    </div>
  );
}

