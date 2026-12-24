"use client";

import { createContext, useActionState, useCallback, useContext, useId, useMemo, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, CalendarDays, MessageSquareText, Pencil, Plus, Undo2, X } from "lucide-react";
import { annulerDemande } from "../donnees/actions";
import { demanderAnnulation, retirerDemandeAnnulation } from "../donnees/actionsAnnulation";
import { decrireJours, enJours, joursDeLaDemande, type JourDemande } from "../donnees/annulation";
import { decrirePeriode, decrireVolume, formaterDate, versFermetures, type JourFerme } from "../donnees/calendrier";
import { LIBELLES_TYPE, MAX_MOTIF_ANNULATION, annulationEnCours, type Demande, type EtatAction } from "../donnees/types";
import { BadgeAnnulation, BadgeStatut } from "./BadgeStatut";
import { ModaleNouvelleDemande, type PropsNouvelleDemande } from "./NouvelleDemande";
import { surSoumission } from "./soumission";

type Commandes = {
  /** Ouvre « Nouvelle demande », pré-remplie sur le jour donné (« AAAA-MM-JJ ») s'il est fourni. */
  creer: (jour?: string) => void;
  /** Ouvre la consultation d'une demande EN_ATTENTE ou VALIDEE ; `jour` : case cliquée dans le planning. */
  consulter: (id: number, jour?: string) => void;
  /** Rouvre un brouillon dans le formulaire, pour le compléter, l'envoyer ou l'enregistrer de nouveau. */
  reprendre: (id: number) => void;
};
const Contexte = createContext<Commandes | null>(null);

function useCommandes(): Commandes {
  const c = useContext(Contexte);
  if (!c) throw new Error("À utiliser dans <DemandesInteractives>");
  return c;
}

/**
 * Modales de l'Espace Utilisateur, ouvertes par le bouton « Nouvelle demande » et par les cases de « Mon planning » :
 * création (pré-remplie sur le jour cliqué) et consultation d'une demande, avec son annulation directe (en attente) ou
 * sa demande d'annulation (validée), qu'il peut retirer tant qu'elle est en attente. `consultables` : demandes EN_ATTENTE et VALIDEE du salarié connecté ;
 * `brouillons` : ses BROUILLON, rouverts dans le formulaire de création.
 */
export function DemandesInteractives({
  consultables,
  brouillons,
  children,
  ...creation
}: PropsNouvelleDemande & { consultables: Demande[]; brouillons: Demande[]; children: React.ReactNode }) {
  const refCreation = useRef<HTMLDialogElement>(null);
  const refConsultation = useRef<HTMLDialogElement>(null);
  // `n` change à chaque ouverture : le formulaire repart vide, et la confirmation d'annulation de zéro.
  const [ouverture, setOuverture] = useState<{ n: number; jour?: string; reprise?: Demande }>({ n: 0 });
  // Demande figée à l'ouverture : après l'annulation, elle quitte `consultables` avant la fermeture de la modale.
  const [consultation, setConsultation] = useState<{ n: number; demande: Demande; jour?: string } | null>(null);

  const creer = useCallback((jour?: string) => {
    setOuverture((o) => ({ n: o.n + 1, jour }));
    refCreation.current?.showModal();
  }, []);
  const consulter = useCallback(
    (id: number, jour?: string) => {
      const demande = consultables.find((d) => d.id === id);
      if (!demande) return;
      setConsultation((c) => ({ n: (c?.n ?? 0) + 1, demande, jour }));
      refConsultation.current?.showModal();
    },
    [consultables],
  );
  const reprendre = useCallback(
    (id: number) => {
      const reprise = brouillons.find((d) => d.id === id);
      if (!reprise) return;
      setOuverture((o) => ({ n: o.n + 1, reprise }));
      refCreation.current?.showModal();
    },
    [brouillons],
  );
  const commandes = useMemo(() => ({ creer, consulter, reprendre }), [creer, consulter, reprendre]);
  const fermerConsultation = useCallback(() => refConsultation.current?.close(), []);

  return (
    <Contexte.Provider value={commandes}>
      {children}
      <ModaleNouvelleDemande ref={refCreation} ouverture={ouverture} {...creation} />
      <dialog
        ref={refConsultation}
        aria-labelledby="titre-consultation"
        onClick={(e) => {
          if (e.target === e.currentTarget) fermerConsultation();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-bord bg-surface/90 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
      >
        {consultation && (
          <Consultation
            key={consultation.n}
            demande={consultation.demande}
            jour={consultation.jour}
            fermetures={creation.fermetures}
            fermer={fermerConsultation}
          />
        )}
      </dialog>
    </Contexte.Provider>
  );
}

/** Rappel du bouton « Nouvelle demande » à côté du planning, pour ne pas remonter en haut de la page. */
export function RaccourciNouvelleDemande() {
  const { creer } = useCommandes();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => creer()}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-accent/60 px-4 text-sm font-medium text-accent hover:bg-accent/10"
    >
      <Plus size={16} aria-hidden="true" />
      Nouvelle demande
    </button>
  );
}

