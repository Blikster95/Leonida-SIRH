"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { enregistrerFormation } from "../../donnees/actionsGestion";
import { LIBELLES_MODALITE, MODALITES, TYPES_CONTRAT, type ElementListe, type FormationFiche, type TypeListe } from "../../donnees/types";
import { ErreurChamp, FormAction } from "../FormAction";
import { BOUTON_PRINCIPAL, CHAMP, LIBELLE, ZONE } from "../styles";

/** Fiche formation (§ 2.3), création en brouillon ou modification (F1-10). */
export function FormulaireFormation({
  f,
  listes,
  competences,
  services,
  aCompleter = {},
}: {
  aCompleter?: Record<string, string>;
  f: FormationFiche | null;
  listes: Record<TypeListe, ElementListe[]>;
  competences: { competence: string; famille: string }[];
  services: { code: string; libelle: string }[];
}) {
  const [certifiante, setCertifiante] = useState(f?.certifiante ?? false);
  const [origine, setOrigine] = useState(f?.origine ?? "EXTERNE");
  const familles = [...new Set(competences.map((c) => c.famille))];
  const option = (l: ElementListe[], actuel: number | null | undefined) => l.filter((e) => e.actif || e.id === actuel);
  return (
    <FormAction action={enregistrerFormation} className="space-y-4">
      {(enCours, brutes) => {
        // CF-21 : les champs manquants pour publier sont signalés sous chaque champ (après l'erreur de saisie éventuelle).
        const e = { ...aCompleter, ...brutes };
        return (
        <>
          {Object.keys(aCompleter).length > 0 && (
            <p role="note" className="rounded-xl border border-bord bg-surface-2 p-3 text-sm">
              {Object.keys(aCompleter).length} champ(s) à compléter avant publication, signalés ci-dessous.
            </p>
          )}
          {f && <input type="hidden" name="id" value={f.id} />}
          <Champ id="intitule" libelle="Intitulé" erreur={e.intitule} requis>
            <input id="intitule" name="intitule" defaultValue={f?.intitule} maxLength={150} className={CHAMP} aria-invalid={!!e.intitule} />
          </Champ>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Champ id="theme" libelle="Thème" erreur={e.theme} requis>
              <Liste id="theme" valeur={f?.idTheme} options={option(listes.THEME, f?.idTheme)} />
            </Champ>
            <Champ id="origine" libelle="Origine" requis>
              <select id="origine" name="origine" value={origine} onChange={(x) => setOrigine(x.target.value as "INTERNE" | "EXTERNE")} className={CHAMP}>
                <option value="EXTERNE">Externe</option>
                <option value="INTERNE">Interne</option>
              </select>
            </Champ>
            <Champ id="modalite" libelle="Modalité" requis>
              <select id="modalite" name="modalite" defaultValue={f?.modalite ?? "PRESENTIEL"} className={CHAMP}>
                {MODALITES.map((m) => (
                  <option key={m} value={m}>
                    {LIBELLES_MODALITE[m]}
                  </option>
                ))}
              </select>
            </Champ>
            <Champ id="modaliteDetail" libelle="Modalité détaillée (liste paramétrable)">
              <Liste id="modaliteDetail" valeur={f?.idModaliteDetail} options={option(listes.MODALITE, f?.idModaliteDetail)} />
            </Champ>
            <Champ id="langue" libelle="Langue">
              <Liste id="langue" valeur={f?.idLangue} options={option(listes.LANGUE, f?.idLangue)} />
            </Champ>
            <Champ id="duree" libelle="Durée (heures)" erreur={e.duree} requis>
              <input id="duree" name="duree" inputMode="decimal" defaultValue={f?.dureeHeures?.toString().replace(".", ",") ?? ""} className={CHAMP} aria-invalid={!!e.duree} />
            </Champ>
            <Champ id="organisme" libelle="Organisme" erreur={e.organisme} requis={origine === "EXTERNE"}>
              <Liste id="organisme" valeur={f?.idOrganisme} options={option(listes.ORGANISME, f?.idOrganisme)} />
            </Champ>
            <Champ id="formateur" libelle="Formateur ou auteur" erreur={e.formateur}>
              <input id="formateur" name="formateur" defaultValue={f?.formateur ?? ""} maxLength={120} className={CHAMP} />
            </Champ>
            <Champ id="cout" libelle="Coût par participant (€)" erreur={e.cout}>
              <input id="cout" name="cout" inputMode="decimal" defaultValue={f?.coutParticipant?.toString().replace(".", ",") ?? ""} className={CHAMP} aria-invalid={!!e.cout} />
            </Champ>
          </div>
          <Champ id="description" libelle="Description et objectifs" erreur={e.description} requis>
            <textarea id="description" name="description" defaultValue={f?.description} maxLength={4000} rows={4} className={ZONE} aria-invalid={!!e.description} />
          </Champ>
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ id="publicCible" libelle="Public cible" erreur={e.publicCible} requis>
              <textarea id="publicCible" name="publicCible" defaultValue={f?.publicCible} maxLength={1000} rows={2} className={ZONE} aria-invalid={!!e.publicCible} />
            </Champ>
            <Champ id="prerequis" libelle="Prérequis">
              <textarea id="prerequis" name="prerequis" defaultValue={f?.prerequis} maxLength={1000} rows={2} className={ZONE} />
            </Champ>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <Champ id="competences" libelle="Compétences visées (Ctrl ou Cmd pour en choisir plusieurs)" erreur={e.competences}>
              <select id="competences" name="competences" multiple defaultValue={f?.competences ?? []} size={6} className={`${ZONE} h-auto`}>
                {familles.map((fam) => (
                  <optgroup key={fam} label={fam}>
                    {competences
                      .filter((c) => c.famille === fam)
                      .map((c) => (
                        <option key={c.competence} value={c.competence}>
                          {c.competence}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </Champ>
            <Champ id="niveauCible" libelle="Niveau cible (1 à 10)" erreur={e.niveauCible}>
              <input id="niveauCible" name="niveauCible" type="number" min={1} max={10} defaultValue={f?.niveauCible ?? ""} className={`${CHAMP} sm:w-32`} />
            </Champ>
          </div>
          <fieldset className="rounded-xl border border-bord p-3">
            <legend className="px-1 text-sm font-medium">Certification</legend>
            <label className="inline-flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" name="certifiante" checked={certifiante} onChange={(x) => setCertifiante(x.target.checked)} className="size-4" />
              Formation certifiante
            </label>
            {certifiante && (
              <div className="mt-2 grid gap-4 sm:grid-cols-3">
                <Champ id="certifIntitule" libelle="Intitulé de la certification" erreur={e.certifIntitule} requis>
                  <input id="certifIntitule" name="certifIntitule" defaultValue={f?.certifIntitule ?? ""} maxLength={150} className={CHAMP} />
                </Champ>
                <Champ id="certifOrganisme" libelle="Organisme certificateur" erreur={e.certifOrganisme} requis>
                  <input id="certifOrganisme" name="certifOrganisme" defaultValue={f?.certifOrganisme ?? ""} maxLength={120} className={CHAMP} />
                </Champ>
                <Champ id="certifValiditeMois" libelle="Validité (mois)" erreur={e.certifValiditeMois}>
                  <input id="certifValiditeMois" name="certifValiditeMois" type="number" min={1} max={240} defaultValue={f?.certifValiditeMois ?? ""} className={CHAMP} />
                </Champ>
              </div>
            )}
          </fieldset>
          <fieldset className="rounded-xl border border-bord p-3">
            <legend className="px-1 text-sm font-medium">Publics visés (aucune case = toute l’entreprise)</legend>
            <p className="mb-2 text-xs text-texte-2">Par défaut le catalogue est ouvert à tous, y compris stagiaires, alternants et freelances.</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {services.map((s) => (
                <label key={s.code} className="inline-flex min-h-8 items-center gap-2 text-sm">
                  <input type="checkbox" name="services" value={s.code} defaultChecked={f?.servicesCibles.includes(s.code)} className="size-4" />
                  {s.libelle}
                </label>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {TYPES_CONTRAT.map((t) => (
                <label key={t} className="inline-flex min-h-8 items-center gap-2 text-sm">
                  <input type="checkbox" name="contrats" value={t} defaultChecked={f?.contratsCibles.includes(t)} className="size-4" />
                  {t}
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
            <Save size={16} aria-hidden="true" />
            {enCours ? "Enregistrement…" : f ? "Enregistrer les modifications" : "Créer en brouillon"}
          </button>
        </>
        );
      }}
    </FormAction>
  );
}

function Liste({ id, valeur, options }: { id: string; valeur: number | null | undefined; options: ElementListe[] }) {
  return (
    <select id={id} name={id} defaultValue={valeur ?? ""} className={CHAMP}>
      <option value="">—</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.libelle}
          {o.actif ? "" : " (inactif)"}
        </option>
      ))}
    </select>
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
