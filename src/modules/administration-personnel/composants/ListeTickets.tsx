"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, LoaderCircle, Plus } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { creerTicket } from "../donnees/actionsTickets";
import { erreurFichier, formaterHorodatage } from "../donnees/reglesDocuments";
import {
  BADGES_TICKET,
  CATEGORIE_LIBRE,
  LONGUEUR_CORPS,
  LONGUEUR_OBJET,
  STATUTS_TICKET,
  TICKETS_PERSO,
  categoriesFormulaire,
  cheminTickets,
  adresseTickets,
  type CategorieTicket,
  type EspaceTickets,
  type LigneTicket,
  type OngletTickets,
} from "../donnees/reglesTickets";
import { libelleDe, proposes, type Choix } from "../donnees/reglesReferentiels";
import { BadgeService } from "./Badges";
import { ChampPieceJointe } from "./ChampPieceJointe";
import { Pagination } from "./Pagination";
import { PastilleOrange, miseEnValeur } from "./PastilleOrange";
import { televerserPieceTicket } from "./pieceTicket";

type Liste = { lignes: LigneTicket[]; total: number; page: number; compteurs: Record<OngletTickets, number> };

const colonnes =
  "xl:grid xl:grid-cols-[6.5rem_minmax(0,1.2fr)_10rem_minmax(0,1fr)_minmax(0,1.4fr)_9.5rem_8rem_8rem] xl:items-center xl:gap-3";
const champ = "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte";

/**
 * Liste des tickets (style Annuaire, 10 par page) : sous-onglets « En cours » / « Clôturés ». Vue `PERSO` (Mes échanges) :
 * tickets du salarié connecté ; vue `RH` (Communication > Suivi ticket) : ses salariés, RH_ADMIN « Mes salariés » / « Tous ».
 */
