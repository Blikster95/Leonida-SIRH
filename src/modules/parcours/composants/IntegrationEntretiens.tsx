"use client";

import { useState, useTransition } from "react";
import { CalendarCheck2 } from "lucide-react";
import { validerEntretien, type ResultatIntegration } from "../donnees/actionsIntegration";
import type { EntretienEquipe } from "../donnees/integration";
import { DEMI_JOURNEES, REGLES_ENTRETIEN, STATUTS_ENTRETIEN, TYPES_ENTRETIEN, type DemiJournee } from "../donnees/reglesIntegration";
import { CHAMP, PRINCIPAL, dateFr } from "./styles";

/** Entretiens de l'équipe directe : le manager valide la date proposée, ou en choisit une autre. `vise` : celui de la notification ouverte. */
export function IntegrationEntretiens({ entretiens, aujourdhui, vise }: { entretiens: EntretienEquipe[]; aujourdhui: string; vise: number | null }) {
  const [retour, setRetour] = useState<ResultatIntegration | null>(null);
  if (!entretiens.length) return <p className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-14 text-center text-sm text-texte-2">Aucun entretien de période d&apos;essai pour votre équipe directe.</p>;
  return (
    <div className="space-y-4">
      <p role={retour && !retour.ok ? "alert" : "status"} className={retour ? `rounded-xl border p-3 text-sm ${retour.ok ? "border-bord bg-surface-2" : "border-erreur/50 bg-erreur/10"}` : "sr-only"}>
        {retour && (retour.ok ? retour.message : retour.erreur)}
      </p>
      <ul className="space-y-4">
        {entretiens.map((e) => <Entretien key={`${e.id}-${e.date}-${e.creneau}-${e.statut}`} e={e} aujourdhui={aujourdhui} vise={e.id === vise} rendre={setRetour} />)}
      </ul>
    </div>
  );
}

function Entretien({ e, aujourdhui, vise, rendre }: { e: EntretienEquipe; aujourdhui: string; vise: boolean; rendre: (r: ResultatIntegration | null) => void }) {
  const [date, setDate] = useState(e.date);
  const [creneau, setCreneau] = useState<DemiJournee>(e.creneau);
  const [enCours, demarrer] = useTransition();
  const valide = e.statut === "VALIDE";
  const inchange = date === e.date && creneau === e.creneau;
  // Entretien validé et passé, ou période d'essai terminée : consultation seulement.
  const ferme = e.fin < aujourdhui || (valide && e.date < aujourdhui);
  return (
    <li className={`rounded-2xl border bg-surface p-5 text-sm ${vise && !valide ? "border-alerte" : "border-bord"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-titre text-lg font-semibold">{e.nom}</h2>
          <p className="text-texte-2">{e.poste} · Période d&apos;essai jusqu&apos;au {dateFr(e.fin)}</p>
          <p className="mt-2 font-medium">{TYPES_ENTRETIEN[e.type]}</p>
          <p className="text-xs text-texte-2">{REGLES_ENTRETIEN[e.type]}</p>
        </div>
        <p className={`text-xs font-medium ${valide ? "text-succes" : "text-alerte"}`}>{valide ? STATUTS_ENTRETIEN.VALIDE : "À valider"}</p>
      </div>
      {ferme ? (
        <p className="mt-3">{valide ? "A eu lieu le" : "Était proposé le"} {dateFr(e.date)}, {DEMI_JOURNEES[e.creneau].toLowerCase()}.</p>
      ) : (
        <form
          className="mt-4 grid items-end gap-3 sm:grid-cols-[11rem_11rem_auto] sm:justify-start"
          onSubmit={(x) => {
            x.preventDefault();
            if (enCours) return;
            rendre(null);
            demarrer(async () => rendre(await validerEntretien(e.id, date, creneau).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer." }))));
          }}
        >
          <label className="block">
            <span className="mb-1 block text-xs text-texte-2">Date</span>
            <input type="date" required min={aujourdhui} max={e.fin} className={CHAMP} value={date} onChange={(x) => setDate(x.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-texte-2">Demi-journée</span>
            <select className={CHAMP} value={creneau} onChange={(x) => setCreneau(x.target.value as DemiJournee)}>
              {Object.entries(DEMI_JOURNEES).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
            </select>
          </label>
          <button type="submit" disabled={enCours || (valide && inchange)} className={PRINCIPAL}>
            <CalendarCheck2 size={16} aria-hidden="true" /> {enCours ? "Enregistrement" : valide ? "Modifier" : inchange ? "Valider" : "Valider cette date"}
          </button>
        </form>
      )}
    </li>
  );
}
