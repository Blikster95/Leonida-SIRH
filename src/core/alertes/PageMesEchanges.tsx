import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Bell, Eye, Inbox, Mail, Paperclip, PenSquare, Reply, ReplyAll, Send, Star, Trash2 } from "lucide-react";
import { exigerUtilisateur } from "@/core/auth/session";
import { ouvrirMessage, ouvrirNotification, supprimerAlerte } from "./actions";
import { CHEMIN_ECHANGES } from "./BarreAlertes";
import { lireBoiteReception, lireCorbeille, lireEnvoi, lireEnvoyes, lireMessage } from "./donnees";
import { EtoileFavori } from "./EtoileFavori";
import { lireFavoris } from "./favoris";
import { GestionFavoris } from "./GestionFavoris";
import { PiecesJointesLecture } from "./PiecesJointesLecture";
import { lireDestinataire } from "./recherche";
import { Redaction } from "./Redaction";
import {
  BADGES_MODULE,
  COULEURS_NIVEAU,
  EXPEDITEUR_AUTO,
  JOURS_CORBEILLE,
  LIBELLES_NIVEAU,
  aUnLienCible,
  estMail,
  libelleAction,
  numerosDePage,
  type Alerte,
  type Envoi,
  type Favori,
  type Message,
  type Personne,
  type PersonneActive,
} from "./types";

export const metadata: Metadata = { title: "Mes échanges" };

type Vue = "reception" | "notifications" | "envoyes" | "corbeille" | "favoris";
/** `a` : matricule du destinataire pré-rempli dans « À » d'un nouveau message. */
type Params = { vue?: string; id?: string; repondre?: string; page?: string; nouveau?: string; a?: string };

const PAR_PAGE = 10;

const url = (vue: Vue, p: Record<string, string> = {}) => {
  const q = new URLSearchParams({ ...(vue !== "reception" ? { vue } : {}), ...p }).toString();
  return q ? `${CHEMIN_ECHANGES}?${q}` : CHEMIN_ECHANGES;
};

/**
 * Boîte mail intranet : réception (mails de collègues), notifications automatiques des modules (onglet à part,
 * clic = redirection vers la page concernée), envoyés et corbeille, avec panneau de lecture, rédaction de nouveaux
 * messages et de réponses, pièces jointes.
 */
