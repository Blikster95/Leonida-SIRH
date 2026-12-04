import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Inbox, Reply, ReplyAll, Trash2 } from "lucide-react";
import { exigerUtilisateur } from "@/core/auth/session";
import { ouvrirMessage, supprimerAlerte } from "./actions";
import { CHEMIN_ECHANGES } from "./BarreAlertes";
import { lireBoiteReception, lireCorbeille, lireMessage } from "./donnees";
import { Redaction } from "./Redaction";
import {
  BADGES_MODULE,
  COULEURS_NIVEAU,
  EXPEDITEUR_AUTO,
  JOURS_CORBEILLE,
  LIBELLES_NIVEAU,
  type Alerte,
  type Message,
  type Personne,
} from "./types";

export const metadata: Metadata = { title: "Mes échanges" };

type Vue = "reception" | "corbeille";
type Params = { vue?: string; id?: string; repondre?: string; page?: string };

const PAR_PAGE = 10;

const url = (vue: Vue, p: Record<string, string> = {}) => {
  const q = new URLSearchParams({ ...(vue === "corbeille" ? { vue } : {}), ...p }).toString();
  return q ? `${CHEMIN_ECHANGES}?${q}` : CHEMIN_ECHANGES;
};

/** Boîte mail des alertes : réception et corbeille, avec panneau de lecture (corbeille sans suppression). */
export default async function PageMesEchanges({ searchParams }: { searchParams: Promise<Params> }) {
  const u = await exigerUtilisateur();
  const p = await searchParams;
  const vue: Vue = p.vue === "corbeille" ? "corbeille" : "reception";
  const id = Number(p.id);
  const [reception, corbeille, message] = await Promise.all([
    lireBoiteReception(u.id),
    lireCorbeille(u.id),
    Number.isSafeInteger(id) && id > 0 ? lireMessage(u.id, id) : null,
  ]);
  const liste = vue === "corbeille" ? corbeille : reception;
  // Page demandée ; à défaut, celle qui contient le message ouvert (ex. clic depuis la bulle des pastilles).
  const pages = Math.max(1, Math.ceil(liste.length / PAR_PAGE));
  const demandee = Number(p.page);
  const indexOuvert = message ? liste.findIndex((a) => a.id === message.id) : -1;
  const page = Math.min(
    pages,
    Number.isSafeInteger(demandee) && demandee > 0 ? demandee : indexOuvert >= 0 ? Math.floor(indexOuvert / PAR_PAGE) + 1 : 1,
  );
  const nonLues = reception.filter((a) => !a.lu).length;
  const repondre = p.repondre === "tous" ? "tous" : p.repondre === "un" ? "un" : null;

  return (
    <div className="max-w-6xl">
      <h1 className="mb-4 font-titre text-2xl font-semibold">Mes échanges</h1>

      <nav aria-label="Dossiers" className="mb-4 flex gap-2 border-b border-bord">
        <Onglet href={url("reception")} actif={vue === "reception"} icone={<Inbox size={16} aria-hidden="true" />}>
          Boîte de réception{nonLues > 0 && <span className="ml-1 text-accent">({nonLues})</span>}
        </Onglet>
        <Onglet href={url("corbeille")} actif={vue === "corbeille"} icone={<Trash2 size={16} aria-hidden="true" />}>
          Corbeille <span className="ml-1 text-texte-2">({corbeille.length})</span>
        </Onglet>
      </nav>

      {vue === "corbeille" && (
        <p className="mb-3 text-xs text-texte-2">
          Les messages supprimés restent consultables {JOURS_CORBEILLE} jours, puis sont effacés automatiquement.
          La corbeille ne peut pas être vidée manuellement.
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className={message ? "max-lg:hidden" : ""}>
          <Liste
            alertes={liste.slice((page - 1) * PAR_PAGE, page * PAR_PAGE)}
            vue={vue}
            page={page}
            idOuvert={message?.id}
            vide={vue === "corbeille" ? "La corbeille est vide." : "Aucun message dans la boîte de réception."}
          />
          {liste.length > PAR_PAGE && (
            <Pagination
              page={page}
              pages={pages}
              // « page » toujours explicite : sinon la page du message ouvert reprendrait le dessus.
              lien={(n) => url(vue, { page: String(n), ...(message ? { id: String(message.id) } : {}) })}
            />
          )}
        </div>
        {message ? (
          <PanneauLecture message={message} vue={vue} page={page} repondre={repondre} idUtilisateur={u.id} />
        ) : (
          <p className="rounded-2xl border border-dashed border-bord p-10 text-center text-sm text-texte-2 max-lg:hidden">
            Sélectionnez un message pour le lire.
          </p>
        )}
      </div>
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

function Liste({ alertes, vue, page, idOuvert, vide }: { alertes: Alerte[]; vue: Vue; page: number; idOuvert?: number; vide: string }) {
  if (alertes.length === 0) return <p className="rounded-2xl border border-bord bg-surface p-6 text-sm text-texte-2">{vide}</p>;
  return (
    <ul className="divide-y divide-bord overflow-hidden rounded-2xl border border-bord bg-surface">
      {alertes.map((a) => {
        const ouvert = a.id === idOuvert;
        return (
          <li
            key={a.id}
            className={`relative flex items-center gap-3 px-4 py-3 ${ouvert ? "bg-surface-2" : !a.lu ? "bg-surface-2/60" : ""}`}
          >
            {ouvert && (
              <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-full" style={{ background: "var(--degrade-v)" }} />
            )}
            <span aria-hidden="true" title={LIBELLES_NIVEAU[a.niveau]} className={`size-3 shrink-0 rounded-full ${COULEURS_NIVEAU[a.niveau]}`} />
            <form action={ouvrirMessage} className="min-w-0 flex-1">
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="vue" value={vue} />
              <button type="submit" aria-current={ouvert ? "true" : undefined} className="block w-full min-w-0 text-left">
                <span className="flex items-center gap-2 text-xs text-texte-2">
                  <span className="truncate">{a.expediteur ?? EXPEDITEUR_AUTO}</span>
                  {!a.lu && <span className="shrink-0 rounded-full bg-accent px-1.5 font-medium text-fond">Non lu</span>}
                </span>
                <span className={`block truncate text-sm ${a.lu ? "text-texte-2" : "font-semibold text-texte"}`}>{a.intitule}</span>
                <span className="mt-0.5 block text-xs text-texte-2">{a.genereLe}</span>
              </button>
            </form>
            {vue === "reception" && <BoutonCorbeille alerte={a} page={page} />}
          </li>
        );
      })}
    </ul>
  );
}

function BoutonCorbeille({ alerte: a, page, avecTexte = false }: { alerte: Alerte; page: number; avecTexte?: boolean }) {
  return (
    <form action={supprimerAlerte}>
      <input type="hidden" name="id" value={a.id} />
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

function PanneauLecture({
  message: m,
  vue,
  page,
  repondre,
  idUtilisateur,
}: {
  message: Message;
  vue: Vue;
  page: number;
  repondre: "un" | "tous" | null;
  idUtilisateur: number;
}) {
  const auto = m.expediteur === null;
  return (
    <article className="rounded-2xl border border-bord bg-surface" aria-labelledby="objet-message">
      <div className="flex flex-wrap items-center gap-2 border-b border-bord px-5 py-3">
        <Link href={url(vue, page > 1 ? { page: String(page) } : {})} className="mr-auto inline-flex items-center gap-1 text-sm text-texte-2 hover:text-texte lg:hidden">
          <ArrowLeft size={16} aria-hidden="true" /> Retour
        </Link>
        <BoutonReponse auto={auto} href={url(vue, { id: String(m.id), repondre: "un" })} icone={<Reply size={16} aria-hidden="true" />}>
          Répondre
        </BoutonReponse>
        <BoutonReponse auto={auto} href={url(vue, { id: String(m.id), repondre: "tous" })} icone={<ReplyAll size={16} aria-hidden="true" />}>
          Répondre à tous
        </BoutonReponse>
        {!m.dansCorbeille && <BoutonCorbeille alerte={m} page={page} avecTexte />}
      </div>
      {auto && (
        <p role="note" className="border-b border-bord bg-surface-2 px-5 py-2 text-xs text-texte-2">
          Impossible de répondre à une notification automatique.
        </p>
      )}

      <header className="space-y-2 border-b border-bord px-5 py-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="self-center text-texte-2">Objet</dt>
          <dd className="min-w-0 break-words">
            <h2 id="objet-message" className="flex items-start gap-2 font-titre text-xl font-semibold">
              <span aria-hidden="true" title={LIBELLES_NIVEAU[m.niveau]} className={`mt-2 size-3 shrink-0 rounded-full ${COULEURS_NIVEAU[m.niveau]}`} />
              {m.intitule}
            </h2>
          </dd>
          <Champ nom="De">
            {auto ? (
              <span className="inline-flex flex-wrap items-center gap-2">
                {EXPEDITEUR_AUTO}
                <span className="rounded-md border border-bord-champ px-1.5 text-xs font-medium text-accent">{BADGES_MODULE[m.module]}</span>
              </span>
            ) : (
              m.expediteur
            )}
          </Champ>
          <Champ nom="À">{m.destinataire}</Champ>
          <Champ nom="Cc">{m.copies.length ? m.copies.map((p) => p.nom).join(", ") : <span className="text-texte-2">Aucune</span>}</Champ>
          <Champ nom="Reçu le">{m.genereLe}</Champ>
        </dl>
        {m.dansCorbeille && <p className="text-xs text-erreur">Ce message est dans la corbeille.</p>}
      </header>

      <div className="px-5 py-5 text-sm leading-6 whitespace-pre-line">{m.corps || <span className="text-texte-2">(Message sans contenu)</span>}</div>

      {repondre && !auto && <Brouillon message={m} tous={repondre === "tous"} annuler={url(vue, { id: String(m.id) })} idUtilisateur={idUtilisateur} />}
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

/** Désactivé (et non cliquable) pour une notification automatique. */
function BoutonReponse({ auto, href, icone, children }: { auto: boolean; href: string; icone: React.ReactNode; children: React.ReactNode }) {
  const classes = "inline-flex h-9 items-center gap-2 rounded-lg border border-bord px-3 text-sm";
  if (auto) {
    return (
      <button type="button" disabled title="Impossible de répondre à une notification automatique" className={`${classes} cursor-not-allowed text-texte-2 opacity-50`}>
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
 * Réponse : « Répondre » adresse à l'expéditeur, « Répondre à tous » ajoute les personnes en copie.
 * Les salariés sortis ne sont pas repris ; le salarié connecté n'est jamais mis en copie de sa propre réponse.
 */
function Brouillon({ message: m, tous, annuler, idUtilisateur }: { message: Message; tous: boolean; annuler: string; idUtilisateur: number }) {
  const actifs = (l: (Personne & { actif: boolean })[]): Personne[] => l.filter((p) => p.actif).map((p) => ({ id: p.id, nom: p.nom }));
  const a = actifs(m.expediteurPersonne ? [m.expediteurPersonne] : []);
  const cc = tous ? actifs(m.copies).filter((p) => p.id !== idUtilisateur && !a.some((x) => x.id === p.id)) : [];
  return (
    <Redaction
      key={tous ? "tous" : "un"}
      titre={tous ? "Répondre à tous" : "Répondre"}
      objet={`RE : ${m.intitule}`}
      initial={{ a, cc }}
      annuler={annuler}
    />
  );
}
/** Contrôles en bas de liste : page précédente, « Page n / total », page suivante. */
function Pagination({ page, pages, lien }: { page: number; pages: number; lien: (n: number) => string }) {
  const bouton = "inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-bord px-2 text-xs";
  const inactif = `${bouton} cursor-not-allowed text-texte-2 opacity-50`;
  return (
    <nav aria-label="Pagination des messages" className="mt-3 flex items-center justify-between gap-2">
      {page > 1 ? (
        <Link href={lien(page - 1)} className={`${bouton} hover:bg-surface-2`}>
          <ChevronLeft size={16} aria-hidden="true" /> Page précédente
        </Link>
      ) : (
        <span aria-disabled="true" className={inactif}>
          <ChevronLeft size={16} aria-hidden="true" /> Page précédente
        </span>
      )}
      <span className="text-xs whitespace-nowrap text-texte-2" aria-current="page">
        Page {page} / {pages}
      </span>
      {page < pages ? (
        <Link href={lien(page + 1)} className={`${bouton} hover:bg-surface-2`}>
          Page suivante <ChevronRight size={16} aria-hidden="true" />
        </Link>
      ) : (
        <span aria-disabled="true" className={inactif}>
          Page suivante <ChevronRight size={16} aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}