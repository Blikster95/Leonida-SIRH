import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { AlertTriangle, ArrowLeft, Columns3, ExternalLink, Gift, History, List, Lock, ShieldCheck, UserPlus } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { exporterCandidatures } from "../../donnees/actionsCandidatures";
import { compterParEtape, lireCandidatureRh, lireCandidaturesRh, lireFiltresCandidatures } from "../../donnees/candidatures";
import { lireEquipe, type AccesRecrutement } from "../../donnees/droits";
import { LIBELLES_ACTION, lireHistorique, tracerConsultation } from "../../donnees/historique";
import { lienProduction, type ParamsRecrutement } from "../../donnees/liens";
import { lireManagers, lireOffresChoix } from "../../donnees/offres";
import { lireParametresPilotage } from "../../donnees/parametresPilotage";
import { ETAPES_EN_COURS, LIBELLES_STATUT_CANDIDATURE, STATUTS_CANDIDATURE, type StatutCandidature } from "../../donnees/types";
import {
  LIBELLES_AVIS,
  LIBELLES_ENTRETIEN,
  LIBELLES_MODALITE,
  LIBELLES_MOYEN,
  LIBELLES_ORIGINE,
  LIBELLES_SOURCE,
  SOURCES_CANDIDATURE,
  type CandidatureListe,
} from "../../donnees/typesPilotage";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP } from "../production/FormAction";
import { AjouterNote, ChangerEtape, CompteRenduEntretien, Fusionner, InformationRgpd, NouvelleCandidature, ProgrammerEntretien, SaisirAvis } from "./ActionsCandidature";
import { ExportCsv } from "./ExportCsv";
import { PiecesJointesObjet } from "./PiecesJointesObjet";
import { BadgeDoublon, BadgeEtape, BadgeRetard, Carte, dateFr, dateHeureFr, ICONES_ETAPE, Info, Vide } from "./Statuts";
import { aujourdhuiParis, idPositif } from "@/core/outils";

