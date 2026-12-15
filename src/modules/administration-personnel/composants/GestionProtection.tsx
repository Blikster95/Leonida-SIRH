"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, ClipboardPaste, Copy, FilePlus2, LoaderCircle, Plus, Save, Trash2, Undo2 } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { enregistrerProtection, supprimerProtection } from "../donnees/actionsProtection";
import type { PeriodeChoix } from "../donnees/actionsRecherche";
import { PROTECTION_SOCIALE } from "../donnees/chemins";
import { formaterDateCourte } from "../donnees/formats";
import {
  ADHESIONS,
  CONJOINT,
  OPTIONS_MUTUELLE,
  avecFamille,
  avecOption,
  chevauchement,
  clotureAuto,
  erreursProtection,
  normaliserProtection,
  parDefaut,
  resumeMutuelle,
  resumePrevoyance,
  type Erreurs,
  type RefsProtection,
  type ParametresProtection,
  type PeriodeProtection,
  type ResultatProtection,
  type ValeursProtection,
} from "../donnees/reglesProtection";
import { proposes, type Choix } from "../donnees/reglesReferentiels";
import { useGardeSortie, type SuiteSortie } from "./gardeSortie";

type Salarie = { id_collaborateur: number; nom: string; prenom: string; date_embauche: string; date_sortie: string | null };
type Famille = { conjoint: string | null; personnes: { cle: string; libelle: string }[] };
type Selection = number | "nouvelle" | null;
/** Actions de la page qui abandonnent une saisie non enregistrée. */
type SuiteInterne = { type: "periode"; id: number } | { type: "nouvelle" } | { type: "coller" };
type Modale =
  | { type: "enregistrer" }
  | { type: "supprimer" }
  | { type: "sortie"; suite: SuiteSortie | SuiteInterne }
  | null;
type Copie = ParametresProtection & { source: number };

const CLE_COPIE = "adp-protection-copie";
const champ =
  "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-erreur";
const bouton =
  "inline-flex h-9 items-center gap-2 rounded-lg border border-bord px-3 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";
const MESSAGE_SORTIE = "Vous n'avez pas enregistré vos informations, voulez-vous enregistrer vos informations avant de quitter ?";

const parametres = (p: ParametresProtection): ParametresProtection => ({
  mutuelle: p.mutuelle,
  motif_dispense: p.motif_dispense,
  contrat_mutuelle: p.contrat_mutuelle,
  option_mutuelle: p.option_mutuelle,
  prevoyance: p.prevoyance,
  formule_prevoyance: p.formule_prevoyance,
  ayants_droit: p.ayants_droit,
});
const valeursDe = (p: PeriodeProtection): ValeursProtection => ({ date_debut: p.date_debut, date_fin: p.date_fin, ...parametres(p) });
const egal = (a: ValeursProtection | null, b: ValeursProtection | null, r: RefsProtection) =>
  JSON.stringify(a && normaliserProtection(a, r)) === JSON.stringify(b && normaliserProtection(b, r));

/** N° de la période de contrat qui contient le début de la période d'adhésion (ou qui la recoupe). */
function numeroContrat(p: PeriodeProtection, contrats: PeriodeChoix[]): number | null {
  const fin = p.date_fin || "9999-12-31";
  const c =
    contrats.find((c) => c.date_debut <= p.date_debut && (c.date_fin ?? "9999-12-31") >= p.date_debut) ??
    contrats.find((c) => c.date_debut <= fin && (c.date_fin ?? "9999-12-31") >= p.date_debut);
  return c?.numero ?? null;
}

/**
 * « Protection sociale » d'un salarié, même ergonomie que « Contrat » : barre d'actions (Nouveau contrat, Supprimer,
 * Copier, Coller), formulaire de la période d'adhésion sélectionnée (dates + mutuelle + prévoyance) et historique
 * des périodes en bas de page (un clic sélectionne la période).
 */
