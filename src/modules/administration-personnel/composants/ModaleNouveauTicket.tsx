"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { AlertTriangle, LoaderCircle, X } from "lucide-react";
import { creerTicket } from "../donnees/actionsTickets";
import { erreurFichier } from "../donnees/reglesDocuments";
import { CATEGORIE_LIBRE, LONGUEUR_CORPS, LONGUEUR_OBJET, categoriesFormulaire, type CategorieTicket } from "../donnees/reglesTickets";
import { proposes, type Choix } from "../donnees/reglesReferentiels";
import { ChampPieceJointe } from "./ChampPieceJointe";
import { televerserPieceTicket } from "./pieceTicket";

const champ = "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte";

/**
 * Formulaire « Nouveau ticket », au nom du compte connecté : catégorie, objet, message détaillé (obligatoires) et pièce jointe facultative.
 * Commun à « Mes échanges > Mes tickets » et à « Nouvelle demande » (Communication) ; la suite (`cree`) revient à l'écran appelant.
 */
export function ModaleNouveauTicket({
  categories,
  question = false,
  fermer,
  cree,
}: {
  categories: Choix[];
  question?: boolean;
  fermer: () => void;
  cree: (ticket: { id: number; message: string }) => void;
}) {
  const choix = categoriesFormulaire(proposes(categories));
  const ref = useRef<HTMLDialogElement>(null);
  const premierChamp = useRef<HTMLSelectElement>(null);
  const [categorie, setCategorie] = useState<CategorieTicket | "">(question && choix.some((c) => c.code === CATEGORIE_LIBRE) ? CATEGORIE_LIBRE : "");
  const [objet, setObjet] = useState("");
  const [message, setMessage] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [progression, setProgression] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  // Fermée par `close()` avant d'être retirée de la page : le navigateur rend alors le focus au bouton qui l'a ouverte.
  useLayoutEffect(() => {
    const d = ref.current;
    d?.showModal();
    premierChamp.current?.focus();
    return () => d?.close();
  }, []);

  const valide = categorie !== "" && objet.trim() !== "" && message.trim() !== "" && !(fichier && erreurFichier(fichier));

  const envoyer = async () => {
    if (!valide || !categorie) return setErreur("Renseignez la catégorie, l'objet et le message.");
    setErreur(null);
    setEnvoi(true);
    try {
      let piece: number | null = null;
      if (fichier) {
        setProgression(0);
        piece = await televerserPieceTicket(fichier, setProgression);
      }
      const r = await creerTicket({ categorie, objet, message, piece });
      if (!r.ok) throw new Error(r.erreur);
      if (r.id) cree({ id: r.id, message: r.message ?? "Ticket ouvert." });
      else fermer();
    } catch (e) {
      setErreur(e instanceof Error && e.message ? e.message : "Le serveur n'a pas répondu. Réessayez.");
      setProgression(null);
      setEnvoi(false);
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="titre-nouveau-ticket"
      onCancel={(e) => {
        e.preventDefault();
        if (!envoi) fermer();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-bord bg-surface p-6 text-sm text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
    >
      <div className="mb-1 flex items-start justify-between gap-3">
        <h2 id="titre-nouveau-ticket" className="font-titre text-lg font-semibold">Nouveau ticket</h2>
        <button
          type="button"
          onClick={fermer}
          disabled={envoi}
          aria-label="Fermer"
          className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-texte-2 hover:bg-surface-2 hover:text-texte disabled:opacity-50"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <p className="mb-4 text-xs text-texte-2">
        {question
          ? "L'assistant n'a pas la réponse ? Expliquez ici votre situation : le service RH vous répondra dans ce ticket."
          : "Posez une question libre ou faites une demande, même sans document à joindre."}{" "}
        Votre RH référent et votre RRH référent seront notifiés.
      </p>
      <div className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Catégorie *</span>
          <select ref={premierChamp} className={champ} value={categorie} disabled={envoi} onChange={(e) => setCategorie(e.target.value as CategorieTicket | "")}>
            <option value="">Choisissez une catégorie</option>
            {choix.map(({ code, libelle }) => (
              <option key={code} value={code}>{libelle}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Objet *</span>
          <input className={champ} maxLength={LONGUEUR_OBJET} value={objet} disabled={envoi} onChange={(e) => setObjet(e.target.value)} placeholder="Ex. : Erreur sur mon bulletin de novembre" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Message détaillé *</span>
          <textarea rows={6} maxLength={LONGUEUR_CORPS} value={message} disabled={envoi} onChange={(e) => setMessage(e.target.value)} placeholder="Décrivez votre question ou votre situation" className="w-full rounded-xl border border-bord-champ bg-fond p-2 text-sm" />
        </label>
        <ChampPieceJointe fichier={fichier} changer={setFichier} desactive={envoi} progression={progression} />
        {erreur && (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
            <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur}
          </p>
        )}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="inline-flex h-10 items-center rounded-xl border border-bord px-5 text-sm hover:bg-surface-2" onClick={fermer} disabled={envoi}>
          Annuler
        </button>
        <button type="button" className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:opacity-50" onClick={envoyer} disabled={envoi || !valide}>
          {envoi && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />} Ouvrir le ticket
        </button>
      </div>
    </dialog>
  );
}
