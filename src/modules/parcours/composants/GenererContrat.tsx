"use client";

import { useState, useTransition } from "react";
import { ExternalLink, FileText, LoaderCircle } from "lucide-react";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { genererContrat } from "../donnees/actions";
import { INTEGRATION } from "../donnees/reglesIntegration";
import { CHAMP, PRINCIPAL, SECONDAIRE } from "./styles";

/** Fin d'une embauche en CDI ou CDD : propose de générer le contrat de travail en PDF, à faire signer ensuite depuis « Intégration ». */
export function GenererContrat({ salarie, cdd }: { salarie: number; cdd: boolean }) {
  const [motif, setMotif] = useState("");
  const [r, setR] = useState<Awaited<ReturnType<typeof genererContrat>> | null>(null);
  const [enCours, demarrer] = useTransition();
  return (
    <div className="my-5 space-y-3 rounded-xl border border-accent/60 bg-surface-2 p-4 text-sm">
      <div>
        <h3 className="font-medium">Contrat de travail</h3>
        <p className="text-texte-2">Créé en PDF d&apos;après le modèle Word du Paramétrage, à votre nom comme signataire. L&apos;adresse et le lieu de naissance viennent du dossier personnel : complétez-le d&apos;abord pour les faire figurer.</p>
      </div>
      {cdd && !r?.ok && (
        <label className="block max-w-xl">
          <span className="mb-1 block text-xs text-texte-2">Motif du recours au CDD *</span>
          <input value={motif} maxLength={300} disabled={enCours} onChange={(e) => setMotif(e.target.value)} placeholder="Ex. : remplacement de Mme X, absente pour congé maternité" className={CHAMP} />
        </label>
      )}
      <div className="flex flex-wrap gap-3">
        {r?.ok ? (
          <>
            <a href={`/api/administration/documents-generes?id=${r.id}`} target="_blank" rel="noopener" className={PRINCIPAL}><ExternalLink size={16} aria-hidden="true" /> Ouvrir le PDF</a>
            <LienSurvol href={`${INTEGRATION}&salarie=${salarie}`} className={SECONDAIRE}>Suivre la signature</LienSurvol>
          </>
        ) : (
          <button
            type="button"
            className={PRINCIPAL}
            disabled={enCours || (cdd && !motif.trim())}
            onClick={() => {
              setR(null);
              demarrer(async () => setR(await genererContrat(salarie, motif).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Vérifiez dans « Intégration » avant de recommencer." }))));
            }}
          >
            {enCours ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <FileText size={16} aria-hidden="true" />} Générer le contrat de travail
          </button>
        )}
      </div>
      {r && <p role={r.ok ? "status" : "alert"} className={r.ok ? "" : "text-erreur"}>{r.ok ? r.message : r.erreur}</p>}
    </div>
  );
}