export default async function PageMesEchanges({ searchParams }: { searchParams: Promise<Params> }) {
  const u = await exigerUtilisateur();
  const p = await searchParams;
  const vueDemandee: Vue =
    p.vue === "corbeille" || p.vue === "envoyes" || p.vue === "favoris" || p.vue === "notifications" ? p.vue : "reception";
  const id = Number(p.id);
  const idValide = Number.isSafeInteger(id) && id > 0;
  const nouveau = p.nouveau === "1" && vueDemandee !== "favoris";
  const [boite, corbeille, envoyes, favoris, message, destinataire] = await Promise.all([
    lireBoiteReception(u.id),
    lireCorbeille(u.id),
    lireEnvoyes(u.id),
    lireFavoris(),
    !nouveau && vueDemandee !== "favoris" && idValide
      ? vueDemandee === "envoyes" ? lireEnvoi(u.id, id) : lireMessage(u.id, id)
      : null,
    nouveau ? lireDestinataire(p.a) : null,
  ]);
  // Les notifications automatiques ont leur propre onglet : la boîte de réception ne garde que les vrais mails.
  const reception = boite.filter(estMail);
  const notifications = boite.filter((a) => !estMail(a));
  // Ancien lien « /mes-echanges?id=… » vers une notification : elle s'affiche dans l'onglet « Notification ».
  const vue: Vue = vueDemandee === "reception" && message && !estMail(message) && !message.dansCorbeille ? "notifications" : vueDemandee;
  const liste: { id: number }[] =
    vue === "corbeille" ? corbeille : vue === "envoyes" ? envoyes : vue === "favoris" ? [] : vue === "notifications" ? notifications : reception;
  // Page demandée ; à défaut, celle qui contient le message ouvert (ex. clic depuis la bulle des pastilles).
  const pages = Math.max(1, Math.ceil(liste.length / PAR_PAGE));
  const demandee = Number(p.page);
  const indexOuvert = message ? liste.findIndex((a) => a.id === message.id) : -1;
  const page = Math.min(
    pages,
    Number.isSafeInteger(demandee) && demandee > 0 ? demandee : indexOuvert >= 0 ? Math.floor(indexOuvert / PAR_PAGE) + 1 : 1,
  );
  const tranche = <T,>(l: T[]) => l.slice((page - 1) * PAR_PAGE, page * PAR_PAGE);
  const nonLues = reception.filter((a) => !a.lu).length;
  const notificationsNonLues = notifications.filter((a) => !a.lu).length;
  const repondre = p.repondre === "tous" ? "tous" : p.repondre === "un" ? "un" : null;
  const retourListe = url(vue, page > 1 ? { page: String(page) } : {});

  return (
    <div className="max-w-6xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-titre text-2xl font-semibold">Mes échanges</h1>
        <Link
          href={url(vue, { nouveau: "1", ...(page > 1 ? { page: String(page) } : {}) })}
          className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white"
        >
          <PenSquare size={16} aria-hidden="true" /> Nouveau message
        </Link>
      </div>

      <nav aria-label="Dossiers" className="mb-4 flex flex-wrap gap-2 border-b border-bord">
        <Onglet href={url("reception")} actif={vue === "reception"} icone={<Inbox size={16} aria-hidden="true" />}>
          Boîte de réception{nonLues > 0 && <span className="ml-1 text-accent">({nonLues})</span>}
        </Onglet>
        <Onglet href={url("notifications")} actif={vue === "notifications"} icone={<Bell size={16} aria-hidden="true" />}>
          Notification{notificationsNonLues > 0 && <span className="ml-1 text-accent">({notificationsNonLues})</span>}
        </Onglet>
        <Onglet href={url("envoyes")} actif={vue === "envoyes"} icone={<Send size={16} aria-hidden="true" />}>
          Envoyés <span className="ml-1 text-texte-2">({envoyes.length})</span>
        </Onglet>
        <Onglet href={url("corbeille")} actif={vue === "corbeille"} icone={<Trash2 size={16} aria-hidden="true" />}>
          Corbeille <span className="ml-1 text-texte-2">({corbeille.length})</span>
        </Onglet>
        <Onglet href={url("favoris")} actif={vue === "favoris"} icone={<Star size={16} aria-hidden="true" />}>
          Favoris <span className="ml-1 text-texte-2">({favoris.length})</span>
        </Onglet>
      </nav>

      {vue === "corbeille" && (
        <p className="mb-3 text-xs text-texte-2">
          Les messages supprimés restent consultables {JOURS_CORBEILLE} jours, puis sont effacés automatiquement.
          La corbeille ne peut pas être vidée manuellement.
        </p>
      )}

      {vue === "favoris" ? (
        <GestionFavoris favoris={favoris} />
      ) : (
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className={message || nouveau ? "max-lg:hidden" : ""}>
          {vue === "envoyes" ? (
            <ListeEnvoyes envois={tranche(envoyes)} page={page} idOuvert={message?.id} />
          ) : vue === "notifications" ? (
            <ListeNotifications notifications={tranche(notifications)} page={page} idOuvert={message?.id} />
          ) : (
            <Liste
              alertes={tranche(vue === "corbeille" ? corbeille : reception)}
              vue={vue}
              page={page}
              idOuvert={message?.id}
              vide={vue === "corbeille" ? "La corbeille est vide." : "Aucun message dans la boîte de réception."}
            />
          )}
          {liste.length > PAR_PAGE && (
            <Pagination
              page={page}
              pages={pages}
              // « page » toujours explicite : sinon la page du message ouvert reprendrait le dessus.
              lien={(n) => url(vue, { page: String(n), ...(message ? { id: String(message.id) } : {}), ...(nouveau ? { nouveau: "1" } : {}) })}
            />
          )}
        </div>
        {nouveau ? (
          <div>
            <Link href={retourListe} className="mb-2 inline-flex items-center gap-1 text-sm text-texte-2 hover:text-texte lg:hidden">
              <ArrowLeft size={16} aria-hidden="true" /> Retour
            </Link>
            <Redaction titre="Nouveau message" objet="" initial={{ a: destinataire ? [destinataire] : [], cc: [] }} annuler={retourListe} favoris={favoris} cadre />
          </div>
        ) : message ? (
          <PanneauLecture message={message} vue={vue} page={page} repondre={repondre} idUtilisateur={u.id} favoris={favoris} />
        ) : (
          <p className="rounded-2xl border border-dashed border-bord p-10 text-center text-sm text-texte-2 max-lg:hidden">
            Sélectionnez un message pour le lire.
          </p>
        )}
      </div>
      )}
    </div>
  );
}

