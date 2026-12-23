import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ArrowLeft, Briefcase, CalendarClock, ChevronRight, ClipboardList, ExternalLink, FilePlus2, Lock, UsersRound } from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { lireCandidatureManager, lireCandidaturesManager } from "../../donnees/candidatures";
import { lireMesDemandes, lireProcessus } from "../../donnees/demandes";
import type { AccesRecrutement } from "../../donnees/droits";
import { tracerConsultation } from "../../donnees/historique";
import { lienSalarie, type ParamsRecrutement } from "../../donnees/liens";
import { lireParametresPilotage } from "../../donnees/parametresPilotage";
import { lirePerimetre } from "../../donnees/perimetre";
import { LIBELLES_DOCUMENT, LIBELLES_ENTRETIEN, LIBELLES_MODALITE, LIBELLES_SOURCE, type Processus } from "../../donnees/typesPilotage";
import { db } from "@/core/db";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP } from "../production/FormAction";
import { BoutonDocument, SaisirAvis } from "./ActionsCandidature";
import {
  BadgeActionAttendue,
  BadgeDemande,
  BadgeEtape,
  BadgeOffre,
  BadgePriorite,
  BadgeRetard,
  Carte,
  dateFr,
  dateHeureFr,
  Info,
  Vide,
} from "./Statuts";
import { idPositif } from "@/core/outils";

/** Bouton « Créer une demande de recrutement », visible depuis tous les onglets de l'espace manager (L2-N02). */
export function BoutonCreerDemande() {
  return (
    <Link href={lienSalarie({ onglet: "besoin", nouvelle: true })} data-tour="recrutement-creer-demande" className={BOUTON_PRINCIPAL}>
      <FilePlus2 size={16} aria-hidden="true" />
      Créer une demande de recrutement
    </Link>
  );
}

/** Carte d'un recrutement côté manager (L2-M02) : un clic ouvre les candidatures du poste. */
function CarteProcessus({ p, accesCandidatures }: { p: Processus; accesCandidatures: boolean }) {
  const href = p.idOffre ? lienSalarie({ onglet: "mon-equipe", offre: p.idOffre }) : lienSalarie({ onglet: "besoin", demande: p.idDemande });
  return (
    <Link href={href} className={`block rounded-2xl border bg-surface p-4 hover:bg-surface-2 ${p.actionManager ? "border-alerte/70" : "border-bord"}`}>
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block font-medium">{p.intitule}</span>
          <span className="block text-xs text-texte-2">
            {service(p.codeService).libelle} · besoin créé le {dateFr(p.creeLe)}
            {p.manager && ` · équipe de ${p.manager}`}
          </span>
        </span>
        <ChevronRight size={18} aria-hidden="true" className="mt-1 shrink-0 text-texte-2" />
      </span>
      <span className="mt-2 flex flex-wrap gap-1.5">
        {p.statutDemande && <BadgeDemande statut={p.statutDemande} />}
        <BadgeOffre statut={p.statutOffre} />
        <BadgePriorite priorite={p.priorite} />
        {p.actionManager && <BadgeActionAttendue>Action attendue de votre part</BadgeActionAttendue>}
      </span>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
        <div>
          <dt className="text-texte-2">Candidatures</dt>
          <dd className="font-medium">{p.nbCandidatures}</dd>
        </div>
        <div>
          <dt className="text-texte-2">Étape actuelle</dt>
          <dd>{p.etape}</dd>
        </div>
        <div>
          <dt className="text-texte-2">Chargé de recrutement</dt>
          <dd>{p.charge ?? "Non affecté"}</dd>
        </div>
        <div>
          <dt className="text-texte-2">Prochaine action</dt>
          <dd>{p.prochaineAction}</dd>
        </div>
      </dl>
      {p.idOffre && accesCandidatures && <span className="mt-2 block text-xs text-accent">Voir les candidatures du poste →</span>}
    </Link>
  );
}

