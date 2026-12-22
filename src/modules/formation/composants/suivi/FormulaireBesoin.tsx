"use client";

import { useState } from "react";
import { Save, Send } from "lucide-react";
import { enregistrerBesoin } from "../../donnees/actionsBesoins";
import { MOTIFS_BESOIN, PRIORITES, type BesoinDetail } from "../../donnees/typesSuivi";
import { ErreurChamp, FormAction } from "../FormAction";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP, LIBELLE, ZONE } from "../styles";

export type OptionFormation = { id: number; intitule: string; cout: number | null; sessions: { id: number; libelle: string }[] };

/**
 * Saisie d'un besoin (F2-01, F2-02) : bénéficiaires du périmètre, formation du catalogue (session facultative) ou
 * intitulé libre, compétence, motif, priorité, période, justification, coût estimé par participant.
 */
export function FormulaireBesoin({
  personnes,
  formations,
  competences,
  besoin,
  voirCouts,
  prerempli,
}: {
  personnes: { id: number; nom: string; detail: string }[];
  formations: OptionFormation[];
  competences: string[];
  besoin?: BesoinDetail | null;
  voirCouts: boolean;
  /** Préremplissage depuis un écart de compétence (F3-44) : compétence, intitulé et justification proposés. */
  prerempli?: { competence?: string; intitule?: string; justification?: string };
}) {
  const [idFormation, setIdFormation] = useState<string>(besoin?.idFormation ? String(besoin.idFormation) : "");
  const [filtre, setFiltre] = useState("");
  const choisis = new Set(besoin?.beneficiaires.map((b) => b.id) ?? []);
  const formation = formations.find((f) => String(f.id) === idFormation);
  const visibles = personnes.filter((p) => !filtre || `${p.nom} ${p.detail}`.toLowerCase().includes(filtre.toLowerCase()));
  return (
    <FormAction action={enregistrerBesoin} className="space-y-4">
      {(enCours, e) => (
        <>
          {besoin && <input type="hidden" name="id" value={besoin.id} />}
          <fieldset aria-describedby={e.beneficiaires ? "err-benef" : undefined}>
            <legend className={LIBELLE}>
              Bénéficiaires <span aria-hidden="true">*</span>
              <ErreurChamp id="err-benef" message={e.beneficiaires} />
            </legend>
            {personnes.length > 8 && (
              <label className="mb-2 block text-sm">
                <span className="sr-only">Filtrer les salariés</span>
                <input type="search" value={filtre} onChange={(ev) => setFiltre(ev.target.value)} placeholder="Filtrer par nom ou service" className={CHAMP} />
              </label>
            )}
            <div className="grid max-h-56 gap-1 overflow-y-auto rounded-xl border border-bord p-2 sm:grid-cols-2">
              {personnes.map((p) => (
                <label key={p.id} className={`flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm hover:bg-surface-2 ${visibles.includes(p) ? "" : "hidden"}`}>
                  <input type="checkbox" name="beneficiaires" value={p.id} defaultChecked={choisis.has(p.id)} className="size-4" />
                  <span>
                    {p.nom} <span className="text-texte-2">· {p.detail}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={LIBELLE}>
                Formation du catalogue
                <ErreurChamp id="err-formation" message={e.formation} />
              </span>
              <select name="formation" value={idFormation} onChange={(ev) => setIdFormation(ev.target.value)} className={CHAMP}>
                <option value="">— Hors catalogue —</option>
                {formations.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.intitule}
                  </option>
                ))}
              </select>
            </label>
            {formation ? (
              <label className="block">
                <span className={LIBELLE}>
                  Session (facultatif)
                  <ErreurChamp id="err-session" message={e.session} />
                </span>
                <select name="session" defaultValue={besoin?.idSession ?? ""} className={CHAMP}>
                  <option value="">— À planifier par les RH —</option>
                  {formation.sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.libelle}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="block">
                <span className={LIBELLE}>
                  Intitulé libre <span aria-hidden="true">*</span>
                  <ErreurChamp id="err-intitule" message={e.intitule} />
                </span>
                <input name="intitule" maxLength={150} defaultValue={besoin && !besoin.idFormation ? besoin.intitule : (prerempli?.intitule ?? "")} className={CHAMP} aria-invalid={!!e.intitule} />
              </label>
            )}
            <label className="block">
              <span className={LIBELLE}>
                Compétence visée
                <ErreurChamp id="err-competence" message={e.competence} />
              </span>
              <select name="competence" defaultValue={besoin?.competence ?? (prerempli?.competence && competences.includes(prerempli.competence) ? prerempli.competence : "")} className={CHAMP}>
                <option value="">— Aucune —</option>
                {competences.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={LIBELLE}>
                Motif <span aria-hidden="true">*</span>
                <ErreurChamp id="err-motif" message={e.motif} />
              </span>
              <select name="motif" defaultValue={besoin?.motif ?? "MONTEE_COMPETENCE"} className={CHAMP}>
                {Object.entries(MOTIFS_BESOIN).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={LIBELLE}>Priorité</span>
              <select name="priorite" defaultValue={besoin?.priorite ?? "NORMALE"} className={CHAMP}>
                {Object.entries(PRIORITES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={LIBELLE}>Période souhaitée</span>
              <input name="periode" maxLength={60} placeholder="Ex. : 1er trimestre 2027" defaultValue={besoin?.periode ?? ""} className={CHAMP} />
            </label>
            {voirCouts && (
              <label className="block">
                <span className={LIBELLE}>
                  Coût estimé par participant (€)
                  <ErreurChamp id="err-cout" message={e.cout} />
                </span>
                <input name="cout" inputMode="decimal" placeholder={formation?.cout != null ? `Catalogue : ${formation.cout}` : "Obligatoire avant planification"} defaultValue={besoin?.coutEstime ?? ""} className={CHAMP} aria-invalid={!!e.cout} />
              </label>
            )}
          </div>
          <label className="block">
            <span className={LIBELLE}>
              Justification <span aria-hidden="true">*</span>
              <ErreurChamp id="err-justif" message={e.justification} />
            </span>
            <textarea name="justification" rows={3} maxLength={2000} defaultValue={besoin?.justification ?? prerempli?.justification ?? ""} className={ZONE} aria-invalid={!!e.justification} />
          </label>
          <p className="text-xs text-texte-2">
            <span aria-hidden="true">*</span> obligatoire pour soumettre. Les bénéficiaires d’un même besoin partagent le même manager direct ; si vous êtes ce manager, votre saisie vaut première validation.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" name="envoi" value="soumettre" disabled={enCours} className={BOUTON_PRINCIPAL}>
              <Send size={16} aria-hidden="true" />
              Soumettre
            </button>
            <button type="submit" name="envoi" value="brouillon" disabled={enCours} className={BOUTON}>
              <Save size={16} aria-hidden="true" />
              Enregistrer en brouillon
            </button>
          </div>
        </>
      )}
    </FormAction>
  );
}
