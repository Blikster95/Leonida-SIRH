"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, Eye, LoaderCircle, Plus, Save, Trash2, Undo2, X } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { enregistrerProtection } from "../donnees/actionsProtection";
import type { PeriodeChoix } from "../donnees/actionsRecherche";
import { PROTECTION_SOCIALE } from "../donnees/chemins";
import { formaterDateCourte } from "../donnees/formats";
import {
  ADHESIONS,
  CONJOINT,
  CONTRATS_MUTUELLE,
  FORMULES_PREVOYANCE,
  MOTIFS_DISPENSE,
  OPTIONS_MUTUELLE,
  PAR_DEFAUT,
  avecFamille,
  avecOption,
  erreursProtection,
  normaliserProtection,
  resumeMutuelle,
  resumePrevoyance,
  type Erreurs,
  type PeriodeProtection,
  type ValeursProtection,
} from "../donnees/reglesProtection";
import { useGardeSortie, type SuiteSortie } from "./gardeSortie";

type Salarie = { id_collaborateur: number; nom: string; prenom: string; date_embauche: string; date_sortie: string | null };
type Famille = { conjoint: string | null; personnes: { cle: string; libelle: string }[] };
type Modale = { type: "enregistrer"; nouvelle: boolean } | { type: "sortie"; suite: SuiteSortie } | null;

const champ =
  "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-erreur";
const bouton =
  "inline-flex h-9 items-center gap-2 rounded-lg border border-bord px-3 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";
const MESSAGE_SORTIE = "Vous n'avez pas enregistré vos informations, voulez-vous enregistrer vos informations avant de quitter ?";

const valeursDe = (p: PeriodeProtection | null): ValeursProtection =>
  p
    ? {
        date_debut: p.date_debut,
        mutuelle: p.mutuelle,
        motif_dispense: p.motif_dispense,
        contrat_mutuelle: p.contrat_mutuelle,
        option_mutuelle: p.option_mutuelle,
        prevoyance: p.prevoyance,
        formule_prevoyance: p.formule_prevoyance,
        ayants_droit: p.ayants_droit,
      }
    : { date_debut: "", ...PAR_DEFAUT };
const egal = (a: ValeursProtection, b: ValeursProtection) => JSON.stringify(normaliserProtection(a)) === JSON.stringify(normaliserProtection(b));

/** N° de la période de contrat qui contient le début de la période d'adhésion (ou qui la recoupe). */
function numeroContrat(p: PeriodeProtection, contrats: PeriodeChoix[]): number | null {
  const fin = p.date_fin ?? "9999-12-31";
  const c =
    contrats.find((c) => c.date_debut <= p.date_debut && (c.date_fin ?? "9999-12-31") >= p.date_debut) ??
    contrats.find((c) => c.date_debut <= fin && (c.date_fin ?? "9999-12-31") >= p.date_debut);
  return c?.numero ?? null;
}

/**
 * « Protection sociale » d'un salarié : état complet mutuelle + prévoyance de la période d'adhésion en cours,
 * historique des périodes groupées en bas de page (consultation en lecture seule au clic).
 */
