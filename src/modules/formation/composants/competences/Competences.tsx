import { Suspense } from "react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ArrowLeft, BookOpenCheck, Info, Lightbulb, UserPlus, X } from "lucide-react";
import { exporterCarte } from "../../donnees/actionsCompetences";
import {
  carteChaleur,
  couverture,
  lireDemandesNotes,
  lireHistoriquesNotes,
  lireNiveauxAttendus,
  lireNotes,
  lireReferentiel,
  lireSalariesPerimetre,
  lireServicesPresents,
  MESURES_CARTE,
  perimetreNotes,
  profilAttendu,
  profilCompetences,
  profilFamilles,
  type MesureCarte,
} from "../../donnees/competences";
import type { AccesFormation } from "../../donnees/droits";
import { lireJournalReferentiel, tracerConsultation } from "../../donnees/historique";
import type { ParamsFormation } from "../../donnees/liens";
import { lireParametresFormation } from "../../donnees/parametres";
import { lireCompetencesActives } from "../../donnees/suivi";
import { echelle, type Seuils } from "../../donnees/types";
import { LIBELLES_SOURCE_OFFICIELLE, SOURCES_NOTE, type LigneNote } from "../../donnees/typesSuivi";
import { BadgeCouverture, BadgeEcart, BadgePalier, BadgeStatutNote } from "../BadgesSuivi";
import { Historique } from "../Historique";
import { BoutonFichier } from "../Telechargement";
import { CARTE, CHAMP, BOUTON, LIBELLE } from "../styles";
import { CarteChaleur, Radar } from "../suivi/Graphiques";
import { SousNav } from "../suivi/SousNav";
import { AutoEvaluation, CompleterNote, DecisionNote, SolliciterExperts } from "./ActionsNotes";
import { CourbeNote } from "./CourbeNote";
import { Referentiel } from "./Referentiel";
import { TableauNotes } from "./TableauNotes";

/*
 * Onglet « Compétences » (Lot 3) : mes compétences (et auto-évaluation, À VALIDER), tableau salariés × compétences,
 * fiche d'un salarié, cartographie, radar comparatif, analyses (forces, vigilance, dépendances, écarts aux niveaux
 * attendus), validations des notes et référentiel. Seules les notes validées alimentent les analyses ; un agrégat sur
 * moins de `seuil_effectif_min` personnes est masqué.
 */

