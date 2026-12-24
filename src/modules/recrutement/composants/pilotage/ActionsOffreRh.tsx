"use client";

import { useId, useState } from "react";
import { Archive, FilePlus2, PauseCircle, Rocket, Save, ShieldAlert } from "lucide-react";
import { changerCycleOffre, creerOffre, enregistrerFicheOffre } from "../../donnees/actionsOffres";
import { TYPES_CONTRAT, type StatutOffre } from "../../donnees/types";
import { PLATEFORMES_DIFFUSION, type OffreFiche } from "../../donnees/typesPilotage";
import { FormAction } from "../production/FormAction";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP } from "../production/styles";

const ZONE = `${CHAMP} h-auto w-full py-2`;

/** Création d'une offre : depuis une demande validée (préremplie) ou par exception motivée et tracée. */
export function CreerOffre({ demandes, idDemande }: { demandes: { id: number; reference: string; intitule: string }[]; idDemande: number | null }) {
  const uid = useId();
  const [mode, setMode] = useState<"demande" | "exception">(demandes.length ? "demande" : "exception");
  return (
    <FormAction action={creerOffre} className="space-y-3">
      {(enCours) => (
        <>
          <fieldset className="flex flex-wrap gap-4 text-sm">
            <legend className="mb-1 text-sm font-medium">Point de départ</legend>
            <label className="inline-flex min-h-10 items-center gap-2">
              <input type="radio" name="mode" checked={mode === "demande"} onChange={() => setMode("demande")} className="size-4" />
              Demande validée (préremplie)
            </label>
            <label className="inline-flex min-h-10 items-center gap-2">
              <input type="radio" name="mode" checked={mode === "exception"} onChange={() => setMode("exception")} className="size-4" />
              Exception sans demande (motivée et tracée)
            </label>
          </fieldset>
          {mode === "demande" ? (
            demandes.length ? (
              <div>
                <label htmlFor={`${uid}-demande`} className="mb-1 block text-sm">
                  Demande validée
                </label>
                <select id={`${uid}-demande`} name="idDemande" defaultValue={idDemande ?? ""} required className={`${CHAMP} w-full`}>
                  <option value="">Choisir…</option>
                  {demandes.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.reference} · {d.intitule}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="text-sm text-texte-2">Aucune demande validée sans offre.</p>
            )
          ) : (
            <>
              <p className="flex items-start gap-1.5 text-sm text-alerte">
                <ShieldAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                Une offre sans demande validée est une exception : elle est autorisée par vous et tracée avec son motif.
              </p>
              <div>
                <label htmlFor={`${uid}-intitule`} className="mb-1 block text-sm">
                  Intitulé de l’offre <span aria-hidden="true" className="text-erreur">*</span>
                </label>
                <input id={`${uid}-intitule`} name="intitule" required minLength={3} maxLength={150} className={`${CHAMP} w-full`} />
              </div>
              <div>
                <label htmlFor={`${uid}-motif`} className="mb-1 block text-sm">
                  Motif de l’exception <span aria-hidden="true" className="text-erreur">*</span>
                </label>
                <textarea id={`${uid}-motif`} name="exceptionMotif" rows={2} required maxLength={500} className={ZONE} />
              </div>
            </>
          )}
          <button type="submit" disabled={enCours || (mode === "demande" && !demandes.length)} className={BOUTON_PRINCIPAL}>
            <FilePlus2 size={16} aria-hidden="true" />
            Créer l’offre en brouillon
          </button>
        </>
      )}
    </FormAction>
  );
}

