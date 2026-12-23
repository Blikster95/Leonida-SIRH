"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowUp, Info, LoaderCircle, MapPin, MessageCircleQuestionMark, X } from "lucide-react";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { CIBLE_ASSISTANT } from "./ouvrir";
import { QUESTION_MAX, type ReponseAssistant } from "./types";

type Echange = { id: number; question: string; reponse: ReponseAssistant | null; erreur?: string };

const INDISPONIBLE = "L'assistant ne répond pas. Vérifiez votre connexion, puis réessayez.";

async function interroger(question: string): Promise<ReponseAssistant> {
  const r = await fetch("/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
    signal: AbortSignal.timeout(15_000),
  });
  if (r.status === 401) throw new Error("Votre session est terminée. Reconnectez-vous pour continuer.");
  if (!r.ok || r.redirected) throw new Error(INDISPONIBLE);
  return r.json();
}

/**
 * Assistant du SIRH : panneau latéral ouvert depuis la barre supérieure. Il cite les fiches d'utilisation ouvertes au compte connecté
 * (`POST /api/assistant`). La conversation ne quitte pas la page : elle disparaît au rechargement.
 */
export function BoutonAssistant() {
  const dialogue = useRef<HTMLDialogElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const dernier = useRef<HTMLLIElement>(null);
  const appuiDehors = useRef(false);
  const numero = useRef(0);
  const [accueil, setAccueil] = useState<ReponseAssistant | null>(null);
  const [echanges, setEchanges] = useState<Echange[]>([]);
  const [saisie, setSaisie] = useState("");
  const idTitre = useId();
  const enCours = echanges.some((e) => !e.reponse && !e.erreur);

  const ouvrir = () => {
    // Une fenêtre déjà ouverte (formulaire, visite guidée) garde la main.
    if (document.querySelector("dialog:modal")) return;
    dialogue.current?.showModal();
    champ.current?.focus();
    // Sans question, le serveur renvoie les espaces du compte et des exemples. Relu à chaque ouverture : les droits peuvent changer.
    interroger("").then(setAccueil, () => {});
  };
  const fermer = () => dialogue.current?.close();

  const poser = async (texte: string) => {
    const question = texte.trim();
    if (!question || enCours) return;
    const id = ++numero.current;
    const completer = (suite: Partial<Echange>) => setEchanges((l) => l.map((e) => (e.id === id ? { ...e, ...suite } : e)));
    setEchanges((l) => [...l, { id, question, reponse: null }]);
    setSaisie("");
    champ.current?.focus();
    try {
      completer({ reponse: await interroger(question) });
    } catch (e) {
      completer({ erreur: e instanceof Error && e.name === "Error" ? e.message : INDISPONIBLE });
    }
  };

  // La question reste en haut de la zone : la réponse se lit depuis son début.
  // Accolades obligatoires : scrollIntoView renvoie une promesse dans les navigateurs récents, que React prendrait pour un nettoyage.
  useEffect(() => {
    dernier.current?.scrollIntoView({ block: "start" });
  }, [echanges]);

  return (
    <>
      <button
        type="button"
        data-tour={CIBLE_ASSISTANT}
        onClick={ouvrir}
        aria-haspopup="dialog"
        aria-label="Ouvrir l'assistant"
        title="Assistant : comment faire, où, avec quels droits"
        className="grid size-10 place-items-center rounded-xl border border-bord-champ bg-surface text-texte hover:bg-surface-2"
      >
        <MessageCircleQuestionMark size={20} aria-hidden="true" />
      </button>
      <dialog
        ref={dialogue}
        aria-labelledby={idTitre}
        onPointerDown={(e) => {
          appuiDehors.current = e.target === e.currentTarget;
        }}
        onClick={(e) => appuiDehors.current && e.target === e.currentTarget && fermer()}
        className="panneau m-0 ml-auto h-dvh max-h-none w-full max-w-md flex-col border-l border-bord bg-surface p-0 text-left text-texte open:flex"
      >
        <div aria-hidden="true" className="h-1 shrink-0 bg-(image:--degrade)" />
        <header className="flex shrink-0 items-start gap-3 border-b border-bord px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id={idTitre} className="font-titre text-xl font-semibold">
              Assistant
            </h2>
            <p className="text-xs text-texte-2">Répond avec les fiches d&apos;utilisation ouvertes à votre profil.</p>
          </div>
          <button type="button" onClick={fermer} aria-label="Fermer l'assistant" className="grid size-10 shrink-0 place-items-center rounded-lg text-texte-2 hover:bg-surface-2 hover:text-texte">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {accueil && !echanges.length && <Reponse r={accueil} poser={poser} fermer={fermer} />}
          <ol aria-live="polite" aria-busy={enCours} className="flex flex-col gap-6">
            {echanges.map((e, n) => (
              <li key={e.id} ref={n === echanges.length - 1 ? dernier : undefined} className="flex scroll-mt-2 flex-col gap-3">
                <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-surface-2 px-4 py-2 text-sm wrap-anywhere">
                  <span className="sr-only">Votre question : </span>
                  {e.question}
                </p>
                {e.reponse ? (
                  <Reponse r={e.reponse} poser={poser} fermer={fermer} />
                ) : e.erreur ? (
                  <p className="text-sm text-erreur">{e.erreur}</p>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-texte-2">
                    <LoaderCircle size={16} aria-hidden="true" className="animate-spin text-accent" /> Recherche dans les fiches…
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>

        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void poser(saisie);
          }}
          className="shrink-0 border-t border-bord px-5 py-4"
        >
          <div className="flex h-11 items-center gap-2 rounded-xl border border-bord-champ bg-fond pr-1 pl-3 focus-within:border-accent">
            <input
              ref={champ}
              type="text"
              aria-label="Votre question"
              autoComplete="off"
              maxLength={QUESTION_MAX}
              placeholder="Ex. comment annuler un congé ?"
              value={saisie}
              onChange={(e) => setSaisie(e.target.value)}
              className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-texte-2 sm:text-sm"
            />
            <button type="submit" disabled={enCours || !saisie.trim()} aria-label="Envoyer la question" className="degrade-action grid size-9 shrink-0 place-items-center rounded-lg text-white disabled:cursor-default disabled:opacity-50">
              <ArrowUp size={18} aria-hidden="true" />
            </button>
          </div>
          <p className="mt-2 text-xs text-texte-2">Lecture seule : aucune donnée personnelle consultée, aucune action faite à votre place.</p>
        </form>
      </dialog>
    </>
  );
}

function Reponse({ r, poser, fermer }: { r: ReponseAssistant; poser: (question: string) => void; fermer: () => void }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <h3 className="font-titre text-base font-medium">{r.titre}</h3>
      {r.texte.map((t) => (
        <p key={t}>{t}</p>
      ))}
      {r.etapes.length > 0 && (
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 marker:font-medium marker:text-accent">
          {r.etapes.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ol>
      )}
      {r.aSavoir.length > 0 && (
        <div>
          <p className="font-medium">À savoir</p>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-5 text-texte-2">
            {r.aSavoir.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}
      {r.rappel && (
        <p className="flex gap-2 rounded-xl border border-bord bg-surface-2 px-3 py-2 text-xs">
          <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-alerte" />
          {r.rappel}
        </p>
      )}
      {r.ecran && (
        <p className="flex items-start gap-1.5 text-texte-2">
          <MapPin size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          {r.ecran.href ? (
            <Link href={r.ecran.href} onClick={fermer} className="text-accent underline underline-offset-2">
              {r.ecran.chemin}
            </Link>
          ) : (
            r.ecran.chemin
          )}
        </p>
      )}
      {r.suggestions.length > 0 && (
        <div>
          <p className="text-xs text-texte-2">{r.statut === "aide" ? "Par exemple" : "Dans les fiches"}</p>
          <ul className="mt-1.5 flex flex-col items-start gap-1.5">
            {r.suggestions.map((s) => (
              <li key={s}>
                <button type="button" onClick={() => poser(s)} className="rounded-xl border border-bord px-3 py-2 text-left hover:border-bord-champ hover:bg-surface-2">
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
