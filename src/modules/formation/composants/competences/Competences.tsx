import Link from "next/link";
import { BookOpenCheck, Info, Lightbulb, UserPlus } from "lucide-react";
import { exporterNotes } from "../../donnees/actionsCompetences";
import { carteChaleur, couverture, lireDemandesNotes, lireNotes, lireReferentiel, lireSalariesPerimetre, perimetreNotes, profilFamilles } from "../../donnees/competences";
import type { AccesFormation } from "../../donnees/droits";
import { tracerConsultation } from "../../donnees/historique";
import type { ParamsFormation } from "../../donnees/liens";
import { lireParametresFormation } from "../../donnees/parametres";
import { lireCompetencesActives } from "../../donnees/suivi";
import { PALIERS } from "../../donnees/types";
import { SOURCES_NOTE, type LigneNote } from "../../donnees/typesSuivi";
import { BadgeCouverture, BadgePalier, BadgeStatutNote } from "../BadgesSuivi";
import { BoutonFichier } from "../Telechargement";
import { CARTE, CHAMP, BOUTON, LIBELLE } from "../styles";
import { CarteChaleur, Radar } from "../suivi/Graphiques";
import { SousNav } from "../suivi/SousNav";
import { CompleterNote, DecisionNote } from "./ActionsNotes";
import { Referentiel } from "./Referentiel";
import { TableauNotes } from "./TableauNotes";

/*
 * Onglet « Compétences » (Lot 3) : mes compétences, tableau salariés × compétences, cartographie, radar comparatif,
 * analyses (forces, vigilance, dépendances), validations des notes et référentiel. Seules les notes validées
 * alimentent les analyses ; un agrégat sur moins de `seuil_effectif_min` personnes est masqué.
 */

type Vue = "mes" | "tableau" | "carte" | "radar" | "analyses" | "validations" | "referentiel";
const lien = (p: Record<string, string | number | undefined>) =>
  `/formation?${new URLSearchParams(Object.entries({ onglet: "competences", ...p }).filter(([, v]) => v !== undefined && v !== "") as [string, string][])}`;

export async function Competences({ acces, params }: { acces: AccesFormation; params: ParamsFormation }) {
  const perimetre = perimetreNotes(acces);
  const pilotage = perimetre !== "moi";
  const demandes = await lireDemandesNotes(acces);
  const vues: { cle: Vue; libelle: string; ok: boolean; compteur?: number }[] = [
    { cle: "mes", libelle: "Mes compétences", ok: true },
    { cle: "tableau", libelle: "Tableau", ok: pilotage },
    { cle: "carte", libelle: "Cartographie", ok: pilotage },
    { cle: "radar", libelle: "Radar comparatif", ok: true },
    { cle: "analyses", libelle: "Analyses", ok: pilotage },
    { cle: "validations", libelle: "Validations", ok: pilotage, compteur: demandes.aValider.length },
    { cle: "referentiel", libelle: "Référentiel", ok: acces.parametrage },
  ];
  const vue = vues.find((v) => v.cle === params.vue && v.ok)?.cle ?? (pilotage ? "tableau" : "mes");
  const p = await lireParametresFormation();

  let contenu: React.ReactNode;
  if (vue === "referentiel") {
    const { competences, familles } = await lireReferentiel();
    contenu = <Referentiel competences={competences} familles={familles} />;
  } else if (vue === "validations") contenu = <Validations demandes={demandes} />;
  else {
    const lignes = await lireNotes(acces, perimetre);
    if (vue === "mes") contenu = <MesCompetences acces={acces} palierExpert={p.palierExpert} seuil={p.seuilEffectifMin} />;
    else if (vue === "tableau") {
      await tracerConsultation({ auteur: acces.utilisateur.id, idSalaries: lignes.map((l) => l.idCollaborateur), action: "CONSULTATION_NOTES", detail: "Tableau des notes de compétences" });
      const [personnes, competences] = await Promise.all([lireSalariesPerimetre(acces, perimetre), lireCompetencesActives()]);
      contenu = (
        <TableauNotes
          lignes={lignes}
          editable
          rh={perimetre === "tous"}
          personnes={personnes}
          competences={competences}
          palierExpert={p.palierExpert}
          moi={acces.utilisateur.id}
          initial={{ service: params.service, famille: params.famille, competence: params.competence, collaborateur: params.collaborateur }}
        />
      );
    } else if (vue === "carte") contenu = <Cartographie lignes={lignes} seuil={p.seuilEffectifMin} />;
    else if (vue === "radar") contenu = <Comparaison acces={acces} lignes={lignes} params={params} seuil={p.seuilEffectifMin} />;
    else contenu = <Analyses lignes={lignes} palierExpert={p.palierExpert} seuilDependance={p.seuilDependance} seuilVigilance={p.seuilVigilance} seuilEffectif={p.seuilEffectifMin} />;
  }

  return (
    <div>
      <SousNav libelle="Rubriques des compétences" liens={vues.filter((v) => v.ok).map((v) => ({ href: lien({ vue: v.cle }), libelle: v.libelle, actif: v.cle === vue, compteur: v.compteur }))} />
      {pilotage && ["tableau", "carte", "analyses"].includes(vue) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-start gap-2 text-sm text-texte-2">
            <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            {perimetre === "tous" ? "Toute l’entreprise (RH)." : "Vos collaborateurs directs."} Échelle 1-10 : {PALIERS.map((x) => `${x.libelle} ${x.min}-${x.max}`).join(" · ")}. Seules les notes validées sont analysées.
          </p>
          <div className="flex gap-2">
            <BoutonFichier charger={exporterNotes.bind(null, "xlsx")} libelle="Excel" />
            <BoutonFichier charger={exporterNotes.bind(null, "csv")} libelle="CSV" />
          </div>
        </div>
      )}
      {contenu}
    </div>
  );
}