/** Fiche de l'offre (L2-O01) et diffusion (L2-O03). */
export function FicheOffre({ o, services, competences }: { o: OffreFiche; services: { code: string; libelle: string }[]; competences: string[] }) {
  const uid = useId();
  const lecture = o.statut === "CLOTUREE";
  const [choisies, setChoisies] = useState<string[]>(o.competences);
  const [ajout, setAjout] = useState("");
  const champ = (n: keyof OffreFiche, l: string, long = false, requis = false) => (
    <div className={long ? "sm:col-span-2" : ""}>
      <label htmlFor={`${uid}-${n}`} className="mb-1 block text-sm">
        {l} {requis && <span aria-hidden="true" className="text-erreur">*</span>}
      </label>
      {long ? (
        <textarea id={`${uid}-${n}`} name={n} rows={3} maxLength={4000} defaultValue={String(o[n] ?? "")} disabled={lecture} className={ZONE} />
      ) : (
        <input id={`${uid}-${n}`} name={n} required={requis} maxLength={n === "remuneration" ? 200 : 150} defaultValue={String(o[n] ?? "")} disabled={lecture} className={`${CHAMP} w-full`} />
      )}
    </div>
  );
  return (
    <FormAction action={enregistrerFicheOffre} className="space-y-4">
      {(enCours) => (
        <>
          <input type="hidden" name="idOffre" value={o.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            {champ("intitule", "Intitulé", false, true)}
            <div>
              <label htmlFor={`${uid}-service`} className="mb-1 block text-sm">
                Service
              </label>
              <select id={`${uid}-service`} name="codeService" defaultValue={o.codeService} disabled={lecture} className={`${CHAMP} w-full`}>
                {services.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.libelle}
                  </option>
                ))}
              </select>
            </div>
            {champ("lieu", "Lieu", false, true)}
            <div>
              <label htmlFor={`${uid}-contrat`} className="mb-1 block text-sm">
                Type de contrat
              </label>
              <select id={`${uid}-contrat`} name="typeContrat" defaultValue={o.typeContrat} disabled={lecture} className={`${CHAMP} w-full`}>
                {TYPES_CONTRAT.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            {champ("remuneration", "Rémunération (si applicable)")}
            <div>
              <label htmlFor={`${uid}-cloture`} className="mb-1 block text-sm">
                Date de clôture prévue
              </label>
              <input id={`${uid}-cloture`} name="dateCloture" type="date" defaultValue={o.dateCloture ?? ""} disabled={lecture} className={CHAMP} />
            </div>
            {champ("descriptionEntreprise", "Description de l’entreprise", true)}
            {champ("descriptionService", "Description du service", true)}
            {champ("missions", "Missions", true)}
            {champ("profilRecherche", "Profil recherché", true)}
            <div className="sm:col-span-2">
              <p className="mb-1 text-sm">Compétences attendues</p>
              <ul data-saisie-en-cours={choisies.join("\n") !== o.competences.join("\n") ? "" : undefined} className="mb-2 flex flex-wrap gap-1.5" aria-label="Compétences de l’offre">
                {choisies.map((c) => (
                  <li key={c}>
                    <input type="hidden" name="competences" value={c} />
                    <button
                      type="button"
                      disabled={lecture}
                      onClick={() => setChoisies(choisies.filter((x) => x !== c))}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-accent/60 px-2.5 text-xs text-accent"
                    >
                      {c} <span aria-hidden="true">×</span>
                      <span className="sr-only">(retirer)</span>
                    </button>
                  </li>
                ))}
              </ul>
              {!lecture && (
                <div className="flex gap-2">
                  <label htmlFor={`${uid}-ajout`} className="sr-only">
                    Ajouter une compétence du référentiel
                  </label>
                  <select id={`${uid}-ajout`} value={ajout} onChange={(e) => setAjout(e.target.value)} className={CHAMP}>
                    <option value="">Ajouter une compétence…</option>
                    {competences
                      .filter((c) => !choisies.includes(c))
                      .map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                  </select>
                  <button type="button" className={BOUTON} disabled={!ajout || choisies.length >= 15} onClick={() => (setChoisies([...choisies, ajout]), setAjout(""))}>
                    Ajouter
                  </button>
                </div>
              )}
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">Diffusion</legend>
            <label className="flex min-h-9 items-center gap-2 text-sm">
              <input type="checkbox" name="diffusionSalaries" defaultChecked={o.diffusionSalaries} disabled={lecture} className="size-4" />
              Espace salariés (offres internes)
            </label>
            <label className="flex min-h-9 items-center gap-2 text-sm">
              <input type="checkbox" name="diffusionSiteCarriere" defaultChecked={o.diffusionSiteCarriere} disabled={lecture} className="size-4" />
              Site carrière (connecteur à venir : diffusion préparée)
            </label>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <span className="w-full text-xs text-texte-2">Plateformes externes (aucune intégration existante : intention de diffusion)</span>
              {PLATEFORMES_DIFFUSION.map((p) => (
                <label key={p} className="inline-flex min-h-9 items-center gap-2">
                  <input type="checkbox" name="diffusionPlateformes" value={p} defaultChecked={o.diffusionPlateformes.includes(p)} disabled={lecture} className="size-4" />
                  {p}
                </label>
              ))}
            </div>
          </fieldset>
          {!lecture && (
            <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
              <Save size={16} aria-hidden="true" />
              Enregistrer la fiche
            </button>
          )}
        </>
      )}
    </FormAction>
  );
}

const SUITES: Record<StatutOffre, { statut: StatutOffre; libelle: string; icone: typeof Rocket; motif: boolean }[]> = {
  BROUILLON: [
    { statut: "PUBLIEE", libelle: "Publier", icone: Rocket, motif: false },
    { statut: "CLOTUREE", libelle: "Clôturer (abandon)", icone: Archive, motif: true },
  ],
  PUBLIEE: [
    { statut: "SUSPENDUE", libelle: "Suspendre", icone: PauseCircle, motif: true },
    { statut: "CLOTUREE", libelle: "Clôturer", icone: Archive, motif: true },
  ],
  SUSPENDUE: [
    { statut: "PUBLIEE", libelle: "Republier", icone: Rocket, motif: false },
    { statut: "CLOTUREE", libelle: "Clôturer", icone: Archive, motif: true },
  ],
  CLOTUREE: [],
};

/** Cycle de vie (L2-O02) : une action par transition autorisée ; suspendre / clôturer exigent une raison. */
export function CycleOffre({ idOffre, statut }: { idOffre: number; statut: StatutOffre }) {
  const uid = useId();
  const suites = SUITES[statut];
  if (!suites.length) return <p className="text-sm text-texte-2">Offre clôturée : cycle de vie terminé.</p>;
  return (
    <div className="space-y-3">
      {suites.map((s) => (
        <FormAction key={s.statut} action={changerCycleOffre} className="flex flex-wrap items-end gap-2" confirmer={s.statut === "CLOTUREE" ? "Clôturer définitivement cette offre ?" : undefined}>
          {(enCours) => (
            <>
              <input type="hidden" name="idOffre" value={idOffre} />
              <input type="hidden" name="statut" value={s.statut} />
              {s.motif && (
                <div className="min-w-56 flex-1">
                  <label htmlFor={`${uid}-${s.statut}`} className="mb-1 block text-xs text-texte-2">
                    Raison ({s.libelle.toLowerCase()})
                  </label>
                  <input id={`${uid}-${s.statut}`} name="commentaire" required maxLength={2000} className={`${CHAMP} w-full`} />
                </div>
              )}
              <button type="submit" disabled={enCours} className={s.statut === "PUBLIEE" ? BOUTON_PRINCIPAL : BOUTON}>
                <s.icone size={16} aria-hidden="true" />
                {s.libelle}
              </button>
            </>
          )}
        </FormAction>
      ))}
    </div>
  );
}
