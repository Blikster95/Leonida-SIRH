"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Download, Eye, EyeOff, Lock, LoaderCircle, Paperclip, Send } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { cloturerTicket, lireMorceauPieceTicket, repondreTicket } from "../donnees/actionsTickets";
import { erreurFichier, formaterHorodatage, formaterTailleDocument } from "../donnees/reglesDocuments";
import { libelleDe, type Choix } from "../donnees/reglesReferentiels";
import { BADGES_TICKET, LONGUEUR_CORPS, STATUTS_TICKET, TICKETS_PERSO, TICKETS_RH, type DetailTicket, type PieceTicket } from "../donnees/reglesTickets";
import { ApercuDocument } from "./ApercuDocument";
import { BadgeService } from "./Badges";
import { ChampPieceJointe } from "./ChampPieceJointe";
import { ouvrirDocument } from "./fichierDocument";
import { televerserPieceTicket } from "./pieceTicket";

// Boutons des pièces jointes, posés sur les bulles claires du fil : couleurs fixes, indépendantes du thème.
const bouton =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-[#1E293B] hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40";

/**
 * Détail d'un ticket : fil chronologique (auteur, horodatage, pièce jointe avec aperçu intégré), réponse avec pièce
 * jointe facultative et « Clôturer le ticket » tant qu'il est ouvert ; lecture seule une fois clôturé.
 */
export function FilTicket({ ticket: t, idConnecte, categories }: { ticket: DetailTicket; idConnecte: number; categories: Choix[] }) {
  const router = useRouter();
  const [reponse, setReponse] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [progression, setProgression] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [apercu, setApercu] = useState<number | null>(null);
  const [cloture, setCloture] = useState(false);
  const clos = t.statut === "CLOTURE";
  // Le demandeur revient à « Mes tickets » (Mes échanges), le service RH à « Suivi ticket » (Communication).
  const retour = t.role === "SALARIE" && t.matricule === idConnecte ? TICKETS_PERSO : TICKETS_RH;

  const repondre = async () => {
    if (!reponse.trim()) return setErreur("Saisissez votre réponse.");
    if (fichier && erreurFichier(fichier)) return setErreur(erreurFichier(fichier));
    setErreur(null);
    setEnvoi(true);
    try {
      let piece: number | null = null;
      if (fichier) {
        setProgression(0);
        piece = await televerserPieceTicket(fichier, setProgression);
      }
      const r = await repondreTicket(t.id, reponse, piece);
      if (!r.ok) throw new Error(r.erreur);
      setReponse("");
      setFichier(null);
      setInfo(r.message ?? null);
      router.refresh();
    } catch (e) {
      setErreur(e instanceof Error && e.message ? e.message : "Le serveur n'a pas répondu. Réessayez.");
    } finally {
      setProgression(null);
      setEnvoi(false);
    }
  };

  const cloturer = async () => {
    setEnvoi(true);
    const r = await cloturerTicket(t.id).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Réessayez." }));
    setEnvoi(false);
    setCloture(false);
    if (!r.ok) return setErreur(r.erreur);
    setErreur(null);
    setInfo(r.message ?? null);
    router.refresh();
  };

  return (
    <div className="max-w-4xl">
      <Link href={retour} className="mb-4 inline-flex items-center gap-1.5 text-sm text-texte-2 hover:text-texte">
        <ArrowLeft size={16} aria-hidden="true" /> Retour aux tickets
      </Link>

      <header data-tour="communication-ticket-entete" className="mb-5 rounded-2xl border border-bord bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-accent tabular-nums">{t.numero_ticket}</p>
            <h1 className="font-titre text-xl font-semibold break-words">{t.objet}</h1>
            <p className="mt-1 text-sm text-texte-2">{libelleDe(categories, t.categorie)}</p>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${BADGES_TICKET[t.statut]}`}>{STATUTS_TICKET[t.statut]}</span>
        </div>
        <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-texte-2">Salarié</dt>
            <dd>{t.prenom} {nomPropre(t.nom)} <span className="text-texte-2 tabular-nums">· {t.matricule}</span></dd>
          </div>
          <div>
            <dt className="text-xs text-texte-2">Service</dt>
            <dd><BadgeService code={t.code_service} /></dd>
          </div>
          <div>
            <dt className="text-xs text-texte-2">Ouvert le</dt>
            <dd className="tabular-nums">{formaterHorodatage(t.date_creation)}</dd>
          </div>
          <div>
            <dt className="text-xs text-texte-2">{clos ? "Clôturé le" : "Dernière mise à jour"}</dt>
            <dd className="tabular-nums">{formaterHorodatage(clos && t.date_cloture ? t.date_cloture : t.date_maj)}</dd>
          </div>
        </dl>
      </header>

      {erreur && (
        <p role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur}
        </p>
      )}
      {info && !erreur && (
        <p role="status" className="mb-3 rounded-xl border border-bord bg-surface-2 p-3 text-sm">{info}</p>
      )}

      <h2 className="mb-3 font-titre text-base font-medium">Échanges</h2>
      <ol data-tour="communication-ticket-echanges" className="space-y-3">
        {t.messages.map((m) => {
          const moi = m.auteur === idConnecte;
          return (
            <li
              key={m.id}
              // Bulles claires et contrastées dans les deux thèmes : salarié en blanc / gris très clair, service RH en bleu très pâle.
              className={`rounded-2xl border p-4 text-sm ${
                m.du_salarie ? "border-slate-300 bg-[#F8FAFC] text-[#1E293B]" : "border-blue-200 bg-[#EFF6FF] text-[#0F172A]"
              } ${moi ? "sm:ml-10" : "sm:mr-10"}`}
            >
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">
                  {m.auteur_nom}
                  <span className="ml-2 text-xs font-normal text-slate-600">{m.du_salarie ? "Salarié" : "Service RH"}{moi ? " · vous" : ""}</span>
                </p>
                <time className="text-xs text-slate-600 tabular-nums" dateTime={m.date_envoi}>{formaterHorodatage(m.date_envoi)}</time>
              </div>
              <p className="whitespace-pre-line break-words">{m.corps}</p>
              {m.piece && <Piece piece={m.piece} ouverte={apercu === m.piece.id} basculer={(id) => setApercu(apercu === id ? null : id)} erreur={setErreur} />}
            </li>
          );
        })}
      </ol>

      {clos ? (
        <p data-tour="communication-ticket-clos" className="mt-5 flex items-center gap-2 rounded-xl border border-bord bg-surface-2 p-3 text-sm text-texte-2">
          <Lock size={16} aria-hidden="true" /> Ticket clôturé : l&apos;historique est en lecture seule.
        </p>
      ) : (
        <section aria-labelledby="titre-reponse" data-tour="communication-ticket-reponse" className="mt-5 rounded-2xl border border-bord bg-surface p-4">
          <h2 id="titre-reponse" className="mb-2 font-titre text-base font-medium">Répondre</h2>
          <textarea
            rows={4}
            maxLength={LONGUEUR_CORPS}
            value={reponse}
            disabled={envoi}
            onChange={(e) => setReponse(e.target.value)}
            aria-label="Votre réponse"
            placeholder={t.role === "SALARIE" ? "Votre message au service RH…" : "Votre réponse au salarié…"}
            className="w-full rounded-xl border border-bord-champ bg-fond p-2 text-sm"
          />
          <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
            <ChampPieceJointe fichier={fichier} changer={setFichier} desactive={envoi} progression={progression} />
            <div className="flex gap-2">
              <button type="button" data-tour="communication-ticket-cloture" onClick={() => setCloture(true)} disabled={envoi} className="inline-flex h-10 items-center gap-2 rounded-xl border border-bord px-4 text-sm hover:bg-surface-2 disabled:opacity-50">
                <Lock size={15} aria-hidden="true" /> Clôturer le ticket
              </button>
              <button
                type="button"
                onClick={repondre}
                disabled={envoi || !reponse.trim() || (fichier !== null && erreurFichier(fichier) !== null)}
                className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:opacity-50"
              >
                {envoi ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />} Envoyer
              </button>
            </div>
          </div>
        </section>
      )}

      <ConfirmationCloture ouverte={cloture} fermer={() => setCloture(false)} confirmer={cloturer} enCours={envoi} />
    </div>
  );
}

/** Pièce jointe d'un message : nom, taille, aperçu intégré (sous le message) et téléchargement. */
function Piece({ piece, ouverte, basculer, erreur }: { piece: PieceTicket; ouverte: boolean; basculer: (id: number) => void; erreur: (e: string) => void }) {
  const [chargement, setChargement] = useState(false);
  const telecharger = async () => {
    setChargement(true);
    try {
      await ouvrirDocument(piece, true, lireMorceauPieceTicket);
    } catch (e) {
      erreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  };
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-300 bg-white/70 px-3 py-2 text-xs text-[#1E293B]">
        <Paperclip size={14} aria-hidden="true" className="text-slate-600" />
        <span className="min-w-0 grow break-all">{piece.nom_fichier} · {formaterTailleDocument(piece.taille_octets)}</span>
        <button type="button" className={`${bouton} ${ouverte ? "border-blue-400 text-blue-800" : ""}`} aria-expanded={ouverte} onClick={() => basculer(piece.id)}>
          {ouverte ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />} Consulter
        </button>
        <button type="button" className={bouton} disabled={chargement} onClick={telecharger}>
          {chargement ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> : <Download size={14} aria-hidden="true" />} Télécharger
        </button>
      </div>
      {ouverte && <ApercuDocument key={piece.id} document={piece} lire={lireMorceauPieceTicket} fermer={() => basculer(piece.id)} />}
    </div>
  );
}

function ConfirmationCloture({ ouverte, fermer, confirmer, enCours }: { ouverte: boolean; fermer: () => void; confirmer: () => void; enCours: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (ouverte && d && !d.open) d.showModal();
    if (!ouverte && d?.open) d.close();
  }, [ouverte]);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        fermer();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-bord bg-surface p-6 text-sm leading-6 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
    >
      <p>Clôturer ce ticket ? Il passera dans l&apos;onglet « Clôturés » et plus aucune réponse ne sera possible.</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="inline-flex h-10 items-center rounded-xl border border-bord px-5 text-sm hover:bg-surface-2" onClick={fermer}>Non</button>
        <button type="button" className="degrade-action inline-flex h-10 items-center rounded-xl px-5 text-sm font-medium text-white disabled:opacity-50" onClick={confirmer} disabled={enCours}>
          Oui, clôturer
        </button>
      </div>
    </dialog>
  );
}
