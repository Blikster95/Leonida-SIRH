"use client";

import { startTransition, useActionState, useCallback, useEffect, useId, useMemo, useState, type FormEvent, type RefObject } from "react";
import { AlertTriangle, CalendarCheck, FileText, Trash2, X } from "lucide-react";
import { creerDemande } from "../donnees/actions";
import {
  controlerDemande,
  controlerSaisie,
  compterJoursOuvres,
  formaterDate,
  prochainJourOuvre,
  versFermetures,
  type Disponible,
  type Fermetures,
  type JourFerme,
  type Periode,
} from "../donnees/calendrier";
import {
  DEBITS,
  LIBELLES_TYPE,
  MAX_COMMENTAIRE,
  MAX_HEURES,
  formaterNombre,
  justificatifPour,
  natureDe,
  volumeDebite,
  type Demande,
  type EtatSoumission,
  type Nature,
  type TypeDemande,
} from "../donnees/types";
import { estActif, motifsInitiaux, type Eligibilites } from "../donnees/eligibilite";
import { basculerFavori } from "../donnees/favoris";
import { DepotJustificatif } from "./DepotJustificatif";
import { BarreFavoris, ChoixNature, ChoixPresence, SelecteurMotif, type PropsFavoris } from "./SelecteurMotif";

/**
 * `fermetures` : ponts, fermetures et fériés du module Paramétrage, exclus des jours ouvrés.
 * `eligibilites` : motifs actifs, grisés ou masqués selon le profil (calculés côté serveur, recontrôlés à l'envoi).
 */
type Props = {
  disponible: Disponible;
  existantes: (Periode & { id: number })[];
  fermetures: JourFerme[];
  eligibilites: Eligibilites;
};

export type PropsNouvelleDemande = Props & { favoris: TypeDemande[] };

/**
 * Modale « Nouvelle demande » (<dialog> natif : piège de focus et touche Échap inclus), ouverte par
 * `DemandesInteractives`. `ouverture.n` change à chaque ouverture : le formulaire repart vide ;
 * `ouverture.jour` : jour cliqué dans le planning, repris en date de début et de fin ;
 * `ouverture.reprise` : brouillon rouvert, dont le formulaire reprend toutes les valeurs.
 */