export function BoutonNouvelleDemande() {
  const { creer } = useCommandes();
  return (
    <button
      type="button"
      data-tour="nouvelle-demande"
      onClick={() => creer()}
      className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white shadow-[0_8px_24px_rgb(59_92_205/0.35)]"
    >
      <Plus size={18} aria-hidden="true" />
      Nouvelle demande
    </button>
  );
}

/** Couvre une case libre de « Mon planning » : le clic ouvre « Nouvelle demande » sur ce jour. */
export function CaseLibre({ jour }: { jour: string }) {
  const { creer } = useCommandes();
  return (
    <button
      type="button"
      onClick={() => creer(jour)}
      aria-label={`Créer une demande pour le ${formaterDate(jour, { weekday: "long", day: "numeric", month: "long" })}`}
      className="group/case absolute inset-0 grid place-items-center rounded-xl hover:bg-accent/10"
    >
      <Plus size={20} aria-hidden="true" className="text-accent opacity-0 group-hover/case:opacity-100 group-focus-visible/case:opacity-100" />
    </button>
  );
}

/** Ouvre la consultation d'une demande depuis « Mes demandes ». */
export function BoutonConsulter({ id, className, children }: { id: number; className: string; children: React.ReactNode }) {
  const { consulter } = useCommandes();
  return (
    <button type="button" aria-haspopup="dialog" onClick={() => consulter(id)} className={className}>
      {children}
    </button>
  );
}

/** « Reprendre » sur un brouillon de « Mes demandes ». */
export function BoutonReprendre({ id, resume }: { id: number; resume: string }) {
  const { reprendre } = useCommandes();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={`Reprendre le brouillon ${resume}`}
      onClick={() => reprendre(id)}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord-champ px-3 text-sm text-texte hover:border-accent hover:text-accent"
    >
      <Pencil size={14} aria-hidden="true" />
      Reprendre
    </button>
  );
}

/** Couvre une case (ou sa moitié) occupée par une demande en attente ou validée : le clic ouvre la consultation. */
export function CaseDemande({ id, jour, libelle, moitie }: { id: number; jour: string; libelle: string; moitie?: "haut" | "bas" }) {
  const { consulter } = useCommandes();
  const position = moitie === "haut" ? "top-0 h-1/2" : moitie === "bas" ? "bottom-0 h-1/2" : "inset-y-0";
  return (
    <button
      type="button"
      onClick={() => consulter(id, jour)}
      title={libelle}
      aria-label={`Consulter : ${libelle}`}
      className={`absolute inset-x-0 w-full rounded-xl hover:bg-accent/10 ${position}`}
    />
  );
}

/** Motif, période et statut d'une demande, puis l'action possible : annulation directe, demande d'annulation ou son retrait. */
function Consultation({
  demande: d,
  jour,
  fermetures,
  fermer,
}: {
  demande: Demande;
  jour?: string;
  fermetures: JourFerme[];
  fermer: () => void;
}) {
  const enCours = annulationEnCours(d);
  return (
    <div className="p-6">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h2 id="titre-consultation" className="font-titre text-xl font-semibold">
            {LIBELLES_TYPE[d.type]}
          </h2>
          <p className="flex flex-wrap gap-1.5">
            <BadgeStatut statut={d.statut} />
            {enCours && <BadgeAnnulation />}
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
      <div className="space-y-2 rounded-xl border border-bord bg-surface-2/60 p-4 text-sm">
        <p className="flex items-start gap-2">
          <CalendarDays size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
          {decrirePeriode(d)} · {decrireVolume(d)}
        </p>
        {d.commentaire && (
          <p className="flex items-start gap-2 text-texte-2">
            <MessageSquareText size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span className="min-w-0 break-words">{d.commentaire}</span>
          </p>
        )}
      </div>

      {d.statut === "EN_ATTENTE" ? (
        <AnnulationDirecte id={d.id} fermer={fermer} />
      ) : enCours ? (
        <RetraitAnnulation demande={d} fermetures={fermetures} fermer={fermer} />
      ) : (
        <DemandeAnnulation demande={d} jour={jour} fermetures={fermetures} fermer={fermer} />
      )}
    </div>
  );
}

