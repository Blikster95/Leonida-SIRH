"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Paperclip, Save, Send, X } from "lucide-react";
import { enregistrerDemande } from "../../donnees/actionsDemandes";
import { lienProduction, lienSalarie } from "../../donnees/liens";
import { CHAMPS_DEMANDE, MAX_COMPETENCES, verifierChampDemande } from "../../donnees/reglesPilotage";
import { TYPES_CONTRAT } from "../../donnees/types";
import {
  LIBELLES_EXPERIENCE,
  LIBELLES_MOTIF,
  LIBELLES_PRIORITE,
  MOTIFS_DEMANDE,
  NIVEAUX_EXPERIENCE,
  PRIORITES,
  EXTENSIONS_PIECE_JOINTE,
  type FormatPieceJointe,
  type ChampDemande,
  type EtatFormulaireDemande,
  type SaisieDemande,
} from "../../donnees/typesPilotage";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP } from "../production/FormAction";

/**
 * Formulaire structuré de demande de recrutement (L2-B02). Contrôles en temps réel (au fil de la saisie, après
 * le premier passage dans le champ), rejoués côté serveur. « Enregistrer le brouillon » ne vérifie que l'intitulé ;
 * « Envoyer aux RH » vérifie tous les champs obligatoires. Une demande refusée ou à compléter exige une réponse.
 */