export function GestionProtection({
  salarie,
  contrats,
  periodeContrat,
  periodesInitiales,
  famille,
  refs,
}: {
  salarie: Salarie;
  contrats: PeriodeChoix[];
  periodeContrat: PeriodeChoix | null;
  periodesInitiales: PeriodeProtection[];
  famille: Famille;
  /** Régimes et motifs de Paramétrage > Mutuelle & Prévoyance. */
  refs: RefsProtection;
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [periodes, setPeriodes] = useState(periodesInitiales);
  // Période ouverte par défaut : la dernière de la période de contrat choisie, sinon la dernière tout court.
  const initiale =
    (periodeContrat
      ? periodesInitiales.filter((p) => p.date_debut <= (periodeContrat.date_fin ?? "9999-12-31") && (p.date_fin || "9999-12-31") >= periodeContrat.date_debut).at(-1)
      : undefined) ??
    periodesInitiales.at(-1) ??
    null;
  const [selection, setSelection] = useState<Selection>(initiale?.id ?? null);
  const [reference, setReference] = useState<ValeursProtection | null>(initiale ? valeursDe(initiale) : null);
  const [valeurs, setValeurs] = useState<ValeursProtection | null>(reference);
  const [copie, setCopie] = useState<Copie | null>(null);
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [modale, setModale] = useState<Modale>(null);

  const modifie = selection === "nouvelle" || !egal(valeurs, reference, refs);
  const { ignorer } = useGardeSortie(modifie, "[data-gestion-protection]", (suite) => setModale({ type: "sortie", suite }));
  const enregistree = typeof selection === "number" ? periodes.find((p) => p.id === selection) ?? null : null;

  // Presse-papiers conservé pendant la session (copier chez un salarié, coller chez un autre).
  useEffect(() => {
    try {
      const brut = sessionStorage.getItem(CLE_COPIE);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique du stockage de session au montage.
      if (brut) setCopie(JSON.parse(brut) as Copie);
    } catch {
      /* stockage indisponible : copier / coller limité à la page */
    }
  }, []);

  const afficher = (liste: PeriodeProtection[], id: number | null) => {
    const p = liste.find((x) => x.id === id) ?? liste.at(-1) ?? null;
    setSelection(p?.id ?? null);
    const v = p ? valeursDe(p) : null;
    setReference(v);
    setValeurs(v);
    setErreurs({});
  };

  const maj = <K extends keyof ValeursProtection>(cle: K, v: ValeursProtection[K]) => {
    setInfo(null);
    setErreurs((e) => ({ ...e, [cle]: undefined }));
    setValeurs((s) => (s ? { ...s, [cle]: v } : s));
  };

  /** Nouvelle période : paramètres repris de la dernière période (continuité), dates à saisir. */
  const nouvelle = (params?: ParametresProtection) => {
    setErreur(null);
    setErreurs({});
    setSelection("nouvelle");
    setReference(null);
    const base = params ?? (periodes.at(-1) ? parametres(periodes.at(-1)!) : parDefaut(refs));
    setValeurs({ date_debut: "", date_fin: "", ...base });
  };

  const coller = () => {
    if (!copie) return;
    const { source, ...params } = copie;
    // Les ayants droit appartiennent à la famille du salarié copié : ils ne suivent pas chez un autre salarié.
    const p = source === salarie.id_collaborateur ? params : { ...params, ayants_droit: [] };
    if (selection === "nouvelle") setValeurs((v) => (v ? { ...v, ...p } : v));
    else nouvelle(p);
    setInfo(
      source === salarie.id_collaborateur
        ? "Paramètres collés sur une nouvelle période : saisissez la date d'effet puis cliquez sur « Enregistrer »."
        : "Paramètres collés (ayants droit non repris : ils dépendent de la famille du salarié) : saisissez la date d'effet puis enregistrez.",
    );
  };

  const copier = () => {
    if (!valeurs) return;
    const c: Copie = { ...parametres(normaliserProtection(valeurs, refs)), source: salarie.id_collaborateur };
    setCopie(c);
    try {
      sessionStorage.setItem(CLE_COPIE, JSON.stringify(c));
    } catch {
      /* copie limitée à la page */
    }
    setInfo("Paramètres Mutuelle + Prévoyance copiés : cliquez sur « Coller le contrat » pour les reporter sur une nouvelle période.");
  };

  const poursuivre = (s: SuiteSortie | SuiteInterne) => {
    if (s.type === "periode") return afficher(periodes, s.id);
    if (s.type === "nouvelle") return nouvelle();
    if (s.type === "coller") return coller();
    setValeurs(reference);
    ignorer();
    if (s.type === "lien") router.push(s.href);
    else s.formulaire.requestSubmit();
  };
  /** Changer de période, en créer une ou coller : protégé comme une sortie si la saisie n'est pas enregistrée. */
  const proteger = (suite: SuiteInterne) => {
    setInfo(null);
    if (modifie) setModale({ type: "sortie", suite });
    else poursuivre(suite);
  };

  const executer = (action: () => Promise<ResultatProtection>) => {
    setModale(null);
    setErreur(null);
    setInfo(null);
    demarrer(async () => {
      const r = await action().catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Réessayez.", champs: undefined }));
      if (!r.ok) {
        setErreur(r.erreur);
        setErreurs(r.champs ?? {});
        return;
      }
      setPeriodes(r.periodes);
      afficher(r.periodes, r.selection);
      setInfo(r.message);
      router.refresh();
    });
  };

  const demanderEnregistrement = () => {
    if (!valeurs) return;
    const v = normaliserProtection(valeurs, refs);
    // Un régime ou motif désactivé depuis reste accepté s'il est inchangé sur la période enregistrée.
    const e = erreursProtection(v, refs, reference);
    if (!e.date_debut && !e.date_fin) {
      const cloture = selection === "nouvelle" ? clotureAuto(periodes, v.date_debut) : null;
      const apres = periodes.map((p) => (p.id === cloture?.id ? { ...p, date_fin: cloture.date_fin } : p));
      const conflit = chevauchement(apres, v, typeof selection === "number" ? selection : null);
      if (conflit) e.date_debut = conflit;
    }
    setErreurs(e);
    if (Object.keys(e).length) return setErreur(e.date_debut && Object.keys(e).length === 1 ? e.date_debut : "Corrigez les champs signalés avant d'enregistrer.");
    setErreur(null);
    setModale({ type: "enregistrer" });
  };

  const enregistrer = () => {
    if (!valeurs) return;
    executer(() => enregistrerProtection(salarie.id_collaborateur, typeof selection === "number" ? selection : null, normaliserProtection(valeurs, refs)));
  };

  const annuler = () => {
    setErreur(null);
    if (selection === "nouvelle") afficher(periodes, periodes.at(-1)?.id ?? null);
    else {
      setValeurs(reference);
      setErreurs({});
    }
  };

  // Ayants droit : conjoint du dossier personnel puis personnes à charge.
  const choix = [...(famille.conjoint ? [{ cle: CONJOINT, libelle: `${famille.conjoint} (conjoint / partenaire de PACS)` }] : []), ...famille.personnes];
  const libelleAyant = (cle: string) => choix.find((c) => c.cle === cle)?.libelle ?? "Ayant droit retiré du dossier personnel";
  const ayants = valeurs?.ayants_droit ?? [];
  const majAyant = (i: number, cle: string) => maj("ayants_droit", ayants.map((a, j) => (j === i ? cle : a)));

  // Historique : périodes qui recoupent la période de contrat choisie (toutes sinon).
  const historique = periodeContrat
    ? periodes.filter((p) => p.date_debut <= (periodeContrat.date_fin ?? "9999-12-31") && (p.date_fin || "9999-12-31") >= periodeContrat.date_debut)
    : periodes;

  const props = (cle: Exclude<keyof ValeursProtection, "ayants_droit">) => ({
    id: cle,
    value: valeurs?.[cle] ?? "",
    disabled: enCours,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => maj(cle, e.target.value),
    "aria-invalid": erreurs[cle] ? true : undefined,
    "aria-describedby": erreurs[cle] ? `erreur-${cle}` : undefined,
    className: champ,
  });
  const options = (liste: Record<string, string>) => [
    <option key="" value="">—</option>,
    ...Object.entries(liste).map(([k, l]) => <option key={k} value={k}>{l}</option>),
  ];
  /** Référentiel du Paramétrage : éléments actifs, plus la valeur enregistrée de la période (même désactivée). */
  const optionsRef = (liste: Choix[], actuel: string | undefined) => [
    <option key="" value="">—</option>,
    ...proposes(liste, actuel).map((c) => (
      <option key={c.code} value={c.code}>
        {c.libelle}
        {c.actif ? "" : " (désactivé)"}
      </option>
    )),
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

      {/* Barre d'actions sur les périodes d'adhésion (comme « Contrat ») */}
      <div role="toolbar" aria-label="Actions sur les périodes d'adhésion" className="flex flex-wrap items-center gap-2 rounded-2xl border border-bord bg-surface p-3">
        <button type="button" className={bouton} disabled={enCours} onClick={() => proteger({ type: "nouvelle" })}>
          <FilePlus2 size={16} aria-hidden="true" /> Nouveau contrat
        </button>
        <button
          type="button"
          className={`${bouton} hover:text-erreur`}
          disabled={enCours || selection === null}
          onClick={() => (selection === "nouvelle" ? annuler() : setModale({ type: "supprimer" }))}
        >
          <Trash2 size={16} aria-hidden="true" /> Supprimer le contrat
        </button>
        <span aria-hidden="true" className="mx-1 h-6 w-px bg-bord" />
        <button type="button" className={bouton} disabled={!valeurs || enCours} onClick={copier}>
          <Copy size={16} aria-hidden="true" /> Copier le contrat
        </button>
        <button
          type="button"
          className={bouton}
          disabled={!copie || enCours}
          title={copie ? undefined : "Copiez d'abord un contrat"}
          onClick={() => (selection === "nouvelle" ? coller() : proteger({ type: "coller" }))}
        >
          <ClipboardPaste size={16} aria-hidden="true" /> Coller le contrat
        </button>
        <span aria-hidden="true" className="mx-1 h-6 w-px bg-bord" />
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
        {enCours && <LoaderCircle size={18} aria-label="Enregistrement en cours" className="ml-auto animate-spin text-accent" />}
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

      {!valeurs ? (
        <div className="rounded-2xl border border-dashed border-bord p-10 text-center text-sm text-texte-2">
          Aucune période d&apos;adhésion pour ce salarié. Cliquez sur « Nouveau contrat » pour en créer une.
        </div>
      ) : (
        <section aria-labelledby="titre-periode-protection" className="rounded-2xl border border-bord bg-surface p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 id="titre-periode-protection" className="font-titre text-lg font-medium text-accent">
              {selection === "nouvelle" ? "Nouvelle période d'adhésion" : "Période d'adhésion"}
            </h2>
            {modifie && <span className="rounded-full bg-alerte/15 px-2 py-0.5 text-xs font-medium text-alerte">Modifications non enregistrées</span>}
          </div>

          <div className="mb-5 grid gap-x-5 gap-y-4 border-b border-bord pb-5 sm:grid-cols-2 lg:grid-cols-4">
            <Champ id="date_debut" libelle="Date d'effet *" erreur={erreurs.date_debut}>
              <input type="date" {...props("date_debut")} />
            </Champ>
            <Champ id="date_fin" libelle="Date de fin" erreur={erreurs.date_fin}>
              <input type="date" min={valeurs.date_debut || undefined} {...props("date_fin")} />
            </Champ>
            <p className="self-end pb-2 text-xs text-texte-2 sm:col-span-2">
              {selection === "nouvelle"
                ? "À l'enregistrement, la période précédente se termine automatiquement la veille de cette date d'effet."
                : "Modifier les dates met à jour cette période, sans en créer de nouvelle (« Nouveau contrat » pour cela)."}
            </p>
          </div>

          <fieldset className="mb-5 grid gap-x-5 gap-y-4 border-b border-bord pb-5 sm:grid-cols-2 lg:grid-cols-4">
            <legend className="mb-3 text-sm font-medium text-accent">Mutuelle</legend>
            <Champ id="mutuelle" libelle="Mutuelle *" erreur={erreurs.mutuelle}>
              <select {...props("mutuelle")}>{options(ADHESIONS)}</select>
            </Champ>
            {valeurs.mutuelle === "NON_ADHERENT" && (
              <Champ id="motif_dispense" libelle="Motif de non-adhésion / dispense *" erreur={erreurs.motif_dispense}>
                <select {...props("motif_dispense")}>{optionsRef(refs.motifsDispense, reference?.motif_dispense)}</select>
              </Champ>
            )}
            {valeurs.mutuelle === "ADHERENT" && (
              <Champ id="contrat_mutuelle" libelle="Contrat mutuelle *" erreur={erreurs.contrat_mutuelle}>
                <select {...props("contrat_mutuelle")}>{optionsRef(refs.mutuelle, reference?.contrat_mutuelle)}</select>
              </Champ>
            )}
            {valeurs.mutuelle === "ADHERENT" && avecOption(valeurs.contrat_mutuelle, refs) && (
              <Champ id="option_mutuelle" libelle="Choix de l'option *" erreur={erreurs.option_mutuelle}>
                <select {...props("option_mutuelle")}>{options(OPTIONS_MUTUELLE)}</select>
              </Champ>
            )}

            {valeurs.mutuelle === "ADHERENT" && avecFamille(valeurs.contrat_mutuelle, refs) && (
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
                      <select id={`ayant-${i}`} className={`${champ} max-w-lg`} value={a} disabled={enCours} onChange={(e) => majAyant(i, e.target.value)}>
                        <option value="">— Choisir un ayant droit —</option>
                        {a && !choix.some((c) => c.cle === a) && <option value={a}>{libelleAyant(a)}</option>}
                        {choix
                          .filter((c) => c.cle === a || !ayants.includes(c.cle))
                          .map((c) => (
                            <option key={c.cle} value={c.cle}>{c.libelle}</option>
                          ))}
                      </select>
                      <button
                        type="button"
                        aria-label={`Retirer l'ayant droit ${i + 1}`}
                        className="grid size-9 shrink-0 place-items-center rounded-lg text-texte-2 hover:bg-erreur/10 hover:text-erreur"
                        onClick={() => maj("ayants_droit", ayants.filter((_, j) => j !== i))}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
                {choix.length > ayants.length && (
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
            {valeurs.prevoyance === "ADHERENT" && (
              <Champ id="formule_prevoyance" libelle="Formule prévoyance *" erreur={erreurs.formule_prevoyance}>
                <select {...props("formule_prevoyance")}>{optionsRef(refs.prevoyance, reference?.formule_prevoyance)}</select>
              </Champ>
            )}
          </fieldset>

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
        </section>
      )}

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
                  <th scope="col" className="px-5 py-2 font-medium">Date d&apos;effet</th>
                  <th scope="col" className="px-3 py-2 font-medium">Date de fin</th>
                  <th scope="col" className="px-3 py-2 font-medium">Contrat N°</th>
                  <th scope="col" className="px-3 py-2 font-medium">Mutuelle</th>
                  <th scope="col" className="px-3 py-2 font-medium">Ayants droit</th>
                  <th scope="col" className="px-3 py-2 font-medium">Prévoyance</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {[...historique].reverse().map((p) => {
                  const active = p.id === selection;
                  const n = numeroContrat(p, contrats);
                  return (
                    <tr
                      key={p.id}
                      aria-selected={active}
                      tabIndex={0}
                      title="Afficher cette période"
                      onClick={() => !active && proteger({ type: "periode", id: p.id })}
                      onKeyDown={(e) => {
                        if ((e.key === "Enter" || e.key === " ") && !active) {
                          e.preventDefault();
                          proteger({ type: "periode", id: p.id });
                        }
                      }}
                      className={`cursor-pointer border-b border-bord last:border-b-0 hover:bg-surface-2 ${active ? "bg-accent/10" : ""}`}
                    >
                      <td className="px-5 py-2">{formaterDateCourte(p.date_debut)}</td>
                      <td className="px-3 py-2">{p.date_fin ? formaterDateCourte(p.date_fin) : <span className="text-emerald-500">En cours</span>}</td>
                      <td className="px-3 py-2">{n ?? "—"}</td>
                      <td className="px-3 py-2">{resumeMutuelle(p, refs)}</td>
                      <td className="px-3 py-2">{p.ayants_droit.length || "—"}</td>
                      <td className="px-3 py-2">{resumePrevoyance(p, refs)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Confirmation
        modale={modale}
        enCours={enCours}
        nouvelle={selection === "nouvelle"}
        periode={enregistree}
        fermer={() => setModale(null)}
        onEnregistrer={enregistrer}
        onSupprimer={() => enregistree && executer(() => supprimerProtection(salarie.id_collaborateur, enregistree.id))}
        onSortieNon={(suite) => {
          setModale(null);
          if (selection === "nouvelle" && suite.type !== "nouvelle" && suite.type !== "coller") afficher(periodes, periodes.at(-1)?.id ?? null);
          poursuivre(suite);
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
  nouvelle,
  periode,
  fermer,
  onEnregistrer,
  onSupprimer,
  onSortieNon,
}: {
  modale: Modale;
  enCours: boolean;
  nouvelle: boolean;
  periode: PeriodeProtection | null;
  fermer: () => void;
  onEnregistrer: () => void;
  onSupprimer: () => void;
  onSortieNon: (suite: SuiteSortie | SuiteInterne) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (modale && !d.open) d.showModal();
    if (!modale && d.open) d.close();
  }, [modale]);
  const principal = "degrade-action inline-flex h-10 items-center rounded-xl px-5 text-sm font-medium text-white disabled:opacity-50";
  const danger = "inline-flex h-10 items-center rounded-xl bg-erreur px-5 text-sm font-medium text-white disabled:opacity-50";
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
          <p>{nouvelle ? "Créer cette nouvelle période d'adhésion ? La période précédente se terminera la veille de sa date d'effet." : "Enregistrer les modifications ?"}</p>
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button type="button" className={secondaire} onClick={fermer}>Non</button>
            <button type="button" className={principal} onClick={onEnregistrer} disabled={enCours}>Oui, enregistrer</button>
          </div>
        </>
      )}
      {modale?.type === "supprimer" && periode && (
        <>
          <p>
            Supprimer la période d&apos;adhésion du {formaterDateCourte(periode.date_debut)}
            {periode.date_fin ? ` au ${formaterDateCourte(periode.date_fin)}` : " (en cours)"} ? Cette action est définitive.
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button type="button" className={secondaire} onClick={fermer}>Non</button>
            <button type="button" className={danger} onClick={onSupprimer} disabled={enCours}>Oui, supprimer</button>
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
