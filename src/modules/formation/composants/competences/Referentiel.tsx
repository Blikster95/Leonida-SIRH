"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, GitMerge, Plus, Save } from "lucide-react";
import { basculerCompetence, enregistrerCompetence, enregistrerFamille, fusionnerCompetences } from "../../donnees/actionsCompetences";
import type { CompetenceRef, FamilleRef } from "../../donnees/typesSuivi";
import { ErreurChamp, FormAction } from "../FormAction";
import { Pastille } from "../Badges";
import { BOUTON, BOUTON_PRINCIPAL, CARTE, CHAMP, LIBELLE } from "../styles";

/** Administration du référentiel (F3-01 à F3-08) : familles, compétences, archivage, fusion avec contrôle d'impact. */
export function Referentiel({ competences, familles }: { competences: CompetenceRef[]; familles: FamilleRef[] }) {
  const [filtre, setFiltre] = useState("");
  const [edition, setEdition] = useState<string | null>(null);
  const [source, setSource] = useState("");
  const actives = competences.filter((c) => c.actif);
  const famillesActives = familles.filter((f) => f.actif);
  const visibles = competences.filter((c) => !filtre || `${c.competence} ${c.famille}`.toLowerCase().includes(filtre.toLowerCase()));
  const impact = competences.find((c) => c.competence === source);
  return (
    <div className="space-y-6">
      <section className={CARTE} aria-labelledby="titre-familles">
        <h2 id="titre-familles" className="mb-3 font-medium">
          Familles ({famillesActives.length} actives)
        </h2>
        <ul className="mb-3 flex flex-wrap gap-2">
          {familles.map((f) => (
            <li key={f.libelle} className="inline-flex items-center gap-1">
              <FormAction action={enregistrerFamille} className="inline-flex items-center gap-1">
                {(enCours) => (
                  <>
                    <input type="hidden" name="ancien" value={f.libelle} />
                    <span className={`rounded-lg border border-bord px-2 py-1 text-sm ${f.actif ? "" : "text-texte-2 line-through"}`}>
                      {f.libelle} <span className="text-texte-2">({f.competences})</span>
                    </span>
                    <button type="submit" name="envoi" value="archiver" disabled={enCours} className="rounded-lg p-1.5 hover:bg-surface-2" aria-label={f.actif ? `Archiver la famille ${f.libelle}` : `Réactiver la famille ${f.libelle}`}>
                      {f.actif ? <Archive size={14} aria-hidden="true" /> : <ArchiveRestore size={14} aria-hidden="true" />}
                    </button>
                  </>
                )}
              </FormAction>
            </li>
          ))}
        </ul>
        <FormAction action={enregistrerFamille} className="flex flex-wrap items-end gap-2">
          {(enCours, e) => (
            <>
              <label className="block">
                <span className={LIBELLE}>
                  Nouvelle famille
                  <ErreurChamp id="err-famille" message={e.libelle} />
                </span>
                <input name="libelle" maxLength={80} className={CHAMP} />
              </label>
              <button type="submit" disabled={enCours} className={BOUTON}>
                <Plus size={16} aria-hidden="true" />
                Ajouter
              </button>
            </>
          )}
        </FormAction>
      </section>

      <section className={CARTE} aria-labelledby="titre-ajout-comp">
        <h2 id="titre-ajout-comp" className="mb-3 font-medium">
          Ajouter une compétence
        </h2>
        <FormulaireCompetence familles={famillesActives} />
      </section>

      <section className={CARTE} aria-labelledby="titre-fusion">
        <h2 id="titre-fusion" className="mb-1 flex items-center gap-2 font-medium">
          <GitMerge size={16} aria-hidden="true" />
          Fusionner deux compétences
        </h2>
        <p className="mb-3 text-sm text-texte-2">La meilleure note validée de chaque salarié est conservée sur la compétence cible ; formations, besoins et propositions sont rattachés à la cible.</p>
        <FormAction action={fusionnerCompetences} className="grid gap-3 sm:grid-cols-3" confirmer="Confirmer la fusion ? La compétence source sera archivée.">
          {(enCours, e) => (
            <>
              <label className="block">
                <span className={LIBELLE}>Compétence source (archivée)</span>
                <select name="source" value={source} onChange={(ev) => setSource(ev.target.value)} className={CHAMP}>
                  <option value="">—</option>
                  {actives.map((c) => (
                    <option key={c.competence}>{c.competence}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={LIBELLE}>
                  Compétence cible
                  <ErreurChamp id="err-cible" message={e.cible} />
                </span>
                <select name="cible" className={CHAMP}>
                  <option value="">—</option>
                  {actives.filter((c) => c.competence !== source).map((c) => (
                    <option key={c.competence}>{c.competence}</option>
                  ))}
                </select>
              </label>
              <div className="self-end">
                <button type="submit" disabled={enCours || !source} className={BOUTON_PRINCIPAL}>
                  Fusionner
                </button>
              </div>
              {impact && (
                <p role="status" className="text-sm text-alerte sm:col-span-3">
                  Impact : {impact.notes} note(s) validée(s) dont {impact.experts} expert(s) seront reportées sur la cible.
                </p>
              )}
            </>
          )}
        </FormAction>
      </section>

      <section aria-labelledby="titre-liste-comp" className="space-y-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="titre-liste-comp" className="font-titre text-lg font-semibold">
            Compétences ({actives.length} actives / {competences.length})
          </h2>
          <label>
            <span className="sr-only">Filtrer les compétences</span>
            <input type="search" value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder="Filtrer" className={CHAMP} />
          </label>
        </div>
        <div className="relative overflow-x-auto rounded-2xl border border-bord">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Référentiel des compétences</caption>
            <thead className="bg-surface text-texte-2">
              <tr>
                {["Compétence", "Famille", "Notes", "Experts", "Moyenne", "Statut", "Actions"].map((t) => (
                  <th key={t} scope="col" className="px-3 py-2 font-medium">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibles.map((c) => (
                <tr key={c.competence} className="border-t border-bord align-top">
                  <th scope="row" className="px-3 py-2 font-normal">
                    {edition === c.competence ? (
                      <FormulaireCompetence familles={famillesActives} competence={c} fini={() => setEdition(null)} />
                    ) : (
                      <>
                        {c.competence}
                        {c.definition && <span className="block text-xs text-texte-2">{c.definition}</span>}
                      </>
                    )}
                  </th>
                  <td className="px-3 py-2">{c.famille}</td>
                  <td className="px-3 py-2 tabular-nums">{c.notes}</td>
                  <td className="px-3 py-2 tabular-nums">{c.experts}</td>
                  <td className="px-3 py-2 tabular-nums">{c.moyenne?.toLocaleString("fr-FR") ?? "—"}</td>
                  <td className="px-3 py-2">
                    {c.fusionneeDans ? (
                      <Pastille icone={GitMerge} libelle={`Fusionnée dans ${c.fusionneeDans}`} />
                    ) : c.actif ? (
                      <Pastille icone={Save} ton="ok" libelle="Active" />
                    ) : (
                      <Pastille icone={Archive} libelle="Archivée" />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {!c.fusionneeDans && (
                      <div className="flex flex-wrap gap-1">
                        {c.actif && (
                          <button type="button" onClick={() => setEdition(edition === c.competence ? null : c.competence)} className={`${BOUTON} min-h-8`}>
                            Modifier
                          </button>
                        )}
                        <FormAction action={basculerCompetence} confirmer={c.actif ? `Archiver « ${c.competence} » ? Ses notes restent dans l’historique.` : undefined}>
                          {(enCours) => (
                            <>
                              <input type="hidden" name="competence" value={c.competence} />
                              <button type="submit" disabled={enCours} className={`${BOUTON} min-h-8`}>
                                {c.actif ? "Archiver" : "Réactiver"}
                              </button>
                            </>
                          )}
                        </FormAction>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function FormulaireCompetence({ familles, competence, fini }: { familles: FamilleRef[]; competence?: CompetenceRef; fini?: () => void }) {
  return (
    <FormAction action={enregistrerCompetence} className="grid gap-2 sm:grid-cols-3">
      {(enCours, e) => (
        <>
          {competence && <input type="hidden" name="ancien" value={competence.competence} />}
          <label className="block">
            <span className={LIBELLE}>
              Libellé
              <ErreurChamp id={`err-lib-${competence?.competence ?? "n"}`} message={e.competence} />
            </span>
            <input name="competence" maxLength={80} defaultValue={competence?.competence} className={CHAMP} />
          </label>
          <label className="block">
            <span className={LIBELLE}>
              Famille
              <ErreurChamp id={`err-fam-${competence?.competence ?? "n"}`} message={e.famille} />
            </span>
            <select name="famille" defaultValue={competence?.famille ?? ""} className={CHAMP}>
              <option value="">—</option>
              {familles.map((f) => (
                <option key={f.libelle}>{f.libelle}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={LIBELLE}>Définition</span>
            <input name="definition" maxLength={1000} defaultValue={competence?.definition} className={CHAMP} />
          </label>
          <div className="flex gap-2 sm:col-span-3">
            <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
              Enregistrer
            </button>
            {fini && (
              <button type="button" onClick={fini} className={BOUTON}>
                Fermer
              </button>
            )}
          </div>
        </>
      )}
    </FormAction>
  );
}