function Onglet({ href, actif, icone, children }: { href: string; actif: boolean; icone: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm ${
        actif ? "border-accent font-medium text-texte" : "border-transparent text-texte-2 hover:text-texte"
      }`}
    >
      {icone}
      {children}
    </Link>
  );
}

/** Pastille de niveau pour une notification ; petite enveloppe pour un mail. */
function Marqueur({ alerte: a, className = "" }: { alerte: Pick<Alerte, "module" | "niveau">; className?: string }) {
  if (estMail(a) || !a.niveau) return <Mail size={14} aria-label="Mail" className={`shrink-0 text-texte-2 ${className}`} />;
  return <span aria-hidden="true" title={LIBELLES_NIVEAU[a.niveau]} className={`size-3 shrink-0 rounded-full ${COULEURS_NIVEAU[a.niveau]} ${className}`} />;
}

function IndicateurPj({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 text-texte-2" title={`${n} pièce${n > 1 ? "s" : ""} jointe${n > 1 ? "s" : ""}`}>
      <Paperclip size={12} aria-hidden="true" />
      <span className="sr-only">{n} pièce(s) jointe(s)</span>
    </span>
  );
}

const classeLigne = (ouvert: boolean, nonLu: boolean) =>
  `relative flex items-center gap-3 px-4 py-3 ${ouvert ? "bg-surface-2" : nonLu ? "bg-surface-2/60" : ""}`;
const BarreOuvert = () => (
  <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-full" style={{ background: "var(--degrade-v)" }} />
);

function Liste({ alertes, vue, page, idOuvert, vide }: { alertes: Alerte[]; vue: Vue; page: number; idOuvert?: number; vide: string }) {
  if (alertes.length === 0) return <p className="rounded-2xl border border-bord bg-surface p-6 text-sm text-texte-2">{vide}</p>;
  return (
    <ul className="divide-y divide-bord overflow-hidden rounded-2xl border border-bord bg-surface">
      {alertes.map((a) => {
        const ouvert = a.id === idOuvert;
        return (
          <li key={a.id} className={classeLigne(ouvert, !a.lu)}>
            {ouvert && <BarreOuvert />}
            <Marqueur alerte={a} />
            <form action={ouvrirMessage} className="min-w-0 flex-1">
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="vue" value={vue} />
              <button type="submit" aria-current={ouvert ? "true" : undefined} className="block w-full min-w-0 text-left">
                <span className="flex items-center gap-2 text-xs text-texte-2">
                  <span className="truncate">{a.expediteur ?? (estMail(a) ? "Ancien collaborateur" : EXPEDITEUR_AUTO)}</span>
                  <IndicateurPj n={a.nbPiecesJointes} />
                  {!a.lu && <span className="shrink-0 rounded-full bg-accent px-1.5 font-medium text-fond">Non lu</span>}
                </span>
                <span className={`block truncate text-sm ${a.lu ? "text-texte-2" : "font-semibold text-texte"}`}>{a.intitule}</span>
                <span className="mt-0.5 block text-xs text-texte-2">{a.genereLe}</span>
              </button>
            </form>
            {vue === "reception" && <BoutonCorbeille alerte={a} page={page} vue={vue} />}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Onglet « Notification » : notifications automatiques des modules, avec leur pastille de niveau.
 * Clic sur la ligne : marquée lue et redirection vers la page concernée (ticket, document…) ;
 * l'œil ouvre le détail dans le panneau de lecture.
 */
function ListeNotifications({ notifications, page, idOuvert }: { notifications: Alerte[]; page: number; idOuvert?: number }) {
  if (notifications.length === 0) return <p className="rounded-2xl border border-bord bg-surface p-6 text-sm text-texte-2">Aucune notification.</p>;
  return (
    <ul className="divide-y divide-bord overflow-hidden rounded-2xl border border-bord bg-surface">
      {notifications.map((a) => {
        const ouvert = a.id === idOuvert;
        const cible = aUnLienCible(a.lien);
        return (
          <li key={a.id} className={classeLigne(ouvert, !a.lu)}>
            {ouvert && <BarreOuvert />}
            <Marqueur alerte={a} />
            <form action={cible ? ouvrirNotification : ouvrirMessage} className="min-w-0 flex-1">
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="vue" value="notifications" />
              <button type="submit" title={cible ? libelleAction(a.lien) : "Lire la notification"} className="block w-full min-w-0 text-left">
                <span className="flex items-center gap-2 text-xs text-texte-2">
                  <span className="truncate">{EXPEDITEUR_AUTO}{a.module ? ` · ${BADGES_MODULE[a.module]}` : ""}</span>
                  {!a.lu && <span className="shrink-0 rounded-full bg-accent px-1.5 font-medium text-fond">Non lu</span>}
                </span>
                <span className={`block truncate text-sm ${a.lu ? "text-texte-2" : "font-semibold text-texte"}`}>{a.intitule}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-texte-2">
                  {a.genereLe}
                  {cible && (
                    <span className="inline-flex items-center gap-0.5 text-accent">
                      {libelleAction(a.lien)} <ArrowRight size={12} aria-hidden="true" />
                    </span>
                  )}
                </span>
              </button>
            </form>
            <form action={ouvrirMessage}>
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="vue" value="notifications" />
              <button
                type="submit"
                aria-label={`Lire le détail de « ${a.intitule} »`}
                title="Lire le détail"
                className="flex size-9 items-center justify-center rounded-lg text-texte-2 hover:bg-fond hover:text-texte"
              >
                <Eye size={18} aria-hidden="true" />
              </button>
            </form>
            <BoutonCorbeille alerte={a} page={page} vue="notifications" />
          </li>
        );
      })}
    </ul>
  );
}

function ListeEnvoyes({ envois, page, idOuvert }: { envois: Envoi[]; page: number; idOuvert?: number }) {
  if (envois.length === 0) return <p className="rounded-2xl border border-bord bg-surface p-6 text-sm text-texte-2">Aucun message envoyé.</p>;
  return (
    <ul className="divide-y divide-bord overflow-hidden rounded-2xl border border-bord bg-surface">
      {envois.map((e) => {
        const ouvert = e.id === idOuvert;
        return (
          <li key={e.id} className={classeLigne(ouvert, false)}>
            {ouvert && <BarreOuvert />}
            <Send size={14} aria-hidden="true" className="shrink-0 text-texte-2" />
            <Link
              href={url("envoyes", { id: String(e.id), ...(page > 1 ? { page: String(page) } : {}) })}
              aria-current={ouvert ? "true" : undefined}
              className="block min-w-0 flex-1"
            >
              <span className="flex items-center gap-2 text-xs text-texte-2">
                <span className="truncate">À : {e.destinataires || "ancien collaborateur"}</span>
                <IndicateurPj n={e.nbPiecesJointes} />
              </span>
              <span className="block truncate text-sm text-texte">{e.objet}</span>
              <span className="mt-0.5 block text-xs text-texte-2">{e.envoyeLe}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function BoutonCorbeille({
  alerte: a,
  page,
  vue,
  avecTexte = false,
}: {
  alerte: Pick<Alerte, "id" | "intitule">;
  page: number;
  vue: Vue;
  avecTexte?: boolean;
}) {
  return (
    <form action={supprimerAlerte}>
      <input type="hidden" name="id" value={a.id} />
      <input type="hidden" name="vue" value={vue} />
      <input type="hidden" name="page" value={page} />
      <button
        type="submit"
        aria-label={avecTexte ? undefined : `Supprimer le message « ${a.intitule} »`}
        title="Envoyer à la corbeille"
        className={`flex items-center gap-2 rounded-lg text-texte-2 hover:bg-fond hover:text-erreur ${avecTexte ? "h-9 px-3 text-sm" : "size-9 justify-center"}`}
      >
        <Trash2 size={18} aria-hidden="true" />
        {avecTexte && "Supprimer"}
      </button>
    </form>
  );
}

/** Liste de noms, chacun suivi d'une étoile favori (salariés présents, hors soi-même). */
function Noms({ personnes, favoris, idUtilisateur }: { personnes: PersonneActive[]; favoris: Set<number>; idUtilisateur: number }) {
  if (!personnes.length) return <span className="text-texte-2">Aucun</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1">
      {personnes.map((p, i) => (
        <span key={p.id} className="inline-flex items-center">
          {p.nom}
          {p.actif && p.id !== idUtilisateur && <EtoileFavori id={p.id} nom={p.nom} favori={favoris.has(p.id)} />}
          {i < personnes.length - 1 && ","}
        </span>
      ))}
    </span>
  );
}

function PanneauLecture({
  message: m,
  vue,
  page,
  repondre,
  idUtilisateur,
  favoris,
}: {
  message: Message;
  vue: Vue;
  page: number;
  repondre: "un" | "tous" | null;
  idUtilisateur: number;
  favoris: Favori[];
}) {
  const idsFavoris = new Set(favoris.map((f) => f.id));
  const noms = (l: PersonneActive[]) => <Noms personnes={l} favoris={idsFavoris} idUtilisateur={idUtilisateur} />;
  const auto = !estMail(m);
  // Réponse impossible : message en corbeille (lecture seule), notification automatique, ou expéditeur parti.
  const blocage = m.dansCorbeille
    ? "Impossible de répondre à un message de la corbeille."
    : auto
      ? "Impossible de répondre à une notification automatique."
      : !m.expediteurPersonne?.actif
        ? "Impossible de répondre : l'expéditeur ne fait plus partie de l'entreprise."
        : null;
  return (
    <article className="rounded-2xl border border-bord bg-surface" aria-labelledby="objet-message">
      <div className="flex flex-wrap items-center gap-2 border-b border-bord px-5 py-3">
        <Link href={url(vue, page > 1 ? { page: String(page) } : {})} className="mr-auto inline-flex items-center gap-1 text-sm text-texte-2 hover:text-texte lg:hidden">
          <ArrowLeft size={16} aria-hidden="true" /> Retour
        </Link>
        {m.envoye ? (
          <span className="inline-flex items-center gap-2 text-sm text-texte-2">
            <Send size={16} aria-hidden="true" /> Message envoyé
          </span>
        ) : (
          <>
            <BoutonReponse blocage={blocage} href={url(vue, { id: String(m.id), repondre: "un" })} icone={<Reply size={16} aria-hidden="true" />}>
              Répondre
            </BoutonReponse>
            <BoutonReponse blocage={blocage} href={url(vue, { id: String(m.id), repondre: "tous" })} icone={<ReplyAll size={16} aria-hidden="true" />}>
              Répondre à tous
            </BoutonReponse>
            {!m.dansCorbeille && <BoutonCorbeille alerte={m} page={page} vue={vue} avecTexte />}
          </>
        )}
      </div>
      {blocage && !m.envoye && (
        <p role="note" className="border-b border-bord bg-surface-2 px-5 py-2 text-xs text-texte-2">
          {blocage}
        </p>
      )}

      <header className="space-y-2 border-b border-bord px-5 py-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="self-center text-texte-2">Objet</dt>
          <dd className="min-w-0 break-words">
            <h2 id="objet-message" className="flex items-start gap-2 font-titre text-xl font-semibold">
              <Marqueur alerte={m} className="mt-2" />
              {m.intitule}
            </h2>
          </dd>
          <Champ nom="De">
            {auto && m.module ? (
              <span className="inline-flex flex-wrap items-center gap-2">
                {EXPEDITEUR_AUTO}
                <span className="rounded-md border border-bord-champ px-1.5 text-xs font-medium text-accent">{BADGES_MODULE[m.module]}</span>
              </span>
            ) : m.expediteurPersonne ? (
              noms([m.expediteurPersonne])
            ) : (
              (m.expediteur ?? "Ancien collaborateur")
            )}
          </Champ>
          <Champ nom="À">{noms(m.destinataires)}</Champ>
          <Champ nom="Cc">{noms(m.copies)}</Champ>
          {m.copiesCachees.length > 0 && (
            <Champ nom="Cci">{m.envoye ? noms(m.copiesCachees) : "Vous (copie cachée)"}</Champ>
          )}
          <Champ nom={m.envoye ? "Envoyé le" : "Reçu le"}>{m.genereLe}</Champ>
        </dl>
        {m.dansCorbeille && <p className="text-xs text-erreur">Ce message est dans la corbeille.</p>}
      </header>

      <div className="px-5 py-5 text-sm leading-6 whitespace-pre-line">{m.corps || <span className="text-texte-2">(Message sans contenu)</span>}</div>

      {auto && aUnLienCible(m.lien) && (
        <form action={ouvrirNotification} className="px-5 pb-5">
          <input type="hidden" name="id" value={m.id} />
          <button type="submit" className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white">
            {libelleAction(m.lien)} <ArrowRight size={16} aria-hidden="true" />
          </button>
        </form>
      )}

      {m.piecesJointes.length > 0 && <PiecesJointesLecture pieces={m.piecesJointes} />}

      {repondre && !blocage && !m.envoye && (
        <Brouillon message={m} tous={repondre === "tous"} annuler={url(vue, { id: String(m.id) })} idUtilisateur={idUtilisateur} favoris={favoris} />
      )}
    </article>
  );
}

function Champ({ nom, children }: { nom: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-texte-2">{nom}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

/** Désactivé (et non cliquable) dès qu'un motif de blocage existe (corbeille, notification automatique). */
function BoutonReponse({ blocage, href, icone, children }: { blocage: string | null; href: string; icone: React.ReactNode; children: React.ReactNode }) {
  const classes = "inline-flex h-9 items-center gap-2 rounded-lg border border-bord px-3 text-sm";
  if (blocage) {
    return (
      <button type="button" disabled title={blocage} className={`${classes} cursor-not-allowed text-texte-2 opacity-50`}>
        {icone}
        {children}
      </button>
    );
  }
  return (
    <Link href={href} className={`${classes} hover:bg-surface-2`}>
      {icone}
      {children}
    </Link>
  );
}

/**
 * Réponse : « Répondre » adresse à l'expéditeur, « Répondre à tous » ajoute en copie les autres destinataires (À et Cc,
 * jamais les Cci). Les salariés sortis ne sont pas repris ; le salarié connecté n'est jamais destinataire de sa propre réponse.
 */
function Brouillon({
  message: m,
  tous,
  annuler,
  idUtilisateur,
  favoris,
}: {
  message: Message;
  tous: boolean;
  annuler: string;
  idUtilisateur: number;
  favoris: Favori[];
}) {
  const actifs = (l: PersonneActive[]): Personne[] => l.filter((p) => p.actif).map((p) => ({ id: p.id, nom: p.nom }));
  const a = actifs(m.expediteurPersonne ? [m.expediteurPersonne] : []);
  const cc = tous
    ? actifs([...m.destinataires, ...m.copies]).filter(
        (p, i, l) => p.id !== idUtilisateur && !a.some((x) => x.id === p.id) && l.findIndex((x) => x.id === p.id) === i,
      )
    : [];
  return (
    <Redaction
      key={tous ? "tous" : "un"}
      titre={tous ? "Répondre à tous" : "Répondre"}
      objet={/^RE ?:/i.test(m.intitule) ? m.intitule : `RE : ${m.intitule}`}
      initial={{ a, cc }}
      annuler={annuler}
      favoris={favoris}
    />
  );
}

/** Pagination « annuaire » : numéros cliquables par fenêtres de 3 pages, « ... » entre les sauts. */
function Pagination({ page, pages, lien }: { page: number; pages: number; lien: (n: number) => string }) {
  return (
    <nav aria-label="Pagination des messages" className="mt-3">
      <ul className="flex flex-wrap items-center justify-center gap-0.5">
        {numerosDePage(page, pages).map((n, i) =>
          n === "..." ? (
            <li key={`saut-${i}`} aria-hidden="true" className="px-0.5 text-xs text-texte-2">
              ...
            </li>
          ) : (
            <li key={n}>
              <Link
                href={lien(n)}
                aria-label={`Page ${n} sur ${pages}`}
                aria-current={n === page ? "page" : undefined}
                className={`grid h-7 min-w-7 place-items-center rounded-md border px-1 text-xs tabular-nums ${
                  n === page ? "border-accent bg-surface-2 font-semibold text-texte" : "border-bord text-texte-2 hover:bg-surface-2 hover:text-texte"
                }`}
              >
                {n}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
