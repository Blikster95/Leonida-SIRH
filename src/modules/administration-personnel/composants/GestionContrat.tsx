"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  ClipboardPaste,
  Copy,
  FilePen,
  FilePlus2,
  LoaderCircle,
  RefreshCw,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { libelleOption, proposes, type Choix } from "../donnees/reglesReferentiels";
import { effectuerAvenant, embaucherCdi, enregistrerPeriode, renouvelerCdd, simulerFinEssai, supprimerPeriode } from "../donnees/actionsContrats";
import { CONTRATS } from "../donnees/chemins";
import { formaterDateCourte } from "../donnees/formats";
import type { Equipe } from "../donnees/reglesEquipe";
import { GenererContractuel } from "./GenererContractuel";
import { ModaleAvenant } from "./ModaleAvenant";
import { ModaleEquipe } from "./ModaleEquipe";
import {
  CATEGORIES,
  CATEGORIES_COURTES,
  MOIS_ESSAI,
  MOTIFS_AVENANT,
  STATUTS,
  TYPES_CONTRAT,
  libelleEssai,
  ancienneteDecimale,
  horaireHebdo,
  valeursVierges,
  versValeurs,
  type Categorie,
  type CycleContrat,
  type Periode,
  type Rattachable,
  type Rattachables,
  type ResultatContrat,
  type Statut,
  type TypeContrat,
  type ValeursPeriode,
} from "../donnees/reglesContrat";

type Salarie = {
  id_collaborateur: number;
  nom: string;
  prenom: string;
  code_service: string;
  intitule_poste: string;
  type_contrat: string;
  cycle_travail: string;
  date_embauche: string;
  lieu_travail: string | null;
  id_manager: number | null;
};

/** Fins d'essai de la période affichée, calculées par le serveur : le report au jour ouvré suivant dépend du calendrier de la GTA. */
function useFinEssai(v: ValeursPeriode | null) {
  const [fins, setFins] = useState<Awaited<ReturnType<typeof simulerFinEssai>> & { calcule: boolean }>({ prevue: null, renouvelee: null, calcule: false });
  const saisie = v && JSON.stringify({
    type_contrat: v.type_contrat, date_debut: v.date_debut, date_fin: v.date_fin, categorie: v.categorie, essai_conserve: v.essai_conserve, essai_fin_prevue: v.essai_fin_prevue,
  });
  useEffect(() => {
    if (!saisie) return;
    let actuel = true;
    simulerFinEssai(JSON.parse(saisie))
      .then((r) => actuel && setFins({ ...r, calcule: true }))
      .catch(() => actuel && setFins({ prevue: null, renouvelee: null, calcule: true }));
    return () => {
      actuel = false;
    };
  }, [saisie]);
  return fins;
}

/** Période affichée : enregistrée (id) ou nouvelle, pas encore en base. */
type Selection = number | "nouvelle" | null;
/** Action différée par la modale de sortie non sauvegardée. */
type Sortie = { type: "lien"; href: string } | { type: "formulaire"; formulaire: HTMLFormElement } | { type: "periode"; id: number } | { type: "nouvelle" } | { type: "avenant" };
type Modale =
  | { type: "enregistrer" }
  | { type: "supprimer" }
  | { type: "cdi" }
  | { type: "renouveler"; fin: string }
  | { type: "sortie"; suite: Sortie }
  | null;

const CLE_COPIE = "adp-contrat-periode-copiee";
const MESSAGE_SORTIE = "Vous n'avez pas enregistré vos informations, voulez-vous enregistrer vos informations avant de quitter ?";

const libelleRattache = (r: Rattachable) => `${r.prenom} ${nomPropre(r.nom)} · ${r.intitule_poste}`;

/** Valeur enregistrée absente des menus (salarié sorti, poste ou service changé) : conservée, signalée « hors liste ». */
function OptionHorsListe({ id, references }: { id: string | null; references: Rattachable[] }) {
  if (!id) return null;
  const r = references.find((x) => String(x.id) === id);
  return <option value={id}>{r ? libelleRattache(r) : `Matricule ${id}`} (hors liste)</option>;
}

const champ =
  "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte disabled:cursor-not-allowed disabled:opacity-50";
const bouton =
  "inline-flex h-9 items-center gap-2 rounded-lg border border-bord px-3 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

