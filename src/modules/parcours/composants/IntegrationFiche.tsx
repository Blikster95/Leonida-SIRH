"use client";

import { useState, useTransition } from "react";
import { ArrowLeft, BellRing, CalendarClock, CalendarDays, RefreshCw } from "lucide-react";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { definirElement, definirJournee, programmerEntretiens, relancerManager, validerJournee, type ResultatIntegration } from "../donnees/actionsIntegration";
import type { Element, Suivi } from "../donnees/integration";
import {
  CRENEAUX_JOURNEE, DEMI_JOURNEES, INTEGRATION, REGLES_ENTRETIEN, STATUTS_ELEMENT, STATUTS_ENTRETIEN, TYPES_ENTRETIEN,
  type CreneauJournee, type StatutElement,
} from "../donnees/reglesIntegration";
import { IntegrationHistorique } from "./IntegrationHistorique";
import { IntegrationRenouvellement } from "./IntegrationRenouvellement";
import { CHAMP, PRINCIPAL, SECONDAIRE, dateFr } from "./styles";

const TITRE = "font-titre text-lg font-semibold";
const CARTE = "rounded-2xl border border-bord bg-surface p-5";

/** Fiche de suivi d'intégration d'un salarié (service RH) : checklist, journée d'intégration, entretiens et historique. */
export function IntegrationFiche({ suivi: s, contrats }: { suivi: Suivi; /** Contrat et avenants à faire signer, affichés par l'Administration du personnel. */ contrats: React.ReactNode }) {
  const [renouvellement, setRenouvellement] = useState(false);
  const [retour, setRetour] = useState<ResultatIntegration | null>(null);
  const [enCours, demarrer] = useTransition();
  const lancer = (action: () => Promise<ResultatIntegration>) => {
    setRetour(null);
    demarrer(async () => setRetour(await action().catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer." }))));
  };
  const enAttente = s.entretiens.some((e) => e.statut === "A_VALIDER");

  return (
    <section aria-labelledby="titre-section" className="space-y-6">
      <div>
        <LienSurvol href={INTEGRATION} className="inline-flex items-center gap-1 text-sm text-texte-2 hover:text-texte"><ArrowLeft size={16} aria-hidden="true" /> Suivi d&apos;intégration</LienSurvol>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="titre-section" className="font-titre text-xl font-semibold">{s.nom}</h2>
            <p className="mt-1 text-sm text-texte-2">Matricule {s.id} · {s.poste} · {s.service} · {s.contrat} · Manager : {s.manager ?? "aucun"}</p>
          </div>
          {s.finMax && (
            <button type="button" className={PRINCIPAL} onClick={() => setRenouvellement(true)}><RefreshCw size={16} aria-hidden="true" /> Renouveler la période d&apos;essai</button>
          )}
        </div>
        <p className="mt-3 text-sm">
          Arrivée le <strong className="font-medium">{dateFr(s.debut)}</strong>.{" "}
          {s.fin ? <>Fin de période d&apos;essai : <strong className="font-medium">{dateFr(s.fin)}</strong>{s.fin < s.aujourdhui && " (terminée)"}.</> : "Aucune période d'essai."}{" "}
          {s.renouvellement && <span className="text-texte-2">Renouvelée le {dateFr(s.renouvellement.le)}{s.renouvellement.par && ` par ${s.renouvellement.par}`} ; fin initiale le {dateFr(s.renouvellement.ancienne)}.</span>}
        </p>
      </div>
      <p role={retour && !retour.ok ? "alert" : "status"} className={retour ? `rounded-xl border p-3 text-sm ${retour.ok ? "border-bord bg-surface-2" : "border-erreur/50 bg-erreur/10"}` : "sr-only"}>
        {retour && (retour.ok ? retour.message : retour.erreur)}
      </p>

      {contrats}

      <section aria-labelledby="titre-checklist" data-tour="parcours-integration-checklist" className={CARTE}>
        <h3 id="titre-checklist" className={TITRE}>Checklist d&apos;arrivée</h3>
        <p className="mb-3 mt-1 text-sm text-texte-2">Le salarié voit la même liste dans « Mon dossier &gt; Mon espace » et peut y valider ce qu&apos;il a reçu.</p>
        <ul className="divide-y divide-bord">
          {s.elements.map((e) => (
            <LigneElement key={e.code} e={e} aujourdhui={s.aujourdhui} bloque={enCours} enregistrer={(statut, date) => lancer(() => definirElement(s.id, e.code, statut, date))} />
          ))}
          <LigneJournee
            key={`${s.journee?.date}-${s.journee?.creneau}`}
            s={s}
            bloque={enCours}
            enregistrer={(date, creneau) => lancer(() => definirJournee(s.id, date, creneau))}
            valider={(faite) => lancer(() => validerJournee(s.id, faite))}
          />
        </ul>
      </section>

      <section aria-labelledby="titre-entretiens" data-tour="parcours-integration-entretiens" className={CARTE}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="titre-entretiens" className={TITRE}>Entretiens de période d&apos;essai</h3>
          <div className="flex flex-wrap gap-2">
            {enAttente && s.manager && (
              <button type="button" disabled={enCours} className={SECONDAIRE} onClick={() => lancer(() => relancerManager(s.id))}><BellRing size={16} aria-hidden="true" /> Relancer le manager</button>
            )}
            {s.aProgrammer > 0 && (
              <button type="button" disabled={enCours} className={SECONDAIRE} onClick={() => lancer(() => programmerEntretiens(s.id))}><CalendarClock size={16} aria-hidden="true" /> Programmer les entretiens</button>
            )}
          </div>
        </div>
        {s.contrat === "CDD" ? (
          <p className="mt-2 text-sm text-texte-2">Aucun entretien de période d&apos;essai n&apos;est programmé pour un CDD.</p>
        ) : s.entretiens.length === 0 ? (
          <p className="mt-2 text-sm text-texte-2">{s.aProgrammer ? "Les entretiens restent à programmer." : "Aucun entretien à venir pour cette période d'essai."}</p>
        ) : (
          <ul className="mt-3 divide-y divide-bord text-sm">
            {s.entretiens.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
                <div><p className="font-medium">{TYPES_ENTRETIEN[e.type]}</p><p className="text-xs text-texte-2">{REGLES_ENTRETIEN[e.type]}</p></div>
                <div className="text-right">
                  <p className="tabular-nums">{dateFr(e.date)}, {DEMI_JOURNEES[e.creneau].toLowerCase()}</p>
                  <p className={`text-xs font-medium ${e.statut === "VALIDE" ? "text-succes" : "text-alerte"}`}>{STATUTS_ENTRETIEN[e.statut]}{e.valideLe && ` le ${dateFr(e.valideLe)}`}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {enAttente && !s.manager && <p className="mt-2 text-sm text-alerte">Aucun manager n&apos;est rattaché : choisissez-le dans le contrat, puis relancez-le ici.</p>}
      </section>

      <IntegrationHistorique elements={s.elements} journee={s.journee} />
      {renouvellement && s.fin && s.finMax && (
        <IntegrationRenouvellement salarie={{ id: s.id, nom: s.nom, fin: s.fin, finMax: s.finMax }} fermer={() => setRenouvellement(false)} reussi={(message) => {
          setRenouvellement(false);
          setRetour({ ok: true, message });
        }} />
      )}
    </section>
  );
}

const LIGNE = "grid items-end gap-3 py-3 text-sm sm:grid-cols-[minmax(8rem,1fr)_10rem_11rem_11rem]";

function LigneElement({ e, aujourdhui, bloque, enregistrer }: { e: Element; aujourdhui: string; bloque: boolean; enregistrer: (statut: StatutElement, date: string) => void }) {
  return (
    <li className={LIGNE}>
      <p className="self-center font-medium">{e.libelle}{e.statut === "REMIS" && <span className="block text-xs font-normal text-texte-2">Validé par {e.validePar ?? "un ancien salarié"}</span>}</p>
      <label className="flex h-10 items-center gap-2">
        <input type="checkbox" disabled={bloque || e.statut === "REMIS"} checked={e.statut === "A_COMMANDER"} onChange={(x) => enregistrer(x.target.checked ? "A_COMMANDER" : "EN_ATTENTE", "")} />
        À commander<span className="sr-only"> : {e.libelle}</span>
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-texte-2">Statut</span>
        <select aria-label={`Statut : ${e.libelle}`} disabled={bloque} className={CHAMP} value={e.statut} onChange={(x) => enregistrer(x.target.value as StatutElement, "")}>
          {Object.entries(STATUTS_ELEMENT).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
        </select>
      </label>
      {/* Enregistrée en quittant le champ : une date tapée au clavier passe par des valeurs incomplètes. */}
      <label className="block">
        <span className="mb-1 block text-xs text-texte-2">Remis le</span>
        <input
          key={e.dateRemise ?? ""}
          type="date"
          aria-label={`Remis le : ${e.libelle}`}
          disabled={bloque}
          max={aujourdhui}
          className={CHAMP}
          defaultValue={e.dateRemise ?? ""}
          onBlur={(x) => {
            const date = x.target.value;
            if (date === (e.dateRemise ?? "")) return;
            if (date) enregistrer("REMIS", date);
            else x.target.value = e.dateRemise ?? "";
          }}
        />
      </label>
    </li>
  );
}

function LigneJournee({ s, bloque, enregistrer, valider }: { s: Suivi; bloque: boolean; enregistrer: (date: string, creneau: CreneauJournee) => void; valider: (faite: boolean) => void }) {
  const j = s.journee;
  const [date, setDate] = useState(j?.date ?? "");
  const [creneau, setCreneau] = useState<CreneauJournee>(j?.creneau ?? "JOURNEE");
  const modifie = date !== (j?.date ?? "") || (date !== "" && creneau !== (j?.creneau ?? "JOURNEE"));
  return (
    <li className="py-4 text-sm">
      <div className="grid items-end gap-3 sm:grid-cols-[minmax(8rem,1fr)_10rem_11rem_11rem]">
        <p className="self-center font-medium">Journée d&apos;intégration</p>
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Date</span>
          <input type="date" min={s.debut} disabled={bloque} aria-label="Date de la journée d'intégration" className={CHAMP} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Créneau</span>
          <select disabled={bloque} aria-label="Créneau de la journée d'intégration" className={CHAMP} value={creneau} onChange={(e) => setCreneau(e.target.value as CreneauJournee)}>
            {Object.entries(CRENEAUX_JOURNEE).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
          </select>
        </label>
        <button type="button" disabled={bloque || !modifie} className={PRINCIPAL} onClick={() => enregistrer(date, creneau)}>{j && !date ? "Retirer la date" : "Planifier"}</button>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-texte-2">
        <p className="inline-flex items-center gap-1.5">
          <CalendarDays size={14} aria-hidden="true" className="text-accent" />
          {j ? `Visible dans le planning du salarié le ${dateFr(j.date)} (${CRENEAUX_JOURNEE[j.creneau].toLowerCase()}).` : "Une fois planifiée, elle apparaît dans le planning du salarié, qui reçoit une alerte verte."}
        </p>
        {j && (
          <label className="flex items-center gap-2 text-sm text-texte">
            <input type="checkbox" disabled={bloque || (!j.valideLe && j.date > s.aujourdhui)} checked={j.valideLe !== null} onChange={(e) => valider(e.target.checked)} /> Réalisée
          </label>
        )}
      </div>
    </li>
  );
}
