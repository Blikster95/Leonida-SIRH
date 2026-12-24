import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ArrowLeft, FileText, Lightbulb, Plus } from "lucide-react";
import { lireSupportProposition } from "../donnees/actionsPropositions";
import { lireSupports } from "../donnees/catalogue";
import type { AccesFormation } from "../donnees/droits";
import { lireHistorique } from "../donnees/historique";
import { lireParametresFormation } from "../donnees/parametres";
import { compterPropositionsEnCours, lireMesPropositions, lireProposition, lirePropositionsAValider } from "../donnees/propositions";
import { LIBELLES_FORMAT_SUPPORT, palier, paliersDe, type PropositionResume } from "../donnees/types";
import { Decisions, Realisation, Retirer, SupprimerSupport } from "./ActionsProposition";
import { BadgeProposition, BadgeRetard } from "./Badges";
import { FormulaireProposition } from "./FormulaireProposition";
import { Historique } from "./Historique";
import { BoutonFichier } from "./Telechargement";
import { BOUTON_PRINCIPAL, CARTE, date, heures, taille } from "./styles";

/**
 * Espace « Propositions e-learning » (F1-20 à F1-32) : bouton « Proposer » réservé aux experts (niveau validé ≥
 * palier), « Mes propositions » avec statuts et commentaires, file « À valider » (manager direct, équipe
 * formation), fiche détaillée avec circuit, supports, temps et historique.
 */
export async function Propositions({ acces, idProposition, nouvelle, envoi }: { acces: AccesFormation; idProposition: number | null; nouvelle: boolean; envoi?: string }) {
  const p = await lireParametresFormation();
  if (idProposition) return <DetailProposition acces={acces} id={idProposition} envoi={envoi} />;
  const expert = acces.expertises.length > 0;
  if (nouvelle && expert) {
    const enCours = await compterPropositionsEnCours(acces.utilisateur.id, null);
    return (
      <section aria-labelledby="titre-nouvelle" className="space-y-4">
        <Retour />
        <h2 id="titre-nouvelle" className="font-titre text-lg font-semibold">
          Proposer un module e-learning
        </h2>
        {enCours >= p.maxPropositions && (
          <p role="alert" className={`${CARTE} text-sm text-alerte`}>
            Vous avez déjà {enCours} proposition(s) en cours (maximum {p.maxPropositions}) : vous pouvez préparer un brouillon, mais l’envoi attendra la fin de l’une d’elles.
          </p>
        )}
        <div className={CARTE} data-tour="formation-proposition-formulaire">
          <FormulaireProposition expertises={acces.expertises} p={null} />
        </div>
      </section>
    );
  }

  const [mes, aValider] = await Promise.all([lireMesPropositions(acces.utilisateur.id), lirePropositionsAValider(acces)]);
  return (
    <div className="space-y-6">
      <section className={CARTE} aria-labelledby="titre-proposer" data-tour="formation-propositions-partager">
        <h2 id="titre-proposer" className="flex items-center gap-2 font-titre text-lg font-semibold">
          <Lightbulb size={18} aria-hidden="true" />
          Partager votre expertise
        </h2>
        {expert ? (
          <>
            <p className="mt-1 text-sm text-texte-2">
              Vous êtes reconnu(e) expert(e) en {acces.expertises.map((e) => `${e.competence} (${e.niveau}/10)`).join(", ")}. Proposez un module e-learning : il sera validé par votre manager puis par l’équipe formation, et publié avec votre nom.
            </p>
            <Link href="/formation?onglet=propositions&nouvelle=1" className={`${BOUTON_PRINCIPAL} mt-3`}>
              <Plus size={16} aria-hidden="true" />
              Proposer un module e-learning
            </Link>
          </>
        ) : (
          <p className="mt-1 text-sm text-texte-2">
            La proposition de modules est ouverte aux salariés ayant au moins une compétence validée au niveau {p.palierExpert}/10 ou plus (
            {paliersDe(p.seuils).map((x) => `${x.min}–${x.max} ${x.libelle}`).join(", ")}). Les niveaux sont attestés lors des entretiens annuels.
          </p>
        )}
      </section>

      {aValider.length > 0 && (
        <section aria-labelledby="titre-a-valider" data-tour="formation-propositions-a-valider">
          <h2 id="titre-a-valider" className="mb-2 font-titre text-lg font-semibold">
            À valider ({aValider.length})
          </h2>
          <ListePropositions liste={aValider} auteur />
        </section>
      )}

      <section aria-labelledby="titre-mes-propositions" data-tour="formation-propositions-mes">
        <h2 id="titre-mes-propositions" className="mb-2 font-titre text-lg font-semibold">
          Mes propositions
        </h2>
        {mes.length ? <ListePropositions liste={mes} /> : <p className={`${CARTE} text-sm text-texte-2`}>Aucune proposition pour le moment.</p>}
      </section>
    </div>
  );
}

