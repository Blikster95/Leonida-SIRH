"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertTriangle, ArrowLeft, BellRing, Eye, EyeOff } from "lucide-react";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { definirExpiration, relancerDocument } from "../donnees/actionsDocuments";
import { FILE_DOCUMENTS, formaterHorodatage, libelleCategorie, type ResultatRelance } from "../donnees/reglesDocuments";
import type { Choix } from "../donnees/reglesReferentiels";
import { STATUTS_SUIVI, type ElementSuivi, type StatutSuivi } from "../donnees/suiviSalarie";
import { ApercuDocument } from "./ApercuDocument";

const BOUTON = "inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord px-2.5 text-xs hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";
const TON: Record<StatutSuivi, string> = { EN_ATTENTE: "bg-alerte/15 text-alerte", REFUSE: "bg-erreur/15 text-erreur", VALIDE: "bg-succes/15 text-succes" };
const STATUTS = Object.keys(STATUTS_SUIVI) as StatutSuivi[];
const fr = (d: string) => d.split("-").reverse().join("/");

/** Documents d'un salarié regroupés par statut : consultation, date d'expiration et relance (service RH). */
export function DocumentsSalarie({ nom, sousTitre, elements, types, aujourdhui, propre, present, expirationDisponible }: {
  nom: string;
  sousTitre: string;
  elements: ElementSuivi[];
  types: Choix[];
  aujourdhui: string;
  /** Ses propres documents : ni relance, ni date. */
  propre: boolean;
  /** Un salarié sorti ne se connecte plus : pas de relance. */
  present: boolean;
  expirationDisponible: boolean;
}) {
  const router = useRouter();
  const [filtre, setFiltre] = useState<StatutSuivi | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [relances, setRelances] = useState<string[]>([]);
  const [retour, setRetour] = useState<ResultatRelance | null>(null);
  const [enCours, demarrer] = useTransition();
  const lancer = (action: () => Promise<ResultatRelance>, reussi?: () => void) =>
    demarrer(async () => {
      const r = await action().catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Réessayez." }));
      setRetour(r);
      if (r.ok) {
        reussi?.();
        router.refresh();
      }
    });
  const affiches = STATUTS.filter((s) => !filtre || s === filtre).map((s) => ({ s, liste: elements.filter((e) => e.statut === s) })).filter((g) => g.liste.length || filtre);

  return (
    <section aria-labelledby="titre-documents-salarie">
      <LienSurvol href={FILE_DOCUMENTS} className="inline-flex items-center gap-1 text-sm text-texte-2 hover:text-texte"><ArrowLeft size={16} aria-hidden="true" /> Tous les documents à suivre</LienSurvol>
      <h2 id="titre-documents-salarie" className="mt-2 font-titre text-xl font-semibold">Documents de {nom}</h2>
      <p className="text-sm text-texte-2">{sousTitre}</p>
      <div role="group" aria-label="Filtrer par statut" data-tour="communication-documents-statuts" className="my-4 inline-flex flex-wrap rounded-xl border border-bord p-0.5 text-sm">
        {[null, ...STATUTS].map((s) => (
          <button key={s ?? "tous"} type="button" aria-pressed={filtre === s} onClick={() => setFiltre(s)} className={`rounded-lg px-3 py-1.5 ${filtre === s ? "degrade-action font-medium text-white" : "text-texte-2 hover:text-texte"}`}>
            {s ? STATUTS_SUIVI[s] : "Tous"} <span className="tabular-nums">({s ? elements.filter((e) => e.statut === s).length : elements.length})</span>
          </button>
        ))}
      </div>
      {retour && (
        <p role={retour.ok ? "status" : "alert"} className={`mb-4 flex items-start gap-2 rounded-xl border p-3 text-sm ${retour.ok ? "border-bord bg-surface-2" : "border-erreur/50 bg-erreur/10"}`}>
          {!retour.ok && <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" />} {retour.ok ? retour.message : retour.erreur}
        </p>
      )}
      <div data-tour="communication-documents-liste" className="space-y-6">
        {affiches.length === 0 && <p className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-12 text-center text-sm text-texte-2">Aucun document déposé ni demandé pour ce salarié.</p>}
        {affiches.map(({ s, liste }) => (
          <section key={s} aria-label={STATUTS_SUIVI[s]}>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-medium"><span className={`rounded-full px-2.5 py-0.5 text-xs ${TON[s]}`}>{STATUTS_SUIVI[s]}</span> {liste.length}</h3>
            {liste.length === 0 ? (
              <p className="text-sm text-texte-2">Aucun document à ce statut.</p>
            ) : (
              <ul className="divide-y divide-bord rounded-2xl border border-bord bg-surface">
                {liste.map((e) => {
                  const expiration = e.document?.date_expiration ?? null;
                  const expire = expiration !== null && expiration < aujourdhui;
                  const libelle = libelleCategorie(e, types);
                  const ouvert = apercu === e.cle;
                  return (
                    <li key={e.cle} className="px-4 py-3 text-sm">
                      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                        <div className="min-w-0 flex-1 basis-64">
                          <p className="font-medium">
                            {libelle}
                            {expiration && <span className={`ml-2 text-xs font-normal ${expire ? "text-erreur" : "text-texte-2"}`}>{expire ? "Expiré depuis le" : "Expire le"} {fr(expiration)}</span>}
                          </p>
                          {e.document && <p className="text-xs break-all text-texte-2">{e.document.nom_fichier}</p>}
                          <p className="text-xs text-texte-2">{e.detail} · {formaterHorodatage(e.date)}{e.remplace && " · remplacé par un élément plus récent"}</p>
                          {e.statut === "REFUSE" && e.motif && <p className="mt-1 text-xs whitespace-pre-line"><span className="font-medium text-erreur">Motif : </span>{e.motif}</p>}
                        </div>
                        <div className="flex flex-wrap items-end gap-2">
                          {e.document && expirationDisponible && !propre && (
                            // Enregistrée en quittant le champ : une date tapée au clavier passe par des valeurs incomplètes.
                            <label className="block">
                              <span className="mb-0.5 block text-xs text-texte-2">Expire le</span>
                              <input
                                key={expiration ?? ""}
                                type="date"
                                aria-label={`Date d'expiration : ${libelle}`}
                                disabled={enCours}
                                defaultValue={expiration ?? ""}
                                onBlur={(x) => {
                                  const v = x.target.value;
                                  if (x.target.validity.valid && v !== (expiration ?? "")) lancer(() => definirExpiration(e.document!.id, v));
                                }}
                                className="h-8 rounded-lg border border-bord-champ bg-surface px-2 text-xs text-texte"
                              />
                            </label>
                          )}
                          {e.document && (
                            <button type="button" className={BOUTON} aria-expanded={ouvert} aria-label={`${ouvert ? "Fermer l'aperçu de" : "Consulter"} ${e.document.nom_fichier}`} onClick={() => setApercu(ouvert ? null : e.cle)}>
                              {ouvert ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />} Consulter
                            </button>
                          )}
                          {e.statut !== "VALIDE" && !e.remplace && present && !propre && (
                            <button
                              type="button"
                              className={BOUTON}
                              disabled={enCours || relances.includes(e.cle)}
                              aria-label={`Relancer le salarié : ${libelle}`}
                              onClick={() => lancer(() => relancerDocument(e.demande ? "demande" : "document", e.demande ?? e.document!.id), () => setRelances((l) => [...l, e.cle]))}
                            >
                              <BellRing size={14} aria-hidden="true" /> {relances.includes(e.cle) ? "Relancé" : "Relancer"}
                            </button>
                          )}
                        </div>
                      </div>
                      {ouvert && e.document && <ApercuDocument key={e.document.id} document={e.document} fermer={() => setApercu(null)} />}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
