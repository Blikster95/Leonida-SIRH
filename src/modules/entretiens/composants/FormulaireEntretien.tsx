"use client";

import { useEffect, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { AlertTriangle, CheckCheck, Save, Send, ShieldCheck } from "lucide-react";
import {
  enregistrerComplement,
  enregistrerEvaluation,
  finaliserEntretien,
  soumettreEvaluation,
  validerConnaissance,
} from "../donnees/actionsDossier";
import {
  COMMENTAIRE_MAX,
  droitsDossier,
  evalueLeTravail,
  objectifVide,
  OBJECTIFS,
  obstaclesSoumission,
  type Dossier,
  type EtatAction,
  type NoteCompetence,
  type SaisieCollaborateur,
  type SaisieEvaluateur,
} from "../donnees/types";
import { BoutonConfirme } from "./BoutonConfirme";
import { BOUTON_SECONDAIRE, CARTE, CHAMP, Retour } from "./commun";
import { nouvelObjectif, ObjectifsLecture, ObjectifsSaisie, type ObjectifSaisi } from "./Objectifs";
import { Echelle, Masque, Section, TexteLibre } from "./Section";

/**
 * Les sections d'un entretien, sur une seule page : 5, ou 3 pour un parcours professionnel, sans objectifs ni évaluation
 * globale (`evalueLeTravail`). Chacun ne saisit que ses champs (`droitsDossier`, revérifié par
 * le serveur) ; le reste s'affiche en lecture seule, toujours depuis le dossier lu en base.
 */
export function FormulaireEntretien({ dossier: d }: { dossier: Dossier }) {
  const droits = droitsDossier({ ...d, vu: d.vuLe !== null, finalise: d.finaliseLe !== null });
  const evalue = evalueLeTravail(d.type);

  const [bilanManager, setBilanManager] = useState(d.bilanManager);
  const [notes, setNotes] = useState<NoteCompetence[]>(d.competences);
  const [objectifs, setObjectifs] = useState<ObjectifSaisi[]>(() =>
    d.objectifs.length
      ? d.objectifs.map((o, i) => ({ ...o, cle: `o${i}` }))
      : Array.from({ length: OBJECTIFS.min }, (_, i) => nouvelObjectif(`o${i}`)),
  );
  const [noteGlobale, setNoteGlobale] = useState(d.noteGlobale);
  const [complement, setComplement] = useState<SaisieCollaborateur>({
    bilan: d.bilanCollaborateur,
    mobilite: d.mobilite,
    formation: d.formation,
    evolution: d.evolution,
    commentaire: d.commentaire,
  });
  const [modifie, setModifie] = useState(false);
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();

  // Fermer ou recharger l'onglet avec une saisie non enregistrée : le navigateur demande confirmation.
  useEffect(() => {
    if (!modifie) return;
    const retenir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", retenir);
    return () => window.removeEventListener("beforeunload", retenir);
  }, [modifie]);

  /** Enregistre une saisie locale : la page est marquée « modifiée » et l'ancien message disparaît. */
  const saisir =
    <T,>(poser: (v: T) => void) =>
    (v: T) => {
      poser(v);
      setModifie(true);
      setEtat(null);
    };
  const completer = (champ: keyof SaisieCollaborateur) => saisir((v: string) => setComplement((c) => ({ ...c, [champ]: v })));
  const noter = saisir(({ id, ...champ }: Partial<NoteCompetence> & { id: number }) =>
    setNotes((l) => l.map((n) => (n.id === id ? { ...n, ...champ } : n))),
  );

  const lancer = (action: () => Promise<EtatAction>) =>
    demarrer(async () => {
      try {
        const r = await action();
        setEtat(r);
        if (r?.ok) setModifie(false);
      } catch (e) {
        unstable_rethrow(e);
        // Réseau coupé ou erreur serveur : la saisie reste à l'écran.
        setEtat({ ok: false, erreur: "L'enregistrement a échoué. Votre saisie est conservée à l'écran : réessayez." });
      }
    });

  const saisieEvaluateur = (): SaisieEvaluateur => ({
    bilan: bilanManager,
    noteGlobale: evalue ? noteGlobale : null,
    notes: notes.map(({ id, note, commentaire }) => ({ id, note, commentaire })),
    objectifs: evalue ? objectifs.map(({ intitule, indicateur, echeance, poids }) => ({ intitule, indicateur, echeance, poids })) : [],
  });
  const obstacles = droits.evaluer ? obstaclesSoumission(d.type, { bilan: bilanManager, noteGlobale, objectifs }) : [];
  const competences = droits.evaluer ? notes : d.competences;
  const familles = [...new Set(competences.map((c) => c.famille))];
  const agir = droits.evaluer || droits.completer || droits.finaliser;

  return (
    <div className="space-y-5">
      {/* Champs gelés pendant l'envoi : rien de ce qui est tapé entre-temps ne serait perdu sans avertissement. */}
      <fieldset disabled={enCours} className="min-w-0 space-y-5">
        <Section
          numero={1}
          titre={evalue ? "Bilan de l'année" : "Bilan du parcours professionnel"}
          aide={evalue ? undefined : "Cet entretien ne porte pas sur l'évaluation du travail (Code du travail, art. L6315-1)"}
        >
          <div className="grid gap-5 lg:grid-cols-2">
            <TexteLibre
              libelle="Bilan du manager"
              valeur={droits.evaluer ? bilanManager : d.bilanManager}
              editable={droits.evaluer}
              masque={d.masque}
              onChange={saisir(setBilanManager)}
            />
            <TexteLibre
              libelle="Bilan du collaborateur"
              valeur={droits.completer ? complement.bilan : d.bilanCollaborateur}
              editable={droits.completer}
              onChange={completer("bilan")}
            />
          </div>
        </Section>

        <Section numero={2} titre="Compétences" aide="Notes de 1 à 5 attribuées par le manager">
          {d.masque ? (
            <Masque />
          ) : competences.length === 0 ? (
            <p className="text-sm text-texte-2">
              {droits.evaluer ? "Aucune compétence active dans le Paramétrage." : "Aucune compétence évaluée."}
            </p>
          ) : (
            <div className="space-y-5">
              {familles.map((famille) => (
                <div key={famille}>
                  <h3 className="mb-2 text-sm font-semibold text-texte-2">{famille}</h3>
                  <ul className="divide-y divide-bord rounded-xl border border-bord">
                    {competences
                      .filter((c) => c.famille === famille)
                      .map((c) => {
                        // Même calcul que la colonne `note_sur_10` de la base, pour l'affichage pendant la saisie.
                        const sur10 = droits.evaluer ? c.note && c.note * 2 : c.sur10;
                        return (
                          <li key={c.id} className="grid gap-x-4 gap-y-2 px-4 py-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
                            <div>
                              <p className="text-sm font-medium">{c.libelle}</p>
                              {d.mappingSur10 && sur10 !== null && (
                                <p className="text-xs text-texte-2 tabular-nums">soit {sur10.toLocaleString("fr-FR")} / 10</p>
                              )}
                            </div>
                            <div className="space-y-2">
                              <Echelle
                                legende={c.libelle}
                                valeur={c.note}
                                libelles={d.libellesNotes}
                                editable={droits.evaluer}
                                onChange={(note) => noter({ id: c.id, note })}
                              />
                              {droits.evaluer ? (
                                <input
                                  aria-label={`Commentaire : ${c.libelle}`}
                                  placeholder="Commentaire"
                                  maxLength={COMMENTAIRE_MAX}
                                  value={c.commentaire}
                                  onChange={(e) => noter({ id: c.id, commentaire: e.target.value })}
                                  className={CHAMP}
                                />
                              ) : (
                                c.commentaire && <p className="text-sm break-words whitespace-pre-wrap text-texte-2">{c.commentaire}</p>
                              )}
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Section>

        {evalue && (
          <Section numero={3} titre="Objectifs N+1" aide={
              droits.suivre
                ? "Objectifs verrouillés ; leur avancement se suit tout au long de l'année"
                : `${OBJECTIFS.min} à ${OBJECTIFS.max} objectifs, dont les poids totalisent 100 %`
            }>
            {d.masque ? (
              <Masque />
            ) : droits.evaluer ? (
              <ObjectifsSaisie objectifs={objectifs} onChange={saisir(setObjectifs)} />
            ) : (
              <ObjectifsLecture objectifs={d.objectifs} suivi={droits.suivre ? d.id : null} />
            )}
          </Section>
        )}

        <Section numero={evalue ? 4 : 3} titre="Souhaits d'évolution" aide="Renseignés par le collaborateur">
          <div className="grid gap-5 lg:grid-cols-3">
            {(
              [
                ["mobilite", "Mobilité interne"],
                ["formation", "Formation souhaitée"],
                ["evolution", "Évolution de poste"],
              ] as const
            ).map(([champ, libelle]) => (
              <TexteLibre
                key={champ}
                libelle={libelle}
                valeur={droits.completer ? complement[champ] : d[champ]}
                editable={droits.completer}
                onChange={completer(champ)}
              />
            ))}
          </div>
        </Section>

        {evalue && (
          <Section numero={5} titre="Évaluation globale">
            {d.masque ? (
              <Masque />
            ) : (
              <Echelle
                legende="Évaluation globale"
                valeur={droits.evaluer ? noteGlobale : d.noteGlobale}
                libelles={d.libellesEval}
                editable={droits.evaluer}
                complete
                onChange={saisir(setNoteGlobale)}
              />
            )}
          </Section>
        )}

        {(d.statut === "SOUMIS" || d.statut === "SIGNE") && (
          <section className={`${CARTE} p-5`}>
            <TexteLibre
              libelle="Commentaire du collaborateur"
              valeur={droits.valider ? complement.commentaire : d.commentaire}
              editable={droits.valider}
              onChange={completer("commentaire")}
            />
          </section>
        )}
      </fieldset>

      {(agir || etat) && (
        <div className={`${CARTE} space-y-4 p-5`}>
          {droits.evaluer && obstacles.length > 0 && (
            <div className="text-sm">
              <p className="flex items-center gap-1.5 font-medium">
                <AlertTriangle size={16} aria-hidden="true" className="text-alerte" />
                Avant de soumettre l&apos;entretien
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-9 text-texte-2">
                {obstacles.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </div>
          )}
          <Retour etat={etat} />
          <div className="flex flex-wrap items-center justify-end gap-3">
            {modifie && !enCours && <p className="mr-auto text-sm text-texte-2">Modifications non enregistrées</p>}
            {enCours && <p role="status" className="mr-auto text-sm text-texte-2">Enregistrement…</p>}
            {(droits.evaluer || droits.completer) && (
              <button
                type="button"
                disabled={enCours}
                onClick={() => lancer(() => (droits.evaluer ? enregistrerEvaluation(d.id, saisieEvaluateur()) : enregistrerComplement(d.id, complement)))}
                className={`${BOUTON_SECONDAIRE} border border-bord-champ disabled:opacity-50`}
              >
                <Save size={16} aria-hidden="true" />
                Enregistrer
              </button>
            )}
            {droits.evaluer && (
              <BoutonConfirme
                icone={<Send size={16} aria-hidden="true" />}
                libelle="Soumettre au collaborateur"
                question={`Soumettre cet entretien à ${d.collaborateur} ? ${
                  evalue
                    ? `Le bilan, les notes, les ${objectifs.filter((o) => !objectifVide(o)).length} objectifs et l'évaluation globale`
                    : "Le bilan et les notes de compétences"
                } ne seront plus modifiables.`}
                confirmer="Soumettre"
                enCours={enCours}
                disabled={obstacles.length > 0}
                onConfirmer={() => lancer(() => soumettreEvaluation(d.id, saisieEvaluateur()))}
              />
            )}
            {droits.valider && (
              <BoutonConfirme
                icone={<CheckCheck size={16} aria-hidden="true" />}
                libelle="Vu et pris connaissance"
                question="Confirmer avoir pris connaissance de votre entretien ? Vos réponses seront enregistrées et ne seront plus modifiables."
                confirmer="Confirmer"
                enCours={enCours}
                onConfirmer={() => lancer(() => validerConnaissance(d.id, complement))}
              />
            )}
            {droits.finaliser && (
              <BoutonConfirme
                icone={<ShieldCheck size={16} aria-hidden="true" />}
                libelle="Finaliser"
                question={
                  d.vuLe
                    ? "Finaliser cet entretien ? Il sera signé par les deux parties et définitivement verrouillé."
                    : "Finaliser cet entretien ? Le collaborateur n'en a pas encore pris connaissance : il sera signé et verrouillé dès sa validation."
                }
                confirmer="Finaliser"
                enCours={enCours}
                onConfirmer={() => lancer(() => finaliserEntretien(d.id))}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
