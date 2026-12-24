"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Paperclip, Send } from "lucide-react";
import { deposerCooptation } from "../../donnees/actionsSalarie";
import { lienSalarie } from "../../donnees/liens";
import { CHAMPS_SAISIE, estRelationAutre, MAX_NOM, MAX_PRECISION, MAX_TEXTE, verifierChamp, verifierCv, type SaisieCooptation } from "../../donnees/regles";
import type { ChampCooptation, EtatDepot } from "../../donnees/types";

export type ReglesFormulaire = {
  relations: string[];
  commentaireObligatoire: boolean;
  cvTailleMaxKo: number;
  cvFormats: string[];
  informationCoopte: string;
};

const VIDE: SaisieCooptation = {
  idOffre: "",
  nom: "",
  prenom: "",
  email: "",
  telephone: "",
  linkedin: "",
  relation: "",
  relationPrecision: "",
  motivation: "",
  commentaire: "",
  information: false,
};

const champClasses = (erreur: boolean) =>
  `w-full rounded-xl border bg-fond px-3 text-base sm:text-sm ${erreur ? "border-erreur" : "border-bord-champ"} focus:border-accent`;

/**
 * L1-04 / L1-05 : formulaire de cooptation, pensé mobile d'abord. Contrôles en temps réel (dès qu'un champ
 * a été quitté), validation complète avant l'envoi, puis confirmation de dépôt. Le serveur rejoue tout.
 */