export function ListeTickets({
  liste,
  onglet,
  espace,
  admin,
  tous,
  categories,
  question = false,
  demande = false,
}: {
  liste: Liste;
  onglet: OngletTickets;
  espace: EspaceTickets;
  admin: boolean;
  tous: boolean;
  /** Catégories du Paramétrage : actives proposées à l'ouverture, toutes pour les libellés. */
  categories: Choix[];
  /** Arrivée depuis l'assistant : formulaire déjà ouvert, prêt pour une question libre. */
  question?: boolean;
  /** Arrivée depuis « Nouvelle demande » (Communication) : formulaire déjà ouvert, vierge. */
  demande?: boolean;
}) {
  const router = useRouter();
  const [creation, setCreation] = useState(question || demande);
  const clos = onglet === "CLOTURES";

  const onglets: [OngletTickets, string][] = [
    ["OUVERTS", "En cours"],
    ["CLOTURES", "Clôturés"],
  ];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-bord">
        <div role="tablist" aria-label="Statut des tickets" data-tour="communication-tickets-statuts" className="flex">
          {onglets.map(([o, libelle]) => (
            <Link
              key={o}
              href={adresseTickets(o, 1, espace, tous)}
              role="tab"
              aria-selected={onglet === o}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm ${
                onglet === o ? "border-accent font-medium text-accent" : "border-transparent text-texte-2 hover:text-texte"
              }`}
            >
              {libelle}
              <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${onglet === o ? "bg-accent/15" : "bg-surface-2"}`}>{liste.compteurs[o]}</span>
            </Link>
          ))}
        </div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {espace === "RH" && admin && (
            <div role="group" aria-label="Périmètre" data-tour="communication-tickets-perimetre" className="inline-flex rounded-xl border border-bord p-0.5 text-sm">
              {[
                { valeur: false, libelle: "Mes salariés" },
                { valeur: true, libelle: "Tous" },
              ].map((o) => (
                <Link
                  key={o.libelle}
                  href={adresseTickets(onglet, 1, espace, o.valeur)}
                  aria-pressed={tous === o.valeur}
                  className={`rounded-lg px-3 py-1.5 ${tous === o.valeur ? "degrade-action font-medium text-white" : "text-texte-2 hover:text-texte"}`}
                >
                  {o.libelle}
                </Link>
              ))}
            </div>
          )}
          {espace === "PERSO" && (
            <button type="button" onClick={() => setCreation(true)} className="degrade-action inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white">
              <Plus size={16} aria-hidden="true" /> Nouveau ticket
            </button>
          )}
        </div>
      </div>

      {liste.lignes.length === 0 ? (
        <div data-tour="communication-tickets-liste" className="rounded-2xl border border-bord bg-surface px-6 py-16 text-center">
          <p className="font-titre text-base font-medium">{clos ? "Aucun ticket clôturé" : "Aucun ticket en cours"}</p>
          <p className="mt-1 text-sm text-texte-2">
            {espace === "PERSO"
              ? "Ouvrez un ticket pour poser une question à votre service RH."
              : tous
                ? "Aucun ticket dans toute l'entreprise."
                : "Seuls les salariés dont vous êtes RH référent ou RRH référent apparaissent ici."}
          </p>
        </div>
      ) : (
        <div data-tour="communication-tickets-liste" className="overflow-hidden rounded-2xl border border-bord bg-surface">
          <div aria-hidden="true" className={`hidden border-b border-bord px-4 py-3 text-xs font-medium text-texte-2 ${colonnes}`}>
            <span>N° de ticket</span>
            <span>Salarié</span>
            <span>Service</span>
            <span>Catégorie</span>
            <span>Objet</span>
            <span>Statut</span>
            <span>Ouverture</span>
            <span>{clos ? "Clôture" : "Mise à jour"}</span>
          </div>
          <ul className="divide-y divide-bord">
            {liste.lignes.map((t) => (
              <li key={t.id}>
                <Link href={`${cheminTickets(espace)}/${t.id}`} className={`block px-4 py-3 text-sm transition-colors hover:bg-surface-2 ${miseEnValeur(t.a_traiter)} ${colonnes}`}>
                  <span className="flex items-center gap-2 font-medium text-accent tabular-nums">
                    {t.a_traiter && <PastilleOrange libelle={espace === "RH" ? "Nouveau message non lu" : "Nouvelle réponse du service RH"} />}
                    {t.numero_ticket}
                  </span>
                  <span className="block min-w-0">
                    <span className="block truncate font-medium">{t.prenom} {nomPropre(t.nom)}</span>
                    <span className="block text-xs text-texte-2 tabular-nums">Matricule {t.matricule}</span>
                  </span>
                  <span className="mt-1 inline-block xl:mt-0"><BadgeService code={t.code_service} /></span>
                  <span className="mt-1 block text-xs xl:mt-0">{libelleDe(categories, t.categorie)}</span>
                  <span className="block truncate" title={t.objet}>{t.objet}</span>
                  <span className="mt-1 block xl:mt-0">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${BADGES_TICKET[t.statut]}`}>{STATUTS_TICKET[t.statut]}</span>
                  </span>
                  <span className="mt-1 block text-xs text-texte-2 tabular-nums xl:mt-0">
                    <span className="xl:hidden">Ouvert le </span>{formaterHorodatage(t.date_creation)}
                  </span>
                  <span className="block text-xs text-texte-2 tabular-nums">
                    <span className="xl:hidden">{clos ? "Clôturé le " : "Mis à jour le "}</span>
                    {formaterHorodatage(clos && t.date_cloture ? t.date_cloture : t.date_maj)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {liste.total > 0 && (
        <Pagination page={liste.page} total={liste.total} unite="ticket" onChange={(p) => router.push(adresseTickets(onglet, p, espace, tous))} />
      )}

      {creation && (
        <ModaleNouveauTicket
          categories={categories}
          question={question}
          fermer={() => {
            setCreation(false);
            // Sans le paramètre, ni « Actualiser » ni « Précédent » ne rouvrent le formulaire.
            if (question || demande) router.replace(TICKETS_PERSO, { scroll: false });
          }}
          ouvrir={(id) => {
            setCreation(false);
            router[question ? "replace" : "push"](`${TICKETS_PERSO}/${id}`);
          }}
        />
      )}
    </>
  );
}

/** « + Nouveau ticket » : catégorie, objet, message détaillé (obligatoires) et pièce jointe facultative. */
function ModaleNouveauTicket({ categories, question, fermer, ouvrir }: { categories: Choix[]; question: boolean; fermer: () => void; ouvrir: (id: number) => void }) {
  const choix = categoriesFormulaire(proposes(categories));
  const ref = useRef<HTMLDialogElement>(null);
  const [categorie, setCategorie] = useState<CategorieTicket | "">(question && choix.some((c) => c.code === CATEGORIE_LIBRE) ? CATEGORIE_LIBRE : "");
  const [objet, setObjet] = useState("");
  const [message, setMessage] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [progression, setProgression] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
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
      if (r.id) ouvrir(r.id);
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
      <h2 id="titre-nouveau-ticket" className="mb-1 font-titre text-lg font-semibold">Nouveau ticket</h2>
      <p className="mb-4 text-xs text-texte-2">
        {question
          ? "L'assistant n'a pas la réponse ? Expliquez ici votre situation : le service RH vous répondra dans ce ticket."
          : "Posez une question libre ou faites une demande, même sans document à joindre."}{" "}
        Votre RH référent et votre RRH référent seront notifiés.
      </p>
      <div className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Catégorie *</span>
          <select className={champ} value={categorie} disabled={envoi} onChange={(e) => setCategorie(e.target.value as CategorieTicket | "")}>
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
