"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, LoaderCircle, Pencil, Plus, Save, Trash2, Undo2, Users, X } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { enregistrerDossier } from "../donnees/actionsDossiers";
import { DOSSIERS_PERSONNELS } from "../donnees/chemins";
import { formaterDateCourte } from "../donnees/formats";
import {
  ANNEES_RETENTION,
  CIVILITES,
  LIENS_URGENCE,
  METHODES,
  SITUATIONS,
  age,
  avecConjoint,
  erreurPersonne,
  erreursDossier,
  normaliserDossier,
  plusAnnees,
  type ChampSensibleDossier,
  type PersonneACharge,
  type ValeursDossier,
} from "../donnees/reglesDossier";
import type { SalarieDossier } from "../donnees/dossiers";
import { libelleAge } from "../donnees/reglesContrat";
import { ChampSensible } from "./ChampSensible";
import { useGardeSortie, type SuiteSortie } from "./gardeSortie";

type Erreurs = Partial<Record<keyof ValeursDossier, string>>;
type Modale = { type: "enregistrer" } | { type: "sortie"; suite: SuiteSortie } | null;
type Saisie = { cle: string | null; nom: string; prenom: string; date_naissance: string };

const MESSAGE_SORTIE = "Vous n'avez pas enregistré vos informations, voulez-vous enregistrer vos informations avant de quitter ?";
const champ =
  "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-erreur";
const bouton =
  "inline-flex h-9 items-center gap-2 rounded-lg border border-bord px-3 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";
const egal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const sansCle = (p: PersonneACharge[]) => p.map(({ id, nom, prenom, date_naissance }) => ({ id, nom, prenom, date_naissance }));

/**
 * « Dossier personnel » : dossier unique par salarié (sans périodes), pré-rempli depuis la base.
 * Même ergonomie que « Contrat » : Enregistrer actif dès qu'un champ change, confirmation, garde de sortie.
 */