export function FormulaireCooptation({
  offre,
  regles,
}: {
  offre: { id: number; intitule: string };
  regles: ReglesFormulaire;
}) {
  const id = useId();
  const formulaire = useRef<HTMLFormElement>(null);
  const confirmation = useRef<HTMLHeadingElement>(null);
  const resume = useRef<HTMLDivElement>(null);
  const [saisie, setSaisie] = useState<SaisieCooptation>({ ...VIDE, idOffre: String(offre.id) });
  const [touches, setTouches] = useState<Set<ChampCooptation>>(new Set());
  const [erreurCv, setErreurCv] = useState<string | null>(null);
  const [tentative, setTentative] = useState(false);
  // Saisie pas encore envoyée : la visite guidée ne quitte pas l'écran (`data-saisie-en-cours`).
  const [modifie, setModifie] = useState(false);
  const [etat, envoyer, enCours] = useActionState<EtatDepot, FormData>(deposerCooptation, null);

  const erreurServeur = etat && !etat.ok ? etat.erreursChamps ?? {} : {};
  const erreur = (c: ChampCooptation): string | null => {
    if (c === "cv") return erreurCv ?? erreurServeur.cv ?? null;
    const locale = touches.has(c) || tentative ? verifierChamp(c, saisie, regles) : null;
    return locale ?? erreurServeur[c] ?? null;
  };

  useEffect(() => {
    if (etat?.ok) confirmation.current?.focus();
    else if (etat && !etat.ok) resume.current?.focus();
  }, [etat]);

  const maj = (c: keyof SaisieCooptation, v: string | boolean) => setSaisie((s) => ({ ...s, [c]: v }));
  const quitter = (c: ChampCooptation) => setTouches((t) => new Set(t).add(c));

  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTentative(true);
    const fichier = (e.currentTarget.elements.namedItem("cv") as HTMLInputElement | null)?.files?.[0] ?? null;
    const eCv = verifierCv(fichier, regles.cvTailleMaxKo, regles.cvFormats);
    setErreurCv(eCv);
    const premier = CHAMPS_SAISIE.find((c) => verifierChamp(c, saisie, regles)) ?? (eCv ? "cv" : null);
    if (premier) {
      // Le focus va au premier champ en erreur ; le message est lu grâce à aria-describedby.
      (e.currentTarget.elements.namedItem(premier) as HTMLElement | null)?.focus();
      return;
    }
    const f = new FormData(e.currentTarget);
    startTransition(() => envoyer(f));
  };

  if (etat?.ok)
    return (
      <div role="status" className="rounded-2xl border border-[#2EC48F]/60 bg-surface p-5">
        <h3 ref={confirmation} tabIndex={-1} className="mb-2 flex items-center gap-2 font-titre text-xl font-semibold">
          <CheckCircle2 size={22} aria-hidden="true" className="text-[#2EC48F]" />
          Cooptation déposée
        </h3>
        <p className="mb-4 text-sm text-texte-2">{etat.message} Vous recevrez un message de l’équipe recrutement à la clôture du recrutement.</p>
        <div className="flex flex-wrap gap-2">
          <Link href={lienSalarie({ onglet: "mes-cooptations" })} className="degrade-action inline-flex h-11 items-center rounded-xl px-4 text-sm font-medium text-white">
            Suivre mes cooptations
          </Link>
          <Link href={lienSalarie()} className="inline-flex h-11 items-center rounded-xl border border-bord-champ px-4 text-sm hover:bg-surface-2">
            Voir les autres offres
          </Link>
        </div>
      </div>
    );

  const nbErreurs = tentative ? CHAMPS_SAISIE.filter((c) => verifierChamp(c, saisie, regles)).length + (erreurCv ? 1 : 0) : 0;

  return (
    <form ref={formulaire} onSubmit={soumettre} onChange={() => setModifie(true)} data-saisie-en-cours={modifie ? "" : undefined} noValidate aria-labelledby={`${id}-titre`} className="space-y-5">
      <h3 id={`${id}-titre`} className="font-titre text-xl font-semibold">
        Recommander une personne
      </h3>
      <p className="text-xs text-texte-2">
        Les champs marqués d’un astérisque (<span aria-hidden="true">*</span>
        <span className="sr-only">astérisque</span>) sont obligatoires.
      </p>

      {etat && !etat.ok && (
        <div ref={resume} tabIndex={-1} role="alert" className="flex gap-2 rounded-xl border border-erreur/70 p-3 text-sm text-erreur">
          <AlertCircle size={18} aria-hidden="true" className="shrink-0" />
          {etat.erreur}
        </div>
      )}
      {nbErreurs > 0 && !(etat && !etat.ok) && (
        <p role="alert" className="flex items-center gap-2 text-sm text-erreur">
          <AlertCircle size={18} aria-hidden="true" />
          {nbErreurs === 1 ? "1 champ est à corriger." : `${nbErreurs} champs sont à corriger.`}
        </p>
      )}

      {/* Recette C-17 : l'offre vient de la fiche consultée, elle n'est pas modifiable ici. */}
      <div>
        <p className="mb-1.5 text-sm">Offre concernée</p>
        <p className="flex min-h-11 items-center rounded-xl border border-bord bg-surface-2/60 px-3 text-base font-medium sm:text-sm">
          {offre.intitule}
        </p>
        <input type="hidden" name="idOffre" value={offre.id} />
        {erreur("idOffre") && (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-erreur">
            <AlertCircle size={16} aria-hidden="true" className="shrink-0" />
            {erreur("idOffre")}
          </p>
        )}
      </div>

      <fieldset className="space-y-4">
        <legend className="mb-3 text-sm font-medium">Personne recommandée</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["prenom", "nom"] as const).map((c) => (
            <Champ key={c} id={`${id}-${c}`} libelle={c === "prenom" ? "Prénom" : "Nom"} obligatoire erreur={erreur(c)}>
              <input
                id={`${id}-${c}`}
                name={c}
                value={saisie[c]}
                onChange={(e) => maj(c, e.target.value)}
                onBlur={() => quitter(c)}
                autoComplete="off"
                maxLength={MAX_NOM}
                required
                aria-invalid={!!erreur(c)}
                aria-describedby={erreur(c) ? `${id}-${c}-err` : undefined}
                className={`${champClasses(!!erreur(c))} h-11`}
              />
            </Champ>
          ))}
        </div>
        <Champ id={`${id}-email`} libelle="Adresse e-mail" obligatoire erreur={erreur("email")} aide="Exemple : prenom.nom@domaine.fr">
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={saisie.email}
            onChange={(e) => maj("email", e.target.value)}
            onBlur={() => quitter("email")}
            required
            aria-invalid={!!erreur("email")}
            aria-describedby={`${id}-email-aide${erreur("email") ? ` ${id}-email-err` : ""}`}
            className={`${champClasses(!!erreur("email"))} h-11`}
          />
        </Champ>
        <div className="grid gap-4 sm:grid-cols-2">
          <Champ id={`${id}-telephone`} libelle="Téléphone" erreur={erreur("telephone")} aide="Facultatif">
            <input
              id={`${id}-telephone`}
              name="telephone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={saisie.telephone}
              onChange={(e) => maj("telephone", e.target.value)}
              onBlur={() => quitter("telephone")}
              aria-invalid={!!erreur("telephone")}
              aria-describedby={`${id}-telephone-aide${erreur("telephone") ? ` ${id}-telephone-err` : ""}`}
              className={`${champClasses(!!erreur("telephone"))} h-11`}
            />
          </Champ>
          <Champ id={`${id}-linkedin`} libelle="Profil LinkedIn" erreur={erreur("linkedin")} aide="Facultatif, adresse en https://www.linkedin.com/in/…">
            <input
              id={`${id}-linkedin`}
              name="linkedin"
              type="url"
              inputMode="url"
              autoComplete="off"
              value={saisie.linkedin}
              onChange={(e) => maj("linkedin", e.target.value)}
              onBlur={() => quitter("linkedin")}
              aria-invalid={!!erreur("linkedin")}
              aria-describedby={`${id}-linkedin-aide${erreur("linkedin") ? ` ${id}-linkedin-err` : ""}`}
              className={`${champClasses(!!erreur("linkedin"))} h-11`}
            />
          </Champ>
        </div>
        <Champ
          id={`${id}-cv`}
          libelle="CV"
          erreur={erreur("cv")}
          aide={`Facultatif. Formats : ${regles.cvFormats.join(", ")}, ${regles.cvTailleMaxKo} Ko au maximum.`}
        >
          <div className="flex items-center gap-2">
            <Paperclip size={16} aria-hidden="true" className="shrink-0 text-texte-2" />
            <input
              id={`${id}-cv`}
              name="cv"
              type="file"
              accept={regles.cvFormats.map((f) => `.${f.toLowerCase()}`).join(",")}
              onChange={(e) => setErreurCv(verifierCv(e.target.files?.[0] ?? null, regles.cvTailleMaxKo, regles.cvFormats))}
              aria-invalid={!!erreur("cv")}
              aria-describedby={`${id}-cv-aide${erreur("cv") ? ` ${id}-cv-err` : ""}`}
              className="w-full text-sm text-texte-2 file:mr-3 file:h-10 file:rounded-lg file:border file:border-bord-champ file:bg-surface-2 file:px-3 file:text-texte"
            />
          </div>
        </Champ>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-3 text-sm font-medium">Votre recommandation</legend>
        <Champ id={`${id}-relation`} libelle="Votre relation avec cette personne" obligatoire erreur={erreur("relation")}>
          <select
            id={`${id}-relation`}
            name="relation"
            value={saisie.relation}
            onChange={(e) => maj("relation", e.target.value)}
            onBlur={() => quitter("relation")}
            required
            aria-invalid={!!erreur("relation")}
            aria-describedby={erreur("relation") ? `${id}-relation-err` : undefined}
            className={`${champClasses(!!erreur("relation"))} h-11`}
          >
            <option value="">Choisir</option>
            {regles.relations.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </Champ>
        {estRelationAutre(saisie.relation) && (
          <Champ id={`${id}-relationPrecision`} libelle="Précisez votre relation" obligatoire erreur={erreur("relationPrecision")}>
            <input
              id={`${id}-relationPrecision`}
              name="relationPrecision"
              value={saisie.relationPrecision}
              onChange={(e) => maj("relationPrecision", e.target.value)}
              onBlur={() => quitter("relationPrecision")}
              maxLength={MAX_PRECISION}
              autoComplete="off"
              required
              aria-invalid={!!erreur("relationPrecision")}
              aria-describedby={erreur("relationPrecision") ? `${id}-relationPrecision-err` : undefined}
              className={`${champClasses(!!erreur("relationPrecision"))} h-11`}
            />
          </Champ>
        )}
        <Champ id={`${id}-motivation`} libelle="Pourquoi recommandez-vous cette personne ?" obligatoire erreur={erreur("motivation")} compteur={`${saisie.motivation.length} / ${MAX_TEXTE}`}>
          <textarea
            id={`${id}-motivation`}
            name="motivation"
            rows={4}
            maxLength={MAX_TEXTE}
            value={saisie.motivation}
            onChange={(e) => maj("motivation", e.target.value)}
            onBlur={() => quitter("motivation")}
            required
            aria-invalid={!!erreur("motivation")}
            aria-describedby={erreur("motivation") ? `${id}-motivation-err` : undefined}
            className={`${champClasses(!!erreur("motivation"))} py-2`}
          />
        </Champ>
        <Champ
          id={`${id}-commentaire`}
          libelle="Commentaire"
          obligatoire={regles.commentaireObligatoire}
          aide={regles.commentaireObligatoire ? "Disponibilités, contexte, points d’attention…" : "Facultatif : disponibilités, contexte…"}
          erreur={erreur("commentaire")}
        >
          <textarea
            id={`${id}-commentaire`}
            name="commentaire"
            rows={3}
            maxLength={MAX_TEXTE}
            value={saisie.commentaire}
            onChange={(e) => maj("commentaire", e.target.value)}
            onBlur={() => quitter("commentaire")}
            required={regles.commentaireObligatoire}
            aria-invalid={!!erreur("commentaire")}
            aria-describedby={`${id}-commentaire-aide${erreur("commentaire") ? ` ${id}-commentaire-err` : ""}`}
            className={`${champClasses(!!erreur("commentaire"))} py-2`}
          />
        </Champ>
      </fieldset>

      <div className="rounded-xl border border-bord bg-surface-2/50 p-4">
        <p id={`${id}-info-texte`} className="mb-3 text-sm text-texte-2">
          {regles.informationCoopte}
        </p>
        <div className="flex items-start gap-3">
          <input
            id={`${id}-information`}
            name="information"
            type="checkbox"
            checked={saisie.information}
            onChange={(e) => {
              maj("information", e.target.checked);
              quitter("information");
            }}
            aria-invalid={!!erreur("information")}
            aria-describedby={`${id}-info-texte${erreur("information") ? ` ${id}-information-err` : ""}`}
            className="mt-0.5 size-5 shrink-0 accent-[#6647c1]"
          />
          <label htmlFor={`${id}-information`} className="text-sm">
            J’ai informé la personne de cette recommandation et elle accepte d’être contactée. <span aria-hidden="true">*</span>
          </label>
        </div>
        {erreur("information") && (
          <p id={`${id}-information-err`} className="mt-2 flex items-center gap-1.5 text-sm text-erreur">
            <AlertCircle size={16} aria-hidden="true" />
            {erreur("information")}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={enCours}
        className="degrade-action inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-base font-medium text-white disabled:opacity-60 sm:w-auto"
      >
        <Send size={18} aria-hidden="true" />
        {enCours ? "Envoi en cours…" : "Envoyer ma recommandation"}
      </button>
    </form>
  );
}

function Champ({
  id,
  libelle,
  obligatoire = false,
  aide,
  erreur,
  compteur,
  children,
}: {
  id: string;
  libelle: string;
  obligatoire?: boolean;
  aide?: string;
  erreur: string | null;
  compteur?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm">
          {libelle}
          {obligatoire && <span aria-hidden="true"> *</span>}
          {obligatoire && <span className="sr-only"> (obligatoire)</span>}
        </label>
        {compteur && <span className="text-xs text-texte-2">{compteur}</span>}
      </div>
      {aide && (
        <p id={`${id}-aide`} className="mb-1.5 text-xs text-texte-2">
          {aide}
        </p>
      )}
      {children}
      {erreur && (
        <p id={`${id}-err`} className="mt-1.5 flex items-center gap-1.5 text-sm text-erreur">
          <AlertCircle size={16} aria-hidden="true" className="shrink-0" />
          {erreur}
        </p>
      )}
    </div>
  );
}
