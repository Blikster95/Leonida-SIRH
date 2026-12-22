"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, LoaderCircle, Pencil, Undo2 } from "lucide-react";
import { MASQUE_SENSIBLE, type ChampSensibleDossier } from "../donnees/reglesDossier";

/** Durée d'affichage en clair avant remasquage automatique. */
const DUREE_MS = 15_000;

const boutonChamp =
  "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-bord px-2.5 text-xs hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50";

/** « 1 85 05 78 006 084 36 » ou IBAN par groupes de 4. */
const presenter = (champ: ChampSensibleDossier, v: string) =>
  champ === "iban" ? v.replace(/(.{4})(?=.)/g, "$1 ") : v.replace(/^(.)(..)(..)(..)(...)(...)(..)$/, "$1 $2 $3 $4 $5 $6 $7");

/**
 * NIR ou IBAN du dossier personnel. Le navigateur ne reçoit qu'un masque : « Révéler » demande la valeur au serveur
 * (droits vérifiés, trace au journal d'audit) et ne la garde que quelques secondes, jamais dans la saisie du formulaire.
 */
export function ChampSensible({
  matricule,
  champ,
  libelle,
  enregistre,
  saisie: input,
  changer,
}: {
  matricule: number;
  champ: ChampSensibleDossier;
  libelle: string;
  /** Une valeur existe en base. */
  enregistre: boolean;
  saisie: React.ComponentProps<"input"> & { value: string };
  changer: (v: string) => void;
}) {
  const [revelee, setRevelee] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const demande = useRef<AbortController | null>(null);
  const masque = input.value === MASQUE_SENSIBLE;

  const masquer = () => {
    demande.current?.abort();
    setEnCours(false);
    setRevelee(null);
  };

  // Remasquage : après le délai, ou dès que l'onglet n'est plus visible (une réponse en route est abandonnée).
  useEffect(() => {
    const surVisibilite = () => document.hidden && masquer();
    document.addEventListener("visibilitychange", surVisibilite);
    return () => {
      document.removeEventListener("visibilitychange", surVisibilite);
      demande.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (revelee === null) return;
    const t = setTimeout(() => setRevelee(null), DUREE_MS);
    return () => clearTimeout(t);
  }, [revelee]);

  const reveler = async () => {
    const controle = new AbortController();
    demande.current = controle;
    setErreur(null);
    setEnCours(true);
    try {
      const r = await fetch("/api/administration/donnees-sensibles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matricule, champ }),
        cache: "no-store",
        signal: controle.signal,
      });
      const corps = (await r.json()) as { valeur?: string; erreur?: string };
      if (controle.signal.aborted) return;
      if (r.ok && corps.valeur) setRevelee(corps.valeur);
      else setErreur(corps.erreur ?? "Affichage impossible.");
    } catch {
      if (!controle.signal.aborted) setErreur("Le serveur n'a pas répondu. Réessayez.");
    }
    if (!controle.signal.aborted) setEnCours(false);
  };

  if (!masque) {
    return (
      <>
        <div className="flex gap-2">
          <input {...input} id={champ} autoComplete="off" />
          {enregistre && (
            <button type="button" className={boutonChamp} title="Garder la valeur enregistrée" aria-label={`${libelle} : garder la valeur enregistrée`} onClick={() => changer(MASQUE_SENSIBLE)}>
              <Undo2 size={15} aria-hidden="true" />
            </button>
          )}
        </div>
        {enregistre && !input.value && <p className="mt-1 text-xs text-texte-2">Champ vide : la valeur enregistrée sera supprimée.</p>}
      </>
    );
  }
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <input
          {...input}
          id={champ}
          autoComplete="off"
          readOnly
          value={revelee === null ? MASQUE_SENSIBLE : presenter(champ, revelee)}
          className={`${input.className ?? ""} basis-full tabular-nums`}
        />
        <button type="button" className={boutonChamp} disabled={enCours} aria-label={`${revelee === null ? "Révéler" : "Masquer"} : ${libelle}`} onClick={revelee === null ? reveler : masquer}>
          {enCours ? <LoaderCircle size={15} aria-hidden="true" className="animate-spin" /> : revelee === null ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
          {revelee === null ? "Révéler" : "Masquer"}
        </button>
        <button
          type="button"
          className={boutonChamp}
          aria-label={`Remplacer : ${libelle}`}
          onClick={() => {
            masquer();
            setErreur(null);
            changer("");
          }}
        >
          <Pencil size={15} aria-hidden="true" /> Remplacer
        </button>
      </div>
      {erreur && <p role="alert" className="mt-1 text-xs text-erreur">{erreur}</p>}
    </>
  );
}