/** Onglet Candidatures (L2-C01 à C07) : espace unique, parcours en colonnes ou liste, fiche candidat. */
export async function OngletCandidaturesRh({ acces, params }: { acces: AccesRecrutement; params: ParamsRecrutement }) {
  const idCandidature = idPositif(params.candidature);
  if (idCandidature) return <FicheCandidat acces={acces} id={idCandidature} params={params} />;

  const f = lireFiltresCandidatures(params);
  const colonnes = params.affichage !== "liste";
  const nouvelle = params.nouvelle === "1";
  const [lignes, compteurs, offres, p] = await Promise.all([lireCandidaturesRh(f, acces), compterParEtape(acces, f.offre), lireOffresChoix(acces.idPortefeuille), lireParametresPilotage()]);
  const retour = { offre: f.spontanees ? null : f.offre, etape: f.etape, source: f.source, q: f.q, filtre: f.filtre };

  return (
    <section aria-labelledby="titre-candidatures-rh" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titre-candidatures-rh" className="font-titre text-lg font-semibold">
          Candidatures
        </h2>
        <div data-tour="recrutement-candidatures-actions" className="flex flex-wrap gap-2">
          <Link href={lienProduction({ onglet: "candidatures", offre: f.offre, nouvelle: !nouvelle })} className={nouvelle ? BOUTON : BOUTON_PRINCIPAL}>
            <UserPlus size={16} aria-hidden="true" />
            {nouvelle ? "Fermer la saisie" : "Saisir une candidature"}
          </Link>
          <ExportCsv
            exporter={exporterCandidatures.bind(null, { offre: f.spontanees ? "spontanees" : f.offre ? String(f.offre) : undefined, etape: f.etape ?? undefined, source: f.source ?? undefined, q: f.q ?? undefined, filtre: f.filtre ?? undefined })}
            fichier="candidatures"
          />
        </div>
      </div>

      {nouvelle && (
        <Carte repere="recrutement-candidature-saisie" titre="Nouvelle candidature" id="titre-nouvelle-candidature">
          <NouvelleCandidature offres={offres.filter((o) => o.statut !== "CLOTUREE")} information={p.informationCandidat} idOffre={f.offre} />
        </Carte>
      )}

      <form action="/recrutement" data-tour="recrutement-candidatures-filtres" className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="vue" value="production" />
        <input type="hidden" name="onglet" value="candidatures" />
        {!colonnes && <input type="hidden" name="affichage" value="liste" />}
        <div>
          <label htmlFor="c-offre" className="mb-1 block text-xs text-texte-2">
            Offre
          </label>
          <select id="c-offre" name="offre" defaultValue={f.spontanees ? "spontanees" : (f.offre ?? "")} className={`${CHAMP} max-w-72`}>
            <option value="">Toutes</option>
            <option value="spontanees">Candidatures spontanées</option>
            {offres.map((o) => (
              <option key={o.id} value={o.id}>
                {o.libelle}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="c-etape" className="mb-1 block text-xs text-texte-2">
            Étape
          </label>
          <select id="c-etape" name="etape" defaultValue={f.etape ?? ""} className={CHAMP}>
            <option value="">En cours</option>
            {STATUTS_CANDIDATURE.map((s) => (
              <option key={s} value={s}>
                {LIBELLES_STATUT_CANDIDATURE[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="c-source" className="mb-1 block text-xs text-texte-2">
            Origine
          </label>
          <select id="c-source" name="source" defaultValue={f.source ?? ""} className={CHAMP}>
            <option value="">Toutes</option>
            {SOURCES_CANDIDATURE.map((s) => (
              <option key={s} value={s}>
                {LIBELLES_SOURCE[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="c-filtre" className="mb-1 block text-xs text-texte-2">
            Repérage
          </label>
          <select id="c-filtre" name="filtre" defaultValue={f.filtre ?? ""} className={CHAMP}>
            <option value="">—</option>
            <option value="attente">En attente d’une action ({p.seuilProcessusJours} j et plus)</option>
            <option value="doublons">Doublons possibles</option>
            <option value="cloturees">Processus clôturés</option>
          </select>
        </div>
        <div>
          <label htmlFor="c-q" className="mb-1 block text-xs text-texte-2">
            Nom ou e-mail
          </label>
          <input id="c-q" name="q" type="search" defaultValue={f.q ?? ""} maxLength={80} className={CHAMP} />
        </div>
        <button type="submit" className={BOUTON}>
          Filtrer
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-texte-2">
          {lignes.length} candidature(s)
        </p>
        <nav aria-label="Affichage" data-tour="recrutement-candidatures-affichage" className="flex rounded-xl border border-bord p-1">
          {[
            { v: null, l: "Colonnes du parcours", i: Columns3, actif: colonnes },
            { v: "liste", l: "Liste", i: List, actif: !colonnes },
          ].map((t) => (
            <Link
              key={t.l}
              href={lienProduction({ onglet: "candidatures", ...retour, offre: f.spontanees ? null : f.offre, affichage: t.v })}
              aria-current={t.actif ? "page" : undefined}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm ${t.actif ? "bg-surface-2 font-medium" : "text-texte-2 hover:text-texte"}`}
            >
              <t.i size={16} aria-hidden="true" />
              {t.l}
            </Link>
          ))}
        </nav>
      </div>

      {lignes.length === 0 ? (
        <Vide>Aucune candidature ne correspond.</Vide>
      ) : colonnes ? (
        <Colonnes lignes={lignes} compteurs={compteurs} etapes={f.etape ? [f.etape] : f.filtre === "cloturees" ? ["FINALISEE", "REFUSEE"] : ETAPES_EN_COURS} />
      ) : (
        <Liste lignes={lignes} />
      )}
    </section>
  );
}

function CarteCandidat({ k }: { k: CandidatureListe }) {
  return (
    <Link href={lienProduction({ onglet: "candidatures", candidature: k.id })} className="block rounded-xl border border-bord bg-fond p-3 text-sm hover:bg-surface-2">
      <span className="block font-medium">{k.candidat}</span>
      <span className="block text-xs text-texte-2">{k.intituleOffre ?? "Candidature spontanée"}</span>
      <span className="block text-xs text-texte-2">
        {LIBELLES_SOURCE[k.source]}
        {k.coopteur && ` · coopté par ${k.coopteur}`}
      </span>
      {k.prochainEntretien && <span className="block text-xs">Entretien le {dateHeureFr(k.prochainEntretien)}</span>}
      <span className="mt-1.5 flex flex-wrap gap-1">
        {k.doublon && <BadgeDoublon />}
        {k.enAttente && <BadgeRetard jours={k.joursSansAction} bloque />}
      </span>
    </Link>
  );
}

/** Parcours en colonnes (L2-C04) : une liste par étape, chaque colonne titrée et comptée. */
function Colonnes({ lignes, compteurs, etapes }: { lignes: CandidatureListe[]; compteurs: Record<StatutCandidature, number>; etapes: readonly StatutCandidature[] }) {
  return (
    <div data-tour="recrutement-candidatures-liste" className="-mx-4 overflow-x-auto px-4 pb-2">
      <div className="flex min-w-max gap-3">
        {etapes.map((e) => {
          const Icone = ICONES_ETAPE[e];
          const cartes = lignes.filter((k) => k.statut === e);
          return (
            <section key={e} aria-labelledby={`col-${e}`} className="w-64 shrink-0 rounded-2xl border border-bord bg-surface p-3">
              <h3 id={`col-${e}`} className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                <Icone size={16} aria-hidden="true" />
                {LIBELLES_STATUT_CANDIDATURE[e]}
                <span className="ml-auto rounded-full bg-surface-2 px-2 text-xs">{compteurs[e]}</span>
              </h3>
              <ul className="space-y-2">
                {cartes.map((k) => (
                  <li key={k.id}>
                    <CarteCandidat k={k} />
                  </li>
                ))}
                {cartes.length === 0 && <li className="text-xs text-texte-2">Aucune</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Liste({ lignes }: { lignes: CandidatureListe[] }) {
  return (
    <div data-tour="recrutement-candidatures-liste" className="overflow-x-auto rounded-2xl border border-bord">
      <table className="w-full min-w-[960px] text-left text-sm">
        <caption className="sr-only">Candidatures, de la plus ancienne étape à la plus récente</caption>
        <thead className="bg-surface text-xs text-texte-2">
          <tr>
            {["Candidat", "Offre", "Origine", "Étape", "Reçue le", "Depuis", "Signalements"].map((h) => (
              <th key={h} scope="col" className="px-3 py-2.5 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map((k) => (
            <tr key={k.id} className="border-t border-bord align-top hover:bg-surface/60">
              <th scope="row" className="px-3 py-3 font-medium">
                <Link href={lienProduction({ onglet: "candidatures", candidature: k.id })} className="text-accent underline-offset-2 hover:underline">
                  {k.candidat}
                </Link>
                <span className="block text-xs font-normal text-texte-2">n° {k.id}</span>
              </th>
              <td className="px-3 py-3">{k.intituleOffre ?? <span className="text-texte-2">Spontanée</span>}</td>
              <td className="px-3 py-3">
                {LIBELLES_SOURCE[k.source]}
                {k.plateforme && <span className="block text-xs text-texte-2">{k.plateforme}</span>}
                {k.coopteur && <span className="block text-xs text-texte-2">Coopteur : {k.coopteur}</span>}
              </td>
              <td className="px-3 py-3">
                <BadgeEtape statut={k.statut} />
              </td>
              <td className="px-3 py-3 whitespace-nowrap text-texte-2">{dateFr(k.creeLe)}</td>
              <td className="px-3 py-3 text-texte-2">{k.joursSansAction} j</td>
              <td className="px-3 py-3">
                <span className="flex flex-col items-start gap-1">
                  {k.doublon && <BadgeDoublon />}
                  {k.enAttente && <BadgeRetard jours={k.joursSansAction} bloque />}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Fiche candidat (L2-C02) : consultation tracée, actions selon les droits du profil recrutement. */
async function FicheCandidat({ acces, id, params }: { acces: AccesRecrutement; id: number; params: ParamsRecrutement }) {
  const [k, p] = await Promise.all([lireCandidatureRh(id, acces), lireParametresPilotage()]);
  const retour = (
    <Link href={lienProduction({ onglet: "candidatures", offre: k?.idOffre ?? idPositif(params.offre) })} className="mb-4 inline-flex h-10 items-center gap-1.5 text-sm text-texte-2 hover:text-texte">
      <ArrowLeft size={16} aria-hidden="true" />
      Candidatures
    </Link>
  );
  if (!k)
    return (
      <div>
        {retour}
        <Vide>Candidature introuvable ou hors de votre portefeuille.</Vide>
      </div>
    );
  await tracerConsultation(k.id, acces.utilisateur.id, "CANDIDATURE");
  const [historique, equipe, managers] = await Promise.all([lireHistorique("CANDIDATURE", k.id), lireEquipe(), lireManagers()]);
  const personnes = new Map<number, string>();
  for (const m of equipe) personnes.set(m.id, `${m.prenom} ${nomPropre(m.nom)} (RH)`);
  for (const m of managers) if (!personnes.has(m.id)) personnes.set(m.id, `${m.nom} (manager)`);
  const actif = !k.anonymisee && !k.fusionneeDans;

  return (
    <div>
      {retour}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <article aria-labelledby="titre-fiche-candidat" data-tour="recrutement-candidat-fiche" className="space-y-4 rounded-2xl border border-bord bg-surface p-5 sm:p-6">
            <div>
              <p className="text-xs text-texte-2">
                Candidature n° {k.id} · reçue le {dateHeureFr(k.creeLe)} · à cette étape depuis {k.joursSansAction} j
              </p>
              <h2 id="titre-fiche-candidat" className="font-titre text-xl font-semibold">
                {k.candidat}
              </h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <BadgeEtape statut={k.statut} />
                {k.doublons.length > 0 && <BadgeDoublon />}
                {k.enAttente && <BadgeRetard jours={k.joursSansAction} bloque />}
              </div>
            </div>
            {k.fusionneeDans && (
              <p className="rounded-xl border border-bord p-3 text-sm">
                Fusionnée dans la{" "}
                <Link href={lienProduction({ onglet: "candidatures", candidature: k.fusionneeDans })} className="text-accent underline underline-offset-2">
                  candidature n° {k.fusionneeDans}
                </Link>
                .
              </p>
            )}
            {k.anonymisee && <p className="rounded-xl border border-bord p-3 text-sm text-texte-2">Données anonymisées : durée de conservation dépassée.</p>}
            {k.doublons.length > 0 && actif && (
              <div role="alert" className="space-y-2 rounded-xl border border-alerte/70 p-3 text-sm">
                <p className="flex items-center gap-1.5 text-alerte">
                  <AlertTriangle size={16} aria-hidden="true" />
                  Doublon possible (même e-mail ou mêmes prénom et nom) :
                </p>
                <ul className="space-y-2">
                  {k.doublons.map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center gap-2">
                      <Link href={lienProduction({ onglet: "candidatures", candidature: d.id })} className="text-accent underline underline-offset-2">
                        n° {d.id} · {d.candidat} · {d.intituleOffre ?? "spontanée"}
                      </Link>
                      <BadgeEtape statut={d.statut} />
                      <Fusionner garder={k.id} doublon={d.id} libelle={`la n° ${d.id}`} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Info terme="Offre">
                {k.idOffre ? (
                  <Link href={lienProduction({ onglet: "offres", offre: k.idOffre })} className="text-accent underline underline-offset-2">
                    {k.referenceOffre} · {k.intituleOffre}
                  </Link>
                ) : (
                  "Candidature spontanée"
                )}
              </Info>
              <Info terme="Origine">
                {LIBELLES_SOURCE[k.source]}
                {k.plateforme && ` (${k.plateforme})`}
              </Info>
              {k.idCooptation && (
                <Info terme="Cooptation (Lot 1)">
                  <Link href={lienProduction({ cooptation: k.idCooptation })} className="inline-flex items-center gap-1 text-accent underline underline-offset-2">
                    <Gift size={14} aria-hidden="true" />
                    Cooptée par {k.coopteur}
                  </Link>
                </Info>
              )}
              <Info terme="E-mail">
                <a href={`mailto:${k.email}`} className="text-accent underline underline-offset-2">
                  {k.email}
                </a>
              </Info>
              <Info terme="Téléphone">{k.telephone ?? "—"}</Info>
              <Info terme="LinkedIn">
                {k.linkedin ? (
                  <a href={k.linkedin} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-accent underline underline-offset-2">
                    Profil <ExternalLink size={14} aria-hidden="true" />
                    <span className="sr-only">(nouvel onglet)</span>
                  </a>
                ) : (
                  "—"
                )}
              </Info>
              {k.statut === "REFUSEE" && (
                <Info terme="Motif de refus (confidentiel)" large>
                  {k.motifRefusCode ?? "—"}
                  {k.motifRefus && ` : ${k.motifRefus}`}
                </Info>
              )}
              {k.datePrisePoste && <Info terme="Prise de poste">{dateFr(k.datePrisePoste)}</Info>}
              <Info terme="RGPD" large>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} aria-hidden="true" />
                  Conservation jusqu’au {dateFr(k.conserverJusquau)} ({p.retentionCandidaturesMois} mois après le dernier contact), puis anonymisation automatique
                </span>
                <span className="block">Données : {k.origineDonnees ? LIBELLES_ORIGINE[k.origineDonnees].toLowerCase() : "origine à renseigner"}</span>
                <span className="block">
                  {k.informationLe ? (
                    `Personne informée le ${dateFr(k.informationLe)}${k.informationMoyen ? ` (${LIBELLES_MOYEN[k.informationMoyen].toLowerCase()})` : ""}`
                  ) : k.informationAttestee ? (
                    "Information de la personne attestée, date à renseigner"
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-alerte">
                      <AlertTriangle size={14} aria-hidden="true" />
                      Personne à informer {k.informationLimite < aujourdhuiParis() ? "sans attendre : délai dépassé depuis le" : "avant le"} {dateFr(k.informationLimite)}
                    </span>
                  )}
                </span>
                {k.decisionValideeLe && (
                  <span className="block">
                    Décision validée par {k.decisionValideePar ?? "un ancien salarié"} le {dateHeureFr(k.decisionValideeLe)}
                  </span>
                )}
                {actif && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-accent">Consigner l’information de la personne</summary>
                    <div className="mt-2 max-w-xl">
                      <InformationRgpd
                        key={`${k.origineDonnees}-${k.informationLe}-${k.informationMoyen}`}
                        id={k.id}
                        information={p.informationCandidat}
                        valeurs={{ origine: k.origineDonnees, le: k.informationLe, moyen: k.informationMoyen }}
                      />
                    </div>
                  </details>
                )}
              </Info>
            </dl>
            <PiecesJointesObjet objet="CANDIDATURE" id={k.id} acces={acces} titre="Documents de la candidature" />
          </article>

          <Carte repere="recrutement-candidat-entretiens" titre="Entretiens et évaluations" id="titre-entretiens">
            <ul className="space-y-4">
              {k.entretiens.map((e) => {
                const moi = e.intervenants.find((i) => i.id === acces.utilisateur.id);
                return (
                  <li key={e.id} className="space-y-2 border-l-2 border-bord pl-3 text-sm">
                    <p className="font-medium">
                      {LIBELLES_ENTRETIEN[e.type]} · {dateHeureFr(e.debut)} · {e.dureeMinutes} min · {LIBELLES_MODALITE[e.modalite]}
                      {e.lieu && ` · ${e.lieu}`}
                    </p>
                    <ul className="space-y-1">
                      {e.intervenants.map((i) => (
                        <li key={i.id} className="text-texte-2">
                          {i.nom} : {i.avis ? LIBELLES_AVIS[i.avis] : "avis non saisi"}
                          {i.evaluation && <span className="block whitespace-pre-line text-texte">« {i.evaluation} »</span>}
                        </li>
                      ))}
                    </ul>
                    {actif && <CompteRenduEntretien idEntretien={e.id} statut={e.statut} compteRendu={e.compteRendu} />}
                    {moi && actif && e.statut !== "ANNULE" && <SaisirAvis idEntretien={e.id} avis={moi.avis} evaluation={moi.evaluation} />}
                  </li>
                );
              })}
              {k.entretiens.length === 0 && <li className="text-sm text-texte-2">Aucun entretien.</li>}
            </ul>
            {actif && k.statut !== "FINALISEE" && k.statut !== "REFUSEE" && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-medium text-accent">Programmer un entretien</summary>
                <div className="mt-3">
                  <ProgrammerEntretien id={k.id} personnes={[...personnes].map(([id, nom]) => ({ id, nom }))} idManager={k.idManagerPoste} />
                </div>
              </details>
            )}
          </Carte>

          <Carte repere="recrutement-candidat-notes" titre="Commentaires internes et échanges" id="titre-notes">
            <p className="mb-3 flex items-center gap-1.5 text-xs text-texte-2">
              <Lock size={14} aria-hidden="true" />
              Invisibles des managers.
            </p>
            {actif && <AjouterNote id={k.id} />}
            <ul className="mt-4 space-y-3 text-sm">
              {k.notes.map((n) => (
                <li key={n.id} className="border-l-2 border-bord pl-3">
                  <p className="text-xs text-texte-2">
                    {n.type === "ECHANGE" ? "Échange avec le candidat" : "Commentaire interne"} · {n.auteur} · {dateHeureFr(n.creeLe)}
                  </p>
                  <p className="whitespace-pre-line">{n.contenu}</p>
                </li>
              ))}
            </ul>
          </Carte>
        </div>

        <div className="space-y-6">
          {actif && (
            <Carte repere="recrutement-candidat-parcours" titre="Parcours" id="titre-parcours">
              <ChangerEtape key={`${k.id}-${k.statut}`} id={k.id} statut={k.statut} motifs={p.motifsRefus} />
            </Carte>
          )}
          <Carte titre="Historique" id="titre-historique-candidature">
            <ol className="space-y-3 text-sm">
              {historique.map((h) => (
                <li key={h.id} className="border-l-2 border-bord pl-3">
                  <p className="flex items-center gap-1.5 font-medium">
                    <History size={14} aria-hidden="true" />
                    {LIBELLES_ACTION[h.action] ?? h.action}
                  </p>
                  {(h.ancienneValeur || h.nouvelleValeur) && (
                    <p className="text-texte-2">
                      {h.ancienneValeur ?? "—"} → {h.nouvelleValeur ?? "—"}
                    </p>
                  )}
                  {h.commentaire && <p className="whitespace-pre-line text-texte-2">« {h.commentaire} »</p>}
                  <p className="text-xs text-texte-2">
                    {h.auteur} · {dateHeureFr(h.creeLe)}
                  </p>
                </li>
              ))}
            </ol>
          </Carte>
        </div>
      </div>
    </div>
  );
}