export function ListePropositions({ liste, auteur = false }: { liste: PropositionResume[]; auteur?: boolean }) {
  return (
    <ul className="space-y-2">
      {liste.map((p) => (
        <li key={p.id}>
          <Link href={`/formation?onglet=propositions&proposition=${p.id}`} className={`${CARTE} flex flex-wrap items-center justify-between gap-2 hover:bg-surface-2`}>
            <span>
              <span className="block font-medium">{p.titre}</span>
              <span className="text-xs text-texte-2">
                {p.reference} · {p.competence} ({p.niveauAtteste}/10){auteur ? ` · ${p.auteur}` : ""} · {p.soumiseLe ? `envoyée le ${date(p.soumiseLe)}` : "non envoyée"}
              </span>
            </span>
            <span className="flex flex-wrap gap-1.5">
              {p.enRetard && <BadgeRetard />}
              <BadgeProposition s={p.statut} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function DetailProposition({ acces, id, envoi }: { acces: AccesFormation; id: number; envoi?: string }) {
  const p = await lireProposition(id, acces);
  if (!p)
    return (
      <div className="space-y-3">
        <Retour />
        <p className={`${CARTE} text-sm`}>Proposition introuvable ou non autorisée.</p>
      </div>
    );
  const [supports, historique, params] = await Promise.all([lireSupports("PROPOSITION", id), lireHistorique("PROPOSITION", id), lireParametresFormation()]);
  const moi = acces.utilisateur.id;
  const estAuteur = p.idAuteur === moi;
  const valideurManager = p.statut === "SOUMISE" && !estAuteur && (p.idValideurManager ? p.idValideurManager === moi : acces.gestion);
  const valideurRh = p.statut === "VALIDEE_MANAGER" && !estAuteur && acces.gestion;
  const controleur = p.statut === "CONTENU_LIVRE" && !estAuteur && acces.gestion;
  const modifiable = estAuteur && (p.statut === "BROUILLON" || p.statut === "A_COMPLETER");
  const enRealisation = estAuteur && (p.statut === "EN_REALISATION" || p.statut === "CONTENU_A_CORRIGER");

  return (
    <article aria-labelledby="titre-proposition" className="space-y-4">
      <Retour />
      {envoi === "1" && (
        <p role="status" className={`${CARTE} text-sm`}>
          Accusé de réception : votre proposition {p.reference} est envoyée. Vous serez notifié(e) à chaque étape.
        </p>
      )}
      {envoi === "0" && (
        <p role="status" className={`${CARTE} text-sm`}>
          Brouillon {p.reference} enregistré.
        </p>
      )}
      <header className={CARTE} data-tour="formation-proposition-entete">
        <p className="text-xs text-texte-2">
          {p.reference} · proposé par {p.auteur}
        </p>
        <h2 id="titre-proposition" className="font-titre text-xl font-semibold">
          {p.titre}
        </h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <BadgeProposition s={p.statut} />
          {p.enRetard && <BadgeRetard />}
        </div>
        <Etapes p={p} />
      </header>

      {(p.commentaireManager || p.commentaireRh) && (
        <section className={CARTE} aria-label="Commentaires des valideurs">
          {p.commentaireManager && (
            <p className="text-sm">
              <span className="font-medium">Manager{p.valideurManager ? ` (${p.valideurManager})` : ""} :</span> {p.commentaireManager}
            </p>
          )}
          {p.commentaireRh && (
            <p className="mt-1 text-sm">
              <span className="font-medium">Équipe formation :</span> {p.commentaireRh}
            </p>
          )}
        </section>
      )}

      {(valideurManager || valideurRh) && (
        <section className={CARTE} aria-labelledby="titre-decision" data-tour="formation-proposition-decision">
          <h3 id="titre-decision" className="mb-2 font-medium">
            {valideurManager ? "Votre validation (première étape)" : "Validation de l’équipe formation (seconde étape)"}
          </h3>
          <Decisions id={p.id} etape="validation" />
        </section>
      )}
      {controleur && (
        <section className={CARTE} aria-labelledby="titre-controle" data-tour="formation-proposition-decision">
          <h3 id="titre-controle" className="mb-2 font-medium">
            Contrôle du contenu livré
          </h3>
          <Decisions id={p.id} etape="controle" />
        </section>
      )}

      {modifiable ? (
        <section className={CARTE} aria-labelledby="titre-modifier" data-tour="formation-proposition-contenu">
          <h3 id="titre-modifier" className="mb-3 font-medium">
            {p.statut === "A_COMPLETER" ? "Compléter la proposition" : "Modifier le brouillon"}
          </h3>
          <FormulaireProposition expertises={acces.expertises} p={p} />
        </section>
      ) : (
        <section className={CARTE} aria-label="Contenu de la proposition" data-tour="formation-proposition-contenu">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Info terme="Compétence et niveau attesté" valeur={`${p.competence} – ${p.niveauAtteste}/10 (${palier(p.niveauAtteste, params.seuils)})`} />
            <Info terme="Format" valeur={p.format ? LIBELLES_FORMAT_SUPPORT[p.format] : "—"} />
            <Info terme="Durée estimée" valeur={p.dureeMinutes ? `${p.dureeMinutes} min` : "—"} />
            <Info terme="Temps de préparation" valeur={`${heures(p.tempsPrepaEstime)} estimé · ${heures(p.tempsPrepaConsomme)} consommé`} />
            <Info terme="Objectifs" valeur={p.objectifs} large />
            <Info terme="Public cible" valeur={p.publicCible} />
            <Info terme="Prérequis" valeur={p.prerequis || "Aucun."} />
            <Info terme="Plan" valeur={p.plan} large />
            {p.evaluation && <Info terme="Évaluation" valeur={p.evaluation} large />}
            {(p.dateCible || enRealisation) && <Info terme="Date cible de livraison" valeur={p.dateCible ? date(p.dateCible) : "À définir dans l’espace de réalisation"} />}
          </dl>
          {p.idFormation && (
            <Link href={`/formation?formation=${p.idFormation}`} className="mt-3 inline-block text-sm underline">
              Voir le module publié au catalogue
            </Link>
          )}
        </section>
      )}

      {(supports.length > 0 || enRealisation) && (
        <section className={CARTE} aria-labelledby="titre-supports-p" data-tour="formation-proposition-supports">
          <h3 id="titre-supports-p" className="mb-2 font-medium">
            Supports ({supports.length})
          </h3>
          <ul className="mb-3 space-y-1">
            {supports.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm">
                <FileText size={16} aria-hidden="true" className="text-texte-2" />
                <BoutonFichier charger={lireSupportProposition.bind(null, s.id)} libelle={s.nom} ouvrir compact />
                <span className="text-xs text-texte-2">{taille(s.taille)}</span>
                {enRealisation && <SupprimerSupport id={s.id} nom={s.nom} />}
              </li>
            ))}
          </ul>
          {enRealisation && <Realisation id={p.id} formats={params.pjFormats} tailleMaxKo={params.pjTailleMaxKo} temps={p.tempsPrepaConsomme} nbSupports={supports.length} dateCible={p.dateCible} />}
        </section>
      )}

      {estAuteur && !["PUBLIEE", "REFUSEE", "RETIREE"].includes(p.statut) && <Retirer id={p.id} />}
      <Historique evenements={historique} />
    </article>
  );
}

/** Repère visuel du circuit (étapes numérotées, étape courante annoncée). */
function Etapes({ p }: { p: { statut: string; idValideurManager: number | null } }) {
  const etapes = [
    { cle: ["SOUMISE", "A_COMPLETER"], libelle: p.idValideurManager ? "Validation manager" : "1re validation (équipe formation)" },
    { cle: ["VALIDEE_MANAGER"], libelle: "Validation RH" },
    { cle: ["EN_REALISATION", "CONTENU_A_CORRIGER"], libelle: "Réalisation" },
    { cle: ["CONTENU_LIVRE"], libelle: "Contrôle RH" },
    { cle: ["PUBLIEE"], libelle: "Publication" },
  ];
  const ordre = ["BROUILLON", "SOUMISE", "A_COMPLETER", "VALIDEE_MANAGER", "EN_REALISATION", "CONTENU_A_CORRIGER", "CONTENU_LIVRE", "PUBLIEE"];
  const courant = etapes.findIndex((e) => e.cle.includes(p.statut));
  if (!ordre.includes(p.statut)) return null;
  return (
    <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Étapes du circuit">
      {etapes.map((e, i) => (
        <li key={e.libelle} aria-current={i === courant ? "step" : undefined} className={i === courant ? "font-semibold text-texte" : i < courant || p.statut === "PUBLIEE" ? "text-texte-2" : "text-texte-2 opacity-70"}>
          {i + 1}. {e.libelle}
          {(i < courant || p.statut === "PUBLIEE") && <span className="sr-only"> (terminée)</span>}
          {i === courant && p.statut !== "PUBLIEE" && <span className="sr-only"> (en cours)</span>}
        </li>
      ))}
    </ol>
  );
}

function Info({ terme, valeur, large = false }: { terme: string; valeur: string; large?: boolean }) {
  return (
    <div className={large ? "sm:col-span-2" : ""}>
      <dt className="text-xs text-texte-2">{terme}</dt>
      <dd className="whitespace-pre-line">{valeur || "—"}</dd>
    </div>
  );
}

function Retour() {
  return (
    <Link href="/formation?onglet=propositions" className="inline-flex min-h-10 items-center gap-1 text-sm text-texte-2 hover:text-texte">
      <ArrowLeft size={16} aria-hidden="true" />
      Propositions
    </Link>
  );
}