export function ModaleNouvelleDemande({
  ref,
  ouverture,
  favoris: favorisInitiaux,
  ...props
}: PropsNouvelleDemande & { ref: RefObject<HTMLDialogElement | null>; ouverture: { n: number; jour?: string; reprise?: Demande } }) {
  // Gardés ici : ils survivent à la fermeture de la modale sans recharger la page.
  const [favoris, setFavoris] = useState(favorisInitiaux);

  /** Mise à jour immédiate à l'écran, puis enregistrement ; retour à l'état précédent si l'envoi échoue. */
  const basculer = useCallback((t: TypeDemande) => {
    setFavoris((f) => (f.includes(t) ? f.filter((x) => x !== t) : [...f, t]));
    basculerFavori(t)
      .then(setFavoris)
      .catch(() => setFavoris((f) => (f.includes(t) ? f.filter((x) => x !== t) : [...f, t])));
  }, []);

  const fermer = useCallback(() => ref.current?.close(), [ref]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="titre-nouvelle-demande"
      onClick={(e) => {
        if (e.target === e.currentTarget) fermer();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-bord bg-surface/90 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
    >
      {ouverture.n > 0 && (
        <Formulaire key={ouverture.n} {...props} jour={ouverture.jour} reprise={ouverture.reprise} favoris={favoris} onFavori={basculer} fermer={fermer} />
      )}
    </dialog>
  );
}

/** Date par défaut : aujourd’hui, ou le prochain jour ouvré si c’est un week-end ou un férié. */
const jourParDefaut = (f: Fermetures) => {
  const d = new Date();
  return prochainJourOuvre(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, f);
};

function Formulaire({
  disponible,
  existantes,
  fermetures: joursFermes,
  eligibilites,
  favoris,
  onFavori,
  fermer,
  jour,
  reprise,
}: Props & PropsFavoris & { fermer: () => void; jour?: string; reprise?: Demande }) {
  // Un favori épinglé mais non éligible pour ce profil (contrat, ancienneté, solde CET) n'apparaît pas dans la barre.
  const favorisEligibles = favoris.filter((t) => estActif(eligibilites, t));
  const id = useId();
  const fermetures = useMemo(() => versFermetures(joursFermes), [joursFermes]);
  const [etat, soumettre, enCours] = useActionState<EtatSoumission, FormData>(creerDemande, null);
  // État initial dérivé des éligibilités à chaque rendu (jamais figé au montage) : onglet « Absence » sur CP,
  // ou, si CP est bloqué (freelance, stagiaire), onglet « Présence & Activité » sur Télétravail. Seuls les choix
  // explicites de l'utilisateur sont gardés en état ; chaque nature retient le dernier motif choisi.
  const initial = useMemo(() => motifsInitiaux(eligibilites), [eligibilites]);
  const [natureChoisie, setNature] = useState<Nature | null>(reprise ? natureDe(reprise.type) : null);
  const [dernier, setDernier] = useState<Partial<Record<Nature, TypeDemande>>>(reprise ? { [natureDe(reprise.type)]: reprise.type } : {});
  const nature = natureChoisie ?? initial.nature;
  /** Motif affiché pour une nature : le dernier choisi s'il est toujours autorisé, sinon le motif initial. */
  const motifDe = (n: Nature) => {
    const t = dernier[n];
    return t && estActif(eligibilites, t) ? t : initial.parNature[n];
  };
  const type = motifDe(nature);
  const [dateDebut, setDateDebut] = useState(() => reprise?.dateDebut ?? jour ?? jourParDefaut(fermetures));
  const [dateFin, setDateFin] = useState(() => reprise?.dateFin ?? jour ?? jourParDefaut(fermetures));
  const [debutApresMidi, setDebutApresMidi] = useState(reprise?.demiJourneeDebut === "APRES_MIDI");
  const [finMatin, setFinMatin] = useState(reprise?.demiJourneeFin === "MATIN");
  const [heures, setHeures] = useState(reprise?.nbHeures != null ? String(reprise.nbHeures) : "");
  const [commentaire, setCommentaire] = useState(reprise?.commentaire ?? "");
  const [justificatif, setJustificatif] = useState<File | null>(null);
  // Fichier déjà enregistré avec le brouillon repris, gardé tant qu'il n'est pas retiré.
  const [dejaJoint, setDejaJoint] = useState(reprise?.justificatif ?? null);
  const [preparation, setPreparation] = useState(false);
  const [versBrouillon, setVersBrouillon] = useState(false);

  useEffect(() => {
    if (etat?.ok) fermer();
  }, [etat, fermer]);

  const heuresSup = type === "HEURES_SUP";
  const nbHeures = heures.trim() === "" ? null : Number(heures.replace(",", "."));
  const brouillon = {
    type,
    dateDebut,
    dateFin,
    demiJourneeDebut: !heuresSup && debutApresMidi ? ("APRES_MIDI" as const) : ("JOURNEE" as const),
    demiJourneeFin: !heuresSup && finMatin ? ("MATIN" as const) : ("JOURNEE" as const),
    nbHeures: Number.isFinite(nbHeures) ? nbHeures : null,
    commentaire,
  };
  const regleJustificatif = justificatifPour(type);
  const controle = controlerDemande(brouillon, disponible, existantes, fermetures);
  const { jours } = controle;
  const erreurs =
    regleJustificatif === "OBLIGATOIRE" && !justificatif && !dejaJoint
      ? [...controle.erreurs, `Le motif « ${LIBELLES_TYPE[type]} » exige un justificatif (PDF, JPG ou PNG).`]
      : controle.erreurs;
  const saisieIncomplete = controlerSaisie(brouillon).length > 0;
  const { feries } = heuresSup ? { feries: [] } : compterJoursOuvres(brouillon, fermetures);
  const erreursServeur = etat && !etat.ok ? etat.erreurs : [];
  const debit = DEBITS[type];
  const volume = volumeDebite(type, jours);

  /** Choisit un motif, en basculant au besoin sur sa nature (barre « Mes favoris »). */
  const choisirType = (t: TypeDemande) => {
    const n = natureDe(t);
    setNature(n);
    setDernier((d) => ({ ...d, [n]: t }));
    // Le fichier ne suit pas un motif qui n'en prévoit pas.
    if (justificatifPour(t) === "AUCUN") setJustificatif(null);
  };
  const choisirNature = (n: Nature) => {
    setNature(n);
    if (justificatifPour(motifDe(n)) === "AUCUN") setJustificatif(null);
  };

  // Formulaire envoyé sans la remise à zéro de React 19 (voir soumission.ts), avec le fichier gardé en mémoire.
  const lancer = (formulaire: HTMLFormElement, enBrouillon: boolean) => {
    const f = new FormData(formulaire);
    if (justificatif && regleJustificatif !== "AUCUN") f.set("justificatif", justificatif);
    else if (dejaJoint) f.set("conserverJustificatif", "on");
    if (reprise) f.set("id", String(reprise.id));
    if (enBrouillon) f.set("brouillon", "on");
    setVersBrouillon(enBrouillon);
    startTransition(() => soumettre(f));
  };
  const envoyer = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    lancer(e.currentTarget, false);
  };

  return (
    <form onSubmit={envoyer} className="p-6" noValidate>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 id="titre-nouvelle-demande" className="font-titre text-xl font-semibold">
            {reprise ? "Reprendre le brouillon" : "Nouvelle demande"}
          </h2>
          <p className="text-sm text-texte-2">
            Elle sera envoyée en validation à votre manager, ou aux RH si vous n’avez pas de manager en poste. Un brouillon n’est envoyé à personne.
          </p>
        </div>
        <button
          type="button"
          onClick={fermer}
          aria-label="Fermer"
          className="grid size-9 shrink-0 place-items-center rounded-xl text-texte-2 hover:bg-surface-2 hover:text-texte"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <input type="hidden" name="type" value={type} />
      <BarreFavoris favoris={favorisEligibles} valeur={type} onChoisir={choisirType} />
      <ChoixNature nature={nature} onChange={choisirNature} />
      {nature === "PRESENCE" ? (
        <ChoixPresence valeur={type} onChange={choisirType} favoris={favoris} onFavori={onFavori} eligibilites={eligibilites} />
      ) : (
        <SelecteurMotif valeur={type} onChange={choisirType} favoris={favoris} onFavori={onFavori} eligibilites={eligibilites} />
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Champ libelle="Date de début" htmlFor={`${id}-debut`}>
          <input
            id={`${id}-debut`}
            type="date"
            name="dateDebut"
            required
            value={dateDebut}
            onChange={(e) => {
              setDateDebut(e.target.value);
              if (e.target.value > dateFin) setDateFin(e.target.value);
            }}
            className={CLASSE_CHAMP}
          />
          {!heuresSup && (
            <Case name="debutApresMidi" coche={debutApresMidi} onChange={setDebutApresMidi}>
              Commencer l’après-midi
            </Case>
          )}
        </Champ>
        <Champ libelle="Date de fin" htmlFor={`${id}-fin`}>
          <input
            id={`${id}-fin`}
            type="date"
            name="dateFin"
            required
            min={dateDebut}
            value={dateFin}
            onChange={(e) => setDateFin(e.target.value)}
            className={CLASSE_CHAMP}
          />
          {!heuresSup && (
            <Case name="finMatin" coche={finMatin} onChange={setFinMatin}>
              Terminer le matin
            </Case>
          )}
        </Champ>
      </div>

      {heuresSup && (
        <div className="mt-4">
          <Champ libelle={`Nombre d'heures (${MAX_HEURES} max, par quarts d'heure)`} htmlFor={`${id}-heures`}>
            <input
              id={`${id}-heures`}
              type="number"
              name="nbHeures"
              inputMode="decimal"
              min={0.25}
              max={MAX_HEURES}
              step={0.25}
              required
              value={heures}
              onChange={(e) => setHeures(e.target.value)}
              className={`${CLASSE_CHAMP} sm:max-w-40`}
            />
          </Champ>
        </div>
      )}

      {regleJustificatif !== "AUCUN" && dejaJoint && (
        <div className="mt-4 space-y-1.5">
          <p className="text-sm font-medium">Justificatif</p>
          <div className="flex items-center gap-3 rounded-xl border border-bord bg-surface-2/60 p-3">
            <FileText size={20} aria-hidden="true" className="shrink-0 text-accent" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{dejaJoint.nom}</span>
              <span className="block text-xs text-texte-2">Enregistré avec le brouillon. Retirez-le pour en joindre un autre.</span>
            </span>
            <button
              type="button"
              onClick={() => setDejaJoint(null)}
              aria-label={`Retirer ${dejaJoint.nom}`}
              className="grid size-9 shrink-0 place-items-center rounded-xl text-texte-2 hover:bg-surface-2 hover:text-erreur"
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      {regleJustificatif !== "AUCUN" && !dejaJoint && (
        <DepotJustificatif
          obligatoire={regleJustificatif === "OBLIGATOIRE"}
          fichier={justificatif}
          onChange={setJustificatif}
          onPreparation={setPreparation}
        />
      )}

      <div className="mt-4">
        <Champ libelle="Commentaire (facultatif)" htmlFor={`${id}-commentaire`}>
          <textarea
            id={`${id}-commentaire`}
            name="commentaire"
            rows={3}
            maxLength={MAX_COMMENTAIRE}
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            className={`${CLASSE_CHAMP} h-auto py-2`}
          />
        </Champ>
      </div>

      {/* Récapitulatif recalculé à chaque saisie. */}
      <div aria-live="polite" className="mt-5 rounded-xl border border-bord bg-surface-2/60 p-4 text-sm">
        <p className="flex items-center gap-2">
          <CalendarCheck size={16} aria-hidden="true" className="text-accent" />
          {heuresSup ? (
            <span>
              <span className="font-titre text-base font-semibold">{formaterNombre(brouillon.nbHeures ?? 0)} h</span> à créditer
              après validation
            </span>
          ) : (
            <span>
              <span className="font-titre text-base font-semibold">{formaterNombre(jours)}</span> jour{jours > 1 ? "s" : ""} ouvré
              {jours > 1 ? "s" : ""}
            </span>
          )}
        </p>
        {!heuresSup && <p className="mt-1 text-xs text-texte-2">Samedis, dimanches, jours fériés, ponts et fermetures exclus.</p>}
        {feries.length > 0 && (
          <p className="mt-1 text-xs text-texte-2">
            Jour{feries.length > 1 ? "s" : ""} non travaillé{feries.length > 1 ? "s" : ""} exclu{feries.length > 1 ? "s" : ""} :{" "}
            {feries.map((f) => `${f.nom} (${formaterDate(f.date, { day: "numeric", month: "short" })})`).join(", ")}
          </p>
        )}
        {debit && (
          <p className="mt-1 text-xs text-texte-2">
            Solde {debit.libelle} disponible : {formaterNombre(Math.max(0, disponible[debit.compteur]))} {debit.unite}, après
            cette demande : {formaterNombre(Math.max(0, disponible[debit.compteur] - volume))} {debit.unite}
            {debit.unite === "h" && jours > 0 && ` (${formaterNombre(volume)} h débitées, 7 h par jour)`}
          </p>
        )}
      </div>

      {(erreurs.length > 0 || erreursServeur.length > 0) && (
        <ul role="alert" className="mt-4 space-y-1.5 rounded-xl border border-erreur/50 bg-erreur/10 p-4 text-sm">
          {[...new Set([...erreurs, ...erreursServeur])].map((e) => (
            <li key={e} className="flex items-start gap-2">
              <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" />
              {e}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={fermer} className="h-10 rounded-xl px-4 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte">
          {reprise ? "Fermer" : "Annuler"}
        </button>
        <button
          type="button"
          onClick={(e) => e.currentTarget.form && lancer(e.currentTarget.form, true)}
          disabled={saisieIncomplete || enCours || preparation}
          className="h-10 rounded-xl border border-bord-champ px-4 text-sm hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enCours && versBrouillon ? "Enregistrement…" : "Enregistrer en brouillon"}
        </button>
        <button
          type="submit"
          disabled={erreurs.length > 0 || enCours || preparation}
          className="degrade-action h-10 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enCours && !versBrouillon ? "Envoi…" : "Soumettre la demande"}
        </button>
      </div>
    </form>
  );
}

const CLASSE_CHAMP = "h-10 w-full rounded-lg border border-bord-champ bg-fond px-3 text-sm text-texte";

function Champ({ libelle, htmlFor, children }: { libelle: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium">
        {libelle}
      </label>
      {children}
    </div>
  );
}

function Case({ name, coche, onChange, children }: { name: string; coche: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-texte-2">
      <input type="checkbox" name={name} checked={coche} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[#6647c1]" />
      {children}
    </label>
  );
}
