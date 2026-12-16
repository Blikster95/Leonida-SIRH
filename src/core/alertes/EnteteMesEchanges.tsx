import Link from "next/link";
import { Bell, Inbox, LifeBuoy, PenSquare, Send, Star, Trash2 } from "lucide-react";
import { exigerUtilisateur } from "@/core/auth/session";
import { CHEMIN_ECHANGES } from "./BarreAlertes";
import { lireBoiteReception, lireCorbeille, lireEnvoyes } from "./donnees";
import { lireFavoris } from "./favoris";
import { estMail } from "./types";

/** Rubriques de « Mes échanges ». `tickets` : tickets RH personnels, page servie par le module ADP. */
export type RubriqueEchanges = "reception" | "notifications" | "envoyes" | "corbeille" | "favoris" | "tickets";

/** Page « Mes tickets » de Mes échanges (servie par le module Administration du personnel). */
export const CHEMIN_MES_TICKETS = `${CHEMIN_ECHANGES}/tickets`;

export type CompteursEchanges = { nonLues: number; notificationsNonLues: number; envoyes: number; corbeille: number; favoris: number };

const urlRubrique = (r: RubriqueEchanges) =>
  r === "tickets" ? CHEMIN_MES_TICKETS : r === "reception" ? CHEMIN_ECHANGES : `${CHEMIN_ECHANGES}?vue=${r}`;

/** Titre, bouton « Nouveau message » et barre des rubriques de Mes échanges. */
export function EnteteEchanges({ actif, compteurs: c, nouveau }: { actif: RubriqueEchanges; compteurs: CompteursEchanges; nouveau: string }) {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-titre text-2xl font-semibold">Mes échanges</h1>
        <Link href={nouveau} className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white">
          <PenSquare size={16} aria-hidden="true" /> Nouveau message
        </Link>
      </div>

      <nav aria-label="Dossiers" className="mb-4 flex flex-wrap gap-2 border-b border-bord">
        <Onglet href={urlRubrique("reception")} actif={actif === "reception"} icone={<Inbox size={16} aria-hidden="true" />}>
          Boîte de réception{c.nonLues > 0 && <span className="ml-1 text-accent">({c.nonLues})</span>}
        </Onglet>
        <Onglet href={urlRubrique("notifications")} actif={actif === "notifications"} icone={<Bell size={16} aria-hidden="true" />}>
          Notification{c.notificationsNonLues > 0 && <span className="ml-1 text-accent">({c.notificationsNonLues})</span>}
        </Onglet>
        <Onglet href={urlRubrique("envoyes")} actif={actif === "envoyes"} icone={<Send size={16} aria-hidden="true" />}>
          Envoyés <span className="ml-1 text-texte-2">({c.envoyes})</span>
        </Onglet>
        <Onglet href={urlRubrique("corbeille")} actif={actif === "corbeille"} icone={<Trash2 size={16} aria-hidden="true" />}>
          Corbeille <span className="ml-1 text-texte-2">({c.corbeille})</span>
        </Onglet>
        <Onglet href={urlRubrique("favoris")} actif={actif === "favoris"} icone={<Star size={16} aria-hidden="true" />}>
          Favoris <span className="ml-1 text-texte-2">({c.favoris})</span>
        </Onglet>
        <Onglet href={urlRubrique("tickets")} actif={actif === "tickets"} icone={<LifeBuoy size={16} aria-hidden="true" />}>
          Mes tickets
        </Onglet>
      </nav>
    </>
  );
}

/**
 * En-tête de Mes échanges pour une page servie par un module (ex. « Mes tickets » de l'ADP) :
 * relit lui-même les compteurs de l'utilisateur connecté.
 */
export async function EnteteMesEchanges({ actif }: { actif: RubriqueEchanges }) {
  const u = await exigerUtilisateur();
  const [boite, corbeille, envoyes, favoris] = await Promise.all([
    lireBoiteReception(u.id),
    lireCorbeille(u.id),
    lireEnvoyes(u.id),
    lireFavoris(),
  ]);
  const compteurs: CompteursEchanges = {
    nonLues: boite.filter((a) => estMail(a) && !a.lu).length,
    notificationsNonLues: boite.filter((a) => !estMail(a) && !a.lu).length,
    envoyes: envoyes.length,
    corbeille: corbeille.length,
    favoris: favoris.length,
  };
  return <EnteteEchanges actif={actif} compteurs={compteurs} nouveau={`${CHEMIN_ECHANGES}?nouveau=1`} />;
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