export function FormulaireDemande({
  initial,
  id,
  equipes,
  services,
  competences,
  renvoi,
  commentaireRh,
  piecesJointes,
  versProduction = false,
}: {
  initial: SaisieDemande;
  id: number | null;
  equipes: { id: number; nom: string; codeService: string }[];
  services: { code: string; libelle: string }[];
  competences: string[];
  /** Demande refusée ou à compléter : renvoi avec réponse obligatoire, pas de brouillon. */
  renvoi: boolean;
  commentaireRh: string | null;
  /** Pièces jointes envoyées avec la demande (fiche de poste…) : formats et taille cumulée par envoi. */
  piecesJointes: { formats: FormatPieceJointe[]; tailleMaxKo: number; max: number };
  /** Équipe recrutement : après l'envoi, retour au détail de la demande dans « Pilotage recrutement ». */
  versProduction?: boolean;
}) {
  const uid = useId();
  const router = useRouter();
  const [s, setS] = useState<SaisieDemande>(initial);
  const [touches, setTouches] = useState<Partial<Record<ChampDemande, boolean>>>({});
  const [envoiTente, setEnvoiTente] = useState(false);
  // Saisie pas encore enregistrée : la visite guidée ne quitte pas l'écran (`data-saisie-en-cours`).
  const [modifie, setModifie] = useState(false);
  const [reponse, setReponse] = useState("");
  const [filtre, setFiltre] = useState("");
  const [etat, envoyer, enCours] = useActionState<EtatFormulaireDemande, FormData>(async (precedent, f) => {
    const r = await enregistrerDemande(precedent, f);
    if (r && !r.ok) setModifie(true);
    return r;
  }, null);
  // Compétences ajoutées ou retirées par un bouton : sans événement `change` du formulaire.
  const saisie = modifie || enCours || s.competences.join("\n") !== initial.competences.join("\n");
  const resume = useRef<HTMLDivElement>(null);
  const champPieces = useRef<HTMLInputElement>(null);
  const [alertePieces, setAlertePieces] = useState("");
  const verifierPieces = () => {
    const fichiers = [...(champPieces.current?.files ?? [])];
    const total = fichiers.reduce((n, f) => n + f.size, 0);
    setAlertePieces(
      fichiers.length > piecesJointes.max
        ? `${piecesJointes.max} pièces jointes au maximum.`
        : total > piecesJointes.tailleMaxKo * 1024
          ? `Pièces jointes limitées à ${piecesJointes.tailleMaxKo} Ko au total par envoi : joignez les autres depuis la demande enregistrée.`
          : "",
    );
  };

  const erreur = (c: ChampDemande) => (touches[c] || envoiTente ? verifierChampDemande(c, s, true) : null);
  const serveur = etat && !etat.ok ? etat.erreursChamps ?? {} : {};
  const maj = <K extends keyof SaisieDemande>(c: K, v: SaisieDemande[K]) => setS((x) => ({ ...x, [c]: v }));
  const toucher = (c: ChampDemande) => setTouches((t) => ({ ...t, [c]: true }));

  useEffect(() => {
    if (etat?.ok) {
      router.push(
        versProduction && etat.envoyee
          ? lienProduction({ onglet: "demandes", demande: etat.idDemande, retour: "envoyee" })
          : lienSalarie({ onglet: "besoin", demande: etat.idDemande, retour: etat.envoyee ? "envoyee" : "brouillon" }),
      );
    } else if (etat && !etat.ok) resume.current?.focus();
  }, [etat, router, versProduction]);

  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const operation = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value ?? "envoyer";
    if (operation === "envoyer") {
      setEnvoiTente(true);
      const premier = CHAMPS_DEMANDE.find((c) => verifierChampDemande(c, s, true));
      if (premier || (renvoi && !reponse.trim())) {
        document.getElementById(`${uid}-${premier ?? "reponse"}`)?.focus();
        return;
      }
    }
    if (alertePieces) {
      champPieces.current?.focus();
      return;
    }
    const f = new FormData(e.currentTarget);
    f.set("operation", operation);
    setModifie(false);
    startTransition(() => envoyer(f));
  };

  const champ = (c: ChampDemande, libelle: string, requis: boolean, controle: React.ReactNode, aide?: string) => {
    const e = erreur(c) ?? serveur[c];
    return (
      <div>
        <label htmlFor={`${uid}-${c}`} className="mb-1 block text-sm">
          {libelle}
          {requis && (
            <span aria-hidden="true" className="text-erreur">
              {" "}*
            </span>
          )}
        </label>
        {aide && (
          <p id={`${uid}-${c}-aide`} className="mb-1 text-xs text-texte-2">
            {aide}
          </p>
        )}
        {controle}
        {e && (
          <p id={`${uid}-${c}-erreur`} className="mt-1 flex items-center gap-1 text-xs text-erreur">
            <AlertCircle size={14} aria-hidden="true" />
            {e}
          </p>
        )}
      </div>
    );
  };
  const attributs = (c: ChampDemande, requis = true) => ({
    id: `${uid}-${c}`,
    name: c,
    required: requis,
    "aria-invalid": !!(erreur(c) ?? serveur[c]) || undefined,
    "aria-describedby": [erreur(c) ?? serveur[c] ? `${uid}-${c}-erreur` : "", `${uid}-${c}-aide`].filter(Boolean).join(" ") || undefined,
    onBlur: () => toucher(c),
  });
  const visibles = competences.filter((x) => x.toLowerCase().includes(filtre.toLowerCase()));

  return (
    <form onSubmit={soumettre} onChange={() => setModifie(true)} data-saisie-en-cours={saisie ? "" : undefined} noValidate className="space-y-6">
      {id && <input type="hidden" name="id" value={id} />}
      <p className="text-xs text-texte-2">
        Les champs marqués d’un <span className="text-erreur">*</span> sont obligatoires pour l’envoi aux RH. Un brouillon peut rester incomplet.
      </p>

      {renvoi && commentaireRh && (
        <div className="rounded-xl border border-alerte/70 p-4 text-sm">
          <p className="mb-1 flex items-center gap-1.5 font-medium text-alerte">
            <AlertCircle size={16} aria-hidden="true" />
            Commentaire de l’équipe recrutement
          </p>
          <p className="whitespace-pre-line">{commentaireRh}</p>
        </div>
      )}

      <fieldset data-tour="recrutement-saisie-poste" className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 font-titre text-base font-semibold">Le poste</legend>
        <div className="sm:col-span-2">
          {champ("intitule", "Intitulé du poste", true, <input {...attributs("intitule")} value={s.intitule} onChange={(e) => maj("intitule", e.target.value)} maxLength={150} className={`${CHAMP} w-full`} />)}
        </div>
        {champ(
          "idManagerEquipe",
          "Équipe concernée",
          true,
          <select
            {...attributs("idManagerEquipe")}
            value={s.idManagerEquipe}
            onChange={(e) => {
              const eq = equipes.find((x) => String(x.id) === e.target.value);
              setS((x) => ({ ...x, idManagerEquipe: e.target.value, codeService: eq?.codeService ?? x.codeService }));
            }}
            className={`${CHAMP} w-full`}
          >
            <option value="">Choisir…</option>
            {equipes.map((e) => (
              <option key={e.id} value={e.id}>
                Équipe de {e.nom} ({services.find((x) => x.code === e.codeService)?.libelle ?? e.codeService})
              </option>
            ))}
          </select>,
          "Votre équipe ou celle d’un manager de votre périmètre.",
        )}
        {/* Recette P-36 : le service découle de l'équipe choisie ; il n'est plus librement modifiable. */}
        {champ(
          "codeService",
          "Service",
          false,
          <>
            <input
              id={`${uid}-codeService`}
              readOnly
              value={services.find((x) => x.code === s.codeService)?.libelle ?? ""}
              placeholder="Déduit de l’équipe choisie"
              aria-describedby={`${uid}-codeService-aide`}
              className={`${CHAMP} w-full cursor-default bg-surface-2 text-texte-2`}
            />
            <input type="hidden" name="codeService" value={s.codeService} />
          </>,
          "Service de l’équipe choisie.",
        )}
        {champ("lieu", "Lieu de travail", true, <input {...attributs("lieu")} value={s.lieu} onChange={(e) => maj("lieu", e.target.value)} maxLength={80} className={`${CHAMP} w-full`} />)}
        {champ(
          "typeContrat",
          "Type de contrat",
          true,
          <select {...attributs("typeContrat")} value={s.typeContrat} onChange={(e) => maj("typeContrat", e.target.value)} className={`${CHAMP} w-full`}>
            <option value="">Choisir…</option>
            {TYPES_CONTRAT.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>,
        )}
        {champ("nbPostes", "Nombre de postes", true, <input {...attributs("nbPostes")} type="number" inputMode="numeric" min={1} max={50} value={s.nbPostes} onChange={(e) => maj("nbPostes", e.target.value)} className={`${CHAMP} w-32`} />)}
        {champ("datePrisePoste", "Date de prise de poste souhaitée", true, <input {...attributs("datePrisePoste")} type="date" value={s.datePrisePoste} onChange={(e) => maj("datePrisePoste", e.target.value)} className={CHAMP} />)}
      </fieldset>

      <fieldset data-tour="recrutement-saisie-besoin" className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 font-titre text-base font-semibold">Le besoin</legend>
        {champ(
          "motif",
          "Motif",
          true,
          <select {...attributs("motif")} value={s.motif} onChange={(e) => maj("motif", e.target.value)} className={`${CHAMP} w-full`}>
            <option value="">Choisir…</option>
            {MOTIFS_DEMANDE.map((m) => (
              <option key={m} value={m}>
                {LIBELLES_MOTIF[m]}
              </option>
            ))}
          </select>,
        )}
        {s.motif === "AUTRE" ? (
          champ("motifPrecision", "Précision du motif", true, <input {...attributs("motifPrecision")} value={s.motifPrecision} onChange={(e) => maj("motifPrecision", e.target.value)} maxLength={200} className={`${CHAMP} w-full`} />)
        ) : (
          <input type="hidden" name="motifPrecision" value="" />
        )}
        {champ(
          "priorite",
          "Niveau de priorité",
          true,
          <select {...attributs("priorite")} value={s.priorite} onChange={(e) => maj("priorite", e.target.value)} className={`${CHAMP} w-full`}>
            {PRIORITES.map((p) => (
              <option key={p} value={p}>
                {LIBELLES_PRIORITE[p]}
              </option>
            ))}
          </select>,
        )}
        {champ(
          "niveauExperience",
          "Niveau d’expérience",
          true,
          <select {...attributs("niveauExperience")} value={s.niveauExperience} onChange={(e) => maj("niveauExperience", e.target.value)} className={`${CHAMP} w-full`}>
            <option value="">Choisir…</option>
            {NIVEAUX_EXPERIENCE.map((n) => (
              <option key={n} value={n}>
                {LIBELLES_EXPERIENCE[n]}
              </option>
            ))}
          </select>,
        )}
        <div className="sm:col-span-2">
          {champ("justification", "Justification", true, <textarea {...attributs("justification")} rows={3} maxLength={2000} value={s.justification} onChange={(e) => maj("justification", e.target.value)} className={`${CHAMP} h-auto w-full py-2`} />)}
        </div>
      </fieldset>

      <fieldset data-tour="recrutement-saisie-profil" className="grid gap-4">
        <legend className="mb-2 font-titre text-base font-semibold">Missions et profil</legend>
        {champ("missions", "Missions", true, <textarea {...attributs("missions")} rows={4} maxLength={4000} value={s.missions} onChange={(e) => maj("missions", e.target.value)} className={`${CHAMP} h-auto w-full py-2`} />)}
        <div>
          <p id={`${uid}-competences-titre`} className="mb-1 text-sm">
            Compétences attendues (référentiel de {competences.length} compétences)
            <span aria-hidden="true" className="text-erreur">
              {" "}*
            </span>
          </p>
          <p className="mb-2 text-xs text-texte-2" aria-live="polite">
            {s.competences.length} sélectionnée(s) sur {MAX_COMPETENCES} au maximum
          </p>
          {s.competences.length > 0 && (
            <ul className="mb-2 flex flex-wrap gap-1.5" aria-label="Compétences sélectionnées">
              {s.competences.map((c) => (
                <li key={c}>
                  <input type="hidden" name="competences" value={c} />
                  <button
                    type="button"
                    onClick={() => maj("competences", s.competences.filter((x) => x !== c))}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full border border-accent/60 px-2.5 text-xs text-accent hover:bg-surface-2"
                  >
                    {c}
                    <X size={12} aria-hidden="true" />
                    <span className="sr-only">(retirer)</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label htmlFor={`${uid}-competences`} className="sr-only">
            Filtrer le référentiel des compétences
          </label>
          <input
            id={`${uid}-competences`}
            type="search"
            value={filtre}
            onChange={(e) => setFiltre(e.target.value)}
            onBlur={() => toucher("competences")}
            placeholder="Filtrer les compétences…"
            className={`${CHAMP} mb-2 w-full sm:w-80`}
            aria-describedby={erreur("competences") ?? serveur.competences ? `${uid}-competences-erreur` : undefined}
          />
          <div role="group" aria-labelledby={`${uid}-competences-titre`} className="grid max-h-48 grid-cols-1 gap-1 overflow-y-auto rounded-xl border border-bord p-2 sm:grid-cols-2 lg:grid-cols-3">
            {visibles.map((c) => {
              const coche = s.competences.includes(c);
              return (
                <label key={c} className="flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm hover:bg-surface-2">
                  <input
                    type="checkbox"
                    checked={coche}
                    disabled={!coche && s.competences.length >= MAX_COMPETENCES}
                    onChange={() => {
                      toucher("competences");
                      maj("competences", coche ? s.competences.filter((x) => x !== c) : [...s.competences, c]);
                    }}
                    className="size-4 accent-[var(--color-accent)]"
                  />
                  {c}
                </label>
              );
            })}
            {visibles.length === 0 && <p className="p-2 text-xs text-texte-2">Aucune compétence ne correspond.</p>}
          </div>
          {(erreur("competences") ?? serveur.competences) && (
            <p id={`${uid}-competences-erreur`} className="mt-1 flex items-center gap-1 text-xs text-erreur">
              <AlertCircle size={14} aria-hidden="true" />
              {erreur("competences") ?? serveur.competences}
            </p>
          )}
        </div>
        {champ("qualifications", "Qualifications attendues (diplômes, certifications…)", false, <textarea {...attributs("qualifications", false)} rows={2} maxLength={2000} value={s.qualifications} onChange={(e) => maj("qualifications", e.target.value)} className={`${CHAMP} h-auto w-full py-2`} />)}
        {champ("informations", "Informations complémentaires", false, <textarea {...attributs("informations", false)} rows={2} maxLength={2000} value={s.informations} onChange={(e) => maj("informations", e.target.value)} className={`${CHAMP} h-auto w-full py-2`} />)}
      </fieldset>

      <fieldset>
        <legend className="mb-2 flex items-center gap-2 font-titre text-base font-semibold">
          <Paperclip size={16} aria-hidden="true" />
          Pièces jointes (facultatif)
        </legend>
        <label htmlFor={`${uid}-pieces`} className="mb-1 block text-sm">
          Fiche de poste ou tout document utile
        </label>
        <p id={`${uid}-pieces-aide`} className="mb-1 text-xs text-texte-2">
          {piecesJointes.formats.join(", ")} · {piecesJointes.tailleMaxKo} Ko au total par envoi. {id ? "Les pièces déjà jointes sont listées sous le formulaire." : "Vous pourrez en ajouter d’autres après l’enregistrement."}
        </p>
        <input
          ref={champPieces}
          id={`${uid}-pieces`}
          name="pieces"
          type="file"
          multiple
          accept={piecesJointes.formats.map((f) => EXTENSIONS_PIECE_JOINTE[f]).join(",")}
          onChange={verifierPieces}
          aria-invalid={alertePieces ? true : undefined}
          aria-describedby={[`${uid}-pieces-aide`, alertePieces ? `${uid}-pieces-erreur` : ""].filter(Boolean).join(" ")}
          className="w-full text-sm file:mr-3 file:h-10 file:rounded-xl file:border file:border-bord-champ file:bg-surface-2 file:px-3 file:text-sm file:text-texte"
        />
        {alertePieces && (
          <p id={`${uid}-pieces-erreur`} className="mt-1 flex items-center gap-1 text-xs text-erreur">
            <AlertCircle size={14} aria-hidden="true" />
            {alertePieces}
          </p>
        )}
      </fieldset>

      {renvoi && (
        <div>
          <label htmlFor={`${uid}-reponse`} className="mb-1 block text-sm">
            Votre réponse à l’équipe recrutement
            <span aria-hidden="true" className="text-erreur">
              {" "}*
            </span>
          </label>
          <textarea
            id={`${uid}-reponse`}
            name="reponse"
            rows={3}
            maxLength={2000}
            required
            value={reponse}
            onChange={(e) => setReponse(e.target.value)}
            aria-invalid={envoiTente && !reponse.trim() ? true : undefined}
            className={`${CHAMP} h-auto w-full py-2`}
          />
          {envoiTente && !reponse.trim() && (
            <p className="mt-1 flex items-center gap-1 text-xs text-erreur">
              <AlertCircle size={14} aria-hidden="true" />
              Répondez au commentaire avant de renvoyer la demande.
            </p>
          )}
        </div>
      )}

      <div ref={resume} tabIndex={-1} className="outline-none">
        {etat && (
          <p role={etat.ok ? "status" : "alert"} className={`flex items-start gap-1.5 text-sm ${etat.ok ? "text-texte-2" : "text-erreur"}`}>
            {etat.ok ? <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0" /> : <AlertCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />}
            {etat.ok ? etat.message : etat.erreur}
          </p>
        )}
      </div>

      <div data-tour="recrutement-saisie-envoi" className="flex flex-wrap gap-3">
        <button type="submit" value="envoyer" disabled={enCours} className={BOUTON_PRINCIPAL}>
          <Send size={16} aria-hidden="true" />
          {renvoi ? "Répondre et renvoyer aux RH" : "Envoyer aux RH"}
        </button>
        {!renvoi && (
          <button type="submit" value="brouillon" disabled={enCours} className={BOUTON}>
            <Save size={16} aria-hidden="true" />
            Enregistrer le brouillon
          </button>
        )}
      </div>
    </form>
  );
}
