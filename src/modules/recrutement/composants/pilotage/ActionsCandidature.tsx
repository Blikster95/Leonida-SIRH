"use client";

import { startTransition, useActionState, useId, useState, type FormEvent } from "react";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { AlertCircle, AlertTriangle, CalendarPlus, CheckCircle2, Download, GitMerge, MessageSquarePlus, Save, UserPlus } from "lucide-react";
import {
  ajouterNote,
  changerEtape,
  creerCandidature,
  enregistrerInformation,
  fusionnerCandidatures,
  lireDocument,
  mettreAJourEntretien,
  programmerEntretien,
  saisirAvis,
  type EtatCreation,
} from "../../donnees/actionsCandidatures";
import { aujourdhuiParis } from "@/core/outils";
import { lienProduction } from "../../donnees/liens";
import { estCloturee, LIBELLES_STATUT_CANDIDATURE, STATUTS_CANDIDATURE, type StatutCandidature } from "../../donnees/types";
import {
  AVIS,
  LIBELLES_AVIS,
  LIBELLES_ENTRETIEN,
  LIBELLES_MODALITE,
  LIBELLES_MOYEN,
  LIBELLES_ORIGINE,
  MODALITES,
  MOYENS_INFORMATION,
  ORIGINES_DONNEES,
  TYPES_ENTRETIEN,
  type Avis,
  type MoyenInformation,
  type OrigineDonnees,
} from "../../donnees/typesPilotage";
import { FormAction } from "../production/FormAction";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP } from "../production/styles";

const ZONE = `${CHAMP} h-auto w-full py-2`;