/** Accueil du manager (L2-N01) : ce qui attend une action, ses recrutements en cours, accès rapides. */
export async function AccueilManager({ acces }: { acces: AccesRecrutement }) {
  const perimetre = await lirePerimetre(acces.utilisateur.id);
  const [demandes, processus, p] = await Promise.all([lireMesDemandes(acces), lireProcessus({ perimetre, idManagerConnecte: acces.utilisateur.id }), lireParametresPilotage()]);
  const aRepondre = demandes.filter((d) => d.idDemandeur === acces.utilisateur.id && (d.statut === "COMPLEMENT" || d.statut === "REFUSEE"));
  const brouillons = demandes.filter((d) => d.statut === "BROUILLON");
  const enAttente = demandes.filter((d) => ["SOUMISE", "EN_ATTENTE_VALIDATION", "ANALYSE_RH"].includes(d.statut));
  const actions = processus.filter((x) => x.actionManager);

  return (
    <div className="space-y-6">
      <section aria-labelledby="titre-a-faire" data-tour="recrutement-accueil-actions" className="space-y-3">
        <h2 id="titre-a-faire" className="font-titre text-lg font-semibold">
          Ce qui attend votre action
        </h2>
        {aRepondre.length + actions.length + brouillons.length === 0 ? (
          <p className="text-sm text-texte-2">Rien ne vous attend pour le moment.</p>
        ) : (
          <ul className="space-y-2">
            {aRepondre.map((d) => (
              <li key={`d${d.id}`}>
                <Link href={lienSalarie({ onglet: "besoin", demande: d.id })} className="flex flex-wrap items-center gap-2 rounded-2xl border border-alerte/70 bg-surface p-4 hover:bg-surface-2">
                  <BadgeDemande statut={d.statut} />
                  <span className="font-medium">{d.intitule}</span>
                  <span className="text-sm text-texte-2">: répondez au commentaire de l’équipe recrutement</span>
                </Link>
              </li>
            ))}
            {actions.map((x) => (
              <li key={x.cle}>
                <Link href={lienSalarie({ onglet: "mon-equipe", offre: x.idOffre })} className="flex flex-wrap items-center gap-2 rounded-2xl border border-alerte/70 bg-surface p-4 hover:bg-surface-2">
                  <BadgeActionAttendue>{x.prochaineAction}</BadgeActionAttendue>
                  <span className="font-medium">{x.intitule}</span>
                </Link>
              </li>
            ))}
            {brouillons.map((d) => (
              <li key={`b${d.id}`}>
                <Link href={lienSalarie({ onglet: "besoin", demande: d.id })} className="flex flex-wrap items-center gap-2 rounded-2xl border border-bord bg-surface p-4 hover:bg-surface-2">
                  <BadgeDemande statut={d.statut} />
                  <span className="font-medium">{d.intitule}</span>
                  <span className="text-sm text-texte-2">: brouillon à terminer et envoyer</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <dl data-tour="recrutement-accueil-indicateurs" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { l: "Recrutements en cours", v: processus.length, i: Briefcase },
          { l: "Demandes en traitement RH", v: enAttente.length, i: ClipboardList },
          { l: "Candidatures en cours", v: processus.reduce((s, x) => s + x.nbEnCours, 0), i: UsersRound },
          { l: "Actions attendues", v: aRepondre.length + actions.length, i: CalendarClock },
        ].map((k) => (
          <div key={k.l} className="rounded-2xl border border-bord bg-surface p-4">
            <dt className="flex items-center gap-1.5 text-xs text-texte-2">
              <k.i size={14} aria-hidden="true" />
              {k.l}
            </dt>
            <dd className="mt-1 font-titre text-2xl font-semibold">{k.v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="titre-recrutements" data-tour="recrutement-accueil-encours" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titre-recrutements" className="font-titre text-lg font-semibold">
            Mes recrutements en cours
          </h2>
          <Link href={lienSalarie({ onglet: "mon-equipe" })} className="text-sm text-accent underline underline-offset-2">
            Tout le suivi de mon équipe
          </Link>
        </div>
        {processus.length === 0 ? (
          <Vide>Aucun recrutement en cours dans votre périmètre.</Vide>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {processus.slice(0, 6).map((x) => (
              <li key={x.cle}>
                <CarteProcessus p={x} accesCandidatures={p.accesManagerCandidatures === "LIMITE"} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/**
 * Onglet Mon équipe (L2-M01 à M06), mobile d'abord : tableau de bord des recrutements du périmètre, filtrable
 * par statut et par équipe ; candidatures d'un poste (vue limitée) ; fiche candidat limitée et avis paramétrable.
 * Parcours : onglet -> poste -> candidat = 3 clics depuis n'importe quel onglet (L2-N03).
 */
export async function OngletMonEquipe({ acces, params }: { acces: AccesRecrutement; params: ParamsRecrutement }) {
  const p = await lireParametresPilotage();
  const idCandidature = idPositif(params.candidature);
  const idOffre = idPositif(params.offre);
  const limite = p.accesManagerCandidatures === "LIMITE";

  if (idCandidature) {
    const k = await lireCandidatureManager(idCandidature, acces);
    const retour = (
      <Link href={lienSalarie({ onglet: "mon-equipe", offre: k?.idOffre ?? idOffre })} className="mb-4 inline-flex h-10 items-center gap-1.5 text-sm text-texte-2 hover:text-texte">
        <ArrowLeft size={16} aria-hidden="true" />
        Candidatures du poste
      </Link>
    );
    if (!k)
      return (
        <div>
          {retour}
          <Vide>Candidature introuvable, hors de votre périmètre ou non consultable avec vos droits.</Vide>
        </div>
      );
    // Traçabilité des consultations sensibles (EB § 7).
    await tracerConsultation(k.id, acces.utilisateur.id, "CANDIDATURE");
    return (
      <div className="max-w-3xl space-y-5">
        {retour}
        <article aria-labelledby="titre-candidat" data-tour="recrutement-poste-candidat" className="space-y-4 rounded-2xl border border-bord bg-surface p-5">
          <div>
            <p className="text-xs text-texte-2">
              {k.intituleOffre ?? "Candidature spontanée"} · reçue le {dateFr(k.creeLe)} · {LIBELLES_SOURCE[k.source]}
            </p>
            <h2 id="titre-candidat" className="font-titre text-xl font-semibold">
              {k.candidat}
            </h2>
            <div className="mt-2">
              <BadgeEtape statut={k.statut} />
            </div>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Info terme="E-mail">{k.email ? <a href={`mailto:${k.email}`} className="text-accent underline underline-offset-2">{k.email}</a> : "—"}</Info>
            <Info terme="Téléphone">{k.telephone ?? "—"}</Info>
            <Info terme="LinkedIn">
              {k.linkedin ? (
                <a href={k.linkedin} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-accent underline underline-offset-2">
                  Profil LinkedIn <ExternalLink size={14} aria-hidden="true" />
                  <span className="sr-only">(nouvel onglet)</span>
                </a>
              ) : (
                "—"
              )}
            </Info>
          </dl>
          <div className="flex flex-wrap gap-2">
            {k.documents.map((d) => (
              <BoutonDocument key={d.id} id={d.id} libelle={`${LIBELLES_DOCUMENT[d.type]} (${d.nom})`} />
            ))}
            {k.documents.length === 0 && <p className="text-sm text-texte-2">Aucun CV ni lettre de motivation.</p>}
          </div>
          <p className="flex items-center gap-1.5 text-xs text-texte-2">
            <Lock size={14} aria-hidden="true" />
            Commentaires internes et évaluations de l’équipe recrutement non visibles depuis l’espace manager.
          </p>
        </article>
        <Carte repere="recrutement-poste-entretiens" titre="Entretiens" id="titre-entretiens-manager">
          {k.entretiens.length === 0 ? (
            <p className="text-sm text-texte-2">Aucun entretien programmé.</p>
          ) : (
            <ul className="space-y-4">
              {k.entretiens.map((e) => (
                <li key={e.id} className="space-y-2 border-l-2 border-bord pl-3 text-sm">
                  <p className="font-medium">
                    {LIBELLES_ENTRETIEN[e.type]} · {dateHeureFr(e.debut)} · {e.dureeMinutes} min
                  </p>
                  <p className="text-texte-2">
                    {LIBELLES_MODALITE[e.modalite]}
                    {e.lieu && ` · ${e.lieu}`} · {e.statut === "PROGRAMME" ? "Programmé" : e.statut === "REALISE" ? "Réalisé" : "Annulé"}
                    {e.jeSuisIntervenant && " · vous intervenez"}
                  </p>
                  {e.jeSuisIntervenant && e.statut !== "ANNULE" && p.avisManagerEntretien && <SaisirAvis idEntretien={e.id} avis={e.monAvis} evaluation={e.monEvaluation} />}
                </li>
              ))}
            </ul>
          )}
        </Carte>
      </div>
    );
  }

  const perimetre = await lirePerimetre(acces.utilisateur.id);
  if (idOffre) {
    const [processus, candidatures] = await Promise.all([lireProcessus({ perimetre, enCours: false, idManagerConnecte: acces.utilisateur.id }), lireCandidaturesManager(acces, idOffre)]);
    const x = processus.find((q) => q.idOffre === idOffre);
    const autres = processus.filter((q) => q.idOffre && q.idOffre !== idOffre && q.statutOffre !== "CLOTUREE");
    return (
      <div className="space-y-5">
        <Link href={lienSalarie({ onglet: "mon-equipe" })} className="inline-flex h-10 items-center gap-1.5 text-sm text-texte-2 hover:text-texte">
          <ArrowLeft size={16} aria-hidden="true" />
          Tous les recrutements de mon équipe
        </Link>
        {!x ? (
          <Vide>Recrutement introuvable ou hors de votre périmètre.</Vide>
        ) : (
          <>
            <div data-tour="recrutement-poste-resume">
              <CarteProcessus p={x} accesCandidatures={false} />
            </div>
            <section aria-labelledby="titre-candidatures-poste" data-tour="recrutement-poste-candidatures">
              <h2 id="titre-candidatures-poste" className="mb-3 font-titre text-lg font-semibold">
                Candidatures du poste ({x.nbCandidatures})
              </h2>
              {!limite ? (
                <p className="rounded-2xl border border-bord bg-surface p-4 text-sm text-texte-2">
                  Selon le paramétrage, l’espace manager montre l’état des candidatures sans leur détail. L’équipe recrutement vous sollicite pour les entretiens.
                </p>
              ) : candidatures.length === 0 ? (
                <Vide>Aucune candidature pour ce poste.</Vide>
              ) : (
                <ul className="space-y-2">
                  {candidatures.map((k) => (
                    <li key={k.id}>
                      <Link href={lienSalarie({ onglet: "mon-equipe", candidature: k.id, offre: idOffre })} className="flex items-center gap-3 rounded-2xl border border-bord bg-surface p-4 hover:bg-surface-2">
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{k.candidat}</span>
                          <span className="block text-xs text-texte-2">
                            Reçue le {dateFr(k.creeLe)} · {LIBELLES_SOURCE[k.source]}
                            {k.prochainEntretien && ` · entretien le ${dateHeureFr(k.prochainEntretien)}`}
                          </span>
                          <span className="mt-2 flex flex-wrap gap-1.5">
                            <BadgeEtape statut={k.statut} />
                          </span>
                        </span>
                        <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-texte-2" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
        {autres.length > 0 && (
          <nav aria-label="Autres postes de mon périmètre" className="rounded-2xl border border-bord bg-surface p-4">
            <h2 className="mb-2 text-sm font-medium">Candidatures d’un autre poste de mon périmètre</h2>
            <ul className="flex flex-wrap gap-2">
              {autres.map((q) => (
                <li key={q.cle}>
                  <Link href={lienSalarie({ onglet: "mon-equipe", offre: q.idOffre })} className={BOUTON}>
                    {q.intitule} ({q.nbCandidatures})
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    );
  }

  // Tableau de bord du périmètre, filtrable par statut et par équipe (L2-M01).
  const filtre = params.statut === "action" || params.statut === "clotures" || params.statut === "tous" ? params.statut : "en-cours";
  const equipe = idPositif(params.manager);
  const [tous, equipes] = await Promise.all([
    lireProcessus({ perimetre, enCours: false, idManagerConnecte: acces.utilisateur.id }),
    db().query<{ id: number; prenom: string; nom: string }>(
      `select distinct c.id_collaborateur as id, c.prenom, c.nom from public.collaborateurs c
        where c.id_collaborateur = any($1::int[])
          and (c.id_collaborateur = $2 or exists (select 1 from public.collaborateurs s where s.id_manager = c.id_collaborateur and s.id_collaborateur <> c.id_collaborateur))
        order by c.nom`,
      [perimetre, acces.utilisateur.id],
    ),
  ]);
  const lignes = tous.filter(
    (x) =>
      (!equipe || x.idManager === equipe) &&
      (filtre === "tous" ||
        (filtre === "action" && x.actionManager) ||
        (filtre === "clotures" && x.statutOffre === "CLOTUREE") ||
        (filtre === "en-cours" && x.statutOffre !== "CLOTUREE")),
  );

  return (
    <section aria-labelledby="titre-mon-equipe" className="space-y-4">
      <h2 id="titre-mon-equipe" className="font-titre text-lg font-semibold">
        Les recrutements de mon équipe
      </h2>
      <form action="/recrutement" data-tour="recrutement-equipe-filtres" className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="onglet" value="mon-equipe" />
        <div>
          <label htmlFor="filtre-statut-equipe" className="mb-1 block text-xs text-texte-2">
            Statut
          </label>
          <select id="filtre-statut-equipe" name="statut" defaultValue={filtre} className={CHAMP}>
            <option value="en-cours">En cours</option>
            <option value="action">Action attendue de ma part</option>
            <option value="clotures">Clôturés</option>
            <option value="tous">Tous</option>
          </select>
        </div>
        {equipes.rows.length > 1 && (
          <div>
            <label htmlFor="filtre-equipe" className="mb-1 block text-xs text-texte-2">
              Équipe
            </label>
            <select id="filtre-equipe" name="manager" defaultValue={equipe ?? ""} className={CHAMP}>
              <option value="">Toutes</option>
              {equipes.rows.map((e) => (
                <option key={e.id} value={e.id}>
                  Équipe de {e.prenom} {nomPropre(e.nom)}
                </option>
              ))}
            </select>
          </div>
        )}
        <button type="submit" className={BOUTON}>
          Filtrer
        </button>
      </form>
      <p role="status" className="text-sm text-texte-2">
        {lignes.length} recrutement(s)
      </p>
      {lignes.length === 0 ? (
        <Vide>Aucun recrutement ne correspond.</Vide>
      ) : (
        <ul data-tour="recrutement-equipe-liste" className="grid gap-3 lg:grid-cols-2">
          {lignes.map((x) => (
            <li key={x.cle}>
              <CarteProcessus p={x} accesCandidatures={limite} />
              {x.enRetard && (
                <span className="mt-1 inline-block">
                  <BadgeRetard jours={x.joursSansAction} bloque />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
