"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, GitMerge, Pencil, Plus, Save, Target, Trash2 } from "lucide-react";
import {
  basculerCompetence,
  enregistrerCompetence,
  enregistrerFamille,
  enregistrerNiveauAttendu,
  enregistrerPaliers,
  fusionnerCompetences,
  fusionnerFamilles,
  supprimerCompetence,
} from "../../donnees/actionsCompetences";
import { paliersDe, type Seuils } from "../../donnees/types";
import type { CompetenceRef, FamilleRef, NiveauAttendu } from "../../donnees/typesSuivi";
import { ErreurChamp, FormAction } from "../FormAction";
import { Pastille } from "../Badges";
import { BOUTON, BOUTON_DANGER, BOUTON_PRINCIPAL, CARTE, CHAMP, LIBELLE } from "../styles";

/**
 * Administration du référentiel (F3-01 à F3-08, F3-42) : échelle des paliers, familles (ajout, renommage, fusion,
 * archivage), compétences (ajout, modification, fusion avec contrôle d'impact, archivage, suppression si jamais
 * utilisée) et niveaux attendus par service (indicatifs).
 */
export function Referentiel({
  competences,
  familles,
  attendus,
  services,
  seuils,
  modifierEchelle,
}: {
  competences: CompetenceRef[];
  familles: FamilleRef[];
  attendus: NiveauAttendu[];
  services: { code: string; libelle: string }[];
  seuils: Seuils;
  /** Responsable et gestionnaires de formation uniquement. */
  modifierEchelle: boolean;
}) {
  const [filtre, setFiltre] = useState("");
  const [edition, setEdition] = useState<string | null>(null);
  const [familleEditee, setFamilleEditee] = useState<string | null>(null);
  const [source, setSource] = useState("");
  const actives = competences.filter((c) => c.actif);
  const famillesActives = familles.filter((f) => f.actif);
  const visibles = competences.filter((c) => !filtre || `${c.competence} ${c.famille}`.toLowerCase().includes(filtre.toLowerCase()));
  const impact = competences.find((c) => c.competence === source);
  return (
    <div className="space-y-6">
      <section className={CARTE} aria-labelledby="titre-echelle" data-tour="formation-referentiel-echelle">
        <h2 id="titre-echelle" className="mb-1 font-medium">
          Échelle et paliers
        </h2>
        <p className="mb-3 text-sm text-texte-2">
          En vigueur : {paliersDe(seuils).map((p) => `${p.libelle} ${p.min}-${p.max}`).join(" · ")}. Le palier Expert ouvre la proposition de modules e-learning. Toute modification est tracée.
        </p>
        {modifierEchelle ? (
          <FormAction action={enregistrerPaliers} className="flex flex-wrap items-end gap-3" confirmer="Modifier l’échelle ? Les paliers affichés et les droits d’expert seront recalculés.">
            {(enCours, e) => (
              <>
                {(
                  [
                    ["confirme", "Confirmé à partir de", seuils.confirme],
                    ["senior", "Senior à partir de", seuils.senior],
                    ["expert", "Expert à partir de", seuils.expert],
                  ] as const
                ).map(([nom, libelle, v]) => (
                  <label key={nom} className="block">
                    <span className={LIBELLE}>{libelle}</span>
                    <input name={nom} type="number" min={2} max={10} defaultValue={v} className={`${CHAMP} w-28 tabular-nums`} aria-describedby={e.paliers ? "err-paliers" : undefined} />
                  </label>
                ))}
                <button type="submit" disabled={enCours} className={BOUTON}>
                  <Save size={16} aria-hidden="true" />
                  Enregistrer l’échelle
                </button>
                <ErreurChamp id="err-paliers" message={e.paliers} />
              </>
            )}
          </FormAction>
        ) : (
          <p className="text-sm text-texte-2">Modification réservée au responsable et aux gestionnaires de formation.</p>
        )}
      </section>

      <section className={CARTE} aria-labelledby="titre-familles" data-tour="formation-referentiel-familles">
        <h2 id="titre-familles" className="mb-3 font-medium">
          Familles ({famillesActives.length} actives)
        </h2>
        <ul className="mb-3 flex flex-wrap gap-2">
          {familles.map((f) => (
            <li key={f.libelle} className="inline-flex items-center gap-1">
              {familleEditee === f.libelle ? (
                <FormAction action={enregistrerFamille} className="inline-flex flex-wrap items-center gap-1">
                  {(enCours, e) => (
                    <>
                      <input type="hidden" name="ancien" value={f.libelle} />
                      <input type="hidden" name="ordre" value={f.ordre} />
                      <label>
                        <span className="sr-only">Nouveau libellé de la famille {f.libelle}</span>
                        <input name="libelle" defaultValue={f.libelle} maxLength={80} className={`${CHAMP} min-h-9 w-56`} aria-invalid={!!e.libelle} />
                      </label>
                      <button type="submit" disabled={enCours} className={`${BOUTON} min-h-9`}>
                        Renommer
                      </button>
                      <button type="button" onClick={() => setFamilleEditee(null)} className={`${BOUTON} min-h-9`}>
                        Annuler
                      </button>
                      <ErreurChamp id={`err-ren-${f.libelle}`} message={e.libelle} />
                    </>
                  )}
                </FormAction>
              ) : (
                <FormAction action={enregistrerFamille} className="inline-flex items-center gap-1">
                  {(enCours) => (
                    <>
                      <input type="hidden" name="ancien" value={f.libelle} />
                      <span className={`rounded-lg border border-bord px-2 py-1 text-sm ${f.actif ? "" : "text-texte-2 line-through"}`}>
                        {f.libelle} <span className="text-texte-2">({f.competences})</span>
                        {!f.actif && <span className="sr-only"> (archivée)</span>}
                      </span>
                      {f.actif && (
                        <button type="button" onClick={() => setFamilleEditee(f.libelle)} className="rounded-lg p-1.5 hover:bg-surface-2" aria-label={`Renommer la famille ${f.libelle}`}>
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                      )}
                      <button type="submit" name="envoi" value="archiver" disabled={enCours} className="rounded-lg p-1.5 hover:bg-surface-2" aria-label={f.actif ? `Archiver la famille ${f.libelle}` : `Réactiver la famille ${f.libelle}`}>
                        {f.actif ? <Archive size={14} aria-hidden="true" /> : <ArchiveRestore size={14} aria-hidden="true" />}
                      </button>
                    </>
                  )}
                </FormAction>
              )}
            </li>
          ))}
        </ul>
        <div className="grid gap-4 lg:grid-cols-2">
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
          <FormAction action={fusionnerFamilles} className="flex flex-wrap items-end gap-2" confirmer="Fusionner ces familles ? Les compétences de la source rejoignent la cible ; la source est archivée.">
            {(enCours, e) => (
              <>
                <label className="block">
                  <span className={LIBELLE}>Fusionner la famille</span>
                  <select name="source" className={CHAMP}>
                    <option value="">—</option>
                    {famillesActives.map((f) => (
                      <option key={f.libelle}>{f.libelle}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className={LIBELLE}>
                    dans
                    <ErreurChamp id="err-fusion-famille" message={e.cibleFamille} />
                  </span>
                  <select name="cible" className={CHAMP}>
                    <option value="">—</option>
                    {famillesActives.map((f) => (
                      <option key={f.libelle}>{f.libelle}</option>
                    ))}
                  </select>
                </label>
                <button type="submit" disabled={enCours} className={BOUTON}>
                  <GitMerge size={16} aria-hidden="true" />
                  Fusionner
                </button>
              </>
            )}
          </FormAction>
        </div>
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
        <p className="mb-3 text-sm text-texte-2">La meilleure note validée de chaque salarié est conservée sur la compétence cible ; formations, besoins, propositions et niveaux attendus sont rattachés à la cible.</p>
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
                  {actives
                    .filter((c) => c.competence !== source)
                    .map((c) => (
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

      <NiveauxAttendus attendus={attendus} services={services} competences={actives} />

      <section aria-labelledby="titre-liste-comp" data-tour="formation-referentiel-liste" className="space-y-2">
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
                        {c.notes === 0 && (
                          <FormAction action={supprimerCompetence} confirmer={`Supprimer définitivement « ${c.competence} » ? Possible seulement si elle n’a jamais été utilisée.`}>
                            {(enCours) => (
                              <>
                                <input type="hidden" name="competence" value={c.competence} />
                                <button type="submit" disabled={enCours} className={`${BOUTON_DANGER} min-h-8`} aria-label={`Supprimer la compétence ${c.competence}`}>
                                  <Trash2 size={14} aria-hidden="true" />
                                  Supprimer
                                </button>
                              </>
                            )}
                          </FormAction>
                        )}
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

/** Niveaux attendus par service (F3-42) : indicatifs, ils servent à calculer les écarts, sans obligation pour les salariés. */
function NiveauxAttendus({ attendus, services, competences }: { attendus: NiveauAttendu[]; services: { code: string; libelle: string }[]; competences: CompetenceRef[] }) {
  return (
    <section className={CARTE} aria-labelledby="titre-attendus" data-tour="formation-referentiel-attendus">
      <h2 id="titre-attendus" className="mb-1 flex items-center gap-2 font-medium">
        <Target size={16} aria-hidden="true" />
        Niveaux attendus par service ({attendus.length})
      </h2>
      <p className="mb-3 text-sm text-texte-2">Repère indicatif : l’écart (note − attendu) alimente le tableau, la cartographie, le radar et les analyses. Aucune obligation ni blocage pour les salariés.</p>
      <FormAction action={enregistrerNiveauAttendu} className="grid gap-3 sm:grid-cols-4">
        {(enCours, e) => (
          <>
            <label className="block">
              <span className={LIBELLE}>
                Service
                <ErreurChamp id="err-att-service" message={e.serviceAttendu} />
              </span>
              <select name="service" className={CHAMP}>
                <option value="">—</option>
                {services.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.libelle}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={LIBELLE}>
                Compétence
                <ErreurChamp id="err-att-comp" message={e.competenceAttendue} />
              </span>
              <select name="competence" className={CHAMP}>
                <option value="">—</option>
                {competences.map((c) => (
                  <option key={c.competence}>{c.competence}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={LIBELLE}>
                Niveau attendu (1 à 10)
                <ErreurChamp id="err-att-niveau" message={e.niveauAttendu} />
              </span>
              <input name="niveau" type="number" min={1} max={10} className={`${CHAMP} tabular-nums`} />
            </label>
            <div className="self-end">
              <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
                <Save size={16} aria-hidden="true" />
                Enregistrer
              </button>
            </div>
          </>
        )}
      </FormAction>
      {attendus.length > 0 && (
        <div className="relative mt-3 max-h-80 overflow-auto rounded-xl border border-bord">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Niveaux attendus définis</caption>
            <thead className="sticky top-0 bg-surface text-texte-2">
              <tr>
                {["Service", "Compétence", "Famille", "Attendu", "Action"].map((t) => (
                  <th key={t} scope="col" className="px-3 py-2 font-medium">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {attendus.map((x) => (
                <tr key={`${x.codeService}-${x.competence}`} className="border-t border-bord">
                  <td className="px-3 py-1.5">{x.service}</td>
                  <th scope="row" className="px-3 py-1.5 font-normal">
                    {x.competence}
                  </th>
                  <td className="px-3 py-1.5 text-texte-2">{x.famille}</td>
                  <td className="px-3 py-1.5 tabular-nums">{x.niveau}/10</td>
                  <td className="px-3 py-1.5">
                    <FormAction action={enregistrerNiveauAttendu} confirmer={`Supprimer le niveau attendu ${x.service} · ${x.competence} ?`}>
                      {(enCours) => (
                        <>
                          <input type="hidden" name="service" value={x.codeService} />
                          <input type="hidden" name="competence" value={x.competence} />
                          <button type="submit" name="envoi" value="supprimer" disabled={enCours} className={`${BOUTON} min-h-8`} aria-label={`Supprimer le niveau attendu ${x.service}, ${x.competence}`}>
                            <Trash2 size={14} aria-hidden="true" />
                            Supprimer
                          </button>
                        </>
                      )}
                    </FormAction>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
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