export function GestionContrat({
  salarie,
  periodesInitiales,
  postes,
  services,
  cycles,
  lieux,
  rattachables,
  equipe,
  aujourdhui,
  periodeInitiale,
}: {
  salarie: Salarie;
  periodesInitiales: Periode[];
  postes: Record<string, string[]>;
  /** Services du Paramétrage (actifs proposés, la valeur de la période gardée même désactivée). */
  services: Choix[];
  cycles: CycleContrat[];
  /** Sites actifs du Paramétrage (lieux de travail proposés). */
  lieux: string[];
  /** Menus Manager, RH référent et RRH référent. */
  rattachables: Rattachables;
  /** Organigramme du bouton « Équipe » (null : non disponible). */
  equipe: Equipe | null;
  /** Date du jour (AAAA-MM-JJ, Paris), fournie par le serveur. */
  aujourdhui: string;
  /** N° de période à afficher à l'ouverture (choisi dans la modale de recherche) ; par défaut, la dernière. */
  periodeInitiale?: number;
}) {
  const router = useRouter();
  const [periodes, setPeriodes] = useState(periodesInitiales);
  const derniere = (periodeInitiale ? periodesInitiales[periodeInitiale - 1] : undefined) ?? periodesInitiales.at(-1) ?? null;
  const [selection, setSelection] = useState<Selection>(derniere?.id ?? null);
  const [reference, setReference] = useState<ValeursPeriode | null>(derniere ? versValeurs(derniere) : null);
  const [valeurs, setValeurs] = useState<ValeursPeriode | null>(reference);
  const [copie, setCopie] = useState<ValeursPeriode | null>(null);
  const [modale, setModale] = useState<Modale>(null);
  const [avenantOuvert, setAvenantOuvert] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  /** Avenant de temps de travail tout juste enregistré : son PDF est proposé. */
  const [avenantAGenerer, setAvenantAGenerer] = useState<number | null>(null);
  const [enCours, demarrer] = useTransition();

  const modifie = selection === "nouvelle" || (valeurs !== null && JSON.stringify(valeurs) !== JSON.stringify(reference));
  const enregistree = typeof selection === "number" ? periodes.find((p) => p.id === selection) ?? null : null;
  const numero = enregistree ? periodes.indexOf(enregistree) + 1 : periodes.length + 1;

  // Presse-papiers de période conservé pendant la session (copier chez un salarié, coller chez un autre).
  useEffect(() => {
    try {
      const brut = sessionStorage.getItem(CLE_COPIE);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique du stockage de session au montage.
      if (brut) setCopie(JSON.parse(brut) as ValeursPeriode);
    } catch {
      /* stockage indisponible : le copier / coller reste limité à la page */
    }
  }, []);

  const afficher = (liste: Periode[], id: number | null) => {
    const p = liste.find((x) => x.id === id) ?? liste.at(-1) ?? null;
    setSelection(p?.id ?? null);
    const v = p ? versValeurs(p) : null;
    setReference(v);
    setValeurs(v);
  };

  /** Lance une action serveur, puis recharge l'historique et la période choisie. */
  const executer = (action: () => Promise<ResultatContrat>, succes: string, ensuite?: (selection: number | null) => void) => {
    setErreur(null);
    setInfo(null);
    setAvenantAGenerer(null);
    demarrer(async () => {
      const r = await action().catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Réessayez." }));
      if (!r.ok) {
        setErreur(r.erreur);
        return;
      }
      setPeriodes(r.periodes);
      afficher(r.periodes, r.selection);
      setInfo(succes);
      ensuite?.(r.selection);
      router.refresh();
    });
  };

  const enregistrer = () => {
    if (!valeurs) return;
    executer(
      () => enregistrerPeriode(salarie.id_collaborateur, typeof selection === "number" ? selection : null, valeurs),
      "Période enregistrée. Le dossier du salarié est à jour.",
    );
  };

  const annuler = () => {
    setErreur(null);
    if (selection === "nouvelle") afficher(periodes, enregistree?.id ?? periodes.at(-1)?.id ?? null);
    else setValeurs(reference);
  };

  /** Suite d'une sortie confirmée sans enregistrer. */
  const ignorerGarde = useRef(false);
  const poursuivre = (s: Sortie) => {
    if (s.type === "periode") return afficher(periodes, s.id);
    if (s.type === "nouvelle") return nouvelle();
    if (s.type === "avenant") {
      // Modifications abandonnées : retour à la période actuelle, puis ouverture de l'avenant.
      afficher(periodes, periodes.at(-1)?.id ?? null);
      return setAvenantOuvert(true);
    }
    setValeurs(reference);
    ignorerGarde.current = true;
    if (s.type === "lien") router.push(s.href);
    else s.formulaire.requestSubmit();
  };

  const nouvelle = () => {
    setErreur(null);
    setInfo(null);
    setSelection("nouvelle");
    setReference(null);
    setValeurs(valeursVierges(enregistree ?? periodes.at(-1) ?? salarie));
  };

  /** Changer de période ou en créer une : protégé comme une sortie de page si la saisie n'est pas enregistrée. */
  const proteger = (suite: Sortie) => (modifie ? setModale({ type: "sortie", suite }) : poursuivre(suite));

  // Garde de sortie : tout lien ou formulaire hors de la page (menu, « Précédent », messagerie, déconnexion)
  // passe par la modale tant que des modifications ne sont pas enregistrées.
  useEffect(() => {
    if (!modifie) return;
    ignorerGarde.current = false;
    const clic = (e: MouseEvent) => {
      if (ignorerGarde.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname + url.search === location.pathname + location.search) return;
      e.preventDefault();
      e.stopPropagation();
      setModale({ type: "sortie", suite: { type: "lien", href: url.pathname + url.search + url.hash } });
    };
    const envoi = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      if (ignorerGarde.current || f.closest("[data-gestion-contrat], [data-recherche-adp]")) return;
      e.preventDefault();
      e.stopPropagation();
      setModale({ type: "sortie", suite: { type: "formulaire", formulaire: f } });
    };
    const quitter = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("click", clic, true);
    window.addEventListener("submit", envoi, true);
    window.addEventListener("beforeunload", quitter);
    return () => {
      window.removeEventListener("click", clic, true);
      window.removeEventListener("submit", envoi, true);
      window.removeEventListener("beforeunload", quitter);
    };
  }, [modifie]);

  const maj = <K extends keyof ValeursPeriode>(cle: K, v: ValeursPeriode[K]) => {
    setInfo(null);
    setValeurs((s) => (s ? { ...s, [cle]: v } : s));
  };

  const copier = () => {
    if (!valeurs) return;
    setCopie(valeurs);
    try {
      sessionStorage.setItem(CLE_COPIE, JSON.stringify(valeurs));
    } catch {
      /* copie limitée à la page */
    }
    setInfo(`Période n° ${numero} copiée : cliquez sur « Coller la période » pour reporter ses valeurs.`);
  };

  const coller = () => {
    if (!copie) return;
    setErreur(null);
    if (selection === null) {
      setSelection("nouvelle");
      setReference(null);
    }
    // Collée chez un autre salarié : jamais de rattachement à soi-même (manager, RH ou RRH référent).
    const soi = String(salarie.id_collaborateur);
    setValeurs({
      ...copie,
      // Le départ d'un salarié en CDI ne se reporte pas sur un autre.
      date_fin: copie.type_contrat === "CDI" ? "" : copie.date_fin,
      manager_id: copie.manager_id === soi ? "" : copie.manager_id ?? "",
      rh_referent_id: copie.rh_referent_id === soi ? "" : copie.rh_referent_id ?? "",
      rrh_referent_id: copie.rrh_referent_id === soi ? "" : copie.rrh_referent_id ?? "",
    });
    setInfo("Valeurs collées : vérifiez-les puis cliquez sur « Enregistrer ».");
  };

  const cyclesParCode = useMemo(() => new Map(cycles.map((c) => [c.code, c])), [cycles]);
  const postesDuService = valeurs ? postes[valeurs.code_service] ?? [] : [];
  // Poste actuel absent du référentiel (ancienne donnée) : proposé quand même pour ne pas l'effacer.
  const listePostes = valeurs && valeurs.intitule_poste && !postesDuService.includes(valeurs.intitule_poste)
    ? [valeurs.intitule_poste, ...postesDuService]
    : postesDuService;

  // Rattachements : managers du service de la période (Direction à part) ; jamais le salarié lui-même.
  // Une valeur enregistrée absente des listes (salarié sorti, autre service) reste proposée pour ne pas l'effacer.
  const autres = (liste: Rattachable[]) => liste.filter((r) => r.id !== salarie.id_collaborateur);
  const managersService = valeurs ? autres(rattachables.managers.filter((m) => m.code_service === valeurs.code_service)) : [];
  const managersDirection = valeurs && valeurs.code_service !== "DIR" ? autres(rattachables.managers.filter((m) => m.code_service === "DIR")) : [];
  const horsListe = (id: string, listes: Rattachable[][]) =>
    id && !listes.some((l) => l.some((r) => String(r.id) === id)) ? id : null;
  const optionsRh = autres(rattachables.rh);
  const optionsRrh = autres(rattachables.rrh);

  const actionSurEnregistree = enregistree !== null && !modifie;
  const fins = useFinEssai(valeurs);
  const { renouvelee } = fins;
  // Contrat non modifié : la date enregistrée, qui fait foi. Dès une modification : celle que l'enregistrement écrira.
  const prevue = actionSurEnregistree ? enregistree.essai_fin_prevue : fins.prevue;
  const attente = fins.calcule ? "Non calculable : vérifiez les dates" : "Calcul en cours";
  // Date manuelle du formulaire (ou de la dernière période enregistrée), sinon date d'embauche.
  const ancienneteFaitFoi = (valeurs ? valeurs.anciennete_manuelle : periodes.at(-1)?.anciennete_manuelle) || salarie.date_embauche;
  // CDI : la date est celle de la sortie du salarié, sur la dernière période seulement ; les précédentes sont closes par un avenant.
  const cdi = valeurs?.type_contrat === "CDI";
  const cdiClos = cdi && enregistree !== null && enregistree.id !== periodes.at(-1)?.id;
  const sortieChangee = cdi && !cdiClos && valeurs.date_fin !== (reference?.date_fin ?? "") ? valeurs.date_fin : null;

  return (
    <div data-gestion-contrat data-saisie-en-cours={modifie || undefined} className="max-w-6xl space-y-5">
      <div>
        <Link href={CONTRATS} className="inline-flex items-center gap-1 text-sm text-texte-2 hover:text-texte">
          <ArrowLeft size={16} aria-hidden="true" /> Précédent
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-titre text-xl font-semibold">Contrat</h2>
          {equipe && <ModaleEquipe equipe={equipe} libelle="Équipe" />}
        </div>
        <p className="mt-1 text-sm font-medium text-texte" aria-live="polite">
          Ancienneté : {ancienneteDecimale(ancienneteFaitFoi, aujourdhui)}
        </p>
        <p className="mt-1 text-sm text-texte-2">
          {salarie.intitule_poste} · {service(salarie.code_service).libelle}
        </p>
      </div>

      {/* Barre d'actions sur les périodes */}
      <div role="toolbar" aria-label="Actions sur les périodes" data-tour="adp-contrat-actions" className="flex flex-wrap items-center gap-2 rounded-2xl border border-bord bg-surface p-3">
        <button type="button" className={bouton} disabled={enCours} onClick={() => proteger({ type: "nouvelle" })}>
          <FilePlus2 size={16} aria-hidden="true" /> Nouvelle période
        </button>
        <button
          type="button"
          className={bouton}
          disabled={enCours || periodes.length === 0}
          title={periodes.length === 0 ? "Créez d'abord une période" : undefined}
          onClick={() => proteger({ type: "avenant" })}
        >
          <FilePen size={16} aria-hidden="true" /> Effectuer un avenant
        </button>
        <button
          type="button"
          className={`${bouton} hover:text-erreur`}
          disabled={enCours || selection === null}
          onClick={() => (selection === "nouvelle" ? annuler() : setModale({ type: "supprimer" }))}
        >
          <Trash2 size={16} aria-hidden="true" /> Supprimer la période
        </button>
        <span aria-hidden="true" className="mx-1 h-6 w-px bg-bord" />
        <button type="button" className={bouton} disabled={!valeurs} onClick={copier}>
          <Copy size={16} aria-hidden="true" /> Dupliquer / Copier la période
        </button>
        <button type="button" className={bouton} disabled={!copie || enCours} onClick={coller} title={copie ? undefined : "Copiez d'abord une période"}>
          <ClipboardPaste size={16} aria-hidden="true" /> Coller la période
        </button>
        {enCours && <LoaderCircle size={18} aria-label="Enregistrement en cours" className="ml-auto animate-spin text-accent" />}
      </div>

      {erreur && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur}
        </p>
      )}
      {info && !erreur && (
        <p role="status" className="rounded-xl border border-bord bg-surface-2 p-3 text-sm">
          {info}
        </p>
      )}
      {avenantAGenerer !== null && (salarie.type_contrat === "CDI" || salarie.type_contrat === "CDD") && (
        <div className="rounded-xl border border-accent/60 bg-surface-2 p-3 text-sm">
          <p className="mb-2">Changement de temps de travail : vous pouvez générer l&apos;avenant à faire signer, en PDF.</p>
          <GenererContractuel key={avenantAGenerer} periode={avenantAGenerer} libelle="Générer l'avenant" principal suivi={salarie.id_collaborateur} />
        </div>
      )}

      {!valeurs ? (
        <div className="rounded-2xl border border-dashed border-bord p-10 text-center text-sm text-texte-2">
          Aucune période contractuelle pour ce salarié. Cliquez sur « Nouvelle période » pour en créer une.
        </div>
      ) : (
        <section aria-labelledby="titre-periode" className="rounded-2xl border border-bord bg-surface p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 id="titre-periode" className="font-titre text-lg font-medium text-accent">
              {selection === "nouvelle" ? `Nouvelle période (n° ${numero})` : `Période n° ${numero}`}
            </h2>
            {enregistree?.avenant_motif && (
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">
                Avenant : {MOTIFS_AVENANT[enregistree.avenant_motif]}
              </span>
            )}
            {modifie && <span className="rounded-full bg-alerte/15 px-2 py-0.5 text-xs font-medium text-alerte">Modifications non enregistrées</span>}
          </div>

          <Bloc titre="Dates et type de contrat" tour="adp-contrat-dates">
            <Champ libelle="Type de contrat">
              <select
                className={champ}
                value={valeurs.type_contrat}
                onChange={(e) => {
                  const t = e.target.value as TypeContrat;
                  setValeurs((s) => (s ? { ...s, type_contrat: t, date_fin: t === "CDI" ? "" : s.date_fin } : s));
                }}
              >
                {TYPES_CONTRAT.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Date de début de contrat *">
              <input type="date" required className={champ} value={valeurs.date_debut} onChange={(e) => maj("date_debut", e.target.value)} />
            </Champ>
            <Champ libelle={cdi && !cdiClos ? "Date de sortie (dernier jour)" : "Date de fin de contrat"}>
              <input
                type="date"
                aria-label={cdi && !cdiClos ? "Date de sortie" : "Date de fin de contrat"}
                aria-describedby={cdi && !cdiClos ? "aide-sortie" : undefined}
                className={champ}
                value={valeurs.date_fin}
                disabled={cdiClos}
                title={cdiClos ? "Période de CDI close par la suivante" : undefined}
                min={valeurs.date_debut || undefined}
                onChange={(e) => maj("date_fin", e.target.value)}
              />
              {cdi && !cdiClos && (
                <span id="aide-sortie" className="mt-1 block text-xs text-texte-2">
                  Démission, licenciement, rupture conventionnelle, retraite… Laissez vide si aucun départ n&apos;est prévu.
                </span>
              )}
            </Champ>
            <div className="flex flex-wrap items-end gap-x-4 gap-y-2 pb-1">
              {valeurs.type_contrat === "CDD" && (
                <button
                  type="button"
                  disabled={!actionSurEnregistree || enregistree?.type_contrat !== "CDD" || enCours}
                  title={!actionSurEnregistree ? "Enregistrez d'abord la période" : undefined}
                  onClick={() => setModale({ type: "renouveler", fin: "" })}
                  className="inline-flex items-center gap-1 text-sm text-accent underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:no-underline"
                >
                  <RefreshCw size={14} aria-hidden="true" /> Renouvelable
                </button>
              )}
              {valeurs.type_contrat !== "CDI" && (
                <button
                  type="button"
                  disabled={!actionSurEnregistree || enregistree?.type_contrat === "CDI" || enCours}
                  title={!actionSurEnregistree ? "Enregistrez d'abord la période" : undefined}
                  onClick={() => setModale({ type: "cdi" })}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-accent/60 px-2.5 text-sm text-accent hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <BadgeCheck size={15} aria-hidden="true" /> Embauche CDI
                </button>
              )}
            </div>
          </Bloc>

          <Bloc titre="Poste, service, catégorie et temps de travail" tour="adp-contrat-poste">
            <Champ libelle="Intitulé du service">
              <select
                className={champ}
                value={valeurs.code_service}
                onChange={(e) => {
                  const code = e.target.value;
                  const liste = postes[code] ?? [];
                  setValeurs((s) => (s ? { ...s, code_service: code, intitule_poste: liste.includes(s.intitule_poste) ? s.intitule_poste : liste[0] ?? "" } : s));
                }}
              >
                {proposes(services, reference?.code_service ?? valeurs.code_service).map((s) => (
                  <option key={s.code} value={s.code}>
                    {libelleOption(s)} ({s.code})
                  </option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Intitulé du poste">
              <select className={champ} value={valeurs.intitule_poste} onChange={(e) => maj("intitule_poste", e.target.value)}>
                {listePostes.length === 0 && <option value="">Aucun poste pour ce service</option>}
                {listePostes.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Catégorie professionnelle">
              <select
                className={champ}
                value={valeurs.categorie}
                onChange={(e) => {
                  const c = e.target.value as Categorie;
                  // Statut proposé selon la catégorie, modifiable ensuite.
                  setValeurs((s) => (s ? { ...s, categorie: c, statut_cadre: c === "CADRE" ? "CADRE" : "NON_CADRE" } : s));
                }}
              >
                {Object.entries(CATEGORIES).map(([code, libelle]) => (
                  <option key={code} value={code}>
                    {libelle}
                  </option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Statut">
              <select className={champ} value={valeurs.statut_cadre} onChange={(e) => maj("statut_cadre", e.target.value as Statut)}>
                {Object.entries(STATUTS).map(([code, libelle]) => (
                  <option key={code} value={code}>
                    {libelle}
                  </option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Cycle de travail (GTA)">
              <select className={champ} value={valeurs.cycle_travail} onChange={(e) => maj("cycle_travail", e.target.value)}>
                {cycles.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.libelle}
                  </option>
                ))}
              </select>
            </Champ>
            <Champ libelle="ETP">
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max="1"
                placeholder="ex. 1.00"
                className={champ}
                value={valeurs.etp}
                onChange={(e) => maj("etp", e.target.value)}
              />
            </Champ>
            <Champ libelle="Salaire brut mensuel (€)">
              <input
                type="text"
                inputMode="decimal"
                placeholder="ex. 2 850,00"
                className={champ}
                value={valeurs.salaire_brut}
                onChange={(e) => maj("salaire_brut", e.target.value)}
              />
            </Champ>
            <Champ libelle="Lieu de travail">
              <select className={champ} value={valeurs.lieu_travail} onChange={(e) => maj("lieu_travail", e.target.value)}>
                <option value="">Non renseigné</option>
                {valeurs.lieu_travail && !lieux.includes(valeurs.lieu_travail) && (
                  <option value={valeurs.lieu_travail}>{valeurs.lieu_travail} (hors liste)</option>
                )}
                {lieux.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Manager">
              <select className={champ} value={valeurs.manager_id} onChange={(e) => maj("manager_id", e.target.value)}>
                <option value="">Aucun manager (direction, top-manager)</option>
                <OptionHorsListe id={horsListe(valeurs.manager_id, [managersService, managersDirection])} references={rattachables.references} />
                {managersService.length > 0 && (
                  <optgroup label={`Managers · ${service(valeurs.code_service).libelle}`}>
                    {managersService.map((m) => (
                      <option key={m.id} value={m.id}>{libelleRattache(m)}</option>
                    ))}
                  </optgroup>
                )}
                {managersDirection.length > 0 && (
                  <optgroup label="Direction">
                    {managersDirection.map((m) => (
                      <option key={m.id} value={m.id}>{libelleRattache(m)}</option>
                    ))}
                  </optgroup>
                )}
              </select>
            </Champ>
            <Champ libelle="RH référent">
              <select className={champ} value={valeurs.rh_referent_id} onChange={(e) => maj("rh_referent_id", e.target.value)}>
                <option value="">Non renseigné</option>
                <OptionHorsListe id={horsListe(valeurs.rh_referent_id, [optionsRh])} references={rattachables.references} />
                {optionsRh.map((m) => (
                  <option key={m.id} value={m.id}>{libelleRattache(m)}</option>
                ))}
              </select>
            </Champ>
            <Champ libelle="RRH référent">
              <select className={champ} value={valeurs.rrh_referent_id} onChange={(e) => maj("rrh_referent_id", e.target.value)}>
                <option value="">Non renseigné</option>
                <OptionHorsListe id={horsListe(valeurs.rrh_referent_id, [optionsRrh])} references={rattachables.references} />
                {optionsRrh.map((m) => (
                  <option key={m.id} value={m.id}>{libelleRattache(m)}</option>
                ))}
              </select>
            </Champ>
          </Bloc>

          <Bloc titre="Période d'essai" tour="adp-contrat-essai">
            <Champ libelle={`Fin prévisionnelle (automatique : ${libelleEssai(valeurs.type_contrat, valeurs.categorie)})`}>
              <Lecture valeur={prevue} vide={valeurs.type_contrat === "Stage" ? "Aucune" : !valeurs.date_debut ? "Saisissez la date de début" : valeurs.type_contrat === "CDD" && !valeurs.date_fin ? "Saisissez la date de fin" : actionSurEnregistree ? "Non renseignée" : attente} />
              {valeurs.essai_conserve && <span className="mt-1 block text-xs text-texte-2">Conservée de l&apos;embauche initiale, sans recalcul.</span>}
            </Champ>
            <Champ libelle="Fin manuelle (validation ou rupture anticipée)">
              <label className="mb-1.5 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={valeurs.essai_manuel}
                  onChange={(e) => setValeurs((s) => (s ? { ...s, essai_manuel: e.target.checked, essai_fin_manuelle: e.target.checked ? s.essai_fin_manuelle : "" } : s))}
                />
                Saisir une date manuelle
              </label>
              {valeurs.essai_manuel && (
                <input
                  type="date"
                  aria-label="Date de fin de période d'essai manuelle"
                  className={champ}
                  value={valeurs.essai_fin_manuelle}
                  onChange={(e) => maj("essai_fin_manuelle", e.target.value)}
                />
              )}
            </Champ>
            <Champ libelle="Renouvellement de la période d'essai">
              <label className="mb-1.5 flex items-center gap-2 text-sm">
                <input type="checkbox" disabled={valeurs.type_contrat !== "CDI"} checked={valeurs.essai_renouvelable && valeurs.type_contrat === "CDI"} onChange={(e) => maj("essai_renouvelable", e.target.checked)} />
                Renouvelable{valeurs.type_contrat !== "CDI" && " (CDI seulement)"}
              </label>
              {valeurs.essai_renouvelable && valeurs.type_contrat === "CDI" && (
                <>
                  <Lecture valeur={renouvelee} vide={valeurs.date_debut ? attente : "Saisissez la date de début"} />
                  <span className="mt-1 block text-xs text-texte-2">
                    Renouvellement de {MOIS_ESSAI[valeurs.categorie]} mois : {MOIS_ESSAI[valeurs.categorie] * 2} mois au total au maximum
                    ({CATEGORIES_COURTES[valeurs.categorie]}).
                  </span>
                </>
              )}
            </Champ>
          </Bloc>

          <Bloc titre="Ancienneté" dernier>
            <Champ libelle="Date d'ancienneté automatique (date d'embauche)">
              <Lecture valeur={salarie.date_embauche} vide="" />
            </Champ>
            <Champ libelle="Date d'ancienneté manuelle">
              <input type="date" className={champ} value={valeurs.anciennete_manuelle} onChange={(e) => maj("anciennete_manuelle", e.target.value)} />
            </Champ>
            <Champ libelle="Date qui fait foi">
              <Lecture valeur={ancienneteFaitFoi} vide="" />
              <span className="mt-1 block text-xs text-texte-2">
                {valeurs.anciennete_manuelle ? "La date manuelle est prioritaire." : "Date manuelle vide : la date d'embauche fait foi."}
              </span>
            </Champ>
          </Bloc>

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-bord pt-4">
            <button
              type="button"
              disabled={!modifie || enCours}
              onClick={() => setModale({ type: "enregistrer" })}
              className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save size={16} aria-hidden="true" /> Enregistrer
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

      <Historique
        periodes={periodes}
        selection={selection}
        cycles={cyclesParCode}
        nouvelle={selection === "nouvelle" ? valeurs : null}
        onChoisir={(id) => id !== selection && proteger({ type: "periode", id })}
      />

      <Modales
        modale={modale}
        fermer={() => setModale(null)}
        numero={numero}
        enregistree={enregistree}
        enCours={enCours}
        sortieChangee={sortieChangee}
        onEnregistrer={() => {
          setModale(null);
          enregistrer();
        }}
        onSupprimer={() => {
          setModale(null);
          if (enregistree) executer(() => supprimerPeriode(salarie.id_collaborateur, enregistree.id), `Période n° ${numero} supprimée.`);
        }}
        onCdi={() => {
          setModale(null);
          if (enregistree) executer(() => embaucherCdi(salarie.id_collaborateur, enregistree.id), "Embauche en CDI enregistrée : nouvelle période créée.");
        }}
        onRenouveler={(fin) => {
          setModale(null);
          if (enregistree) executer(() => renouvelerCdd(salarie.id_collaborateur, enregistree.id, fin), "CDD renouvelé : nouvelle période créée.");
        }}
        onSortieOui={() => {
          // Enregistre et reste sur la page, avec les informations enregistrées.
          setModale(null);
          enregistrer();
        }}
        onSortieNon={(suite) => {
          setModale(null);
          poursuivre(suite);
        }}
        setRenouvellement={(fin) => setModale({ type: "renouveler", fin })}
      />

      {avenantOuvert && periodes.length > 0 && (
        <ModaleAvenant
          periode={periodes[periodes.length - 1]}
          numero={periodes.length}
          cycles={cycles}
          postes={postes}
          services={services}
          lieux={lieux}
          enCours={enCours}
          onFermer={() => setAvenantOuvert(false)}
          onValider={(a) => {
            setAvenantOuvert(false);
            executer(
              () => effectuerAvenant(salarie.id_collaborateur, a),
              "Avenant enregistré : nouvelle période créée. Le dossier du salarié est à jour.",
              a.motif === "CYCLE" ? setAvenantAGenerer : undefined,
            );
          }}
        />
      )}
    </div>
  );
}

/** `tour` : repère de la visite guidée. */
function Bloc({ titre, tour, children, dernier = false }: { titre: string; tour?: string; children: React.ReactNode; dernier?: boolean }) {
  return (
    <fieldset data-tour={tour} className={`grid gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-4 ${dernier ? "" : "mb-5 border-b border-bord pb-5"}`}>
      <legend className="mb-3 text-sm font-medium text-texte">{titre}</legend>
      {children}
    </fieldset>
  );
}

function Champ({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <span className="mb-1 block text-xs text-texte-2">{libelle}</span>
      {children}
    </div>
  );
}

/** Valeur calculée, non saisissable. */
function Lecture({ valeur, vide }: { valeur: string | null; vide: string }) {
  return (
    <output className="flex h-10 items-center rounded-xl border border-dashed border-bord-champ bg-surface-2/50 px-3 text-sm tabular-nums">
      {valeur ? formaterDateCourte(valeur) : <span className="text-texte-2">{vide || "—"}</span>}
    </output>
  );
}

/** Historique des périodes : 5 colonnes, lignes alternées, ligne choisie en bleu ; un clic charge la période. */
function Historique({
  periodes,
  selection,
  cycles,
  nouvelle,
  onChoisir,
}: {
  periodes: Periode[];
  selection: Selection;
  cycles: Map<string, CycleContrat>;
  nouvelle: ValeursPeriode | null;
  onChoisir: (id: number) => void;
}) {
  const ligne = (choisie: boolean, i: number) =>
    `cursor-pointer border-b border-bord last:border-b-0 ${
      choisie ? "bg-blue-600/35 text-texte outline outline-1 -outline-offset-1 outline-blue-500" : i % 2 ? "bg-surface-2/60 hover:bg-blue-600/10" : "hover:bg-blue-600/10"
    }`;
  return (
    <section aria-labelledby="titre-historique" data-tour="adp-contrat-historique" className="rounded-2xl border border-bord bg-surface">
      <h2 id="titre-historique" className="border-b border-bord px-5 py-3 font-titre text-base font-medium">
        Historique des périodes
      </h2>
      {periodes.length === 0 && !nouvelle ? (
        <p className="px-5 py-6 text-sm text-texte-2">Aucune période enregistrée.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-bord text-left text-xs text-texte-2">
                <th scope="col" className="px-5 py-2 font-medium">N° de période</th>
                <th scope="col" className="px-3 py-2 font-medium">Date de début</th>
                <th scope="col" className="px-3 py-2 font-medium">Date de fin</th>
                <th scope="col" className="px-3 py-2 font-medium">Horaire hebdo</th>
                <th scope="col" className="px-3 py-2 font-medium">Catégorie prof.</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {periodes.map((p, i) => {
                const choisie = p.id === selection;
                return (
                  <tr
                    key={p.id}
                    tabIndex={0}
                    aria-selected={choisie}
                    onClick={() => onChoisir(p.id)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onChoisir(p.id))}
                    className={ligne(choisie, i)}
                  >
                    <td className="px-5 py-2 font-medium">{i + 1}</td>
                    <td className="px-3 py-2">{formaterDateCourte(p.date_debut)}</td>
                    <td className="px-3 py-2">{p.date_fin ? formaterDateCourte(p.date_fin) : <span className="text-texte-2">—</span>}</td>
                    <td className="px-3 py-2">{horaireHebdo(cycles.get(p.cycle_travail), p.cycle_travail)}</td>
                    <td className="px-3 py-2">{CATEGORIES_COURTES[p.categorie]}</td>
                  </tr>
                );
              })}
              {nouvelle && (
                <tr aria-selected className={ligne(true, periodes.length)}>
                  <td className="px-5 py-2 font-medium">{periodes.length + 1} (nouvelle)</td>
                  <td className="px-3 py-2">{nouvelle.date_debut ? formaterDateCourte(nouvelle.date_debut) : "—"}</td>
                  <td className="px-3 py-2">{nouvelle.date_fin ? formaterDateCourte(nouvelle.date_fin) : "—"}</td>
                  <td className="px-3 py-2">{horaireHebdo(cycles.get(nouvelle.cycle_travail), nouvelle.cycle_travail)}</td>
                  <td className="px-3 py-2">{CATEGORIES_COURTES[nouvelle.categorie]}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Modales centrées (dialog natif) : confirmations, renouvellement de CDD et sortie non sauvegardée. */
function Modales({
  modale,
  fermer,
  numero,
  enregistree,
  enCours,
  sortieChangee,
  onEnregistrer,
  onSupprimer,
  onCdi,
  onRenouveler,
  onSortieOui,
  onSortieNon,
  setRenouvellement,
}: {
  modale: Modale;
  fermer: () => void;
  numero: number;
  enregistree: Periode | null;
  enCours: boolean;
  /** Date de sortie d'un CDI saisie ou corrigée ; « » : effacée ; null : inchangée. */
  sortieChangee: string | null;
  onEnregistrer: () => void;
  onSupprimer: () => void;
  onCdi: () => void;
  onRenouveler: (fin: string) => void;
  onSortieOui: () => void;
  onSortieNon: (suite: Sortie) => void;
  setRenouvellement: (fin: string) => void;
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
  const debutRenouvellement = enregistree?.date_fin ?? enregistree?.date_debut ?? "";

  let contenu: React.ReactNode = null;
  if (modale?.type === "enregistrer") {
    contenu = (
      <>
        <p>Enregistrer les modifications ? Elles remplaceront les informations de la période n° {numero} et mettront à jour le dossier du salarié.</p>
        {sortieChangee !== null && (
          <p className="mt-3 rounded-xl border border-alerte/50 bg-alerte/10 p-3 text-sm">
            {sortieChangee
              ? `Sortie du salarié le ${formaterDateCourte(sortieChangee)} : dès le lendemain, il ne pourra plus se connecter et ne comptera plus dans l'effectif.`
              : "Aucune date de sortie : le salarié garde ou retrouve son accès et compte dans l'effectif."}
          </p>
        )}
        <Boutons>
          <button type="button" className={secondaire} onClick={fermer}>Non</button>
          <button type="button" className={principal} onClick={onEnregistrer} disabled={enCours}>Oui, enregistrer</button>
        </Boutons>
      </>
    );
  } else if (modale?.type === "supprimer") {
    contenu = (
      <>
        <p>
          Supprimer définitivement la période n° {numero} ? Cette action est irréversible.
          {enregistree?.avenant_motif && " L'avenant est annulé : la période précédente retrouve sa date de fin d'origine."}
        </p>
        <Boutons>
          <button type="button" className={secondaire} onClick={fermer}>Non</button>
          <button type="button" className="inline-flex h-10 items-center rounded-xl bg-erreur px-5 text-sm font-medium text-white" onClick={onSupprimer}>
            Oui, supprimer
          </button>
        </Boutons>
      </>
    );
  } else if (modale?.type === "cdi") {
    contenu = (
      <>
        <p>
          Confirmer l&apos;embauche en CDI ? Une nouvelle période en CDI, sans date de fin, sera créée à partir de la période n° {numero}
          {enregistree?.essai_fin_prevue ? `, en conservant la fin de période d'essai initiale (${formaterDateCourte(enregistree.essai_fin_prevue)})` : ""}.
        </p>
        <Boutons>
          <button type="button" className={secondaire} onClick={fermer}>Non</button>
          <button type="button" className={principal} onClick={onCdi}>Oui, embaucher en CDI</button>
        </Boutons>
      </>
    );
  } else if (modale?.type === "renouveler") {
    contenu = (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (modale.fin) onRenouveler(modale.fin);
        }}
      >
        <p>Renouvellement du CDD (période n° {numero}) : saisissez la nouvelle date de fin. Une nouvelle période sera créée.</p>
        <label className="mt-4 block text-sm">
          <span className="mb-1 block text-xs text-texte-2">Nouvelle date de fin</span>
          <input
            type="date"
            required
            autoFocus
            min={debutRenouvellement || undefined}
            value={modale.fin}
            onChange={(e) => setRenouvellement(e.target.value)}
            className={champ}
          />
        </label>
        <Boutons>
          <button type="button" className={secondaire} onClick={fermer}>Annuler</button>
          <button type="submit" className={principal} disabled={!modale.fin}>Renouveler</button>
        </Boutons>
      </form>
    );
  } else if (modale?.type === "sortie") {
    const suite = modale.suite;
    contenu = (
      <>
        <p>{MESSAGE_SORTIE}</p>
        <Boutons>
          <button type="button" className={secondaire} onClick={() => onSortieNon(suite)}>Non</button>
          <button type="button" className={principal} onClick={onSortieOui}>Oui</button>
        </Boutons>
      </>
    );
  }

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
      {contenu}
    </dialog>
  );
}

function Boutons({ children }: { children: React.ReactNode }) {
  return <div className="mt-5 flex flex-wrap justify-end gap-3">{children}</div>;
}
