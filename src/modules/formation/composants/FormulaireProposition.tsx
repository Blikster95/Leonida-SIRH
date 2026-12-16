"use client";

import { Save, Send } from "lucide-react";
import { enregistrerProposition } from "../donnees/actionsPropositions";
import { FORMATS_SUPPORT, LIBELLES_FORMAT_SUPPORT, palier, type CompetenceExpert, type PropositionDetail } from "../donnees/types";
import { ErreurChamp, FormAction } from "./FormAction";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP, LIBELLE, ZONE } from "./styles";

/**
 * Formulaire de proposition (F1-22, F1-23) : brouillon puis envoi. La compétence et le niveau attesté viennent du
 * référentiel (lecture seule) ; les champs obligatoires sont contrôlés à l'envoi, côté serveur.
 */
export function FormulaireProposition({ expertises, p }: { expertises: CompetenceExpert[]; p: PropositionDetail | null }) {
  const verrouillee = p?.statut === "A_COMPLETER";
  const choix = verrouillee && p && !expertises.some((e) => e.competence === p.competence) ? [{ competence: p.competence, famille: "", niveau: p.niveauAtteste }, ...expertises] : expertises;
  return (
    <FormAction action={enregistrerProposition} className="space-y-4">
      {(enCours, e) => (
        <>
          {p && <input type="hidden" name="id" value={p.id} />}
          <Champ id="competence" libelle="Compétence d’expertise" erreur={e.competence} requis>
            <select id="competence" name="competence" defaultValue={p?.competence ?? choix[0]?.competence} disabled={verrouillee} aria-describedby="competence-aide" className={CHAMP}>
              {choix.map((x) => (
                <option key={x.competence} value={x.competence}>
                  {x.competence} – niveau {x.niveau}/10 ({palier(x.niveau)})
                </option>
              ))}
            </select>
            {verrouillee && <input type="hidden" name="competence" value={p!.competence} />}
            <p id="competence-aide" className="mt-1 text-xs text-texte-2">
              Niveau attesté par le référentiel de compétences, non modifiable.
            </p>
          </Champ>
          <Champ id="titre" libelle="Titre du module" erreur={e.titre} requis>
            <input id="titre" name="titre" defaultValue={p?.titre} maxLength={150} className={CHAMP} aria-invalid={!!e.titre} />
          </Champ>
          <Champ id="objectifs" libelle="Objectifs pédagogiques" erreur={e.objectifs} requis>
            <textarea id="objectifs" name="objectifs" defaultValue={p?.objectifs} maxLength={3000} rows={3} className={ZONE} aria-invalid={!!e.objectifs} />
          </Champ>
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ id="publicCible" libelle="Public cible" erreur={e.publicCible} requis>
              <textarea id="publicCible" name="publicCible" defaultValue={p?.publicCible} maxLength={1000} rows={2} className={ZONE} aria-invalid={!!e.publicCible} />
            </Champ>
            <Champ id="prerequis" libelle="Prérequis" erreur={e.prerequis}>
              <textarea id="prerequis" name="prerequis" defaultValue={p?.prerequis} maxLength={1000} rows={2} className={ZONE} />
            </Champ>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Champ id="duree" libelle="Durée estimée du module (minutes)" erreur={e.duree} requis>
              <input id="duree" name="duree" type="number" min={5} max={6000} step={5} defaultValue={p?.dureeMinutes ?? ""} className={CHAMP} aria-invalid={!!e.duree} />
            </Champ>
            <Champ id="format" libelle="Format" erreur={e.format} requis>
              <select id="format" name="format" defaultValue={p?.format ?? ""} className={CHAMP} aria-invalid={!!e.format}>
                <option value="">Choisir…</option>
                {FORMATS_SUPPORT.map((f) => (
                  <option key={f} value={f}>
                    {LIBELLES_FORMAT_SUPPORT[f]}
                  </option>
                ))}
              </select>
            </Champ>
            <Champ id="tempsEstime" libelle="Temps de préparation estimé (heures)" erreur={e.tempsEstime} requis>
              <input id="tempsEstime" name="tempsEstime" inputMode="decimal" defaultValue={p?.tempsPrepaEstime?.toString().replace(".", ",") ?? ""} className={CHAMP} aria-invalid={!!e.tempsEstime} />
            </Champ>
          </div>
          <Champ id="plan" libelle="Plan ou contenu prévu" erreur={e.plan} requis>
            <textarea id="plan" name="plan" defaultValue={p?.plan} maxLength={4000} rows={5} className={ZONE} aria-invalid={!!e.plan} placeholder={"1. Introduction\n2. …"} />
          </Champ>
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ id="evaluation" libelle="Évaluation ou quiz (facultatif)" erreur={e.evaluation}>
              <textarea id="evaluation" name="evaluation" defaultValue={p?.evaluation} maxLength={3000} rows={2} className={ZONE} />
            </Champ>
            <Champ id="dateCible" libelle="Date de livraison visée (facultatif)" erreur={e.dateCible}>
              <input id="dateCible" name="dateCible" type="date" defaultValue={p?.dateCible ?? ""} className={CHAMP} />
            </Champ>
          </div>
          <p className="text-xs text-texte-2">Les champs marqués * sont obligatoires pour l’envoi. Les supports se déposent une fois la réalisation autorisée par les RH.</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" name="intention" value="brouillon" disabled={enCours} className={BOUTON}>
              <Save size={16} aria-hidden="true" />
              Enregistrer le brouillon
            </button>
            <button type="submit" name="intention" value="envoyer" disabled={enCours} className={BOUTON_PRINCIPAL}>
              <Send size={16} aria-hidden="true" />
              {enCours ? "Envoi…" : verrouillee ? "Renvoyer avec les compléments" : "Envoyer la proposition"}
            </button>
          </div>
        </>
      )}
    </FormAction>
  );
}

function Champ({ id, libelle, erreur, requis, children }: { id: string; libelle: string; erreur?: string; requis?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={LIBELLE}>
        {libelle}
        {requis && <span aria-hidden="true"> *</span>}
        <ErreurChamp id={`${id}-erreur`} message={erreur} />
      </label>
      {children}
    </div>
  );
}
