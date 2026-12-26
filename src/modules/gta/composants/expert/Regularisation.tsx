"use client";

import { useActionState, useId, useState } from "react";
import { AlertTriangle, CheckCircle2, SlidersHorizontal } from "lucide-react";
import { regulariserSolde } from "../../donnees/actionsExpert";
import { COMPTEURS, formaterNombre, LIBELLES_COMPTEUR, type Compteur, type EtatAction } from "../../donnees/types";
import { CarteVerre } from "../CarteVerre";
import { surSoumission } from "../soumission";

/** `repos` : compteur RTT / JDR ouvert (false en temps plein 35h sans reliquat : option RTT / JDR bloquée). */
type Salarie = { id: number; nom: string; cp: number; rtt: number; recup: number; repos: boolean };
const CHAMP = "h-10 w-full rounded-lg border border-bord-champ bg-fond px-3 text-sm text-texte";
const valeur = (s: Salarie, c: Compteur) => (c === "CP" ? s.cp : c === "RTT" ? s.rtt : s.recup);

/** Régularisation manuelle d'un solde : nouvelle valeur et motif obligatoires, écart affiché avant envoi. */
export function Regularisation({ salaries }: { salaries: Salarie[] }) {
  const id = useId();
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(regulariserSolde, null);
  const [idSalarie, setIdSalarie] = useState("");
  const [compteur, setCompteur] = useState<Compteur>("CP");
  const [nouvelle, setNouvelle] = useState("");
  const [motif, setMotif] = useState("");

  // Après succès : on garde le salarié choisi, on vide la saisie (une fois par réponse du serveur).
  const [jetonTraite, setJetonTraite] = useState<number | null>(null);
  if (etat?.ok && etat.jeton !== jetonTraite) {
    setJetonTraite(etat.jeton);
    setNouvelle("");
    setMotif("");
  }

  const salarie = salaries.find((s) => String(s.id) === idSalarie);
  const actuelle = salarie ? valeur(salarie, compteur) : null;
  const saisie = nouvelle.trim() === "" ? NaN : Number(nouvelle.replace(",", "."));
  const ecart = actuelle !== null && Number.isFinite(saisie) ? Math.round((saisie - actuelle) * 100) / 100 : null;
  const unite = compteur === "RECUP" ? "h" : "j";
  const pret = !!salarie && !(compteur === "RTT" && !salarie.repos) && Number.isFinite(saisie) && saisie >= 0 && ecart !== 0 && motif.trim().length >= 3;

  return (
    <section aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`} className="mb-3 flex items-center gap-2 font-titre text-xl font-semibold">
        <SlidersHorizontal size={20} aria-hidden="true" />
        Régularisation de solde
      </h2>
      <CarteVerre className="p-5">
        <form onSubmit={surSoumission(envoyer)} className="space-y-4">
          <div>
            <label htmlFor={`${id}-salarie`} className="mb-1.5 block text-sm font-medium">
              Salarié
            </label>
            <select id={`${id}-salarie`} name="salarie" required value={idSalarie} onChange={(e) => {
                const choisi = salaries.find((s) => String(s.id) === e.target.value);
                setIdSalarie(e.target.value);
                if (compteur === "RTT" && choisi && !choisi.repos) setCompteur("CP");
              }} className={CHAMP}>
              <option value="">Choisir un salarié…</option>
              {salaries.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nom}
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Compteur</legend>
            <div className="flex flex-wrap gap-2">
              {COMPTEURS.map((c) => {
                const bloque = c === "RTT" && !!salarie && !salarie.repos;
                return (
                  <label
                    key={c}
                    title={bloque ? "Temps plein 35h : pas de compteur RTT / JDR" : undefined}
                    className={`rounded-full border border-bord-champ px-3 py-1.5 text-sm text-texte-2 has-checked:border-transparent has-checked:bg-(image:--degrade-action) has-checked:font-medium has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-accent ${
                      bloque ? "cursor-not-allowed opacity-40" : "cursor-pointer"
                    }`}
                  >
                    <input
                      type="radio"
                      name="compteur"
                      value={c}
                      checked={compteur === c}
                      disabled={bloque}
                      onChange={() => setCompteur(c)}
                      className="sr-only"
                    />
                    {LIBELLES_COMPTEUR[c]}
                  </label>
                );
              })}
            </div>
            {salarie && !salarie.repos && (
              <p className="mt-1.5 text-xs text-texte-2">Temps plein 35h : aucun compteur RTT / JDR pour ce salarié.</p>
            )}
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-sm font-medium">Solde actuel</span>
              <p className="flex h-10 items-center font-titre text-base font-semibold">
                {actuelle === null ? <span className="text-sm font-normal text-texte-2">—</span> : `${formaterNombre(actuelle)} ${unite}`}
              </p>
              {actuelle !== null && <input type="hidden" name="ancienne" value={actuelle} />}
            </div>
            <div>
              <label htmlFor={`${id}-nouvelle`} className="mb-1.5 block text-sm font-medium">
                Nouveau solde ({unite})
              </label>
              <input
                id={`${id}-nouvelle`}
                name="nouvelle"
                type="number"
                inputMode="decimal"
                min={0}
                step={0.01}
                required
                value={nouvelle}
                onChange={(e) => setNouvelle(e.target.value)}
                className={CHAMP}
              />
              {ecart !== null && ecart !== 0 && (
                <p className={`mt-1 text-xs ${ecart > 0 ? "text-[#2ee6a6]" : "text-erreur"}`}>
                  Écart : {ecart > 0 ? "+" : ""}
                  {formaterNombre(ecart)} {unite}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor={`${id}-motif`} className="mb-1.5 block text-sm font-medium">
              Motif (obligatoire, journalisé)
            </label>
            <textarea
              id={`${id}-motif`}
              name="motif"
              rows={3}
              required
              minLength={3}
              maxLength={500}
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              className={`${CHAMP} h-auto py-2`}
            />
          </div>

          {etat && (
            <p role={etat.ok ? "status" : "alert"} className={`flex items-start gap-1.5 text-sm ${etat.ok ? "text-texte" : "text-erreur"}`}>
              {etat.ok ? (
                <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-[#2ee6a6]" />
              ) : (
                <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              )}
              {etat.ok ? etat.message : etat.erreur}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!pret || enCours}
              className="degrade-action h-10 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {enCours ? "Enregistrement…" : "Régulariser le solde"}
            </button>
          </div>
        </form>
      </CarteVerre>
    </section>
  );
}