export function GestionProtection({
  salarie,
  contrats,
  periodeContrat,
  periodesInitiales,
  famille,
}: {
  salarie: Salarie;
  contrats: PeriodeChoix[];
  periodeContrat: PeriodeChoix | null;
  periodesInitiales: PeriodeProtection[];
  famille: Famille;
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [periodes, setPeriodes] = useState(periodesInitiales);
  const courante = periodes.at(-1) ?? null;
  const [valeurs, setValeurs] = useState(() => valeursDe(courante));
  const [consultee, setConsultee] = useState<number | null>(null);
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [modale, setModale] = useState<Modale>(null);

  const reference = valeursDe(courante);
  const modifie = !egal(valeurs, reference);
  const { ignorer } = useGardeSortie(modifie, "[data-gestion-protection]", (suite) => setModale({ type: "sortie", suite }));

  const vue = consultee !== null ? periodes.find((p) => p.id === consultee) ?? null : null;
  const affichees = vue ? valeursDe(vue) : valeurs;
  const lecture = vue !== null;

  const maj = <K extends keyof ValeursProtection>(cle: K, v: ValeursProtection[K]) => {
    setInfo(null);
    setErreurs((e) => ({ ...e, [cle]: undefined }));
    setValeurs((s) => ({ ...s, [cle]: v }));
  };

  const demanderEnregistrement = () => {
    const e = erreursProtection(normaliserProtection(valeurs), courante?.date_debut ?? salarie.date_embauche);
    setErreurs(e);
    if (Object.keys(e).length) return setErreur("Corrigez les champs signalés avant d'enregistrer.");
    setErreur(null);
    setModale({ type: "enregistrer", nouvelle: !!courante && valeurs.date_debut !== courante.date_debut });
  };

  const enregistrer = () => {
    setModale(null);
    demarrer(async () => {
      const r = await enregistrerProtection(salarie.id_collaborateur, normaliserProtection(valeurs)).catch(() => ({
        ok: false as const,
        erreur: "Le serveur n'a pas répondu. Réessayez.",
        champs: undefined,
      }));
      if (!r.ok) {
        setErreur(r.erreur);
        setErreurs(r.champs ?? {});
        return;
      }
      setPeriodes(r.periodes);
      setValeurs(valeursDe(r.periodes.at(-1) ?? null));
      setErreurs({});
      setErreur(null);
      setInfo(r.message);
      router.refresh();
    });
  };

  const annuler = () => {
    setValeurs(reference);
    setErreurs({});
    setErreur(null);
  };

  // Ayants droit : conjoint du dossier personnel puis personnes à charge.
  const choix = [...(famille.conjoint ? [{ cle: CONJOINT, libelle: `${famille.conjoint} (conjoint / partenaire de PACS)` }] : []), ...famille.personnes];
  const libelleAyant = (cle: string) => choix.find((c) => c.cle === cle)?.libelle ?? "Ayant droit retiré du dossier personnel";
  const ayants = affichees.ayants_droit;
  const majAyant = (i: number, cle: string) => maj("ayants_droit", ayants.map((a, j) => (j === i ? cle : a)));

  // Historique : périodes qui recoupent la période de contrat choisie (toutes sinon).
  const historique = periodeContrat
    ? periodes.filter((p) => p.date_debut <= (periodeContrat.date_fin ?? "9999-12-31") && (p.date_fin ?? "9999-12-31") >= periodeContrat.date_debut)
    : periodes;

  const props = (cle: keyof ValeursProtection) => ({
    id: cle,
    value: affichees[cle] as string,
    disabled: lecture || enCours,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => maj(cle, e.target.value),
    "aria-invalid": erreurs[cle] ? true : undefined,
    "aria-describedby": erreurs[cle] ? `erreur-${cle}` : undefined,
    className: champ,
  });
  const options = (liste: Record<string, string>) => [
    <option key="" value="">—</option>,
    ...Object.entries(liste).map(([k, l]) => <option key={k} value={k}>{l}</option>),
  ];

  return (
    <div data-gestion-protection className="max-w-6xl space-y-5">
      <div>
        <Link href={PROTECTION_SOCIALE} className="inline-flex items-center gap-1 text-sm text-texte-2 hover:text-texte">
          <ArrowLeft size={16} aria-hidden="true" /> Précédent
        </Link>
        <h1 className="mt-2 font-titre text-2xl font-semibold">
          Protection sociale · {salarie.prenom} {nomPropre(salarie.nom)}
        </h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-texte-2">
          Matricule {salarie.id_collaborateur}
          {salarie.date_sortie && (
            <span className="rounded-full border border-amber-500/50 bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-500">
              Sorti le {formaterDateCourte(salarie.date_sortie)}
            </span>
          )}
        </p>
      </div>

      <div role="toolbar" aria-label="Période de contrat" className="flex flex-wrap items-center gap-3 rounded-2xl border border-bord bg-surface p-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-texte-2">Période de contrat</span>
          <select
            className="h-9 rounded-lg border border-bord-champ bg-surface px-2 text-sm"
            value={periodeContrat ? String(periodeContrat.numero) : "toutes"}
            disabled={modifie}
            title={modifie ? "Enregistrez ou annulez vos modifications avant de changer de période" : undefined}
            onChange={(e) => router.push(`${PROTECTION_SOCIALE}/${salarie.id_collaborateur}?periode=${e.target.value}`)}
          >
            <option value="toutes">Toutes les périodes</option>
            {contrats.map((p) => (
              <option key={p.numero} value={p.numero}>
                N° {p.numero} · {p.type_contrat} du {formaterDateCourte(p.date_debut)}
                {p.date_fin ? ` au ${formaterDateCourte(p.date_fin)}` : ""}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-texte-2">Les choix en cours sont reconduits d&apos;office sur chaque nouvelle période de contrat.</p>
      </div>

      {erreur && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur}
        </p>
      )}
      {info && !erreur && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm">
          <CheckCircle2 size={16} aria-hidden="true" className="shrink-0 text-emerald-500" /> {info}
        </p>
      )}

      <section aria-label="Couvertures mutuelle et prévoyance" className="rounded-2xl border border-bord bg-surface p-5">
        {vue && (
          <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm">
            <span className="flex items-center gap-2">
              <Eye size={16} aria-hidden="true" className="text-accent" />
              Consultation en lecture seule de la période du {formaterDateCourte(vue.date_debut)}
              {vue.date_fin ? ` au ${formaterDateCourte(vue.date_fin)}` : " (en cours)"}.
            </span>
            <button type="button" className={bouton} onClick={() => setConsultee(null)}>
              <X size={16} aria-hidden="true" /> Revenir à la période en cours
            </button>
          </div>
        )}

        <div className="mb-5 grid gap-x-5 gap-y-4 border-b border-bord pb-5 sm:grid-cols-2 lg:grid-cols-4">
          <Champ id="date_debut" libelle="Date d'effet *" erreur={erreurs.date_debut}>
            <input type="date" min={lecture ? undefined : courante?.date_debut ?? salarie.date_embauche} {...props("date_debut")} />
          </Champ>
          {!lecture && (
            <p className="self-end pb-2 text-xs text-texte-2 sm:col-span-1 lg:col-span-3">
              {courante
                ? "Même date d'effet : correction de la période en cours. Nouvelle date : la période en cours est close la veille et une nouvelle période groupée (mutuelle + prévoyance) est créée."
                : "Aucune période d'adhésion : renseignez la date d'effet de la première période."}
            </p>
          )}
        </div>

        <fieldset className="mb-5 grid gap-x-5 gap-y-4 border-b border-bord pb-5 sm:grid-cols-2 lg:grid-cols-4">
          <legend className="mb-3 text-sm font-medium text-accent">Mutuelle</legend>
          <Champ id="mutuelle" libelle="Mutuelle *" erreur={erreurs.mutuelle}>
            <select {...props("mutuelle")}>{options(ADHESIONS)}</select>
          </Champ>
          {affichees.mutuelle === "NON_ADHERENT" && (
            <Champ id="motif_dispense" libelle="Motif de non-adhésion / dispense *" erreur={erreurs.motif_dispense}>
              <select {...props("motif_dispense")}>{options(MOTIFS_DISPENSE)}</select>
            </Champ>
          )}
          {affichees.mutuelle === "ADHERENT" && (
            <Champ id="contrat_mutuelle" libelle="Contrat mutuelle *" erreur={erreurs.contrat_mutuelle}>
              <select {...props("contrat_mutuelle")}>{options(CONTRATS_MUTUELLE)}</select>
            </Champ>
          )}
          {affichees.mutuelle === "ADHERENT" && avecOption(affichees.contrat_mutuelle) && (
            <Champ id="option_mutuelle" libelle="Choix de l'option *" erreur={erreurs.option_mutuelle}>
              <select {...props("option_mutuelle")}>{options(OPTIONS_MUTUELLE)}</select>
            </Champ>
          )}

          {affichees.mutuelle === "ADHERENT" && avecFamille(affichees.contrat_mutuelle) && (
            <div role="group" aria-labelledby="titre-ayants" className="rounded-xl border border-bord bg-surface-2/40 p-4 sm:col-span-2 lg:col-span-4">
              <p id="titre-ayants" className="mb-3 text-sm font-medium">Rattachement ayants droit (Famille)</p>
              {choix.length === 0 && (
                <p className="text-xs text-texte-2">
                  Aucun conjoint ni enfant / personne à charge dans le Dossier personnel : renseignez-les d&apos;abord dans l&apos;onglet « Dossier personnel ».
                </p>
              )}
              {ayants.length === 0 && choix.length > 0 && <p className="mb-3 text-xs text-texte-2">Aucun ayant droit rattaché.</p>}
              <ul className="space-y-2">
                {ayants.map((a, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <label className="sr-only" htmlFor={`ayant-${i}`}>Ayant droit {i + 1}</label>
                    <select
                      id={`ayant-${i}`}
                      className={`${champ} max-w-lg`}
                      value={a}
                      disabled={lecture || enCours}
                      onChange={(e) => majAyant(i, e.target.value)}
                    >
                      <option value="">— Choisir un ayant droit —</option>
                      {a && !choix.some((c) => c.cle === a) && <option value={a}>{libelleAyant(a)}</option>}
                      {choix
                        .filter((c) => c.cle === a || !ayants.includes(c.cle))
                        .map((c) => (
                          <option key={c.cle} value={c.cle}>{c.libelle}</option>
                        ))}
                    </select>
                    {!lecture && (
                      <button
                        type="button"
                        aria-label={`Retirer l'ayant droit ${i + 1}`}
                        className="grid size-9 shrink-0 place-items-center rounded-lg text-texte-2 hover:bg-erreur/10 hover:text-erreur"
                        onClick={() => maj("ayants_droit", ayants.filter((_, j) => j !== i))}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {!lecture && choix.length > ayants.length && (
                <button type="button" className={`${bouton} mt-3`} onClick={() => maj("ayants_droit", [...ayants, ""])}>
                  <Plus size={16} aria-hidden="true" /> Ajouter un ayant droit
                </button>
              )}
              {erreurs.ayants_droit && (
                <p id="erreur-ayants_droit" className="mt-2 flex items-start gap-1 text-xs text-erreur">
                  <AlertTriangle size={13} aria-hidden="true" className="mt-0.5 shrink-0" /> {erreurs.ayants_droit}
                </p>
              )}
            </div>
          )}
        </fieldset>

        <fieldset className="grid gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <legend className="mb-3 text-sm font-medium text-accent">Prévoyance</legend>
          <Champ id="prevoyance" libelle="Prévoyance *" erreur={erreurs.prevoyance}>
            <select {...props("prevoyance")}>{options(ADHESIONS)}</select>
          </Champ>
          {affichees.prevoyance === "ADHERENT" && (
            <Champ id="formule_prevoyance" libelle="Formule prévoyance *" erreur={erreurs.formule_prevoyance}>
              <select {...props("formule_prevoyance")}>{options(FORMULES_PREVOYANCE)}</select>
            </Champ>
          )}
        </fieldset>

        {!lecture && (
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-bord pt-4">
            <button
              type="button"
              disabled={!modifie || enCours}
              onClick={demanderEnregistrement}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-5 text-sm font-medium text-slate-900 shadow hover:bg-slate-100 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-texte-2 disabled:shadow-none"
            >
              {enCours ? <LoaderCircle size={16} aria-hidden="true" className="animate-spin" /> : <Save size={16} aria-hidden="true" />} Enregistrer
            </button>
            <button
              type="button"
              disabled={!modifie || enCours}
              onClick={annuler}
              className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2 size={16} aria-hidden="true" /> Annuler
            </button>
          </div>
        )}
      </section>

      <section aria-labelledby="titre-historique" className="rounded-2xl border border-bord bg-surface">
        <h2 id="titre-historique" className="border-b border-bord px-5 py-3 font-titre text-base font-medium">
          Historique des périodes d&apos;adhésion
          {periodeContrat && <span className="ml-2 text-sm font-normal text-texte-2">(période de contrat N° {periodeContrat.numero})</span>}
        </h2>
        {historique.length === 0 ? (
          <p className="px-5 py-4 text-sm text-texte-2">Aucune période d&apos;adhésion{periodeContrat ? " sur cette période de contrat" : ""}.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-bord text-left text-xs text-texte-2">
                  <th scope="col" className="px-5 py-2 font-medium">Du</th>
                  <th scope="col" className="px-3 py-2 font-medium">Au</th>
                  <th scope="col" className="px-3 py-2 font-medium">Contrat N°</th>
                  <th scope="col" className="px-3 py-2 font-medium">Mutuelle</th>
                  <th scope="col" className="px-3 py-2 font-medium">Ayants droit</th>
                  <th scope="col" className="px-3 py-2 font-medium">Prévoyance</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {[...historique].reverse().map((p) => {
                  const active = consultee === p.id || (consultee === null && p.id === courante?.id);
                  const n = numeroContrat(p, contrats);
                  return (
                    <tr
                      key={p.id}
                      aria-selected={active}
                      tabIndex={0}
                      title="Afficher les paramètres de cette période en lecture seule"
                      onClick={() => !modifie && setConsultee(p.id === courante?.id ? null : p.id)}
                      onKeyDown={(e) => {
                        if ((e.key === "Enter" || e.key === " ") && !modifie) {
                          e.preventDefault();
                          setConsultee(p.id === courante?.id ? null : p.id);
                        }
                      }}
                      className={`cursor-pointer border-b border-bord last:border-b-0 hover:bg-surface-2 ${active ? "bg-accent/10" : ""}`}
                    >
                      <td className="px-5 py-2">{formaterDateCourte(p.date_debut)}</td>
                      <td className="px-3 py-2">{p.date_fin ? formaterDateCourte(p.date_fin) : <span className="text-emerald-500">En cours</span>}</td>
                      <td className="px-3 py-2">{n ?? "—"}</td>
                      <td className="px-3 py-2">{resumeMutuelle(p)}</td>
                      <td className="px-3 py-2">{p.ayants_droit.length || "—"}</td>
                      <td className="px-3 py-2">{resumePrevoyance(p)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {modifie && <p className="border-t border-bord px-5 py-2 text-xs text-texte-2">Enregistrez ou annulez vos modifications pour consulter une autre période.</p>}
      </section>

      <Confirmation
        modale={modale}
        enCours={enCours}
        dateEffet={valeurs.date_debut}
        fermer={() => setModale(null)}
        onEnregistrer={enregistrer}
        onSortieNon={(suite) => {
          setModale(null);
          annuler();
          ignorer();
          if (suite.type === "lien") router.push(suite.href);
          else suite.formulaire.requestSubmit();
        }}
      />
    </div>
  );
}

function Champ({ id, libelle, erreur, children }: { id: string; libelle: string; erreur?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs text-texte-2">
        {libelle}
      </label>
      {children}
      {erreur && (
        <p id={`erreur-${id}`} className="mt-1 flex items-start gap-1 text-xs text-erreur">
          <AlertTriangle size={13} aria-hidden="true" className="mt-0.5 shrink-0" /> {erreur}
        </p>
      )}
    </div>
  );
}

function Confirmation({
  modale,
  enCours,
  dateEffet,
  fermer,
  onEnregistrer,
  onSortieNon,
}: {
  modale: Modale;
  enCours: boolean;
  dateEffet: string;
  fermer: () => void;
  onEnregistrer: () => void;
  onSortieNon: (suite: SuiteSortie) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (modale && !d.open) d.showModal();
    if (!modale && d.open) d.close();
  }, [modale]);
  const principal = "degrade-action inline-flex h-10 items-center rounded-xl px-5 text-sm font-medium text-white disabled:opacity-50";
  const secondaire = "inline-flex h-10 items-center rounded-xl border border-bord px-5 text-sm hover:bg-surface-2";
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        fermer();
      }}
      aria-label={modale?.type === "sortie" ? "Modifications non enregistrées" : "Confirmation"}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-bord bg-surface p-6 text-sm leading-6 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
    >
      {modale?.type === "enregistrer" && (
        <>
          <p>
            {modale.nouvelle
              ? `Créer une nouvelle période d'adhésion à compter du ${formaterDateCourte(dateEffet)} ? La période en cours sera close la veille.`
              : "Enregistrer les modifications de la période d'adhésion en cours ?"}
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button type="button" className={secondaire} onClick={fermer}>Non</button>
            <button type="button" className={principal} onClick={onEnregistrer} disabled={enCours}>Oui, enregistrer</button>
          </div>
        </>
      )}
      {modale?.type === "sortie" && (
        <>
          <p>{MESSAGE_SORTIE}</p>
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button type="button" className={secondaire} onClick={() => onSortieNon(modale.suite)}>Non</button>
            <button type="button" className={principal} onClick={onEnregistrer} disabled={enCours}>Oui</button>
          </div>
        </>
      )}
    </dialog>
  );
}
