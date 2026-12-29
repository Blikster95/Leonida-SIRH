"use client";

import { useId, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, FileText, LoaderCircle } from "lucide-react";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { genererDocument } from "../donnees/actionsContractuels";
import { LONGUEUR_MOTIF_CDD, adressePdf, lienSuiviSignature, type ResultatContractuel } from "../donnees/reglesContractuels";

const BOUTON = "inline-flex h-9 items-center gap-2 rounded-lg border border-bord px-3 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";

/** « Générer » le PDF d'une période de contrat. CDD : le motif du recours, obligatoire dans le contrat, est demandé d'abord. */
export function GenererContractuel({ periode, libelle, cdd = false, principal = false, suivi }: { periode: number; libelle: string; cdd?: boolean; principal?: boolean; /** Matricule : ajoute un lien vers le suivi de signature. */ suivi?: number }) {
  const id = useId();
  const [motif, setMotif] = useState("");
  const [r, setR] = useState<ResultatContractuel | null>(null);
  const [enCours, demarrer] = useTransition();
  const generer = () => {
    setR(null);
    demarrer(async () => setR(await genererDocument(periode, motif).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer." }))));
  };
  return (
    <div className="space-y-2">
      {cdd && (
        <div className="max-w-xl">
          <label htmlFor={id} className="mb-1 block text-xs text-texte-2">Motif du recours au CDD *</label>
          <input id={id} value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={LONGUEUR_MOTIF_CDD} disabled={enCours} placeholder="Ex. : remplacement de Mme X, absente pour congé maternité" className="h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte" />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={generer} disabled={enCours || (cdd && !motif.trim())} className={principal ? "degrade-action inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50" : BOUTON}>
          {enCours ? <LoaderCircle size={15} className="animate-spin" aria-hidden="true" /> : <FileText size={15} aria-hidden="true" />} {libelle}
        </button>
        {r?.ok && (
          <>
            <a href={adressePdf(r.id)} target="_blank" rel="noopener" className={BOUTON}><ExternalLink size={15} aria-hidden="true" /> Ouvrir le PDF</a>
            {suivi && <LienSurvol href={lienSuiviSignature(suivi)} className={BOUTON}>Suivre la signature</LienSurvol>}
          </>
        )}
      </div>
      {r && (
        <p role={r.ok ? "status" : "alert"} className="flex items-start gap-1.5 text-sm">
          {r.ok ? <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-succes" /> : <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" />}
          {r.ok ? r.message : r.erreur}
        </p>
      )}
    </div>
  );
}
