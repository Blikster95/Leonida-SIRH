"use client";

import { useState, useTransition } from "react";
import { Undo2 } from "lucide-react";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { annulerSortie } from "../donnees/actionsSortie";
import { MOTIFS_SORTIE, STATUTS_SORTIE, type StatutSortie } from "../donnees/reglesSortie";
import type { Sortie } from "../donnees/sorties";
import { Dialogue } from "./Dialogue";
import { SECONDAIRE, dateFr } from "./styles";

const COULEURS: Record<StatutSortie, string> = { EN_COURS: "text-alerte", EFFECTIVE: "text-texte", ANNULEE: "text-texte-2" };

/** Sorties de la période, avec « Annuler la sortie » tant que la date de fin n'est pas dépassée. `consultation` : sans colonne d'action. */
export function SortieListe({ sorties, periode, consultation = false }: { sorties: Sortie[]; periode: string; consultation?: boolean }) {
  const [choix, setChoix] = useState<Sortie | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <>
      <p role="status" className={message ? "rounded-xl border border-bord bg-surface-2 p-3 text-sm" : "sr-only"}>{message}</p>
      <div data-tour={consultation ? "parcours-sortis-liste" : "parcours-sorties-liste"}>
        {sorties.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-10 text-center text-sm text-texte-2">Aucune sortie en {periode}.</p>
        ) : (
          <div className="tableau-fige rounded-2xl border border-bord bg-surface">
            <table className="w-full min-w-[52rem] text-left text-sm">
              <caption className="sr-only">Sorties en {periode}</caption>
              <thead className="text-xs text-texte-2">
                <tr>
                  {["Salarié", "Matricule", "Motif", "Saisie le", "Date de fin", "Statut"].map((t) => <th key={t} scope="col" className="bg-surface px-4 py-3 font-medium">{t}</th>)}
                  {!consultation && <th scope="col" className="bg-surface px-4 py-3"><span className="sr-only">Action</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-bord">
                {sorties.map((s) => (
                  <tr key={s.id ?? `contrat-${s.salarie}`} className={s.statut === "ANNULEE" ? "text-texte-2" : undefined}>
                    <th scope="row" className="px-4 py-3 font-medium"><LienSurvol href={`/administration/contrats/${s.salarie}`} className="hover:underline">{s.nom}</LienSurvol></th>
                    <td className="px-4 py-3 tabular-nums">{s.salarie}</td>
                    <td className="px-4 py-3">{s.motif ? MOTIFS_SORTIE[s.motif] : <span className="text-texte-2">Non renseigné</span>}</td>
                    <td className="px-4 py-3 tabular-nums">{s.saisieLe ? dateFr(s.saisieLe) : <span className="text-texte-2">Non renseignée</span>}{s.auteur && <span className="block text-xs text-texte-2">par {s.auteur}</span>}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {s.fin ? dateFr(s.fin) : "Retirée du contrat"}
                      {s.fin !== s.finSaisie && <span className="block text-xs text-texte-2">Saisie ici : {dateFr(s.finSaisie)}</span>}
                    </td>
                    <td className={`px-4 py-3 font-medium ${COULEURS[s.statut]}`}>{STATUTS_SORTIE[s.statut]}</td>
                    {!consultation && <td className="px-4 py-3 text-right">
                      {s.annulable && (
                        <button
                          type="button"
                          className={`${SECONDAIRE} whitespace-nowrap hover:text-erreur`}
                          aria-label={`Annuler la sortie de ${s.nom}`}
                          onClick={() => {
                            setMessage(null);
                            setChoix(s);
                          }}
                        >
                          <Undo2 size={16} aria-hidden="true" /> Annuler la sortie
                        </button>
                      )}
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {choix && (
        <Confirmation
          sortie={choix}
          fermer={() => setChoix(null)}
          reussi={(m) => {
            setChoix(null);
            setMessage(m);
          }}
        />
      )}
    </>
  );
}

function Confirmation({ sortie: s, fermer, reussi }: { sortie: Sortie; fermer: () => void; reussi: (message: string) => void }) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  return (
    <Dialogue titre={`Annuler la sortie de ${s.nom} ?`} enCours={enCours} fermer={fermer}>
      <p className="text-texte-2">
        {!s.fin
          ? "La date de fin a déjà été retirée du contrat : elle n'est pas modifiée."
          : s.ancienne
            ? `Le contrat retrouve sa date de fin d'origine, le ${dateFr(s.ancienne)}.`
            : "La date de fin est retirée du contrat et de la fiche."}{" "}
        S&apos;il existe, le « Préavis en cours » de la GTA est supprimé, et le certificat de travail est retiré des documents du salarié.
      </p>
      {erreur && <p role="alert" className="rounded-xl border border-erreur/50 bg-erreur/10 p-3">{erreur}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" autoFocus disabled={enCours} className={SECONDAIRE} onClick={fermer}>Garder la sortie</button>
        <button
          type="button"
          disabled={enCours}
          className={`${SECONDAIRE} border-erreur/60 text-erreur`}
          onClick={() => {
            setErreur(null);
            demarrer(async () => {
              const r = await annulerSortie(s.id ?? 0).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer." }));
              if (r.ok) reussi(r.message);
              else setErreur(r.erreur);
            });
          }}
        >
          {enCours ? "Annulation" : "Annuler la sortie"}
        </button>
      </div>
    </Dialogue>
  );
}
