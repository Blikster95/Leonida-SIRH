"use client";

import { Ban, Plus, Save } from "lucide-react";
import { annulerSession, changerStatutFormation, enregistrerElementListe, enregistrerSession, exporterCatalogue } from "../../donnees/actionsGestion";
import { LIBELLES_STATUT_FORMATION, type ElementListe, type Session, type StatutFormation, type TypeListe } from "../../donnees/types";
import { ErreurChamp, FormAction } from "../FormAction";
import { BoutonFichier } from "../Telechargement";
import { BOUTON, BOUTON_DANGER, BOUTON_PRINCIPAL, CHAMP, LIBELLE } from "../styles";

const TRANSITIONS: Record<StatutFormation, StatutFormation[]> = {
  BROUILLON: ["PUBLIEE", "ARCHIVEE"],
  PUBLIEE: ["SUSPENDUE", "ARCHIVEE"],
  SUSPENDUE: ["PUBLIEE", "ARCHIVEE"],
  ARCHIVEE: ["BROUILLON"],
};
const VERBES: Record<StatutFormation, string> = { PUBLIEE: "Publier", SUSPENDUE: "Suspendre", ARCHIVEE: "Archiver", BROUILLON: "Remettre en brouillon" };

/** Cycle de vie d'une formation : publier, suspendre, archiver (motif obligatoire), remettre en brouillon. */
export function StatutFormation({ id, statut }: { id: number; statut: StatutFormation }) {
  return (
    <FormAction action={changerStatutFormation} className="space-y-2">
      {(enCours) => (
        <>
          <input type="hidden" name="id" value={id} />
          <label htmlFor={`motif-statut-${id}`} className={LIBELLE}>
            Motif <span className="font-normal text-texte-2">(obligatoire pour suspendre ou archiver)</span>
          </label>
          <input id={`motif-statut-${id}`} name="commentaire" maxLength={1000} className={CHAMP} />
          <div className="flex flex-wrap gap-2">
            {TRANSITIONS[statut].map((s) => (
              <button key={s} type="submit" name="statut" value={s} disabled={enCours} className={s === "PUBLIEE" ? BOUTON_PRINCIPAL : s === "ARCHIVEE" ? BOUTON_DANGER : BOUTON}>
                {VERBES[s]}
                <span className="sr-only"> (passer au statut {LIBELLES_STATUT_FORMATION[s]})</span>
              </button>
            ))}
          </div>
        </>
      )}
    </FormAction>
  );
}

/** Ajout ou modification d'une session (F1-11). */
export function FormulaireSession({ idFormation, s }: { idFormation: number; s?: Session }) {
  const p = s ? `s${s.id}` : `n${idFormation}`;
  return (
    <FormAction action={enregistrerSession} className="space-y-3">
      {(enCours, e) => (
        <>
          <input type="hidden" name="formation" value={idFormation} />
          {s && <input type="hidden" name="id" value={s.id} />}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Champ id={`${p}-debut`} nom="debut" libelle="Début *" type="date" valeur={s?.dateDebut} erreur={e.debut} />
            <Champ id={`${p}-fin`} nom="fin" libelle="Fin" type="date" valeur={s?.dateFin} erreur={e.fin} />
            <Champ id={`${p}-places`} nom="places" libelle="Places *" type="number" valeur={s?.places?.toString()} erreur={e.places} />
            <Champ id={`${p}-cloture`} nom="cloture" libelle="Clôture des inscriptions" type="date" valeur={s?.clotureInscriptions ?? undefined} erreur={e.cloture} />
            <Champ id={`${p}-lieu`} nom="lieu" libelle="Lieu" valeur={s?.lieu ?? undefined} erreur={e.lieu} large />
            <Champ id={`${p}-lien`} nom="lien" libelle="Lien de connexion (https://…)" type="url" valeur={s?.lien ?? undefined} erreur={e.lien} large />
          </div>
          <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
            {s ? <Save size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
            {s ? "Enregistrer la session" : "Ajouter la session"}
          </button>
        </>
      )}
    </FormAction>
  );
}

export function AnnulationSession({ id, motifs }: { id: number; motifs: ElementListe[] }) {
  return (
    <FormAction action={annulerSession} confirmer="Annuler cette session ? Les personnes positionnées seront informées." className="space-y-2">
      {(enCours) => (
        <>
          <input type="hidden" name="id" value={id} />
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor={`motif-${id}`} className={LIBELLE}>
                Motif d’annulation *
              </label>
              <select id={`motif-${id}`} name="motif" defaultValue="" className={CHAMP}>
                <option value="">Choisir…</option>
                {motifs.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.libelle}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`precision-${id}`} className={LIBELLE}>
                Précision
              </label>
              <input id={`precision-${id}`} name="precision" maxLength={500} className={CHAMP} />
            </div>
          </div>
          <button type="submit" disabled={enCours} className={BOUTON_DANGER}>
            <Ban size={16} aria-hidden="true" />
            Annuler la session
          </button>
        </>
      )}
    </FormAction>
  );
}

/** Valeur d'une liste paramétrable (F1-12) : ajout, renommage, activation. */
export function ElementListeForm({ type, e }: { type: TypeListe; e?: ElementListe }) {
  const id = e ? `l-${e.id}` : `l-n-${type}`;
  return (
    <FormAction action={enregistrerElementListe} className="flex flex-wrap items-end gap-2">
      {(enCours) => (
        <>
          <input type="hidden" name="type" value={type} />
          {e && <input type="hidden" name="id" value={e.id} />}
          <div className="min-w-48 flex-1">
            <label htmlFor={id} className={e ? "sr-only" : LIBELLE}>
              {e ? `Libellé de ${e.libelle}` : "Nouvelle valeur"}
            </label>
            <input id={id} name="libelle" defaultValue={e?.libelle} maxLength={120} className={CHAMP} />
          </div>
          {e && (
            <>
              <label htmlFor={`${id}-actif`} className="sr-only">
                État de {e.libelle}
              </label>
              <select id={`${id}-actif`} name="actif" defaultValue={e.actif ? "oui" : "non"} className={`${CHAMP} w-32`}>
                <option value="oui">Active</option>
                <option value="non">Inactive</option>
              </select>
            </>
          )}
          <button type="submit" disabled={enCours} className={BOUTON}>
            {e ? <Save size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
            {e ? "Enregistrer" : "Ajouter"}
          </button>
        </>
      )}
    </FormAction>
  );
}

export function Exports() {
  return (
    <div className="flex flex-wrap gap-2">
      <BoutonFichier charger={() => exporterCatalogue("xlsx")} libelle="Exporter (Excel)" />
      <BoutonFichier charger={() => exporterCatalogue("csv")} libelle="Exporter (CSV)" />
    </div>
  );
}

function Champ({ id, nom, libelle, type = "text", valeur, erreur, large }: { id: string; nom: string; libelle: string; type?: string; valeur?: string; erreur?: string; large?: boolean }) {
  return (
    <div className={large ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className={LIBELLE}>
        {libelle}
      </label>
      <input id={id} name={nom} type={type} defaultValue={valeur} className={CHAMP} min={type === "number" ? 1 : undefined} aria-invalid={!!erreur} />
      <ErreurChamp id={`${id}-e`} message={erreur} />
    </div>
  );
}

