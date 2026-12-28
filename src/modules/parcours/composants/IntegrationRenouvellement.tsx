"use client";

import { useState, useTransition } from "react";
import { renouvelerEssai } from "../donnees/actionsIntegration";
import { ajouterJours } from "../donnees/reglesIntegration";
import { Dialogue } from "./Dialogue";
import { CHAMP, PRINCIPAL, SECONDAIRE, dateFr } from "./styles";

/** « Renouveler la période d'essai » d'un CDI ; le serveur refuse tout autre contrat. */
export function IntegrationRenouvellement({ salarie: s, fermer, reussi }: {
  salarie: { id: number; nom: string; fin: string; finMax: string };
  fermer: () => void;
  reussi: (message: string) => void;
}) {
  const [date, setDate] = useState(s.finMax);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  return (
    <Dialogue titre={`Renouveler la période d'essai de ${s.nom}`} enCours={enCours} fermer={fermer}>
      <form
        className="space-y-4"
        data-saisie-en-cours=""
        onSubmit={(e) => {
          e.preventDefault();
          if (enCours) return;
          setErreur(null);
          demarrer(async () => {
            const r = await renouvelerEssai(s.id, date).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer." }));
            if (r.ok) reussi(r.message);
            else setErreur(r.erreur);
          });
        }}
      >
        <p className="text-texte-2">Fin actuelle : <strong className="font-medium text-texte">{dateFr(s.fin)}</strong>. Un seul renouvellement est possible, jusqu&apos;au {dateFr(s.finMax)} au plus tard.</p>
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Nouvelle date de fin *</span>
          <input type="date" required min={ajouterJours(s.fin, 1)} max={s.finMax} className={CHAMP} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <p className="text-texte-2">La date est écrite dans le contrat, reportée au jour ouvré suivant si besoin, et un 3e entretien est programmé 21 jours avant la nouvelle fin.</p>
        <p className="rounded-xl border border-alerte/50 bg-alerte/10 p-3">Avant d&apos;enregistrer : vérifiez que votre convention collective et le contrat prévoient ce renouvellement, et que le salarié l&apos;a accepté par écrit.</p>
        {erreur && <p role="alert" className="rounded-xl border border-erreur/50 bg-erreur/10 p-3">{erreur}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" disabled={enCours} className={SECONDAIRE} onClick={fermer}>Annuler</button>
          <button type="submit" disabled={enCours} className={PRINCIPAL}>{enCours ? "Enregistrement" : "Renouveler"}</button>
        </div>
      </form>
    </Dialogue>
  );
}
