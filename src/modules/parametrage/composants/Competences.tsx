"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { ListChecks, Pencil, Plus, Power, PowerOff, X } from "lucide-react";
import { basculerCompetence, enregistrerCompetence } from "../donnees/actionsEntretiens";
import type { EtatAction } from "../donnees/types";
import { BORNES_ENTRETIENS, type Competence } from "../donnees/typesEntretiens";
import { CarteVerre } from "./CarteVerre";
import { Pagination } from "./Pagination";
import { surSoumission } from "./soumission";
import { BOUTON_ICONE, BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CHAMP, Retour, TitreBloc } from "./commun";

const PAR_PAGE = 8;
const BADGE = "rounded-full border border-bord bg-surface-2 px-2 py-0.5";

/** Référentiel de compétences : liste paginée (actives d'abord), modification en ligne et formulaire d'ajout à côté. */
export function Competences({ competences }: { competences: Competence[] }) {
  const id = useId();
  const [page, setPage] = useState(1);
  const [edition, setEdition] = useState<number | null>(null);
  const [retour, setRetour] = useState<EtatAction>(null);
  const [enBascule, demarrer] = useTransition();
  const pages = Math.max(1, Math.ceil(competences.length / PAR_PAGE));
  const p = Math.min(page, pages);
  const familles = [...new Set(competences.map((c) => c.famille))].sort((a, b) => a.localeCompare(b, "fr"));
  const actives = competences.filter((c) => c.actif).length;

  return (
    <section aria-labelledby={`${id}-titre`}>
      <TitreBloc
        id={`${id}-titre`}
        icone={<ListChecks size={20} aria-hidden="true" />}
        titre="Référentiel de compétences"
        sousTitre={`Compétences évaluées pendant les entretiens : ${actives} active${actives > 1 ? "s" : ""} sur ${competences.length}.`}
      />
      <datalist id={`${id}-familles`}>
        {familles.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
      <div data-tour="param-entretiens-competences" className="scroll-mt-20 grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          {retour && (
            <div className="mb-2">
              <Retour etat={retour} />
            </div>
          )}
          <CarteVerre className="overflow-hidden">
            <ul className="divide-y divide-bord">
              {competences.slice((p - 1) * PAR_PAGE, p * PAR_PAGE).map((c) =>
                edition === c.id ? (
                  <li key={c.id} className="bg-surface-2 px-4 py-4">
                    <Formulaire
                      competence={c}
                      idFamilles={`${id}-familles`}
                      annuler={() => setEdition(null)}
                      termine={(r) => {
                        setRetour(r);
                        setEdition(null);
                      }}
                    />
                  </li>
                ) : (
                  <li key={c.id} className={`flex items-center gap-3 px-4 py-3 ${c.actif ? "" : "opacity-60"}`}>
                    <div className="min-w-0 grow">
                      <p className="text-sm font-medium break-words">{c.libelle}</p>
                      <p className="mt-1 flex flex-wrap gap-1.5 text-xs text-texte-2">
                        <span className={BADGE}>{c.famille}</span>
                        <span className={`${BADGE} font-mono`}>{c.code}</span>
                        {!c.actif && <span className="rounded-full border border-bord px-2 py-0.5">Inactive</span>}
                        <span>
                          {c.utilisations} évaluation{c.utilisations > 1 ? "s" : ""}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRetour(null);
                        setEdition(c.id);
                      }}
                      aria-label={`Modifier ${c.libelle}`}
                      title="Modifier"
                      className={BOUTON_ICONE}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={enBascule}
                      onClick={() => demarrer(async () => setRetour(await basculerCompetence(c.id, !c.actif)))}
                      aria-label={`${c.actif ? "Désactiver" : "Réactiver"} ${c.libelle}`}
                      title={c.actif ? "Désactiver (les entretiens existants la conservent)" : "Réactiver"}
                      className={`${BOUTON_ICONE} ${c.actif ? "hover:text-erreur" : "text-[#2ee6a6]"}`}
                    >
                      {c.actif ? <PowerOff size={16} aria-hidden="true" /> : <Power size={16} aria-hidden="true" />}
                    </button>
                  </li>
                ),
              )}
              {competences.length === 0 && <li className="px-4 py-6 text-sm text-texte-2">Aucune compétence paramétrée.</li>}
            </ul>
          </CarteVerre>
          <Pagination
            page={p}
            pages={pages}
            total={competences.length}
            unite={["compétence", "compétences"]}
            aller={(n) => {
              setPage(n);
              setEdition(null);
            }}
          />
        </div>
        <CarteVerre className="h-fit p-5">
          <Formulaire competence={null} idFamilles={`${id}-familles`} />
        </CarteVerre>
      </div>
    </section>
  );
}

function Formulaire({
  competence,
  idFamilles,
  annuler,
  termine,
}: {
  /** null : ajout ; sinon modification en ligne. */
  competence: Competence | null;
  idFamilles: string;
  annuler?: () => void;
  termine?: (r: EtatAction) => void;
}) {
  const id = useId();
  const b = BORNES_ENTRETIENS;
  const [libelle, setLibelle] = useState(competence?.libelle ?? "");
  const [famille, setFamille] = useState(competence?.famille ?? "");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(async (precedent, f) => {
    const r = await enregistrerCompetence(precedent, f);
    if (r?.ok) {
      if (competence) termine?.(r);
      else setLibelle(""); // La famille est gardée pour enchaîner les ajouts.
    }
    return r;
  }, null);

  return (
    <form onSubmit={surSoumission(envoyer)} className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="flex items-center gap-2 font-titre text-base font-semibold">
          {competence ? <Pencil size={16} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
          {competence ? `Modifier « ${competence.libelle} »` : "Ajouter une compétence"}
        </h3>
        {competence && (
          <button type="button" onClick={annuler} aria-label="Annuler la modification" title="Annuler" className={BOUTON_ICONE}>
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {competence && <input type="hidden" name="id" value={competence.id} />}
      <div className={competence ? "grid gap-4 sm:grid-cols-2" : "space-y-4"}>
        <div>
          <label htmlFor={`${id}-libelle`} className="mb-1.5 block text-sm font-medium">Libellé</label>
          <input
            id={`${id}-libelle`}
            name="libelle"
            required
            minLength={b.competence.min}
            maxLength={b.competence.max}
            value={libelle}
            onChange={(e) => setLibelle(e.target.value)}
            className={CHAMP}
          />
        </div>
        <div>
          <label htmlFor={`${id}-famille`} className="mb-1.5 block text-sm font-medium">Famille</label>
          <input
            id={`${id}-famille`}
            name="famille"
            required
            list={idFamilles}
            minLength={b.famille.min}
            maxLength={b.famille.max}
            placeholder="Ex. Savoir-être"
            value={famille}
            onChange={(e) => setFamille(e.target.value)}
            className={CHAMP}
          />
        </div>
      </div>
      <Retour etat={etat} />
      <div className="flex flex-wrap justify-end gap-2">
        {competence && (
          <button type="button" onClick={annuler} className={BOUTON_SECONDAIRE}>Annuler</button>
        )}
        <button type="submit" disabled={enCours || libelle.trim().length < 2 || famille.trim().length < 2} className={BOUTON_PRINCIPAL}>
          {enCours ? "Enregistrement…" : competence ? "Enregistrer" : "Ajouter"}
        </button>
      </div>
    </form>
  );
}
