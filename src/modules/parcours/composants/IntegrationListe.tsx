"use client";

import { useState, useTransition } from "react";
import { CalendarClock, ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { programmerEntretiens, type ResultatIntegration } from "../donnees/actionsIntegration";
import type { SuiviListe } from "../donnees/integration";
import { ELEMENTS, lienIntegration } from "../donnees/reglesIntegration";
import { IntegrationRenouvellement } from "./IntegrationRenouvellement";
import { CHAMP, SECONDAIRE, dateFr } from "./styles";

const PAR_PAGE = 10;
const cle = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
/** Chaque mot saisi commence un mot du nom ou du prénom, ou le matricule. */
const correspond = (s: SuiviListe, saisie: string) => {
  const mots = [...cle(s.nom).split(" "), String(s.id)];
  return cle(saisie).split(" ").every((m) => mots.some((x) => x.startsWith(m)));
};

/** Périodes d'essai en cours (par défaut) ou arrivées à venir : recherche instantanée, 10 salariés par page. */
export function IntegrationListe({ suivis }: { suivis: SuiviListe[] }) {
  const [vue, setVue] = useState<"cours" | "venir">("cours");
  const [saisie, setSaisie] = useState("");
  const [page, setPage] = useState(1);
  const [choix, setChoix] = useState<SuiviListe | null>(null);
  const [retour, setRetour] = useState<ResultatIntegration | null>(null);
  const [enCours, demarrer] = useTransition();

  const deLaVue = suivis.filter((s) => s.enCours === (vue === "cours"));
  const trouves = deLaVue.filter((s) => correspond(s, saisie));
  const pages = Math.max(1, Math.ceil(trouves.length / PAR_PAGE));
  const actuelle = Math.min(page, pages);
  const affiches = trouves.slice((actuelle - 1) * PAR_PAGE, actuelle * PAR_PAGE);
  const manquants = suivis.filter((s) => s.aProgrammer).length;

  return (
    <section aria-labelledby="titre-section" className="space-y-4">
      <div>
        <h2 id="titre-section" className="font-titre text-xl font-semibold">Suivi d&apos;intégration</h2>
        <p className="mt-1 text-sm text-texte-2">Cliquez sur un salarié pour ouvrir sa checklist d&apos;arrivée et ses entretiens.</p>
      </div>
      {manquants > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-alerte/50 bg-alerte/10 p-3 text-sm">
          <p>{manquants} salarié{manquants > 1 ? "s ont" : " a"} des entretiens de période d&apos;essai à programmer ou à recalculer.</p>
          <button type="button" disabled={enCours} className={`${SECONDAIRE} bg-surface`} onClick={() => {
            setRetour(null);
            demarrer(async () => setRetour(await programmerEntretiens(null).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer." }))));
          }}>
            <CalendarClock size={16} aria-hidden="true" /> {enCours ? "Programmation" : "Programmer les entretiens"}
          </button>
        </div>
      )}
      <p role={retour && !retour.ok ? "alert" : "status"} className={retour ? `rounded-xl border p-3 text-sm ${retour.ok ? "border-bord bg-surface-2" : "border-erreur/50 bg-erreur/10"}` : "sr-only"}>
        {retour && (retour.ok ? retour.message : retour.erreur)}
      </p>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="relative block w-full max-w-sm" data-tour="parcours-integration-recherche">
          <span className="sr-only">Rechercher par nom, prénom ou matricule</span>
          <Search size={16} aria-hidden="true" className="absolute left-3 top-3 text-texte-2" />
          <input type="search" autoComplete="off" placeholder="Nom, prénom ou matricule" className={`${CHAMP} pl-9`} value={saisie} onChange={(e) => {
            setSaisie(e.target.value);
            setPage(1);
          }} />
        </label>
        <div role="group" aria-label="Salariés affichés" className="flex flex-wrap gap-2">
          {([["cours", "Période d'essai en cours"], ["venir", "Arrivées à venir"]] as const).map(([v, libelle]) => (
            <button key={v} type="button" aria-pressed={vue === v} onClick={() => {
              setVue(v);
              setPage(1);
            }} className={`h-9 rounded-full border px-4 text-sm ${vue === v ? "degrade-action border-transparent font-medium text-white" : "border-bord-champ text-texte-2 hover:text-texte"}`}>
              {libelle} ({suivis.filter((s) => s.enCours === (v === "cours")).length})
            </button>
          ))}
        </div>
      </div>

      <div data-tour="parcours-integration-liste">
        {affiches.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-10 text-center text-sm text-texte-2">
            {saisie.trim() ? "Aucun salarié ne correspond à cette recherche." : vue === "cours" ? "Aucune période d'essai en cours." : "Aucune arrivée à venir."}
          </p>
        ) : (
          <div className="tableau-fige rounded-2xl border border-bord bg-surface">
            <table className="w-full min-w-[60rem] text-left text-sm">
              <caption className="sr-only">{vue === "cours" ? "Salariés en période d'essai" : "Arrivées à venir"}</caption>
              <thead className="text-xs text-texte-2">
                <tr>
                  {["Salarié", "Matricule", "Contrat", "Service / Manager", "Fin de période d'essai", "Checklist", "Entretiens"].map((t) => <th key={t} scope="col" className="bg-surface px-4 py-3 font-medium">{t}</th>)}
                  <th scope="col" className="bg-surface px-4 py-3"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-bord">
                {affiches.map((s) => (
                  <tr key={s.id} className="relative hover:bg-surface-2/60">
                    <th scope="row" className="px-4 py-3 font-medium">
                      <LienSurvol href={lienIntegration(s.id)} className="after:absolute after:inset-0 hover:underline">{s.nom}</LienSurvol>
                      <span className="block text-xs font-normal text-texte-2">{s.enCours ? "Depuis le" : "Arrive le"} {dateFr(s.debut)}</span>
                    </th>
                    <td className="px-4 py-3 tabular-nums">{s.id}</td>
                    <td className="px-4 py-3">{s.contrat}</td>
                    <td className="px-4 py-3">{s.service}<span className="block text-xs text-texte-2">{s.manager ?? "Aucun manager"}</span></td>
                    <td className="px-4 py-3 tabular-nums">{s.fin ? dateFr(s.fin) : <span className="text-texte-2">Aucune</span>}{s.renouvelee && <span className="block text-xs text-texte-2">Renouvelée</span>}</td>
                    <td className="px-4 py-3 tabular-nums">{s.remis} / {ELEMENTS.length}</td>
                    <td className="px-4 py-3">
                      {s.contrat === "CDD" || !s.fin ? <span className="text-texte-2">Aucun</span>
                        : s.aProgrammer ? <span className="font-medium text-alerte">À programmer</span>
                          : s.aValider ? <span className="font-medium text-alerte">{s.aValider} à valider</span> : "À jour"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {s.finMax && (
                        <button type="button" className={`${SECONDAIRE} relative z-10 whitespace-nowrap bg-surface`} aria-label={`Renouveler la période d'essai de ${s.nom}`} onClick={() => {
                          setRetour(null);
                          setChoix(s);
                        }}>
                          <RefreshCw size={16} aria-hidden="true" /> Renouveler la période d&apos;essai
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-end gap-3 text-sm">
          <button type="button" aria-label="Page précédente" disabled={actuelle === 1} onClick={() => setPage(actuelle - 1)} className={SECONDAIRE}><ChevronLeft size={16} aria-hidden="true" /></button>
          <span aria-live="polite">Page {actuelle} sur {pages}</span>
          <button type="button" aria-label="Page suivante" disabled={actuelle === pages} onClick={() => setPage(actuelle + 1)} className={SECONDAIRE}><ChevronRight size={16} aria-hidden="true" /></button>
        </nav>
      )}
      {choix?.fin && choix.finMax && (
        <IntegrationRenouvellement salarie={{ id: choix.id, nom: choix.nom, fin: choix.fin, finMax: choix.finMax }} fermer={() => setChoix(null)} reussi={(message) => {
          setChoix(null);
          setRetour({ ok: true, message });
        }} />
      )}
    </section>
  );
}
