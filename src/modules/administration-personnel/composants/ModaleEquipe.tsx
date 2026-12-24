"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { useEffect, useRef, useState } from "react";
import { Mail, Network, X } from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { Avatar } from "@/core/navigation/Avatar";
import { lienMail, type Equipe, type MembreEquipe } from "../donnees/reglesEquipe";

/**
 * Bouton « Mon équipe » / « Équipe » et sa modale d'organigramme : référents RH à gauche ; à droite le manager (N+1)
 * relié aux membres de l'équipe (N), dont le salarié mis en évidence, puis les collaborateurs qu'il encadre (N-1).
 * Un clic sur une carte propose « Envoyer un mail » (messagerie interne, destinataire pré-rempli dans « À »).
 */
export function ModaleEquipe({ equipe, libelle, className }: { equipe: Equipe; libelle: string; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [ouverte, setOuverte] = useState(false);
  const [carte, setCarte] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ouverte && !d.open) {
      d.showModal();
      // Organigramme large : le salarié concerné est ramené au centre de la zone défilante.
      d.querySelector("[data-salarie-centre]")?.scrollIntoView({ block: "nearest", inline: "center" });
    }
    if (!ouverte && d.open) d.close();
  }, [ouverte]);

  const fermer = () => {
    setOuverte(false);
    setCarte(null);
  };

  const s = equipe.salarie;
  // Niveau N : le salarié parmi les membres de l'équipe, par ordre alphabétique.
  const niveauN = equipe.manager
    ? [...equipe.collegues, s].sort((a, b) => a.nom.localeCompare(b.nom, "fr") || a.prenom.localeCompare(b.prenom, "fr"))
    : [s];

  const fiche = (m: MembreEquipe, cle: string, options: { centre?: boolean; role?: string; large?: boolean } = {}) => (
    <Carte
      membre={m}
      role={options.role}
      centre={options.centre}
      large={options.large}
      ouverte={carte === cle}
      basculer={() => setCarte((c) => (c === cle ? null : cle))}
      mail={m.id !== equipe.idConnecte}
    />
  );

  /** Racine reliée à ses enfants, par rangées de 4 accrochées à un tronc vertical central. */
  const arbre = (racine: React.ReactNode, enfants: MembreEquipe[], prefixe: string, libelleRangees: string) => {
    const rangees = Array.from({ length: Math.ceil(enfants.length / PAR_RANGEE) }, (_, i) => enfants.slice(i * PAR_RANGEE, (i + 1) * PAR_RANGEE));
    return (
      <div className="flex flex-col items-center">
        {racine}
        <div role="group" aria-label={libelleRangees} className="flex flex-col items-center">
          {rangees.map((rangee, i) => (
            // Le tronc traverse les rangées pleines (nombre pair : il passe entre la 2e et la 3e carte).
            <ul key={i} className={`${RANGEE} ${i < rangees.length - 1 ? TRONC : ""}`}>
              {rangee.map((m) => (
                <li key={m.id} className={NOEUD}>
                  {fiche(m, `${prefixe}-${m.id}`, { centre: m.id === s.id })}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOuverte(true)}
        className={
          className ??
          "inline-flex h-9 items-center gap-2 rounded-lg border border-accent/60 px-3 text-sm font-medium text-accent hover:bg-accent/10"
        }
      >
        <Network size={16} aria-hidden="true" /> {libelle}
      </button>

      <dialog
        ref={ref}
        aria-labelledby="titre-equipe"
        onCancel={(e) => {
          e.preventDefault();
          fermer();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) fermer();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-6xl overflow-hidden rounded-2xl border border-bord bg-surface p-0 text-sm text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
      >
        {ouverte && (
          <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
            <header className="flex items-start justify-between gap-4 border-b border-bord px-6 py-4">
              <div>
                <h2 id="titre-equipe" className="font-titre text-lg font-semibold">
                  {libelle} · {s.prenom} {nomPropre(s.nom)}
                </h2>
                <p className="text-xs text-texte-2">Cliquez sur une carte pour envoyer un mail depuis la messagerie interne.</p>
              </div>
              <button type="button" onClick={fermer} aria-label="Fermer" className="rounded-lg p-1.5 text-texte-2 hover:bg-surface-2 hover:text-texte">
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
              <aside aria-label="Référents RH" className="space-y-4">
                <h3 className="text-xs font-medium tracking-wide text-texte-2 uppercase">Référents RH</h3>
                <Referent titre="RH référent" membre={equipe.rh} carte={equipe.rh && fiche(equipe.rh, "rh", { role: "RH référent", large: true })} />
                <Referent titre="RRH référent" membre={equipe.rrh} carte={equipe.rrh && fiche(equipe.rrh, "rrh", { role: "RRH référent", large: true })} />
              </aside>

              <section aria-label="Organigramme de l'équipe" className="min-w-0 rounded-2xl border border-bord bg-surface-2/40">
                <div className="overflow-x-auto p-6">
                  <div className="mx-auto w-max space-y-8">
                    {equipe.manager ? (
                      arbre(
                        <>
                          <span className="mb-2 text-xs font-medium text-texte-2">Manager (N+1)</span>
                          {fiche(equipe.manager, "manager", { role: "Manager" })}
                        </>,
                        niveauN,
                        "n",
                        `Équipe de ${equipe.manager.prenom} ${nomPropre(equipe.manager.nom)} (${niveauN.length})`,
                      )
                    ) : (
                      <p className="text-center text-xs text-texte-2">Aucun manager rattaché (direction ou top-manager).</p>
                    )}
                    {/* N-1 : collaborateurs encadrés par le salarié, sous sa propre carte. */}
                    {(equipe.encadres.length > 0 || !equipe.manager) &&
                      arbre(
                        <>
                          {equipe.encadres.length > 0 && (
                            <span className="mb-2 text-xs font-medium text-texte-2">Collaborateurs encadrés (N-1) · {equipe.encadres.length}</span>
                          )}
                          {fiche(s, "salarie", { centre: true })}
                        </>,
                        equipe.encadres,
                        "e",
                        `Collaborateurs encadrés par ${s.prenom} ${nomPropre(s.nom)}`,
                      )}
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

/**
 * Arbre CSS : chaque rangée descend du parent par un trait vertical ; chaque nœud y est relié par une barre horizontale
 * (moitié gauche / droite) et un trait vertical, sans barre aux extrémités ni pour un enfant unique.
 */
const PAR_RANGEE = 4;
const RANGEE =
  "relative flex justify-center pt-6 before:absolute before:top-0 before:left-1/2 before:h-6 before:border-l before:border-accent/50";
/** Tronc prolongé jusqu'à la rangée suivante. */
const TRONC = "after:absolute after:top-0 after:bottom-0 after:left-1/2 after:border-l after:border-accent/50";
const NOEUD = [
  "relative flex flex-col items-center px-2 pt-6",
  "before:absolute before:top-0 before:right-1/2 before:h-6 before:w-1/2 before:border-t before:border-accent/50",
  "after:absolute after:top-0 after:left-1/2 after:h-6 after:w-1/2 after:border-t after:border-l after:border-accent/50",
  "first:before:border-0 last:after:border-t-0 last:before:rounded-tr-lg last:before:border-r first:after:rounded-tl-lg",
  "only:pt-0 only:before:hidden only:after:hidden",
].join(" ");

function Referent({ titre, membre, carte }: { titre: string; membre: MembreEquipe | null; carte: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-texte-2">{titre}</p>
      {membre ? carte : <p className="rounded-xl border border-dashed border-bord p-3 text-xs text-texte-2">Non renseigné</p>}
    </div>
  );
}

function Carte({
  membre,
  role,
  centre,
  ouverte,
  basculer,
  mail,
  large,
}: {
  membre: MembreEquipe;
  role?: string;
  centre?: boolean;
  large?: boolean;
  ouverte: boolean;
  basculer: () => void;
  mail: boolean;
}) {
  const nom = `${membre.prenom} ${nomPropre(membre.nom)}`;
  return (
    <div className={`relative ${ouverte ? "z-20" : "z-[1]"} ${large ? "w-full" : "w-44"}`} data-salarie-centre={centre ? "" : undefined}>
      <button
        type="button"
        onClick={basculer}
        aria-expanded={ouverte}
        aria-label={`${nom}${role ? `, ${role}` : ""}${centre ? ", salarié concerné" : ""} : afficher les actions`}
        className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-surface-2 ${
          centre ? "border-accent bg-accent/10 ring-2 ring-accent/40" : "border-bord bg-surface"
        }`}
      >
        <Avatar prenom={membre.prenom} nom={membre.nom} code={membre.code_service} />
        <span className="min-w-0">
          <span className="block leading-tight font-medium wrap-break-word">{nom}</span>
          <span className="block truncate text-xs text-texte-2" title={membre.intitule_poste}>{membre.intitule_poste}</span>
          <span className="block truncate text-xs text-texte-2">{service(membre.code_service).libelle}</span>
        </span>
      </button>
      {ouverte && (
        <div className="absolute top-full left-1/2 z-10 mt-1 w-max -translate-x-1/2 rounded-xl border border-bord bg-surface p-1 shadow-lg">
          {mail ? (
            <Link href={lienMail(membre.id)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-accent hover:bg-surface-2">
              <Mail size={15} aria-hidden="true" /> Envoyer un mail
            </Link>
          ) : (
            <span className="block px-3 py-2 text-xs text-texte-2">C&apos;est vous</span>
          )}
        </div>
      )}
    </div>
  );
}
