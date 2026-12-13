"use client";

import { startTransition, useActionState, useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { AlertTriangle, CalendarCheck, Plus, X } from "lucide-react";
import { creerDemande } from "../donnees/actions";
import {
  controlerDemande,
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
  type EtatSoumission,
  type Nature,
  type TypeDemande,
} from "../donnees/types";
import { estActif, motifsInitiaux, type Eligibilites } from "../donnees/eligibilite";
import { basculerFavori } from "../donnees/favoris";
import { DepotJustificatif } from "./DepotJustificatif";
import { BarreFavoris, ChoixNature, ChoixPresence, SelecteurMotif, type PropsFavoris } from "./SelecteurMotif";

/**
 * `fermetures` : ponts, fermetures et fériés de l'Espace Paramétrage, exclus des jours ouvrés.
 * `eligibilites` : motifs actifs, grisés ou masqués selon le profil (calculés côté serveur, recontrôlés à l'envoi).
 */
type Props = {
  disponible: Disponible;
  existantes: (Periode & { id: number })[];
  fermetures: JourFerme[];
  eligibilites: Eligibilites;
};

/** Bouton « + Nouvelle demande » et sa modale (<dialog> natif : piège de focus et touche Échap inclus). */
export function NouvelleDemande({ favoris: favorisInitiaux, ...props }: Props & { favoris: TypeDemande[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Change à chaque ouverture : le formulaire repart vide.
  const [ouverture, setOuverture] = useState(0);
  // Gardés ici : ils survivent à la fermeture de la modale sans recharger la page.
  const [favoris, setFavoris] = useState(favorisInitiaux);

  /** Mise à jour immédiate à l'écran, puis enregistrement ; retour à l'état précédent si l'envoi échoue. */
  const basculer = useCallback((t: TypeDemande) => {
    setFavoris((f) => (f.includes(t) ? f.filter((x) => x !== t) : [...f, t]));
    basculerFavori(t)
      .then(setFavoris)
      .catch(() => setFavoris((f) => (f.includes(t) ? f.filter((x) => x !== t) : [...f, t])));
  }, []);

  const ouvrir = () => {
    setOuverture((n) => n + 1);
    ref.current?.showModal();
  };
  const fermer = useCallback(() => ref.current?.close(), []);

  return (
    <>
      <button
        type="button"
        onClick={ouvrir}
        className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white shadow-[0_8px_24px_rgb(59_92_205/0.35)]"
      >
        <Plus size={18} aria-hidden="true" />
        Nouvelle demande
      </button>
      <dialog
        ref={ref}
        aria-labelledby="titre-nouvelle-demande"
        onClick={(e) => {
          if (e.target === e.currentTarget) fermer();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-bord bg-surface/90 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
      >
        {ouverture > 0 && <Formulaire key={ouverture} {...props} favoris={favoris} onFavori={basculer} fermer={fermer} />}
      </dialog>
    </>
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
}: Props & PropsFavoris & { fermer: () => void }) {
  // Un favori épinglé mais non éligible pour ce profil (contrat, ancienneté, solde CET) n'apparaît pas dans la barre.
  const favorisEligibles = favoris.filter((t) => estActif(eligibilites, t));
  const id = useId();
  const fermetures = useMemo(() => versFermetures(joursFermes), [joursFermes]);
  const [etat, soumettre, enCours] = useActionState<EtatSoumission, FormData>(creerDemande, null);
  // État initial dérivé des éligibilités à chaque rendu (jamais figé au montage) : onglet « Absence » sur CP,
  // ou, si CP est bloqué (freelance, stagiaire), onglet « Présence & Activité » sur Télétravail. Seuls les choix
  // explicites de l'utilisateur sont gardés en état ; chaque nature retient le dernier motif choisi.
  const initial = useMemo(() => motifsInitiaux(eligibilites), [eligibilites]);
  const [natureChoisie, setNature] = useState<Nature | null>(null);
  const [dernier, setDernier] = useState<Partial<Record<Nature, TypeDemande>>>({});
  const nature = natureChoisie ?? initial.nature;
  /** Motif affiché pour une nature : le dernier choisi s'il est toujours autorisé, sinon le motif initial. */
  const motifDe = (n: Nature) => {
    const t = dernier[n];
    return t && estActif(eligibilites, t) ? t : initial.parNature[n];
  };
  const type = motifDe(nature);
  const [dateDebut, setDateDebut] = useState(() => jourParDefaut(fermetures));
  const [dateFin, setDateFin] = useState(() => jourParDefaut(fermetures));
  const [debutApresMidi, setDebutApresMidi] = useState(false);
  const [finMatin, setFinMatin] = useState(false);
  const [heures, setHeures] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const [justificatif, setJustificatif] = useState<File | null>(null);
  const [preparation, setPreparation] = useState(false);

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
    regleJustificatif === "OBLIGATOIRE" && !justificatif
      ? [...controle.erreurs, `Le motif « ${LIBELLES_TYPE[type]} » exige un justificatif (PDF, JPG ou PNG).`]
      : controle.erreurs;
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
  const envoyer = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (justificatif && regleJustificatif !== "AUCUN") f.set("justificatif", justificatif);
    startTransition(() => soumettre(f));
  };

  return (
    <form onSubmit={envoyer} className="p-6" noValidate>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 id="titre-nouvelle-demande" className="font-titre text-xl font-semibold">
            Nouvelle demande
          </h2>
          <p className="text-sm text-texte-2">Elle sera envoyée en validation à votre manager.</p>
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

      {regleJustificatif !== "AUCUN" && (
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
          Annuler
        </button>
        <button
          type="submit"
          disabled={erreurs.length > 0 || enCours || preparation}
          className="degrade-action h-10 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enCours ? "Envoi…" : "Soumettre la demande"}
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
