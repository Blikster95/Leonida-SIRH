"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, CheckCheck, ExternalLink, LoaderCircle, RefreshCw, Send } from "lucide-react";
import { abandonnerDocument, ajouterMorceauDocument } from "../donnees/actionsDocuments";
import { commencerExemplaireSigne, marquerEnvoye, marquerRecu } from "../donnees/actionsContractuels";
import { STATUTS_CONTRACTUELS, TYPES_CONTRACTUELS, adressePdf, type Contractuel, type ResultatContractuel } from "../donnees/reglesContractuels";
import { TAILLE_MORCEAU_DOCUMENT, erreurFichier, formaterJour } from "../donnees/reglesDocuments";
import { envoyerParMorceaux } from "./fichierDocument";
import { GenererContractuel } from "./GenererContractuel";

const BOUTON = "inline-flex h-9 items-center gap-2 rounded-lg border border-bord px-3 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";
const CHAMP = "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte";
const fr = (d: string) => d.split("-").reverse().join("/");
const TON = { EN_ATTENTE: "bg-surface-2 text-texte-2", ENVOYE: "bg-alerte/15 text-alerte", SIGNE: "bg-succes/15 text-succes" } as const;

/** Contrat ou avenant d'un salarié dans son suivi : générer, marquer comme envoyé, puis comme reçu (avec le PDF signé si on l'a). */
export function LigneContractuel({ d, aujourdhui, propre }: { d: Contractuel; aujourdhui: string; /** Son propre contrat : lecture seule. */ propre: boolean }) {
  const [panneau, setPanneau] = useState<"recu" | "regenerer" | null>(null);
  const [date, setDate] = useState(aujourdhui);
  const [fichier, setFichier] = useState<File | null>(null);
  const [progression, setProgression] = useState<number | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const { libelle, detail } = TYPES_CONTRACTUELS[d.type];
  const cdd = d.type === "contrat_cdd";
  const effet = d.effet && (d.type === "avenant_temps_travail" ? `à effet du ${fr(d.effet)}` : `${detail} du ${fr(d.effet)}`);

  const lancer = (action: () => Promise<ResultatContractuel>) => {
    setErreur(null);
    demarrer(async () => {
      try {
        const r = await action();
        if (r.ok) setPanneau(null);
        else setErreur(r.erreur);
      } catch (e) {
        setErreur(e instanceof Error && e.message ? e.message : "Le serveur n'a pas répondu. Rechargez la page avant de recommencer.");
      } finally {
        setProgression(null);
      }
    });
  };
  const recevoir = () => {
    const id = d.id!;
    if (!fichier) return lancer(() => marquerRecu(id, date, null));
    const invalide = erreurFichier(fichier) ?? (/\.pdf$/i.test(fichier.name) ? null : "L'exemplaire signé doit être un fichier PDF.");
    if (invalide) return setErreur(invalide);
    lancer(async () => {
      const envoi = await commencerExemplaireSigne(id, fichier.name, fichier.size);
      if (!envoi.ok) return envoi;
      try {
        await envoyerParMorceaux(fichier, envoi.id, TAILLE_MORCEAU_DOCUMENT, ajouterMorceauDocument, setProgression);
      } catch (e) {
        await abandonnerDocument(envoi.id).catch(() => undefined);
        throw e;
      }
      return marquerRecu(id, date, envoi.id);
    });
  };

  return (
    <li className="py-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{libelle}{effet && <span className="font-normal text-texte-2"> · {effet}</span>}</p>
          <p className="mt-0.5 text-xs text-texte-2">
            {d.genereLe ? `Généré le ${formaterJour(d.genereLe)} par ${d.generePar}` : "Pas encore généré"}
            {d.envoyeLe && ` · envoyé le ${formaterJour(d.envoyeLe)}`}
            {d.signeLe && ` · signé le ${fr(d.signeLe)}`}
            {d.archive && " · rangé dans « Mes documents » du salarié"}
          </p>
        </div>
        {d.statut && <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TON[d.statut]}`}>{STATUTS_CONTRACTUELS[d.statut]}</span>}
      </div>
      {d.aVerifier && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-alerte">
          <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          {d.periode ? "Le contrat du salarié a été modifié depuis la génération : vérifiez le PDF, ou générez-le de nouveau." : "La période de contrat de ce document a été supprimée."}
        </p>
      )}
      {d.id === null
        ? !propre && d.periode && <div className="mt-3"><GenererContractuel periode={d.periode} libelle={d.type === "avenant_temps_travail" ? "Générer l'avenant" : "Générer le contrat de travail"} cdd={cdd} /></div>
        : (
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={adressePdf(d.id)} target="_blank" rel="noopener" className={BOUTON}><ExternalLink size={15} aria-hidden="true" /> Ouvrir le PDF{d.statut === "SIGNE" && " généré"}</a>
            {!propre && d.statut === "EN_ATTENTE" && (
              <button type="button" className={BOUTON} disabled={enCours} onClick={() => lancer(() => marquerEnvoye(d.id!))}><Send size={15} aria-hidden="true" /> Marquer comme envoyé</button>
            )}
            {!propre && d.statut !== "SIGNE" && (
              <>
                <button type="button" className={BOUTON} disabled={enCours} aria-expanded={panneau === "recu"} onClick={() => setPanneau(panneau === "recu" ? null : "recu")}><CheckCheck size={15} aria-hidden="true" /> Marquer comme reçu</button>
                {d.periode && <button type="button" className={BOUTON} disabled={enCours} aria-expanded={panneau === "regenerer"} onClick={() => setPanneau(panneau === "regenerer" ? null : "regenerer")}><RefreshCw size={15} aria-hidden="true" /> Générer de nouveau</button>}
              </>
            )}
          </div>
        )}
      {panneau === "regenerer" && d.periode && (
        <div className="mt-3 rounded-xl border border-bord bg-surface-2 p-4">
          <p className="mb-3 text-texte-2">Le PDF actuel est remplacé et son suivi repart de « En attente ».</p>
          <GenererContractuel periode={d.periode} libelle="Remplacer le PDF" cdd={cdd} />
        </div>
      )}
      {panneau === "recu" && (
        <form
          className="mt-3 space-y-3 rounded-xl border border-bord bg-surface-2 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            recevoir();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <label className="block">
              <span className="mb-1 block text-xs text-texte-2">Date de signature *</span>
              <input type="date" required max={aujourdhui} value={date} onChange={(e) => setDate(e.target.value)} disabled={enCours} className={CHAMP} />
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block text-xs text-texte-2">Exemplaire signé (PDF, 10 Mo au plus)</span>
              <input type="file" accept=".pdf,application/pdf" disabled={enCours} onChange={(e) => setFichier(e.target.files?.[0] ?? null)} className="w-full text-sm file:mr-3 file:h-10 file:rounded-lg file:border file:border-bord file:bg-surface file:px-3 file:text-texte" />
            </label>
          </div>
          <p className="text-xs text-texte-2">Le document est rangé dans « Mon dossier &gt; Mes documents » du salarié et ne change plus ensuite. Sans fichier, c&apos;est le PDF généré, sans signature, qui est rangé.</p>
          <button type="submit" disabled={enCours || !date} className="degrade-action inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium text-white disabled:opacity-50">
            {enCours && <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />} Confirmer la réception{progression !== null && ` (${Math.round(progression * 100)} %)`}
          </button>
        </form>
      )}
      {erreur && <p role="alert" className="mt-2 flex items-start gap-1.5"><AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur}</p>}
    </li>
  );
}
