import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { Suspense } from "react";
import { Bell, Inbox, LifeBuoy, PenSquare, Send, Star, Trash2 } from "lucide-react";
import { exigerUtilisateur } from "@/core/auth/session";
import { CHEMIN_PASTILLE_TICKETS, lirePastillesMenu, totalPastilles } from "@/core/navigation/pastilles";
import { CHEMIN_ECHANGES } from "./BarreAlertes";
import { lireBoiteReception, lireCorbeille, lireEnvoyes } from "./donnees";
import { lireFavoris } from "./favoris";
import { estMail } from "./types";

/** Rubriques de « Mes échanges ». `tickets` : tickets RH personnels, page servie par le module ADP. */
export type RubriqueEchanges = "reception" | "notifications" | "envoyes" | "corbeille" | "favoris" | "tickets";

/** Page « Mes tickets » de Mes échanges (servie par le module Administration du personnel). */
export const CHEMIN_MES_TICKETS = `${CHEMIN_ECHANGES}/tickets`;

/** `tickets` : réponses du service RH non lues sur ses tickets (pastille orange de « Mes tickets », séparée des mails). */
export type CompteursEchanges = { nonLues: number; notificationsNonLues: number; envoyes: number; corbeille: number; favoris: number; tickets?: number };

const urlRubrique = (r: RubriqueEchanges) =>
  r === "tickets" ? CHEMIN_MES_TICKETS : r === "reception" ? CHEMIN_ECHANGES : `${CHEMIN_ECHANGES}?vue=${r}`;

/**
 * Titre, bouton « Nouveau message » et barre des rubriques de Mes échanges. Affichée sans attendre ses compteurs, qui arrivent
 * dès qu'ils sont lus. `nouveau` : adresse du bouton ; `nouveauPage`, la même avec la page de la liste, connue plus tard.
 */
export function EnteteEchanges({
  actif,
  compteurs,
  nouveau,
  nouveauPage,
}: {
  actif: RubriqueEchanges;
  compteurs: Promise<CompteursEchanges>;
  nouveau: string;
  nouveauPage?: Promise<string>;
}) {
  // Clé : à chaque changement de rubrique, la barre n'attend pas les nouveaux compteurs.
  const compteur = (cle: keyof CompteursEchanges) => (
    <Suspense key={actif} fallback={null}>
      <Compteur cle={cle} compteurs={compteurs} />
    </Suspense>
  );
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-titre text-2xl font-semibold">Mes échanges</h1>
        <Suspense key={actif} fallback={<BoutonNouveau href={nouveau} />}>
          <BoutonNouveau href={nouveauPage ?? nouveau} />
        </Suspense>
      </div>

      <nav aria-label="Dossiers" className="mb-4 flex flex-wrap gap-2 border-b border-bord">
        <Onglet href={urlRubrique("reception")} actif={actif === "reception"} icone={<Inbox size={16} aria-hidden="true" />}>
          Boîte de réception{compteur("nonLues")}
        </Onglet>
        <Onglet href={urlRubrique("notifications")} actif={actif === "notifications"} icone={<Bell size={16} aria-hidden="true" />}>
          Notification{compteur("notificationsNonLues")}
        </Onglet>
        <Onglet href={urlRubrique("envoyes")} actif={actif === "envoyes"} icone={<Send size={16} aria-hidden="true" />}>
          Envoyés {compteur("envoyes")}
        </Onglet>
        <Onglet href={urlRubrique("corbeille")} actif={actif === "corbeille"} icone={<Trash2 size={16} aria-hidden="true" />}>
          Corbeille {compteur("corbeille")}
        </Onglet>
        <Onglet href={urlRubrique("favoris")} actif={actif === "favoris"} icone={<Star size={16} aria-hidden="true" />}>
          Favoris {compteur("favoris")}
        </Onglet>
        <Onglet href={urlRubrique("tickets")} actif={actif === "tickets"} icone={<LifeBuoy size={16} aria-hidden="true" />}>
          Mes tickets
          {compteur("tickets")}
        </Onglet>
      </nav>
    </>
  );
}

async function BoutonNouveau({ href }: { href: string | Promise<string> }) {
  return (
    <Link href={await href} className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white">
      <PenSquare size={16} aria-hidden="true" /> Nouveau message
    </Link>
  );
}

/** Non lus : masqués à zéro. Envoyés, corbeille et favoris : total toujours affiché. */
async function Compteur({ cle, compteurs }: { cle: keyof CompteursEchanges; compteurs: Promise<CompteursEchanges> }) {
  const n = (await compteurs)[cle] ?? 0;
  if (cle === "envoyes" || cle === "corbeille" || cle === "favoris") return <span className="ml-1 text-texte-2">({n})</span>;
  if (n <= 0) return null;
  if (cle !== "tickets") return <span className="ml-1 text-accent">({n})</span>;
  return (
    <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-orange-400 px-1.5 text-xs font-semibold text-slate-950 tabular-nums">
      {n}
      <span className="sr-only"> réponse(s) du service RH non lue(s)</span>
    </span>
  );
}

/**
 * En-tête de Mes échanges pour une page servie par un module (ex. « Mes tickets » de l'ADP) :
 * relit lui-même les compteurs de l'utilisateur connecté.
 */
export async function EnteteMesEchanges({ actif }: { actif: RubriqueEchanges }) {
  const u = await exigerUtilisateur();
  return <EnteteEchanges actif={actif} compteurs={lireCompteurs(u.id)} nouveau={`${CHEMIN_ECHANGES}?nouveau=1`} />;
}

async function lireCompteurs(id: number): Promise<CompteursEchanges> {
  const [boite, corbeille, envoyes, favoris, pastilles] = await Promise.all([
    lireBoiteReception(id),
    lireCorbeille(id),
    lireEnvoyes(id),
    lireFavoris(),
    lirePastillesMenu(id),
  ]);
  return {
    nonLues: boite.filter((a) => estMail(a) && !a.lu).length,
    notificationsNonLues: boite.filter((a) => !estMail(a) && !a.lu).length,
    envoyes: envoyes.length,
    corbeille: corbeille.length,
    favoris: favoris.length,
    tickets: totalPastilles(pastilles, CHEMIN_PASTILLE_TICKETS),
  };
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