/** Téléchargement d'un document (CV, lettre…) : droits revérifiés et consultation tracée côté serveur. */
export function BoutonDocument({ id, libelle }: { id: number; libelle: string }) {
  const [message, setMessage] = useState("");
  const telecharger = async () => {
    setMessage("");
    const r = await lireDocument(id);
    if (!r.ok) return setMessage(r.erreur);
    const octets = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([octets], { type: r.type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = r.nom;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };
  return (
    <span className="inline-flex flex-col">
      <button type="button" onClick={telecharger} className={BOUTON}>
        <Download size={16} aria-hidden="true" />
        {libelle}
      </button>
      {message && (
        <span role="alert" className="text-xs text-erreur">
          {message}
        </span>
      )}
    </span>
  );
}

/** Parcours (L2-C04) et refus motivé obligatoire (L2-C06). */
export function ChangerEtape({ id, statut, motifs }: { id: number; statut: StatutCandidature; motifs: string[] }) {
  const uid = useId();
  const [cible, setCible] = useState<StatutCandidature>(statut);
  const [motif, setMotif] = useState("");
  return (
    <FormAction action={changerEtape} className="space-y-3" confirmer={cible === "REFUSEE" ? "Refuser cette candidature et clôturer son processus ?" : undefined}>
      {(enCours) => (
        <>
          <input type="hidden" name="id" value={id} />
          <div>
            <label htmlFor={`${uid}-etape`} className="mb-1 block text-sm">
              Étape du parcours
            </label>
            <select id={`${uid}-etape`} name="statut" value={cible} onChange={(e) => setCible(e.target.value as StatutCandidature)} className={`${CHAMP} w-full`}>
              {STATUTS_CANDIDATURE.map((s) => (
                <option key={s} value={s}>
                  {LIBELLES_STATUT_CANDIDATURE[s]}
                  {s === statut ? " (actuelle)" : ""}
                </option>
              ))}
            </select>
          </div>
          {cible === "REFUSEE" && (
            <>
              <div>
                <label htmlFor={`${uid}-motif`} className="mb-1 block text-sm">
                  Motif de refus <span aria-hidden="true" className="text-erreur">*</span>
                </label>
                <select id={`${uid}-motif`} name="motifCode" required value={motif} onChange={(e) => setMotif(e.target.value)} className={`${CHAMP} w-full`}>
                  <option value="">Choisir dans la liste…</option>
                  {motifs.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={`${uid}-precision`} className="mb-1 block text-sm">
                  Précision {motif === "Autre" && <span aria-hidden="true" className="text-erreur">*</span>}
                </label>
                <textarea id={`${uid}-precision`} name="motifPrecision" rows={2} maxLength={2000} required={motif === "Autre"} className={ZONE} />
              </div>
            </>
          )}
          {cible === "FINALISEE" && (
            <div>
              <label htmlFor={`${uid}-date`} className="mb-1 block text-sm">
                Date de prise de poste (facultative)
              </label>
              <input id={`${uid}-date`} name="datePrisePoste" type="date" className={CHAMP} />
            </div>
          )}
          <div>
            <label htmlFor={`${uid}-commentaire`} className="mb-1 block text-sm">
              Commentaire (obligatoire pour un retour en arrière)
            </label>
            <textarea id={`${uid}-commentaire`} name="commentaire" rows={2} maxLength={2000} className={ZONE} />
          </div>
          {cible !== statut && estCloturee(cible) && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="validationHumaine" required className="mt-1 size-4" />
              <span>J’ai examiné ce dossier et je prends cette décision : elle ne résulte pas d’un traitement automatisé (RGPD, art. 22).</span>
            </label>
          )}
          <button type="submit" disabled={enCours || cible === statut} className={BOUTON_PRINCIPAL}>
            <Save size={16} aria-hidden="true" />
            Enregistrer l’étape
          </button>
        </>
      )}
    </FormAction>
  );
}

type Information = { origine: OrigineDonnees | null; le: string | null; moyen: MoyenInformation | null };

/** RGPD, art. 13 et 14 : origine des données, puis date et moyen de l'information donnée à la personne. */
function ChampsInformation({ information, valeurs }: { information: string; valeurs?: Information }) {
  const uid = useId();
  const [origine, setOrigine] = useState<string>(valeurs?.origine ?? "");
  const [informee, setInformee] = useState(Boolean(valeurs?.le));
  return (
    <fieldset className="space-y-3 rounded-xl border border-bord p-3">
      <legend className="px-1 text-sm font-medium">Information de la personne (RGPD)</legend>
      <div>
        <label htmlFor={`${uid}-origine`} className="mb-1 block text-sm">
          Origine des données <span aria-hidden="true" className="text-erreur">*</span>
        </label>
        <select id={`${uid}-origine`} name="origineDonnees" required value={origine} onChange={(e) => setOrigine(e.target.value)} className={`${CHAMP} w-full`}>
          <option value="">Choisir…</option>
          {ORIGINES_DONNEES.map((o) => (
            <option key={o} value={o}>
              {LIBELLES_ORIGINE[o]}
            </option>
          ))}
        </select>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="information" required={origine !== "TIERS"} checked={informee} onChange={(e) => setInformee(e.target.checked)} className="mt-1 size-4" />
        <span>
          La personne candidate a reçu l’information suivante : <span className="text-texte-2">« {information} »</span>
        </span>
      </label>
      {informee ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-le`} className="mb-1 block text-sm">
              Informée le
            </label>
            <input id={`${uid}-le`} name="informationLe" type="date" required max={aujourdhuiParis()} defaultValue={valeurs?.le ?? aujourdhuiParis()} className={`${CHAMP} w-full`} />
          </div>
          <div>
            <label htmlFor={`${uid}-moyen`} className="mb-1 block text-sm">
              Par
            </label>
            <select id={`${uid}-moyen`} name="informationMoyen" required defaultValue={valeurs?.moyen ?? ""} className={`${CHAMP} w-full`}>
              <option value="">Choisir…</option>
              {MOYENS_INFORMATION.map((m) => (
                <option key={m} value={m}>
                  {LIBELLES_MOYEN[m]}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : (
        origine === "TIERS" && <p className="text-xs text-texte-2">À faire dans le mois qui suit la collecte, et au plus tard au premier contact. La date se consigne ensuite dans la fiche.</p>
      )}
    </fieldset>
  );
}

/** Complète l'information RGPD d'une candidature déjà enregistrée (cooptation transformée, saisie ancienne). */
export function InformationRgpd({ id, information, valeurs }: { id: number; information: string; valeurs: Information }) {
  return (
    <FormAction action={enregistrerInformation} className="space-y-3">
      {(enCours) => (
        <>
          <input type="hidden" name="id" value={id} />
          <ChampsInformation information={information} valeurs={valeurs} />
          <button type="submit" disabled={enCours} className={BOUTON}>
            <Save size={16} aria-hidden="true" />
            Enregistrer l’information
          </button>
        </>
      )}
    </FormAction>
  );
}

export function AjouterNote({ id }: { id: number }) {
  const uid = useId();
  return (
    <FormAction action={ajouterNote} className="space-y-2">
      {(enCours) => (
        <>
          <input type="hidden" name="id" value={id} />
          <fieldset className="flex flex-wrap gap-4 text-sm">
            <legend className="sr-only">Type de note</legend>
            <label className="inline-flex min-h-10 items-center gap-2">
              <input type="radio" name="type" value="COMMENTAIRE" defaultChecked className="size-4" />
              Commentaire interne
            </label>
            <label className="inline-flex min-h-10 items-center gap-2">
              <input type="radio" name="type" value="ECHANGE" className="size-4" />
              Échange avec le candidat
            </label>
          </fieldset>
          <label htmlFor={`${uid}-contenu`} className="sr-only">
            Texte
          </label>
          <textarea id={`${uid}-contenu`} name="contenu" rows={3} maxLength={4000} required className={ZONE} />
          <button type="submit" disabled={enCours} className={BOUTON}>
            <MessageSquarePlus size={16} aria-hidden="true" />
            Ajouter
          </button>
        </>
      )}
    </FormAction>
  );
}

/** Programmation d'un entretien avec plusieurs intervenants, dont le manager (L2-C05). */
export function ProgrammerEntretien({ id, personnes, idManager }: { id: number; personnes: { id: number; nom: string }[]; idManager: number | null }) {
  const uid = useId();
  return (
    <FormAction action={programmerEntretien} className="space-y-3">
      {(enCours) => (
        <>
          <input type="hidden" name="id" value={id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${uid}-type`} className="mb-1 block text-sm">
                Type
              </label>
              <select id={`${uid}-type`} name="type" className={`${CHAMP} w-full`}>
                {TYPES_ENTRETIEN.map((t) => (
                  <option key={t} value={t}>
                    {LIBELLES_ENTRETIEN[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${uid}-modalite`} className="mb-1 block text-sm">
                Modalité
              </label>
              <select id={`${uid}-modalite`} name="modalite" className={`${CHAMP} w-full`}>
                {MODALITES.map((m) => (
                  <option key={m} value={m}>
                    {LIBELLES_MODALITE[m]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${uid}-date`} className="mb-1 block text-sm">
                Date
              </label>
              <input id={`${uid}-date`} name="date" type="date" required className={`${CHAMP} w-full`} />
            </div>
            <div className="flex gap-3">
              <div>
                <label htmlFor={`${uid}-heure`} className="mb-1 block text-sm">
                  Heure
                </label>
                <input id={`${uid}-heure`} name="heure" type="time" required className={CHAMP} />
              </div>
              <div>
                <label htmlFor={`${uid}-duree`} className="mb-1 block text-sm">
                  Durée (min)
                </label>
                <input id={`${uid}-duree`} name="duree" type="number" min={15} max={480} step={15} defaultValue={60} className={`${CHAMP} w-24`} />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor={`${uid}-lieu`} className="mb-1 block text-sm">
                Lieu ou lien de visioconférence
              </label>
              <input id={`${uid}-lieu`} name="lieu" maxLength={200} className={`${CHAMP} w-full`} />
            </div>
          </div>
          <fieldset>
            <legend className="mb-1 text-sm">Intervenants</legend>
            <div className="grid max-h-40 gap-1 overflow-y-auto rounded-xl border border-bord p-2 sm:grid-cols-2">
              {personnes.map((p) => (
                <label key={p.id} className="flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm hover:bg-surface-2">
                  <input type="checkbox" name="intervenants" value={p.id} defaultChecked={p.id === idManager} className="size-4" />
                  {p.nom}
                  {p.id === idManager && <span className="text-xs text-texte-2">(manager du poste)</span>}
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
            <CalendarPlus size={16} aria-hidden="true" />
            Programmer l’entretien
          </button>
        </>
      )}
    </FormAction>
  );
}

export function CompteRenduEntretien({ idEntretien, statut, compteRendu }: { idEntretien: number; statut: string; compteRendu: string | null }) {
  const uid = useId();
  return (
    <FormAction action={mettreAJourEntretien} className="space-y-2">
      {(enCours) => (
        <>
          <input type="hidden" name="idEntretien" value={idEntretien} />
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor={`${uid}-statut`} className="mb-1 block text-xs text-texte-2">
                Statut
              </label>
              <select id={`${uid}-statut`} name="statut" defaultValue={statut} className={CHAMP}>
                <option value="PROGRAMME">Programmé</option>
                <option value="REALISE">Réalisé</option>
                <option value="ANNULE">Annulé</option>
              </select>
            </div>
          </div>
          <label htmlFor={`${uid}-cr`} className="block text-xs text-texte-2">
            Compte rendu (confidentiel RH)
          </label>
          <textarea id={`${uid}-cr`} name="compteRendu" rows={3} maxLength={4000} defaultValue={compteRendu ?? ""} className={ZONE} />
          <button type="submit" disabled={enCours} className={BOUTON}>
            <Save size={16} aria-hidden="true" />
            Enregistrer
          </button>
        </>
      )}
    </FormAction>
  );
}

/** Avis d'un intervenant (RH toujours ; manager si le paramètre `avis_manager_entretien` est activé). */
export function SaisirAvis({ idEntretien, avis, evaluation }: { idEntretien: number; avis: Avis | null; evaluation: string | null }) {
  const uid = useId();
  return (
    <FormAction action={saisirAvis} className="space-y-2">
      {(enCours) => (
        <>
          <input type="hidden" name="idEntretien" value={idEntretien} />
          <fieldset className="flex flex-wrap gap-3 text-sm">
            <legend className="mb-1 text-sm">Votre avis</legend>
            {AVIS.map((x) => (
              <label key={x} className="inline-flex min-h-10 items-center gap-2">
                <input type="radio" name="avis" value={x} defaultChecked={avis === x} required className="size-4" />
                {LIBELLES_AVIS[x]}
              </label>
            ))}
          </fieldset>
          <label htmlFor={`${uid}-eval`} className="block text-xs text-texte-2">
            Évaluation (transmise à l’équipe recrutement)
          </label>
          <textarea id={`${uid}-eval`} name="evaluation" rows={3} maxLength={2000} defaultValue={evaluation ?? ""} className={ZONE} />
          <button type="submit" disabled={enCours} className={BOUTON}>
            <Save size={16} aria-hidden="true" />
            Enregistrer mon avis
          </button>
        </>
      )}
    </FormAction>
  );
}

export function Fusionner({ garder, doublon, libelle }: { garder: number; doublon: number; libelle: string }) {
  return (
    <FormAction action={fusionnerCandidatures} confirmer={`Fusionner la candidature n° ${doublon} dans celle-ci ? L’historique est conservé.`}>
      {(enCours) => (
        <>
          <input type="hidden" name="garder" value={garder} />
          <input type="hidden" name="doublon" value={doublon} />
          <button type="submit" disabled={enCours} className={BOUTON}>
            <GitMerge size={16} aria-hidden="true" />
            Fusionner {libelle} ici
          </button>
        </>
      )}
    </FormAction>
  );
}

/** Saisie manuelle d'une candidature (L2-C01) ; doublon signalé sans blocage (L2-C03). */
export function NouvelleCandidature({ offres, information, idOffre }: { offres: { id: number; libelle: string }[]; information: string; idOffre: number | null }) {
  const uid = useId();
  const [source, setSource] = useState("MANUELLE");
  // Saisie pas encore enregistrée : la visite guidée ne quitte pas l'écran (`data-saisie-en-cours`).
  const [modifie, setModifie] = useState(false);
  const [etat, envoyer, enCours] = useActionState<EtatCreation, FormData>(async (precedent, f) => {
    const r = await creerCandidature(precedent, f);
    if (r && !r.ok) setModifie(true);
    return r;
  }, null);
  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setModifie(false);
    startTransition(() => envoyer(f));
  };
  return (
    <form onSubmit={soumettre} onChange={() => setModifie(true)} data-saisie-en-cours={modifie || enCours ? "" : undefined} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor={`${uid}-offre`} className="mb-1 block text-sm">
            Offre
          </label>
          <select id={`${uid}-offre`} name="idOffre" defaultValue={idOffre ?? ""} className={`${CHAMP} w-full`}>
            <option value="">Candidature spontanée (sans offre)</option>
            {offres.map((o) => (
              <option key={o.id} value={o.id}>
                {o.libelle}
              </option>
            ))}
          </select>
        </div>
        {(
          [
            ["prenom", "Prénom", "text", true, "given-name"],
            ["nom", "Nom", "text", true, "family-name"],
            ["email", "E-mail", "email", true, "email"],
            ["telephone", "Téléphone", "tel", false, "tel"],
          ] as const
        ).map(([n, l, t, r, ac]) => (
          <div key={n}>
            <label htmlFor={`${uid}-${n}`} className="mb-1 block text-sm">
              {l} {r && <span aria-hidden="true" className="text-erreur">*</span>}
            </label>
            <input id={`${uid}-${n}`} name={n} type={t} required={r} autoComplete={ac} maxLength={n === "email" ? 200 : 80} className={`${CHAMP} w-full`} />
          </div>
        ))}
        <div className="sm:col-span-2">
          <label htmlFor={`${uid}-linkedin`} className="mb-1 block text-sm">
            Profil LinkedIn
          </label>
          <input id={`${uid}-linkedin`} name="linkedin" type="url" placeholder="https://www.linkedin.com/in/…" className={`${CHAMP} w-full`} />
        </div>
        <div>
          <label htmlFor={`${uid}-source`} className="mb-1 block text-sm">
            Origine
          </label>
          <select id={`${uid}-source`} name="source" value={source} onChange={(e) => setSource(e.target.value)} className={`${CHAMP} w-full`}>
            <option value="MANUELLE">Saisie manuelle</option>
            <option value="SITE_CARRIERE">Site carrière</option>
            <option value="PLATEFORME">Plateforme externe</option>
          </select>
        </div>
        {source === "PLATEFORME" && (
          <div>
            <label htmlFor={`${uid}-plateforme`} className="mb-1 block text-sm">
              Plateforme <span aria-hidden="true" className="text-erreur">*</span>
            </label>
            <input id={`${uid}-plateforme`} name="plateforme" required maxLength={80} placeholder="LinkedIn, Indeed…" className={`${CHAMP} w-full`} />
          </div>
        )}
        <div>
          <label htmlFor={`${uid}-cv`} className="mb-1 block text-sm">
            CV (PDF ou DOCX)
          </label>
          <input id={`${uid}-cv`} name="cv" type="file" accept=".pdf,.docx" className="text-sm" />
        </div>
        <div>
          <label htmlFor={`${uid}-lettre`} className="mb-1 block text-sm">
            Lettre de motivation
          </label>
          <input id={`${uid}-lettre`} name="lettre" type="file" accept=".pdf,.docx" className="text-sm" />
        </div>
      </div>
      <ChampsInformation information={information} />
      {etat && (
        <p role={etat.ok ? "status" : "alert"} className={`flex items-start gap-1.5 text-sm ${etat.ok ? (etat.doublon ? "text-alerte" : "text-texte-2") : "text-erreur"}`}>
          {etat.ok ? (
            etat.doublon ? <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" /> : <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          ) : (
            <AlertCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          )}
          <span>
            {etat.ok ? etat.message : etat.erreur}
            {etat.ok && (
              <>
                {" "}
                <Link href={lienProduction({ onglet: "candidatures", candidature: etat.idCandidature })} className="text-accent underline underline-offset-2">
                  Ouvrir la fiche
                </Link>
              </>
            )}
          </span>
        </p>
      )}
      <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
        <UserPlus size={16} aria-hidden="true" />
        Enregistrer la candidature
      </button>
    </form>
  );
}