export function GestionDossier({
  salarie,
  valeursInitiales,
  personnesInitiales,
  aujourdhui,
}: {
  salarie: SalarieDossier;
  valeursInitiales: ValeursDossier;
  personnesInitiales: PersonneACharge[];
  aujourdhui: string;
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [reference, setReference] = useState({ valeurs: valeursInitiales, personnes: personnesInitiales });
  const [valeurs, setValeurs] = useState(valeursInitiales);
  const [personnes, setPersonnes] = useState(personnesInitiales);
  const [possede, setPossede] = useState(personnesInitiales.length > 0);
  const [tableau, setTableau] = useState(false);
  const [saisie, setSaisie] = useState<Saisie | null>(null);
  const [erreurSaisie, setErreurSaisie] = useState<string | null>(null);
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [modale, setModale] = useState<Modale>(null);

  const modifie = !egal(valeurs, reference.valeurs) || !egal(sansCle(personnes), sansCle(reference.personnes));
  const { ignorer } = useGardeSortie(modifie, "[data-gestion-dossier]", (suite) => setModale({ type: "sortie", suite }));

  const maj = (cle: keyof ValeursDossier, v: string) => {
    setInfo(null);
    setErreurs((e) => ({ ...e, [cle]: undefined }));
    setValeurs((s) => ({ ...s, [cle]: v }));
  };

  /** Contrôle avant la confirmation : erreurs affichées sous les champs. */
  const demanderEnregistrement = () => {
    const e = erreursDossier(normaliserDossier(valeurs), aujourdhui);
    setErreurs(e);
    if (Object.keys(e).length) return setErreur("Corrigez les champs signalés avant d'enregistrer.");
    setErreur(null);
    setModale({ type: "enregistrer" });
  };

  const enregistrer = () => {
    setModale(null);
    setInfo(null);
    demarrer(async () => {
      const r = await enregistrerDossier(salarie.id_collaborateur, valeurs, personnes).catch(() => ({
        ok: false as const,
        erreur: "Le serveur n'a pas répondu. Réessayez.",
        champs: undefined,
      }));
      if (!r.ok) {
        setErreur(r.erreur);
        setErreurs(r.champs ?? {});
        return;
      }
      setReference({ valeurs: r.valeurs, personnes: r.personnes });
      setValeurs(r.valeurs);
      setPersonnes(r.personnes);
      setErreur(null);
      setErreurs({});
      setInfo(r.message);
      router.refresh();
    });
  };

  const annuler = () => {
    setValeurs(reference.valeurs);
    setPersonnes(reference.personnes);
    setPossede(reference.personnes.length > 0);
    setSaisie(null);
    setErreurs({});
    setErreur(null);
  };

  // --- Personnes à charge ---
  const ouvrirSaisie = (p?: PersonneACharge) => {
    setErreurSaisie(null);
    setSaisie(p ? { cle: p.cle, nom: p.nom, prenom: p.prenom, date_naissance: p.date_naissance } : { cle: null, nom: "", prenom: "", date_naissance: "" });
  };
  const validerSaisie = () => {
    if (!saisie) return;
    const e = erreurPersonne(saisie, aujourdhui);
    if (e) return setErreurSaisie(e);
    const ligne = { nom: saisie.nom.trim().toUpperCase(), prenom: saisie.prenom.trim(), date_naissance: saisie.date_naissance };
    setInfo(null);
    setPersonnes((liste) =>
      saisie.cle
        ? liste.map((p) => (p.cle === saisie.cle ? { ...p, ...ligne } : p))
        : [...liste, { ...ligne, cle: crypto.randomUUID() }].sort((a, b) => a.date_naissance.localeCompare(b.date_naissance)),
    );
    setSaisie(null);
  };
  const supprimerPersonne = (cle: string) => {
    setInfo(null);
    setPersonnes((liste) => liste.filter((p) => p.cle !== cle));
    if (saisie?.cle === cle) setSaisie(null);
  };

  const rib = valeurs.methode_remuneration === "RIB";
  const conserveJusquau = salarie.date_sortie ? plusAnnees(salarie.date_sortie, ANNEES_RETENTION) : null;
  const props = (cle: keyof ValeursDossier) => ({
    value: valeurs[cle],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => maj(cle, e.target.value),
    "aria-invalid": erreurs[cle] ? true : undefined,
    "aria-describedby": erreurs[cle] ? `erreur-${cle}` : undefined,
    className: champ,
  });
  const propsSensible = (cle: ChampSensibleDossier) => ({
    matricule: salarie.id_collaborateur,
    champ: cle,
    enregistre: reference.valeurs[cle] !== "",
    saisie: props(cle),
    changer: (v: string) => maj(cle, v),
  });

  return (
    <div data-gestion-dossier data-saisie-en-cours={modifie || saisie !== null || undefined} className="max-w-6xl space-y-5">
      <div>
        <Link href={DOSSIERS_PERSONNELS} className="inline-flex items-center gap-1 text-sm text-texte-2 hover:text-texte">
          <ArrowLeft size={16} aria-hidden="true" /> Précédent
        </Link>
        <h2 className="mt-2 font-titre text-xl font-semibold">Dossier personnel</h2>
        {salarie.date_sortie && conserveJusquau && (
          <p className="mt-2 inline-flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full border border-amber-500/50 bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-500">
              Sorti le {formaterDateCourte(salarie.date_sortie)}
            </span>
            <span className="text-texte-2">
              Dossier conservé jusqu&apos;au {formaterDateCourte(conserveJusquau)}, puis supprimé (matricule libéré).
            </span>
          </p>
        )}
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

      <section aria-label="Formulaire du dossier personnel" className="rounded-2xl border border-bord bg-surface p-5">
        <Bloc titre="Identité & état civil" tour="adp-dossier-identite">
          <Champ id="civilite" libelle="Civilité" erreur={erreurs.civilite}>
            <select id="civilite" {...props("civilite")}>
              <option value="">—</option>
              {Object.entries(CIVILITES).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </Champ>
          <Champ id="nom" libelle="Nom *" erreur={erreurs.nom}>
            <input id="nom" autoComplete="off" {...props("nom")} />
          </Champ>
          <Champ id="nom_jeune_fille" libelle="Nom de jeune fille" erreur={erreurs.nom_jeune_fille}>
            <input id="nom_jeune_fille" autoComplete="off" {...props("nom_jeune_fille")} />
          </Champ>
          <Champ id="prenom" libelle="Prénom *" erreur={erreurs.prenom}>
            <input id="prenom" autoComplete="off" {...props("prenom")} />
          </Champ>
          <Champ id="numero_secu" libelle="N° de sécurité sociale (15 chiffres)" erreur={erreurs.numero_secu} large>
            <ChampSensible libelle="N° de sécurité sociale" {...propsSensible("numero_secu")} />
          </Champ>
          <Champ id="date_naissance" libelle="Date de naissance *" erreur={erreurs.date_naissance}>
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <input id="date_naissance" type="date" max={aujourdhui} {...props("date_naissance")} />
              </div>
              {/* Âge recalculé à chaque saisie, comme l'ancienneté. */}
              <span className="shrink-0 text-sm text-texte-2 tabular-nums" aria-live="polite">
                {libelleAge(valeurs.date_naissance, aujourdhui)}
              </span>
            </div>
          </Champ>
          <Champ id="departement_naissance" libelle="Département de naissance" erreur={erreurs.departement_naissance}>
            <input id="departement_naissance" autoComplete="off" {...props("departement_naissance")} />
          </Champ>
          <Champ id="ville_naissance" libelle="Ville de naissance" erreur={erreurs.ville_naissance}>
            <input id="ville_naissance" autoComplete="off" {...props("ville_naissance")} />
          </Champ>
          <Champ id="pays_naissance" libelle="Pays de naissance" erreur={erreurs.pays_naissance}>
            <input id="pays_naissance" autoComplete="off" {...props("pays_naissance")} />
          </Champ>
        </Bloc>

        <Bloc titre="Coordonnées personnelles & professionnelles">
          <Champ id="adresse_1" libelle="Adresse postale perso 1" erreur={erreurs.adresse_1} large>
            <input id="adresse_1" autoComplete="off" {...props("adresse_1")} />
          </Champ>
          <Champ id="adresse_2" libelle="Adresse postale perso 2" erreur={erreurs.adresse_2} large>
            <input id="adresse_2" autoComplete="off" {...props("adresse_2")} />
          </Champ>
          <Champ id="code_postal" libelle="Code postal" erreur={erreurs.code_postal}>
            <input id="code_postal" autoComplete="off" {...props("code_postal")} />
          </Champ>
          <Champ id="ville" libelle="Ville" erreur={erreurs.ville}>
            <input id="ville" autoComplete="off" {...props("ville")} />
          </Champ>
          <Champ id="telephone_perso" libelle="Téléphone personnel" erreur={erreurs.telephone_perso}>
            <input id="telephone_perso" type="tel" autoComplete="off" {...props("telephone_perso")} />
          </Champ>
          <Champ id="email_perso" libelle="Adresse mail perso" erreur={erreurs.email_perso}>
            <input id="email_perso" type="email" autoComplete="off" {...props("email_perso")} />
          </Champ>
          <Champ id="email_pro" libelle="Adresse mail pro (non modifiable)" large>
            <input id="email_pro" value={salarie.email} readOnly aria-readonly="true" className={`${champ} border-dashed bg-surface-2/50 text-texte-2`} />
          </Champ>
        </Bloc>

        <Bloc titre="Contact d'urgence">
          <Champ id="urgence_nom" libelle="Nom et prénom" erreur={erreurs.urgence_nom}>
            <input id="urgence_nom" autoComplete="off" {...props("urgence_nom")} />
          </Champ>
          <Champ id="urgence_lien" libelle="Lien de parenté" erreur={erreurs.urgence_lien}>
            <input id="urgence_lien" list="liens-urgence" autoComplete="off" {...props("urgence_lien")} />
            <datalist id="liens-urgence">
              {LIENS_URGENCE.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </Champ>
          <Champ id="urgence_telephone" libelle="Téléphone d'urgence" erreur={erreurs.urgence_telephone}>
            <input id="urgence_telephone" type="tel" autoComplete="off" {...props("urgence_telephone")} />
          </Champ>
        </Bloc>

        <Bloc titre="Méthode de rémunération" tour="adp-dossier-remuneration">
          <Champ id="methode_remuneration" libelle="Méthode de rémunération" erreur={erreurs.methode_remuneration}>
            <select id="methode_remuneration" {...props("methode_remuneration")}>
              <option value="">—</option>
              {Object.entries(METHODES).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </Champ>
          {rib && (
            <>
              <Champ id="iban" libelle="IBAN" erreur={erreurs.iban} large>
                <ChampSensible libelle="IBAN" {...propsSensible("iban")} />
              </Champ>
              <Champ id="bic" libelle="BIC" erreur={erreurs.bic}>
                <input id="bic" autoComplete="off" {...props("bic")} />
              </Champ>
              <Champ id="nom_banque" libelle="Nom de la banque" erreur={erreurs.nom_banque}>
                <input id="nom_banque" autoComplete="off" {...props("nom_banque")} />
              </Champ>
            </>
          )}
        </Bloc>

        <Bloc titre="Famille">
          <Champ id="situation_familiale" libelle="Situation familiale" erreur={erreurs.situation_familiale}>
            <select id="situation_familiale" {...props("situation_familiale")}>
              <option value="">—</option>
              {Object.entries(SITUATIONS).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </Champ>
          {avecConjoint(valeurs.situation_familiale) && (
            <Champ id="conjoint_nom" libelle="Nom et prénom du conjoint / partenaire de PACS" erreur={erreurs.conjoint_nom} large>
              <input id="conjoint_nom" autoComplete="off" {...props("conjoint_nom")} />
            </Champ>
          )}
        </Bloc>

        <Bloc titre="Enfants / personnes à charge" tour="adp-dossier-famille" dernier>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm" title={personnes.length ? "Supprimez d'abord les personnes à charge" : undefined}>
              <input
                type="checkbox"
                role="switch"
                className="peer sr-only"
                checked={possede}
                disabled={personnes.length > 0}
                onChange={(e) => {
                  setPossede(e.target.checked);
                  if (e.target.checked) ouvrirSaisie();
                  else setSaisie(null);
                }}
              />
              <span
                aria-hidden="true"
                className="relative h-5 w-9 rounded-full bg-surface-2 ring-1 ring-bord-champ transition peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-disabled:opacity-70 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4"
              />
              Possède des enfants / personnes à charge
            </label>
            {personnes.length > 0 && (
              <button type="button" aria-pressed={tableau} aria-controls="tableau-personnes" className={`${bouton} ${tableau ? "border-accent bg-accent/15" : ""}`} onClick={() => setTableau((t) => !t)}>
                <Users size={16} aria-hidden="true" /> Enfants / personnes à charge ({personnes.length})
              </button>
            )}
            {possede && !saisie && (
              <button type="button" className={bouton} onClick={() => ouvrirSaisie()}>
                <Plus size={16} aria-hidden="true" /> Ajouter
              </button>
            )}
          </div>

          {saisie && (
            <div role="group" aria-label={saisie.cle ? "Modifier la personne à charge" : "Ajouter une personne à charge"} className="rounded-xl border border-accent/40 bg-surface-2/40 p-4 sm:col-span-2 lg:col-span-4">
              <p className="mb-3 text-sm font-medium">{saisie.cle ? "Modifier la personne à charge" : "Nouvelle personne à charge"}</p>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs text-texte-2">Nom</span>
                  <input className={champ} value={saisie.nom} autoFocus onChange={(e) => setSaisie({ ...saisie, nom: e.target.value })} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-texte-2">Prénom</span>
                  <input className={champ} value={saisie.prenom} onChange={(e) => setSaisie({ ...saisie, prenom: e.target.value })} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-texte-2">Date de naissance</span>
                  <input type="date" max={aujourdhui} className={champ} value={saisie.date_naissance} onChange={(e) => setSaisie({ ...saisie, date_naissance: e.target.value })} />
                </label>
              </div>
              {erreurSaisie && (
                <p role="alert" className="mt-2 flex items-start gap-1.5 text-xs text-erreur">
                  <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" /> {erreurSaisie}
                </p>
              )}
              <div className="mt-3 flex gap-2">
                <button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg bg-white px-4 text-sm font-medium text-slate-900 shadow hover:bg-slate-100" onClick={validerSaisie}>
                  <Check size={16} aria-hidden="true" /> Valider
                </button>
                <button
                  type="button"
                  className={bouton}
                  onClick={() => {
                    setSaisie(null);
                    if (personnes.length === 0) setPossede(false);
                  }}
                >
                  <X size={16} aria-hidden="true" /> Annuler
                </button>
              </div>
            </div>
          )}
        </Bloc>

        <div data-tour="adp-dossier-enregistrer" className="mt-5 flex flex-wrap items-center gap-3 border-t border-bord pt-4">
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

      {tableau && personnes.length > 0 && (
        <section id="tableau-personnes" aria-labelledby="titre-personnes" className="rounded-2xl border border-bord bg-surface">
          <h2 id="titre-personnes" className="border-b border-bord px-5 py-3 font-titre text-base font-medium">
            Enfants / personnes à charge
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-bord text-left text-xs text-texte-2">
                  <th scope="col" className="px-5 py-2 font-medium">Date de naissance</th>
                  <th scope="col" className="px-3 py-2 font-medium">Nom</th>
                  <th scope="col" className="px-3 py-2 font-medium">Prénom</th>
                  <th scope="col" className="px-3 py-2 font-medium">Âge</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {personnes.map((p, i) => {
                  const a = age(p.date_naissance, aujourdhui);
                  return (
                    <tr key={p.cle} className={`border-b border-bord last:border-b-0 ${i % 2 ? "bg-surface-2/60" : ""}`}>
                      <td className="px-5 py-2">{formaterDateCourte(p.date_naissance)}</td>
                      <td className="px-3 py-2">{nomPropre(p.nom)}</td>
                      <td className="px-3 py-2">{p.prenom}</td>
                      <td className="px-3 py-2">{a} an{a > 1 ? "s" : ""}</td>
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          <button type="button" className="grid size-8 place-items-center rounded-lg text-texte-2 hover:bg-surface-2 hover:text-texte" aria-label={`Modifier ${p.prenom} ${nomPropre(p.nom)}`} onClick={() => ouvrirSaisie(p)}>
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                          <button type="button" className="grid size-8 place-items-center rounded-lg text-texte-2 hover:bg-erreur/10 hover:text-erreur" aria-label={`Supprimer ${p.prenom} ${nomPropre(p.nom)}`} onClick={() => supprimerPersonne(p.cle)}>
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-bord px-5 py-2 text-xs text-texte-2">Les ajouts, modifications et suppressions sont pris en compte au clic sur « Enregistrer ».</p>
        </section>
      )}

      <Confirmation
        modale={modale}
        enCours={enCours}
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

/** `tour` : repère de la visite guidée. */
function Bloc({ titre, tour, children, dernier = false }: { titre: string; tour?: string; children: React.ReactNode; dernier?: boolean }) {
  return (
    <fieldset data-tour={tour} className={`grid gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-4 ${dernier ? "" : "mb-5 border-b border-bord pb-5"}`}>
      <legend className="mb-3 text-sm font-medium text-texte">{titre}</legend>
      {children}
    </fieldset>
  );
}

function Champ({ id, libelle, erreur, large, children }: { id: string; libelle: string; erreur?: string; large?: boolean; children: React.ReactNode }) {
  return (
    <div className={`min-w-0 ${large ? "sm:col-span-2" : ""}`}>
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

/** Confirmation d'enregistrement et alerte de sortie sans enregistrer (Oui = enregistrer et rester). */
function Confirmation({
  modale,
  enCours,
  fermer,
  onEnregistrer,
  onSortieNon,
}: {
  modale: Modale;
  enCours: boolean;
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
          <p>Enregistrer les modifications ?</p>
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