/** Écart signé au format français (« +0,5 », « −1 »), tiret si aucun niveau attendu. */
const signe = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${v.toLocaleString("fr-FR")}`);

type Vue = "mes" | "tableau" | "fiche" | "carte" | "radar" | "analyses" | "validations" | "referentiel";
const lien = (p: Record<string, string | number | undefined>) =>
  `/formation?${new URLSearchParams(Object.entries({ onglet: "competences", ...p }).filter(([, v]) => v !== undefined && v !== "") as [string, string][])}`;

export async function Competences({ acces, params }: { acces: AccesFormation; params: ParamsFormation }) {
  const perimetre = perimetreNotes(acces);
  const pilotage = perimetre !== "moi";
  const [demandes, p] = await Promise.all([lireDemandesNotes(acces), lireParametresFormation()]);
  const vues: { cle: Vue; libelle: string; ok: boolean; compteur?: number; cache?: boolean }[] = [
    { cle: "mes", libelle: "Mes compétences", ok: true },
    { cle: "tableau", libelle: "Tableau", ok: pilotage },
    { cle: "fiche", libelle: "Fiche salarié", ok: pilotage, cache: true },
    { cle: "carte", libelle: "Cartographie", ok: pilotage },
    { cle: "radar", libelle: "Radar comparatif", ok: true },
    { cle: "analyses", libelle: "Analyses", ok: pilotage },
    { cle: "validations", libelle: "Validations", ok: pilotage, compteur: demandes.aValider.length },
    { cle: "referentiel", libelle: "Référentiel", ok: acces.parametrage },
  ];
  const vue = vues.find((v) => v.cle === params.vue && v.ok)?.cle ?? (pilotage ? "tableau" : "mes");

  return (
    <div>
      <SousNav
        libelle="Rubriques des compétences"
        tour="formation-competences"
        liens={vues.filter((v) => v.ok && (!v.cache || v.cle === vue)).map((v) => ({ cle: v.cle, href: lien({ vue: v.cle }), libelle: v.libelle, actif: v.cle === vue, compteur: v.compteur }))}
      />
      {pilotage && ["tableau", "carte", "analyses", "fiche"].includes(vue) && (
        <p className="mb-3 flex items-start gap-2 text-sm text-texte-2">
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          {perimetre === "tous" ? "Toute l’entreprise (RH)." : "Vos collaborateurs directs."} Échelle 1-10 : {echelle(p.seuils)}. Seules les notes validées sont analysées ; les niveaux attendus sont indicatifs.
        </p>
      )}
      <Suspense key={vue} fallback={<ChargementContenu />}>
        <ContenuVue vue={vue} acces={acces} params={params} demandes={demandes} p={p} />
      </Suspense>
    </div>
  );
}

/** Lectures et contenu de la rubrique affichée. */
async function ContenuVue({ vue, acces, params, demandes, p }: { vue: Vue; acces: AccesFormation; params: ParamsFormation; demandes: Awaited<ReturnType<typeof lireDemandesNotes>>; p: Awaited<ReturnType<typeof lireParametresFormation>> }) {
  const perimetre = perimetreNotes(acces);
  if (vue === "referentiel") {
    const [{ competences, familles }, attendus, services, journal] = await Promise.all([lireReferentiel(), lireNiveauxAttendus(), lireServicesPresents(), lireJournalReferentiel()]);
    return (
      <div className="space-y-4">
        <Referentiel competences={competences} familles={familles} attendus={attendus} services={services} seuils={p.seuils} modifierEchelle={acces.gestion} />
        <Historique evenements={journal} titre="Journal du référentiel (familles, compétences, échelle, niveaux attendus)" />
      </div>
    );
  } else if (vue === "validations") return <Validations demandes={demandes} />;
  else if (vue === "mes") return <MesCompetences acces={acces} seuils={p.seuils} seuil={p.seuilEffectifMin} autoEvaluation={p.autoEvaluation} />;
  else {
    const lignes = await lireNotes(acces, perimetre);
    if (vue === "tableau") {
      const [personnes, competences] = await Promise.all([
        lireSalariesPerimetre(acces, perimetre),
        lireCompetencesActives(),
        tracerConsultation({ auteur: acces.utilisateur.id, idSalaries: lignes.map((l) => l.idCollaborateur), action: "CONSULTATION_NOTES", detail: "Tableau des notes de compétences" }),
      ]);
      return (
        <TableauNotes
          lignes={lignes}
          editable
          rh={perimetre === "tous"}
          personnes={personnes}
          competences={competences}
          seuils={p.seuils}
          moi={acces.utilisateur.id}
          exporter
          initial={{ service: params.service, famille: params.famille, competence: params.competence, collaborateur: params.collaborateur }}
        />
      );
    } else if (vue === "fiche") return <FicheSalarie acces={acces} lignes={lignes} id={Number(params.collaborateur)} seuils={p.seuils} />;
    else if (vue === "carte") return <Cartographie lignes={lignes} seuil={p.seuilEffectifMin} palierExpert={p.palierExpert} params={params} />;
    else if (vue === "radar") return <Comparaison acces={acces} lignes={lignes} params={params} seuil={p.seuilEffectifMin} />;
    else return <Analyses lignes={lignes} palierExpert={p.palierExpert} seuilDependance={p.seuilDependance} seuilVigilance={p.seuilVigilance} seuilEffectif={p.seuilEffectifMin} />;
  }
}

async function MesCompetences({ acces, seuils, seuil, autoEvaluation }: { acces: AccesFormation; seuils: Seuils; seuil: number; autoEvaluation: boolean }) {
  const [mes, toutes, competences] = await Promise.all([lireNotes(acces, "moi"), lireNotes(acces, "tous"), autoEvaluation ? lireCompetencesActives() : []]);
  // Moyenne du service, calculée côté serveur et masquée sous l'effectif minimal (aucune note individuelle transmise).
  const service = toutes.filter((l) => l.codeService === acces.codeService);
  const effectif = new Set(service.filter((l) => l.note !== null).map((l) => l.idCollaborateur)).size;
  const parFamille = new Map<string, LigneNote[]>();
  for (const l of mes) parFamille.set(l.famille, [...(parFamille.get(l.famille) ?? []), l]);
  const moi = profilFamilles(mes);
  const axes = [...moi.keys()].sort((a, b) => a.localeCompare(b, "fr"));
  return (
    <div className="space-y-6">
      {mes.length === 0 ? (
        <p data-tour="formation-competences-notes" className={`${CARTE} text-sm text-texte-2`}>Aucune compétence notée pour le moment. Vos notes sont attribuées par votre manager et validées par les RH.</p>
      ) : (
        <ul data-tour="formation-competences-notes" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[...parFamille.entries()].map(([famille, ls]) => (
            <li key={famille} className={CARTE}>
              <h2 className="mb-2 font-medium">{famille}</h2>
              <ul className="space-y-2">
                {ls.map((l) => (
                  <li key={l.competence} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>
                      {l.competence}
                      {l.autoEvaluation !== null && <span className="block text-xs text-texte-2">Mon auto-évaluation : {l.autoEvaluation}/10 (non officielle)</span>}
                      {l.attendu !== null && <span className="block text-xs text-texte-2">Niveau attendu dans mon service : {l.attendu}/10 (indicatif)</span>}
                    </span>
                    <span className="flex items-center gap-2">
                      {l.note !== null ? <BadgePalier n={l.note} s={seuils} /> : <span className="text-texte-2">{l.enAttente ? "En cours de validation" : "Non notée"}</span>}
                      {l.note !== null && l.note >= seuils.expert ? (
                        <Link href="/formation?onglet=propositions&nouvelle=1" className="inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline" title="Proposer un module e-learning interne">
                          <Lightbulb size={14} aria-hidden="true" />
                          Transmettre
                        </Link>
                      ) : (
                        <Link href={`/formation?competence=${encodeURIComponent(l.competence)}`} className="inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline" title="Formations du catalogue sur cette compétence">
                          <BookOpenCheck size={14} aria-hidden="true" />
                          Se former
                        </Link>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {autoEvaluation && (
        <section className={CARTE} aria-labelledby="titre-auto-eval" data-tour="formation-competences-auto">
          <h2 id="titre-auto-eval" className="mb-1 font-medium">
            Mon auto-évaluation (avant entretien)
          </h2>
          <p className="mb-3 text-sm text-texte-2">Votre auto-évaluation est transmise à votre manager pour préparer l’entretien. Elle ne remplace jamais la note officielle.</p>
          <AutoEvaluation competences={competences} echelle={echelle(seuils)} />
        </section>
      )}
      {axes.length >= 3 && (
        <section className={CARTE} data-tour="formation-competences-profil">
          <Radar
            axes={axes}
            series={[{ nom: "Mon profil", valeurs: moi }, ...(effectif >= seuil ? [{ nom: "Moyenne de mon service", valeurs: profilFamilles(service) }] : [])]}
          />
          {effectif < seuil && <p className="mt-2 text-sm text-texte-2">Moyenne du service masquée (moins de {seuil} personnes notées).</p>}
        </section>
      )}
    </div>
  );
}

/** Fiche de compétences d'un salarié (F3-10) : note, palier, date, source, statut, niveau attendu, courbe d'évolution. */
async function FicheSalarie({ acces, lignes, id, seuils }: { acces: AccesFormation; lignes: LigneNote[]; id: number; seuils: Seuils }) {
  const siennes = lignes.filter((l) => l.idCollaborateur === id);
  if (!Number.isSafeInteger(id) || !siennes.length) return <p className={`${CARTE} text-sm text-texte-2`}>Salarié introuvable, sans note ou hors de votre périmètre.</p>;
  const [historiques] = await Promise.all([
    lireHistoriquesNotes(id),
    tracerConsultation({ auteur: acces.utilisateur.id, idSalaries: [id], action: "CONSULTATION_NOTES", detail: "Fiche de compétences du salarié" }),
  ]);
  const histos = siennes.map((l) => historiques.get(l.competence) ?? []);
  const s = siennes[0];
  return (
    <div className="space-y-4">
      <Link href={lien({ vue: "tableau" })} className="inline-flex min-h-10 items-center gap-1 text-sm underline-offset-2 hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        Retour au tableau
      </Link>
      <section className={CARTE} aria-labelledby="titre-fiche">
        <h2 id="titre-fiche" className="font-titre text-lg font-semibold">
          {s.salarie}
        </h2>
        <p className="text-sm text-texte-2">
          {s.service} · {s.contrat} · Manager : {s.manager ?? "—"}
        </p>
      </section>
      <div data-tour="formation-competences-fiche-notes" className="relative overflow-x-auto rounded-2xl border border-bord">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Compétences de {s.salarie}</caption>
          <thead className="bg-surface text-texte-2">
            <tr>
              {["Compétence", "Famille", "Note et palier", "Date", "Source", "Statut", "Écart à l’attendu", "Auto-évaluation"].map((t) => (
                <th key={t} scope="col" className="px-3 py-2 font-medium">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {siennes.map((l) => (
              <tr key={l.competence} className="border-t border-bord align-top">
                <th scope="row" className="px-3 py-2 font-normal">
                  {l.competence}
                </th>
                <td className="px-3 py-2 text-texte-2">{l.famille}</td>
                <td className="px-3 py-2">{l.note !== null ? <BadgePalier n={l.note} s={seuils} /> : "—"}</td>
                <td className="px-3 py-2 text-texte-2">{l.dateNote ? new Date(l.dateNote).toLocaleDateString("fr-FR") : "—"}</td>
                <td className="px-3 py-2">{l.source ? (LIBELLES_SOURCE_OFFICIELLE[l.source] ?? l.source) : "—"}</td>
                <td className="px-3 py-2">{l.enAttente ? <BadgeStatutNote s={l.enAttente.statut} /> : l.note !== null ? <BadgeStatutNote s="VALIDEE" /> : "—"}</td>
                <td className="px-3 py-2">
                  <BadgeEcart ecart={l.ecart} attendu={l.attendu} />
                </td>
                <td className="px-3 py-2 tabular-nums">{l.autoEvaluation !== null ? `${l.autoEvaluation}/10` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section aria-labelledby="titre-courbes" data-tour="formation-competences-fiche-courbes" className="space-y-2">
        <h2 id="titre-courbes" className="font-titre text-lg font-semibold">
          Évolution des notes
        </h2>
        {histos.every((h) => !h.length) && <p className={`${CARTE} text-sm text-texte-2`}>Aucune modification de note enregistrée pour ce salarié.</p>}
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {siennes.map((l, i) =>
            histos[i].length ? (
              <li key={l.competence} className={CARTE}>
                <CourbeNote points={histos[i]} titre={`${l.competence} (${histos[i].length} modification(s))`} />
              </li>
            ) : null,
          )}
        </ul>
      </section>
    </div>
  );
}

/** Cartographie (F3-30, F3-31) : mesure au choix, passage famille → compétences, détail d'une case dans un panneau latéral. */
function Cartographie({ lignes, seuil, palierExpert, params }: { lignes: LigneNote[]; seuil: number; palierExpert: number; params: ParamsFormation }) {
  const mesure: MesureCarte = params.mesure && params.mesure in MESURES_CARTE ? (params.mesure as MesureCarte) : "moyenne";
  const famille = params.famille && lignes.some((l) => l.famille === params.famille) ? params.famille : undefined;
  const cellules = carteChaleur(lignes, seuil, mesure, palierExpert, famille);
  const services = [...new Map(lignes.map((l) => [l.codeService, l.service])).entries()].map(([code, libelle]) => ({ code, libelle })).sort((a, b) => a.libelle.localeCompare(b.libelle, "fr"));
  const colonnes = [...new Set(lignes.filter((l) => l.note !== null && (!famille || l.famille === famille)).map((l) => (famille ? l.competence : l.famille)))].sort((a, b) => a.localeCompare(b, "fr"));
  if (!cellules.length) return <p className={`${CARTE} text-sm text-texte-2`}>Aucune note validée dans votre périmètre.</p>;
  const base = { vue: "carte", mesure: mesure === "moyenne" ? undefined : mesure, famille };
  const [dService, dColonne] = (params.detail ?? "").split("|");
  const detail = dService && dColonne ? cellules.find((c) => c.codeService === dService && c.famille === dColonne) : undefined;
  const detailLignes = detail ? lignes.filter((l) => l.codeService === dService && l.note !== null && (famille ? l.competence === dColonne : l.famille === dColonne)) : [];
  const parComp = [...new Set(detailLignes.map((l) => l.competence))].map((c) => {
    const ls = detailLignes.filter((l) => l.competence === c);
    const ecarts = ls.filter((l) => l.ecart !== null).map((l) => l.ecart!);
    return { c, n: ls.length, moyenne: Math.round((ls.reduce((s, l) => s + l.note!, 0) / ls.length) * 10) / 10, experts: ls.filter((l) => l.note! >= palierExpert).length, ecart: ecarts.length ? Math.round((ecarts.reduce((s, e) => s + e, 0) / ecarts.length) * 10) / 10 : null };
  });
  const parFamilleMobile = [...new Set(lignes.filter((l) => l.note !== null).map((l) => l.famille))].sort((a, b) => a.localeCompare(b, "fr"));
  return (
    <div data-tour="formation-competences-carte-bloc" className="space-y-4">
      <form method="get" action="/formation" className={`${CARTE} flex flex-wrap items-end gap-3`}>
        <input type="hidden" name="onglet" value="competences" />
        <input type="hidden" name="vue" value="carte" />
        {famille && <input type="hidden" name="famille" value={famille} />}
        <label className="block">
          <span className={LIBELLE}>Mesure affichée</span>
          <select name="mesure" defaultValue={mesure} className={CHAMP}>
            {Object.entries(MESURES_CARTE).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={BOUTON}>
          Afficher
        </button>
        <div className="ml-auto flex flex-wrap gap-2">
          <BoutonFichier charger={exporterCarte.bind(null, "xlsx", mesure, famille ?? "")} libelle="Excel" />
          <BoutonFichier charger={exporterCarte.bind(null, "csv", mesure, famille ?? "")} libelle="CSV" />
        </div>
      </form>
      {famille ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          Compétences de la famille <strong>{famille}</strong>.
          <Link href={lien({ ...base, famille: undefined })} className="inline-flex min-h-10 items-center gap-1 underline-offset-2 hover:underline">
            <ArrowLeft size={16} aria-hidden="true" />
            Retour aux familles
          </Link>
        </p>
      ) : (
        <nav aria-label="Ouvrir une famille au niveau des compétences" className="flex flex-wrap gap-2 text-sm">
          <span className="text-texte-2">Détailler une famille :</span>
          {colonnes.map((c) => (
            <Link key={c} href={lien({ ...base, famille: c })} className="rounded-full border border-bord-champ px-3 py-1 underline-offset-2 hover:underline">
              {c}
            </Link>
          ))}
        </nav>
      )}
      <div className="flex flex-col gap-4 lg:flex-row">
        <section className={`${CARTE} hidden min-w-0 flex-1 md:block`}>
          <CarteChaleur
            services={services}
            familles={colonnes}
            cellules={cellules}
            seuil={seuil}
            mesure={mesure}
            titreColonne={famille ? "compétence" : "famille"}
            lien={(s, f) => lien({ ...base, detail: `${s}|${f}` })}
          />
          <p className="mt-2 text-sm text-texte-2">Survolez une case pour sa valeur ; cliquez pour ouvrir son détail dans le panneau, sans quitter la carte.</p>
        </section>
        {detail && (
          <aside className={`${CARTE} lg:w-96`} aria-labelledby="titre-detail-case">
            <div className="mb-2 flex items-start justify-between gap-2">
              <h2 id="titre-detail-case" className="font-medium">
                {detail.service} · {detail.famille}
              </h2>
              <Link href={lien(base)} className="rounded-lg p-1.5 hover:bg-surface-2" aria-label="Fermer le détail">
                <X size={16} aria-hidden="true" />
              </Link>
            </div>
            {detail.masque ? (
              <p className="text-sm text-texte-2">Détail masqué : moins de {seuil} personnes notées.</p>
            ) : (
              <>
                <p className="mb-2 text-sm text-texte-2">
                  {MESURES_CARTE[mesure]} : <strong className="text-texte">{detail.valeur === null ? "—" : mesure === "ecart" ? signe(detail.valeur) : detail.valeur.toLocaleString("fr-FR")}</strong> · {detail.personnes} personne(s)
                </p>
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Détail par compétence</caption>
                  <thead className="text-texte-2">
                    <tr>
                      <th scope="col" className="py-1 font-medium">Compétence</th>
                      <th scope="col" className="py-1 font-medium">Moyenne</th>
                      <th scope="col" className="py-1 font-medium">Experts</th>
                      <th scope="col" className="py-1 font-medium">Écart</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parComp.map((x) => (
                      <tr key={x.c} className="border-t border-bord">
                        <th scope="row" className="py-1 font-normal">{x.c}</th>
                        <td className="py-1 tabular-nums">{x.moyenne.toLocaleString("fr-FR")}</td>
                        <td className="py-1 tabular-nums">{x.experts}</td>
                        <td className="py-1 tabular-nums">{signe(x.ecart)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Link href={lien({ vue: "tableau", service: dService, ...(famille ? { competence: dColonne, famille } : { famille: dColonne }) })} className="mt-3 inline-flex min-h-10 items-center text-sm underline-offset-2 hover:underline">
                  Ouvrir dans le tableau
                </Link>
              </>
            )}
          </aside>
        )}
      </div>
      {/* F3-36 : sur téléphone, liste classée par famille et radar simplifié à la place de la carte. */}
      <section className="space-y-3 md:hidden" aria-labelledby="titre-carte-mobile">
        <h2 id="titre-carte-mobile" className="font-medium">
          Compétences par famille
        </h2>
        <ul className="space-y-2">
          {parFamilleMobile.map((fam) => {
            const ls = lignes.filter((l) => l.famille === fam && l.note !== null);
            const pers = new Set(ls.map((l) => l.idCollaborateur)).size;
            const moy = Math.round((ls.reduce((s, l) => s + l.note!, 0) / ls.length) * 10) / 10;
            return (
              <li key={fam} className={CARTE}>
                <p className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{fam}</span>
                  <span className="tabular-nums text-texte-2">{pers < seuil ? `masqué (${pers})` : `${moy.toLocaleString("fr-FR")}/10 · ${pers} pers.`}</span>
                </p>
              </li>
            );
          })}
        </ul>
        {profilFamilles(lignes).size >= 3 && new Set(lignes.filter((l) => l.note !== null).map((l) => l.idCollaborateur)).size >= seuil && (
          <div className={CARTE}>
            <Radar axes={[...profilFamilles(lignes).keys()].sort((a, b) => a.localeCompare(b, "fr")).slice(0, 8)} series={[{ nom: "Périmètre", valeurs: profilFamilles(lignes) }]} />
          </div>
        )}
      </section>
    </div>
  );
}

/** Radar comparatif (jusqu'à 3 profils) : entreprise, services, équipes, salariés, niveaux attendus ; par familles ou par compétences d'une famille. */
async function Comparaison({ acces, lignes, params, seuil }: { acces: AccesFormation; lignes: LigneNote[]; params: ParamsFormation; seuil: number }) {
  const perimetre = perimetreNotes(acces);
  const base = perimetre === "moi" ? await lireNotes(acces, "tous") : lignes;
  const services = [...new Map(base.map((l) => [l.codeService, l.service])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const salaries = perimetre === "moi" ? [] : [...new Map(lignes.map((l) => [l.idCollaborateur, l.salarie])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const equipes =
    perimetre === "moi"
      ? []
      : [...new Map(lignes.filter((l) => l.idManager && l.manager && (perimetre === "tous" || l.idManager === acces.utilisateur.id)).map((l) => [l.idManager!, l.manager!])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const familles = [...new Set(base.filter((l) => l.note !== null).map((l) => l.famille))].sort((a, b) => a.localeCompare(b, "fr"));
  const famille = params.familleRadar && familles.includes(params.familleRadar) ? params.familleRadar : "";
  const brut = Array.isArray(params.comparer) ? params.comparer : params.comparer ? [params.comparer] : [];
  const choix = (brut.filter(Boolean).length ? brut.filter(Boolean) : perimetre === "moi" ? ["moi", "e"] : ["e", `s:${services[0]?.[0] ?? ""}`]).slice(0, 3);
  const salariesCompares = choix.filter((c) => /^(a:)?c:/.test(c)).map((c) => Number(c.replace(/^(a:)?c:/, "")));
  await tracerConsultation({ auteur: acces.utilisateur.id, idSalaries: salariesCompares.filter((id) => lignes.some((l) => l.idCollaborateur === id)), action: "CONSULTATION_NOTES", detail: "Radar comparatif" });
  const profil = (ls: LigneNote[]) => (famille ? profilCompetences(ls, famille) : profilFamilles(ls));
  const masquees: string[] = [];
  const selection = (c: string): { ls: LigneNote[]; nom: string; individuel: boolean } => {
    if (c === "e") return { ls: base, nom: "Entreprise", individuel: false };
    if (c === "moi") return { ls: base.filter((l) => l.idCollaborateur === acces.utilisateur.id), nom: "Mon profil", individuel: true };
    if (c.startsWith("s:")) return { ls: base.filter((l) => l.codeService === c.slice(2)), nom: services.find(([k]) => k === c.slice(2))?.[1] ?? c, individuel: false };
    if (c.startsWith("m:")) return { ls: lignes.filter((l) => String(l.idManager) === c.slice(2)), nom: `Équipe de ${equipes.find(([k]) => String(k) === c.slice(2))?.[1] ?? c}`, individuel: false };
    if (c.startsWith("c:")) return { ls: lignes.filter((l) => String(l.idCollaborateur) === c.slice(2)), nom: salaries.find(([k]) => String(k) === c.slice(2))?.[1] ?? c, individuel: true };
    return { ls: [], nom: c, individuel: true };
  };
  const series = choix
    .map((c) => {
      // « a:… » : niveau attendu (indicatif) du même périmètre, pour comparer actuel et attendu (F3-33).
      const attendu = c.startsWith("a:");
      const { ls, nom, individuel } = selection(attendu ? c.slice(2) : c);
      if (!individuel && new Set(ls.filter((l) => l.note !== null).map((l) => l.idCollaborateur)).size < seuil) {
        masquees.push(nom);
        return null;
      }
      return { nom: attendu ? `Attendu : ${nom}` : nom, valeurs: attendu ? profilAttendu(ls, famille || undefined) : profil(ls) };
    })
    .filter((s): s is { nom: string; valeurs: Map<string, number> } => !!s && s.valeurs.size > 0);
  // Seuls les axes notés dans tous les profils sont comparés (un axe absent ne vaut pas 0) ; 8 axes au plus.
  const toutes = [...new Set(series.flatMap((s) => [...s.valeurs.keys()]))].sort((a, b) => a.localeCompare(b, "fr"));
  const communs = toutes.filter((f) => series.every((s) => s.valeurs.has(f)));
  const axes = famille ? communs.slice(0, 8) : communs;
  const exclues = toutes.filter((f) => !axes.includes(f));
  const profils: [string, string][] = [
    ...(perimetre === "moi" ? [["moi", "Mon profil"] as [string, string]] : []),
    ["e", "Entreprise"],
    ...services.map(([k, v]) => [`s:${k}`, `Service : ${v}`] as [string, string]),
    ...equipes.map(([k, v]) => [`m:${k}`, `Équipe de ${v}`] as [string, string]),
    ...salaries.map(([k, v]) => [`c:${k}`, `Salarié : ${v}`] as [string, string]),
  ];
  const options = [...profils, ...(perimetre === "moi" ? [] : profils.filter(([k]) => k.startsWith("s:") || k.startsWith("c:") || k.startsWith("m:")).map(([k, v]) => [`a:${k}`, `Niveau attendu – ${v}`] as [string, string]))];
  return (
    <div className="space-y-4">
      <form method="get" action="/formation" data-tour="formation-radar-choix" className={`${CARTE} grid gap-3 sm:grid-cols-5`}>
        <input type="hidden" name="onglet" value="competences" />
        <input type="hidden" name="vue" value="radar" />
        {[0, 1, 2].map((i) => (
          <label key={i} className="block">
            <span className={LIBELLE}>Profil {i + 1}</span>
            <select name="comparer" defaultValue={choix[i] ?? ""} className={CHAMP}>
              <option value="">—</option>
              {options.map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label className="block">
          <span className={LIBELLE}>Axes</span>
          <select name="familleRadar" defaultValue={famille} className={CHAMP}>
            <option value="">Par famille</option>
            {familles.map((f) => (
              <option key={f} value={f}>
                Compétences : {f}
              </option>
            ))}
          </select>
        </label>
        <div className="self-end">
          <button type="submit" className={BOUTON}>
            Comparer
          </button>
        </div>
      </form>
      {masquees.length > 0 && (
        <p className="text-sm text-texte-2" role="status">
          Masqué (moins de {seuil} personnes notées) : {masquees.join(", ")}.
        </p>
      )}
      <section className={CARTE} data-tour="formation-radar-resultat">
        {series.length ? <Radar axes={axes} series={series} axesTableau={toutes} libelleAxe={famille ? "Compétence" : "Famille"} /> : <p className="text-sm text-texte-2">Choisissez au moins un profil comportant des notes validées (ou des niveaux attendus).</p>}
        {exclues.length > 0 && <p className="mt-2 text-sm text-texte-2">Axes non renseignés dans tous les profils (ou au-delà de 8), exclus du radar : {exclues.join(", ")}.</p>}
      </section>
    </div>
  );
}

function Analyses({ lignes, palierExpert, seuilDependance, seuilVigilance, seuilEffectif }: { lignes: LigneNote[]; palierExpert: number; seuilDependance: number; seuilVigilance: number; seuilEffectif: number }) {
  const cov = couverture(lignes, palierExpert, seuilDependance, seuilVigilance);
  const visibles = cov.filter((c) => c.personnes >= seuilEffectif);
  const forces = [...visibles].sort((a, b) => b.moyenne - a.moyenne || b.experts - a.experts).slice(0, 8);
  const faiblesses = [...visibles].sort((a, b) => a.moyenne - b.moyenne).slice(0, 8);
  const besoins = cov.filter((c) => c.sousAttendu > 0).sort((a, b) => b.sousAttendu - a.sousAttendu || (a.ecartMoyen ?? 0) - (b.ecartMoyen ?? 0));
  const dependances = cov.filter((c) => c.etat === "DEPENDANCE").sort((a, b) => a.experts - b.experts || b.personnes - a.personnes);
  const vigilance = cov.filter((c) => c.etat === "VIGILANCE");
  const avecAttendus = cov.some((c) => c.avecAttendu > 0);
  return (
    <div className="space-y-6">
      <ul data-tour="formation-analyses-synthese" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { t: "Compétences notées", v: cov.length },
          { t: "Normal", v: cov.filter((c) => c.etat === "NORMAL").length },
          { t: "Vigilance", v: vigilance.length },
          { t: "Dépendance", v: dependances.length },
          { t: "Sous l’attendu", v: besoins.length },
        ].map((x) => (
          <li key={x.t} className={CARTE}>
            <p className="text-xs text-texte-2">{x.t}</p>
            <p className="font-titre text-2xl font-semibold tabular-nums">{x.v}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm text-texte-2">
        Dépendance : expertise (≥ {palierExpert}) portée par moins de {seuilDependance} personne(s). Vigilance : aucun expert, ou moins de {seuilVigilance} salariés à 6 ou plus. Besoins : salariés sous le niveau attendu de leur service (indicatif, sans obligation). Moyennes masquées sous {seuilEffectif} personnes.
      </p>
      <div className="grid gap-4 lg:grid-cols-3">
        <TableAnalyse titre="Forces (meilleures moyennes)" lignes={forces} />
        <TableAnalyse titre="Points d’attention (moyennes les plus basses)" lignes={faiblesses} />
        <section className={CARTE} aria-label="Besoins au regard des niveaux attendus">
          <h2 className="mb-2 font-medium">Besoins (écarts aux niveaux attendus)</h2>
          {!avecAttendus ? (
            <p className="text-sm text-texte-2">Aucun niveau attendu défini : définissez-les dans le référentiel.</p>
          ) : besoins.length === 0 ? (
            <p className="text-sm text-texte-2">Aucun salarié sous le niveau attendu.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Compétences avec des salariés sous le niveau attendu</caption>
              <thead className="text-texte-2">
                <tr>
                  <th scope="col" className="py-1 font-medium">Compétence</th>
                  <th scope="col" className="py-1 font-medium">Sous l’attendu</th>
                  <th scope="col" className="py-1 font-medium">Écart moyen</th>
                </tr>
              </thead>
              <tbody>
                {besoins.slice(0, 8).map((c) => (
                  <tr key={c.competence} className="border-t border-bord">
                    <th scope="row" className="py-1 font-normal">
                      <Link href={lien({ vue: "tableau", competence: c.competence })} className="underline-offset-2 hover:underline">
                        {c.competence}
                      </Link>
                    </th>
                    <td className="py-1 tabular-nums">
                      {c.sousAttendu}/{c.avecAttendu}
                    </td>
                    <td className="py-1 tabular-nums">{signe(c.ecartMoyen)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
      <section aria-labelledby="titre-dependances" data-tour="formation-analyses-actions" className="space-y-2">
        <h2 id="titre-dependances" className="font-titre text-lg font-semibold">
          Dépendances, compétences peu couvertes et écarts
        </h2>
        <div className="relative overflow-x-auto rounded-2xl border border-bord">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Compétences en dépendance, en vigilance ou sous le niveau attendu, avec les actions possibles</caption>
            <thead className="bg-surface text-texte-2">
              <tr>
                {["Compétence", "Couverture", "Experts", "≥ 6", "Sous l’attendu", "Actions"].map((t) => (
                  <th key={t} scope="col" className="px-3 py-2 font-medium">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...new Map([...dependances, ...vigilance, ...besoins].map((c) => [c.competence, c])).values()].map((c) => (
                <tr key={c.competence} className="border-t border-bord align-top">
                  <th scope="row" className="px-3 py-2 font-normal">
                    {c.competence}
                    <span className="block text-xs text-texte-2">{c.famille}</span>
                  </th>
                  <td className="px-3 py-2">
                    <BadgeCouverture e={c.etat} />
                  </td>
                  <td className="px-3 py-2">
                    <span className="tabular-nums">{c.experts}</span>
                    {c.expertsNoms.length > 0 && <span className="block text-xs text-texte-2">{c.expertsNoms.join(", ")}</span>}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{c.confirmes}</td>
                  <td className="px-3 py-2 tabular-nums">{c.avecAttendu ? `${c.sousAttendu}/${c.avecAttendu}` : "—"}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap items-start gap-2 text-xs">
                      <Link href={`/formation?competence=${encodeURIComponent(c.competence)}`} className="inline-flex min-h-8 items-center gap-1 underline-offset-2 hover:underline">
                        <BookOpenCheck size={14} aria-hidden="true" />
                        Formations
                      </Link>
                      <Link href={`/formation?onglet=besoins&vue=nouveau&competence=${encodeURIComponent(c.competence)}`} className="inline-flex min-h-8 items-center gap-1 underline-offset-2 hover:underline">
                        <Lightbulb size={14} aria-hidden="true" />
                        Exprimer un besoin
                      </Link>
                      <Link href="/recrutement" className="inline-flex min-h-8 items-center gap-1 underline-offset-2 hover:underline">
                        <UserPlus size={14} aria-hidden="true" />
                        Recrutement
                      </Link>
                      {c.experts > 0 && <SolliciterExperts competence={c.competence} experts={c.experts} />}
                    </div>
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

function TableAnalyse({ titre, lignes }: { titre: string; lignes: ReturnType<typeof couverture> }) {
  return (
    <section className={CARTE} aria-label={titre}>
      <h2 className="mb-2 font-medium">{titre}</h2>
      {lignes.length === 0 ? (
        <p className="text-sm text-texte-2">Effectifs insuffisants pour l’analyse.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{titre}</caption>
          <thead className="text-texte-2">
            <tr>
              <th scope="col" className="py-1 font-medium">Compétence</th>
              <th scope="col" className="py-1 font-medium">Moyenne</th>
              <th scope="col" className="py-1 font-medium">Experts</th>
              <th scope="col" className="py-1 font-medium">Personnes</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((c) => (
              <tr key={c.competence} className="border-t border-bord">
                <th scope="row" className="py-1 font-normal">
                  <Link href={lien({ vue: "tableau", competence: c.competence })} className="underline-offset-2 hover:underline">
                    {c.competence}
                  </Link>
                </th>
                <td className="py-1 tabular-nums">{c.moyenne.toLocaleString("fr-FR")}</td>
                <td className="py-1 tabular-nums">{c.experts}</td>
                <td className="py-1 tabular-nums">{c.personnes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Validations({ demandes }: { demandes: Awaited<ReturnType<typeof lireDemandesNotes>> }) {
  return (
    <div className="space-y-6">
      <section aria-labelledby="titre-a-valider" data-tour="formation-validations-a-valider" className="space-y-2">
        <h2 id="titre-a-valider" className="font-titre text-lg font-semibold">
          Propositions à valider ({demandes.aValider.length})
        </h2>
        {demandes.aValider.length === 0 ? (
          <p className={`${CARTE} text-sm text-texte-2`}>Aucune proposition de note en attente de votre validation.</p>
        ) : (
          <ul className="space-y-3">
            {demandes.aValider.map((d) => (
              <li key={d.id} className={CARTE}>
                <p className="font-medium">
                  {d.salarie} · {d.competence} : <span className="tabular-nums">{d.ancienne ?? "—"} → {d.nouvelle}</span>
                </p>
                <p className="text-sm text-texte-2">
                  {SOURCES_NOTE[d.source]} · proposé par {d.auteur} le {new Date(d.creeLe).toLocaleDateString("fr-FR")} · Motif : {d.motif}
                  {d.commentaire ? ` · ${d.commentaire}` : ""}
                </p>
                <div className="mt-2">
                  <DecisionNote id={d.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="titre-emises" data-tour="formation-validations-emises" className="space-y-2">
        <h2 id="titre-emises" className="font-titre text-lg font-semibold">
          Mes propositions récentes
        </h2>
        {demandes.emises.length === 0 ? (
          <p className={`${CARTE} text-sm text-texte-2`}>Aucune proposition récente.</p>
        ) : (
          <ul className="space-y-3">
            {demandes.emises.map((d) => (
              <li key={d.id} className={CARTE}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {d.salarie} · {d.competence} : <span className="tabular-nums">{d.ancienne ?? "—"} → {d.nouvelle}</span>
                  </p>
                  <BadgeStatutNote s={d.statut} />
                </div>
                {d.commentaireValidation && <p className="text-sm text-texte-2">Commentaire : {d.commentaireValidation}</p>}
                {["EN_ATTENTE_MANAGER", "EN_ATTENTE_RH", "A_COMPLETER"].includes(d.statut) && (
                  <div className="mt-2">
                    <CompleterNote id={d.id} aCompleter={d.statut === "A_COMPLETER"} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