/** Demande EN_ATTENTE : annulation immédiate, confirmée sur place. */
function AnnulationDirecte({ id, fermer }: { id: number; fermer: () => void }) {
  const [confirmer, setConfirmer] = useState(false);
  return (
    <form
      action={async (f) => {
        await annulerDemande(f);
        fermer();
      }}
      className="mt-5 flex flex-wrap items-center justify-end gap-3"
    >
      <input type="hidden" name="id" value={id} />
      {confirmer ? (
        <>
          <p role="status" className="mr-auto text-sm">
            Confirmer l’annulation ?
          </p>
          {/* Focus sur « Non » : choix sans risque. */}
          <button
            key="non"
            type="button"
            autoFocus
            onClick={() => setConfirmer(false)}
            className="h-10 rounded-xl px-4 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte"
          >
            Non
          </button>
          <BoutonConfirmer key="oui" />
        </>
      ) : (
        <button
          key="annuler"
          type="button"
          onClick={() => setConfirmer(true)}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-bord-champ px-4 text-sm text-texte-2 hover:border-erreur hover:text-erreur"
        >
          <X size={16} aria-hidden="true" />
          Annuler la demande
        </button>
      )}
    </form>
  );
}

/** Annulation en attente, totale ou partielle : jours concernés, et retrait par le salarié, confirmé sur place. */
function RetraitAnnulation({ demande: d, fermetures, fermer }: { demande: Demande; fermetures: JourFerme[]; fermer: () => void }) {
  const [confirmer, setConfirmer] = useState(false);
  const [etat, retirer, enCours] = useActionState<EtatAction, FormData>(async (precedent, f) => {
    const r = await retirerDemandeAnnulation(precedent, f);
    if (r?.ok) fermer();
    return r;
  }, null);
  const partielle = !!d.annulation?.jours;
  const jours = d.annulation?.jours ?? (d.type === "HEURES_SUP" ? [] : joursDeLaDemande(d, versFermetures(fermetures)).map((j) => j.date));
  return (
    <form onSubmit={surSoumission(retirer)} className="mt-4">
      <input type="hidden" name="id" value={d.id} />
      <div className="space-y-1 rounded-xl border border-[#ff7a59]/50 bg-[#ff7a59]/10 p-4 text-sm break-words">
        <p className="font-medium">{partielle ? "Annulation partielle demandée" : "Annulation de toute la demande"}</p>
        {jours.length > 0 && <p>Jours concernés : {decrireJours(jours)}</p>}
        {d.annulation?.motif && <p className="text-texte-2">Motif : {d.annulation.motif}</p>}
      </div>
      <p className="mt-3 text-sm text-texte-2">
        Votre manager ou les RH doivent encore se prononcer. D’ici là, l’absence reste validée et vous pouvez retirer votre demande d’annulation.
      </p>
      {etat && !etat.ok && (
        <p role="alert" className="mt-3 flex items-start gap-1.5 text-sm text-erreur">
          <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          {etat.erreur}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
        {confirmer ? (
          <>
            <p role="status" className="mr-auto text-sm">
              Confirmer le retrait ?
            </p>
            {/* Focus sur « Non » : choix sans risque. */}
            <button
              key="non"
              type="button"
              autoFocus
              disabled={enCours}
              onClick={() => setConfirmer(false)}
              className="h-10 rounded-xl px-4 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte disabled:opacity-60"
            >
              Non
            </button>
            <button
              key="oui"
              type="submit"
              disabled={enCours}
              className="degrade-action h-10 rounded-xl px-4 text-sm font-medium text-white disabled:cursor-wait disabled:opacity-60"
            >
              {enCours ? "Retrait…" : "Oui, retirer"}
            </button>
          </>
        ) : (
          <button
            key="retirer"
            type="button"
            onClick={() => setConfirmer(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-bord-champ px-4 text-sm text-texte hover:border-accent hover:text-accent"
          >
            <Undo2 size={16} aria-hidden="true" />
            Retirer la demande d’annulation
          </button>
        )}
      </div>
    </form>
  );
}

/**
 * Demande VALIDEE : l'annulation est soumise au manager ou aux RH, avec un motif facultatif. Sur plusieurs jours ouvrés,
 * le salarié choisit toute la demande (par défaut) ou certains jours ; `jour`, cliqué dans le planning, est alors coché.
 */
function DemandeAnnulation({
  demande: d,
  jour,
  fermetures,
  fermer,
}: {
  demande: Demande;
  jour?: string;
  fermetures: JourFerme[];
  fermer: () => void;
}) {
  const idMotif = useId();
  const jours = useMemo(() => (d.type === "HEURES_SUP" ? [] : joursDeLaDemande(d, versFermetures(fermetures))), [d, fermetures]);
  const [partielle, setPartielle] = useState(false);
  const [choisis, setChoisis] = useState<ReadonlySet<string>>(() => new Set(jours.filter((j) => j.date === jour).map((j) => j.date)));
  const volume = (l: JourDemande[]) => l.reduce((s, j) => s + j.volume, 0);
  const basculer = (date: string) =>
    setChoisis((c) => {
      const s = new Set(c);
      if (!s.delete(date)) s.add(date);
      return s;
    });
  const [motif, setMotif] = useState("");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(async (precedent, f) => {
    const r = await demanderAnnulation(precedent, f);
    if (r?.ok) fermer();
    return r;
  }, null);
  return (
    <form onSubmit={surSoumission(envoyer)} className="mt-5">
      <input type="hidden" name="id" value={d.id} />
      {jours.length > 1 && (
        <fieldset className="mb-4">
          <legend className="mb-2 text-sm font-medium">Que souhaitez-vous annuler ?</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <label className="flex cursor-pointer items-center gap-2">
              <input type="radio" name="portee" value="TOTALE" checked={!partielle} onChange={() => setPartielle(false)} className="size-4 accent-accent" />
              Toute la demande
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input type="radio" name="portee" value="PARTIELLE" checked={partielle} onChange={() => setPartielle(true)} className="size-4 accent-accent" />
              Certains jours seulement
            </label>
          </div>
          {partielle && (
            <>
              <ul className="mt-3 grid max-h-52 gap-1.5 overflow-y-auto sm:grid-cols-2">
                {jours.map((j) => (
                  <li key={j.date}>
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-bord bg-surface-2/60 px-3 py-2 text-sm has-checked:border-accent has-checked:bg-accent/10">
                      <input
                        type="checkbox"
                        name="jours"
                        value={j.date}
                        checked={choisis.has(j.date)}
                        onChange={() => basculer(j.date)}
                        className="size-4 shrink-0 accent-accent"
                      />
                      <span>
                        {formaterDate(j.date, { weekday: "short", day: "numeric", month: "short" })}
                        {j.moment && <span className="text-texte-2"> ({j.moment})</span>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <p aria-live="polite" className="mt-2 text-xs text-texte-2">
                {choisis.size === 0
                  ? "Cochez au moins un jour à retirer."
                  : choisis.size === jours.length
                    ? "Tous les jours sont cochés : toute la demande sera annulée."
                    : `${enJours(volume(jours.filter((j) => choisis.has(j.date))))} à retirer sur ${enJours(volume(jours))}.`}
              </p>
            </>
          )}
        </fieldset>
      )}
      <label htmlFor={idMotif} className="block text-sm font-medium">
        Motif de l’annulation (facultatif)
      </label>
      <textarea
        id={idMotif}
        name="motif"
        rows={3}
        maxLength={MAX_MOTIF_ANNULATION}
        value={motif}
        onChange={(e) => setMotif(e.target.value)}
        className="mt-1.5 w-full rounded-lg border border-bord-champ bg-fond px-3 py-2 text-sm"
      />
      <p className="mt-1 text-xs text-texte-2">
        Votre manager ou les RH doivent accepter l’annulation. Votre compteur n’est mis à jour qu’à ce moment-là.
      </p>
      {etat && !etat.ok && (
        <p role="alert" className="mt-3 flex items-start gap-1.5 text-sm text-erreur">
          <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          {etat.erreur}
        </p>
      )}
      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={enCours || (partielle && choisis.size === 0)}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-erreur bg-erreur/15 px-4 text-sm font-medium text-texte hover:bg-erreur/25 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Undo2 size={16} aria-hidden="true" />
          {enCours ? "Envoi…" : "Demander l’annulation"}
        </button>
      </div>
    </form>
  );
}

function BoutonConfirmer() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-10 rounded-xl border border-erreur bg-erreur/15 px-4 text-sm font-medium text-texte hover:bg-erreur/25 disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Annulation…" : "Oui, annuler"}
    </button>
  );
}