async function MesCompetences({ acces, palierExpert, seuil }: { acces: AccesFormation; palierExpert: number; seuil: number }) {
  const mes = await lireNotes(acces, "moi");
  // Moyenne du service, calculée côté serveur et masquée sous l'effectif minimal (aucune note individuelle transmise).
  const service = (await lireNotes(acces, "tous")).filter((l) => l.codeService === acces.codeService);
  const effectif = new Set(service.map((l) => l.idCollaborateur)).size;
  const parFamille = new Map<string, LigneNote[]>();
  for (const l of mes) parFamille.set(l.famille, [...(parFamille.get(l.famille) ?? []), l]);
  const moi = profilFamilles(mes);
  const axes = [...moi.keys()].sort((a, b) => a.localeCompare(b, "fr"));
  return (
    <div className="space-y-6">
      {mes.length === 0 ? (
        <p className={`${CARTE} text-sm text-texte-2`}>Aucune compétence notée pour le moment. Vos notes sont attribuées par votre manager et validées par les RH.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[...parFamille.entries()].map(([famille, ls]) => (
            <li key={famille} className={CARTE}>
              <h2 className="mb-2 font-medium">{famille}</h2>
              <ul className="space-y-2">
                {ls.map((l) => (
                  <li key={l.competence} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>{l.competence}</span>
                    <span className="flex items-center gap-2">
                      {l.note !== null ? <BadgePalier n={l.note} /> : <span className="text-texte-2">En cours de validation</span>}
                      {l.note !== null && l.note >= palierExpert ? (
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
      {axes.length >= 3 && (
        <section className={CARTE}>
          <Radar
            axes={axes}
            series={[
              { nom: "Mon profil", valeurs: moi },
              ...(effectif >= seuil ? [{ nom: "Moyenne de mon service", valeurs: profilFamilles(service) }] : []),
            ]}
          />
          {effectif < seuil && <p className="mt-2 text-sm text-texte-2">Moyenne du service masquée (moins de {seuil} personnes notées).</p>}
        </section>
      )}
    </div>
  );
}

function Cartographie({ lignes, seuil }: { lignes: LigneNote[]; seuil: number }) {
  const cellules = carteChaleur(lignes, seuil);
  const services = [...new Map(lignes.map((l) => [l.codeService, l.service])).entries()].map(([code, libelle]) => ({ code, libelle })).sort((a, b) => a.libelle.localeCompare(b.libelle, "fr"));
  const familles = [...new Set(lignes.filter((l) => l.note !== null).map((l) => l.famille))].sort((a, b) => a.localeCompare(b, "fr"));
  if (!cellules.length) return <p className={`${CARTE} text-sm text-texte-2`}>Aucune note validée dans votre périmètre.</p>;
  return (
    <section className={CARTE}>
      <CarteChaleur services={services} familles={familles} cellules={cellules} seuil={seuil} lien={(s, f) => lien({ vue: "tableau", service: s, famille: f })} />
      <p className="mt-2 text-sm text-texte-2">Cliquez sur une case pour ouvrir le tableau filtré sur ce service et cette famille.</p>
    </section>
  );
}

/** Radar comparatif (jusqu'à 3 profils) : entreprise, services ou salariés du périmètre. */
async function Comparaison({ acces, lignes, params, seuil }: { acces: AccesFormation; lignes: LigneNote[]; params: ParamsFormation; seuil: number }) {
  const perimetre = perimetreNotes(acces);
  const base = perimetre === "moi" ? await lireNotes(acces, "tous") : lignes;
  const services = [...new Map(base.map((l) => [l.codeService, l.service])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const salaries = perimetre === "moi" ? [] : [...new Map(lignes.map((l) => [l.idCollaborateur, l.salarie])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const brut = Array.isArray(params.comparer) ? params.comparer : params.comparer ? [params.comparer] : [];
  const choix = (brut.filter(Boolean).length ? brut.filter(Boolean) : perimetre === "moi" ? ["moi", "e"] : ["e", `s:${services[0]?.[0] ?? ""}`]).slice(0, 3);
  const salariesCompares = choix.filter((c) => c.startsWith("c:")).map((c) => Number(c.slice(2)));
  await tracerConsultation({ auteur: acces.utilisateur.id, idSalaries: salariesCompares.filter((id) => lignes.some((l) => l.idCollaborateur === id)), action: "CONSULTATION_NOTES", detail: "Radar comparatif" });
  const masquees: string[] = [];
  const series = choix
    .map((c) => {
      let ls: LigneNote[] = [];
      let nom = "";
      if (c === "e") {
        ls = base;
        nom = "Entreprise";
      } else if (c === "moi") {
        ls = base.filter((l) => l.idCollaborateur === acces.utilisateur.id);
        nom = "Mon profil";
      } else if (c.startsWith("s:")) {
        ls = base.filter((l) => l.codeService === c.slice(2));
        nom = services.find(([k]) => k === c.slice(2))?.[1] ?? c;
      } else if (c.startsWith("c:")) {
        ls = lignes.filter((l) => String(l.idCollaborateur) === c.slice(2));
        nom = salaries.find(([k]) => String(k) === c.slice(2))?.[1] ?? c;
        return { nom, valeurs: profilFamilles(ls) };
      }
      const effectif = new Set(ls.filter((l) => l.note !== null).map((l) => l.idCollaborateur)).size;
      if (c !== "moi" && effectif < seuil) {
        masquees.push(nom);
        return null;
      }
      return { nom, valeurs: profilFamilles(ls) };
    })
    .filter((s): s is { nom: string; valeurs: Map<string, number> } => !!s && s.valeurs.size > 0);
  // Seules les familles notées dans tous les profils sont comparées (une famille absente ne vaut pas 0).
  const toutes = [...new Set(series.flatMap((s) => [...s.valeurs.keys()]))].sort((a, b) => a.localeCompare(b, "fr"));
  const axes = toutes.filter((f) => series.every((s) => s.valeurs.has(f)));
  const exclues = toutes.filter((f) => !axes.includes(f));
  const options = [
    ...(perimetre === "moi" ? [["moi", "Mon profil"]] : []),
    ["e", "Entreprise"],
    ...services.map(([k, v]) => [`s:${k}`, `Service : ${v}`]),
    ...salaries.map(([k, v]) => [`c:${k}`, `Salarié : ${v}`]),
  ];
  return (
    <div className="space-y-4">
      <form method="get" action="/formation" className={`${CARTE} grid gap-3 sm:grid-cols-4`}>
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
      <section className={CARTE}>
        {series.length ? <Radar axes={axes} series={series} axesTableau={toutes} /> : <p className="text-sm text-texte-2">Choisissez au moins un profil comportant des notes validées.</p>}
        {exclues.length > 0 && <p className="mt-2 text-sm text-texte-2">Familles non notées dans tous les profils, exclues de la comparaison : {exclues.join(", ")}.</p>}
      </section>
    </div>
  );
}

function Analyses({ lignes, palierExpert, seuilDependance, seuilVigilance, seuilEffectif }: { lignes: LigneNote[]; palierExpert: number; seuilDependance: number; seuilVigilance: number; seuilEffectif: number }) {
  const cov = couverture(lignes, palierExpert, seuilDependance, seuilVigilance);
  const visibles = cov.filter((c) => c.personnes >= seuilEffectif);
  const forces = [...visibles].sort((a, b) => b.moyenne - a.moyenne || b.experts - a.experts).slice(0, 8);
  const faiblesses = [...visibles].sort((a, b) => a.moyenne - b.moyenne).slice(0, 8);
  const dependances = cov.filter((c) => c.etat === "DEPENDANCE").sort((a, b) => a.experts - b.experts || b.personnes - a.personnes);
  const vigilance = cov.filter((c) => c.etat === "VIGILANCE");
  return (
    <div className="space-y-6">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { t: "Compétences notées", v: cov.length },
          { t: "Normal", v: cov.filter((c) => c.etat === "NORMAL").length },
          { t: "Vigilance", v: vigilance.length },
          { t: "Dépendance", v: dependances.length },
        ].map((x) => (
          <li key={x.t} className={CARTE}>
            <p className="text-xs text-texte-2">{x.t}</p>
            <p className="font-titre text-2xl font-semibold tabular-nums">{x.v}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm text-texte-2">
        Dépendance : expertise (≥ {palierExpert}) portée par moins de {seuilDependance} personne(s). Vigilance : aucun expert, ou moins de {seuilVigilance} salariés à 6 ou plus. Moyennes masquées sous {seuilEffectif} personnes. Aucun niveau attendu n’est défini : l’analyse porte sur les forces et les fragilités.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <TableAnalyse titre="Forces (meilleures moyennes)" lignes={forces} />
        <TableAnalyse titre="Points d’attention (moyennes les plus basses)" lignes={faiblesses} />
      </div>
      <section aria-labelledby="titre-dependances" className="space-y-2">
        <h2 id="titre-dependances" className="font-titre text-lg font-semibold">
          Dépendances et compétences peu couvertes
        </h2>
        <div className="relative overflow-x-auto rounded-2xl border border-bord">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Compétences en dépendance ou en vigilance</caption>
            <thead className="bg-surface text-texte-2">
              <tr>
                {["Compétence", "Couverture", "Experts", "≥ 6", "Personnes notées", "Actions"].map((t) => (
                  <th key={t} scope="col" className="px-3 py-2 font-medium">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...dependances, ...vigilance].map((c) => (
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
                  <td className="px-3 py-2 tabular-nums">{c.personnes}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-2 text-xs">
                      <Link href={`/formation?competence=${encodeURIComponent(c.competence)}`} className="inline-flex items-center gap-1 underline-offset-2 hover:underline">
                        <BookOpenCheck size={14} aria-hidden="true" />
                        Formations
                      </Link>
                      <Link href={`/formation?onglet=besoins&vue=nouveau`} className="inline-flex items-center gap-1 underline-offset-2 hover:underline">
                        <Lightbulb size={14} aria-hidden="true" />
                        Exprimer un besoin
                      </Link>
                      <Link href="/recrutement" className="inline-flex items-center gap-1 underline-offset-2 hover:underline">
                        <UserPlus size={14} aria-hidden="true" />
                        Recrutement
                      </Link>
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
      <section aria-labelledby="titre-a-valider" className="space-y-2">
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
      <section aria-labelledby="titre-emises" className="space-y-2">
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
