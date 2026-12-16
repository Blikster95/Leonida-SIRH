"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AlertTriangle, LoaderCircle, Search, X } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { creerDemande } from "../donnees/actionsDemandes";
import { normaliser } from "../donnees/formats";
import { LONGUEUR_INSTRUCTIONS } from "../donnees/reglesDemandes";
import { LONGUEUR_LIBELLE } from "../donnees/reglesDocuments";
import type { Choix } from "../donnees/reglesReferentiels";
import { BadgeService } from "./Badges";
import type { SalarieRecherche } from "./ModaleRechercheSalarie";

const champ = "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte";
const MAX_RESULTATS = 8;

/**
 * Modale « Demander un document » (service RH et RH_ADMIN) : recherche unique Nom / Prénom / Matricule parmi les
 * salariés présents, type de document actif du Paramétrage, instructions libres. Le serveur revérifie tout.
 */
export function ModaleDemandeDocument({
  salaries,
  types,
  idConnecte,
  fermer,
  envoye,
}: {
  salaries: SalarieRecherche[];
  /** Types de documents du Paramétrage : seuls les actifs sont proposés. */
  types: Choix[];
  idConnecte: number;
  fermer: () => void;
  envoye: (message: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const [saisie, setSaisie] = useState("");
  const [choisi, setChoisi] = useState<SalarieRecherche | null>(null);
  const [type, setType] = useState("");
  const [libelle, setLibelle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [erreur, setErreur] = useState<{ message: string; champ?: string } | null>(null);
  const [enCours, demarrer] = useTransition();
  const actifs = types.filter((t) => t.actif);

  // Filtre instantané : matricule exact ou début, nom ou prénom commençant par la saisie (casse et accents ignorés).
  const resultats = useMemo(() => {
    const q = normaliser(saisie.trim());
    if (!q) return [];
    const mots = q.split(/\s+/);
    return salaries
      .filter((s) => s.date_sortie === null && s.id_collaborateur !== idConnecte)
      .filter((s) => {
        const cibles = [String(s.id_collaborateur), normaliser(s.nom), normaliser(s.prenom)];
        return mots.every((m) => cibles.some((c) => c.startsWith(m)));
      })
      .slice(0, MAX_RESULTATS);
  }, [saisie, salaries, idConnecte]);

  const envoyer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!choisi) return setErreur({ message: "Choisissez le salarié concerné.", champ: "salarie" });
    if (!type) return setErreur({ message: "Choisissez le type de document demandé.", champ: "type" });
    if (type === "AUTRE" && !libelle.trim()) return setErreur({ message: "Précisez le document demandé.", champ: "libelle_autre" });
    setErreur(null);
    demarrer(async () => {
      const r = await creerDemande({ salarie: choisi.id_collaborateur, type, libelle_autre: libelle, instructions }).catch(() => ({
        ok: false as const,
        erreur: "Le serveur n'a pas répondu. Réessayez.",
        champ: undefined,
      }));
      if (!r.ok) return setErreur({ message: r.erreur, champ: r.champ });
      envoye(r.message ?? "Demande envoyée.");
    });
  };

  const erreurDe = (c: string) =>
    erreur?.champ === c ? (
      <span role="alert" className="mt-1 flex items-center gap-1 text-xs text-erreur">
        <AlertTriangle size={12} aria-hidden="true" /> {erreur.message}
      </span>
    ) : null;

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!enCours) fermer();
      }}
      aria-labelledby="titre-demande-document"
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-bord bg-surface p-0 text-sm leading-6 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
    >
      <form onSubmit={envoyer} className="space-y-4 p-6">
        <div>
          <h2 id="titre-demande-document" className="font-titre text-lg font-semibold">Demander un document</h2>
          <p className="mt-1 text-texte-2">Le salarié est notifié et répond depuis Mon dossier &gt; Mes documents.</p>
        </div>

        <div>
          <label htmlFor="demande-salarie" className="mb-1 block text-xs font-medium text-texte-2">Salarié (nom, prénom ou matricule) *</label>
          {choisi ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-accent/60 bg-surface-2 px-3 py-2">
              <span className="min-w-0">
                <span className="block font-medium">{choisi.prenom} {nomPropre(choisi.nom)}</span>
                <span className="flex items-center gap-2 text-xs text-texte-2">
                  Matricule {choisi.id_collaborateur} <BadgeService code={choisi.code_service} />
                </span>
              </span>
              <button type="button" onClick={() => setChoisi(null)} disabled={enCours} className="rounded-lg p-1.5 text-texte-2 hover:bg-surface hover:text-texte" aria-label="Changer de salarié">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div>
              <div className="relative">
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texte-2" />
              <input
                id="demande-salarie"
                className={`${champ} pl-9`}
                value={saisie}
                onChange={(e) => setSaisie(e.target.value)}
                autoComplete="off"
                autoFocus
                placeholder="Ex. : Dupont, Marie ou 1043"
                role="combobox"
                aria-expanded={resultats.length > 0}
                aria-controls="demande-salaries"
              />
              </div>
              {saisie.trim() && (
                <ul id="demande-salaries" role="listbox" className="mt-1 max-h-64 overflow-y-auto rounded-xl border border-bord bg-surface">
                  {resultats.length === 0 ? (
                    <li className="px-3 py-2 text-texte-2">Aucun salarié présent ne correspond.</li>
                  ) : (
                    resultats.map((s) => (
                      <li key={s.id_collaborateur} role="option" aria-selected={false}>
                        <button
                          type="button"
                          onClick={() => {
                            setChoisi(s);
                            setErreur(null);
                          }}
                          className="flex w-full items-center justify-between gap-3 border-b border-bord px-3 py-2 text-left last:border-b-0 hover:bg-blue-600/15"
                        >
                          <span>
                            {s.prenom} {nomPropre(s.nom)} <span className="text-xs text-texte-2 tabular-nums">· {s.id_collaborateur}</span>
                          </span>
                          <BadgeService code={s.code_service} />
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>
          )}
          {erreurDe("salarie")}
        </div>

        <div>
          <label htmlFor="demande-type" className="mb-1 block text-xs font-medium text-texte-2">Type de document demandé *</label>
          <select id="demande-type" className={champ} value={type} onChange={(e) => setType(e.target.value)} disabled={enCours}>
            <option value="">Choisir un type…</option>
            {actifs.map((t) => (
              <option key={t.code} value={t.code}>{t.libelle}</option>
            ))}
          </select>
          {erreurDe("type")}
        </div>

        {type === "AUTRE" && (
          <div>
            <label htmlFor="demande-libelle" className="mb-1 block text-xs font-medium text-texte-2">Document précis *</label>
            <input id="demande-libelle" className={champ} maxLength={LONGUEUR_LIBELLE} value={libelle} onChange={(e) => setLibelle(e.target.value)} disabled={enCours} placeholder="Ex. : attestation employeur précédent" />
            {erreurDe("libelle_autre")}
          </div>
        )}

        <div>
          <label htmlFor="demande-instructions" className="mb-1 block text-xs font-medium text-texte-2">Instructions / précisions</label>
          <textarea
            id="demande-instructions"
            rows={4}
            maxLength={LONGUEUR_INSTRUCTIONS}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            disabled={enCours}
            placeholder="Période concernée, format attendu, précisions…"
            className="w-full rounded-xl border border-bord-champ bg-surface p-3 text-sm text-texte"
          />
          <span className="block text-right text-xs text-texte-2 tabular-nums">{instructions.length} / {LONGUEUR_INSTRUCTIONS}</span>
          {erreurDe("instructions")}
        </div>

        {erreur && !erreur.champ && (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3">
            <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur.message}
          </p>
        )}

        <div className="flex justify-end gap-3">
          <button type="button" onClick={fermer} disabled={enCours} className="inline-flex h-10 items-center rounded-xl border border-bord px-5 hover:bg-surface-2">
            Annuler
          </button>
          <button type="submit" disabled={enCours} className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-5 font-medium text-white disabled:opacity-50">
            {enCours && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />} Envoyer la demande
          </button>
        </div>
      </form>
    </dialog>
  );
}
