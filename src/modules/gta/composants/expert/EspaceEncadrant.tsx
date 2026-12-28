import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { CalendarRange, ClipboardCheck, Info, TableProperties, UsersRound } from "lucide-react";
import { estMois, moisCourant } from "../../donnees/calendrier";
import { compterFileAttente, lireFileAttente, lireServices } from "../../donnees/expert";
import { lireFermetures } from "../../donnees/parametrage";
import { synchroniserReposSeul } from "../../donnees/repos";
import type { Perimetre } from "../../donnees/types";
import { CarteVerre } from "../CarteVerre";
import { BandeauLoiCcn } from "../ReperesIdcc";
import { DemandesATraiter } from "./DemandesATraiter";
import { FileValidation } from "./FileValidation";
import { Planning } from "./Planning";
import { SyntheseEquipe } from "./SyntheseEquipe";
import { Soldes } from "./Soldes";
import { Variables } from "./Variables";
import { LIBELLES_PERIMETRE, libelleVue, lienEspace, VUES, type Espace, type Filtres, type Vue } from "./liens";

export type ParamsEncadrant = { vue?: string; mois?: string; service?: string; perimetre?: string };

const ICONES = { validation: ClipboardCheck, planning: CalendarRange, variables: TableProperties } as const;
const LIEN = "text-accent underline-offset-2 hover:underline";

/**
 * Espace Manager et Espace Expert : file de validation, planning et soldes sur des périmètres distincts ; les variables du mois
 * sont celles de l'équipe directe (Espace Manager), celles de l'entreprise se trouvent dans la Vue globale.
 *   - Manager : subordonnés directs du compte connecté, y compris pour un RH / Admin ;
 *   - Expert (« Backup RH », RH / Admin seulement) : le reste de l'entreprise, ou toute l'entreprise (`perimetre=entreprise`).
 * L'accès à l'espace est contrôlé par la page (`AccueilGta`) ; `idManager` est l'identifiant du compte connecté.
 */
export async function EspaceEncadrant({ espace, params, idManager }: { espace: Espace; params: ParamsEncadrant; idManager: number }) {
  const vue: Vue = VUES.some((v) => v.cle === params.vue) ? (params.vue as Vue) : "validation";
  const mode = espace === "manager" ? "EQUIPE" : params.perimetre === "entreprise" ? "ENTREPRISE" : "HORS_EQUIPE";
  const perimetre: Perimetre = { mode, idManager };
  // Soldes RTT / JDR du périmètre à jour (périodes ADP, acquisitions, péremption) avant tout affichage.
  await synchroniserReposSeul({ idManager: espace === "manager" ? idManager : null });
  const [file, services, fermetures, dansMonEquipe] = await Promise.all([
    lireFileAttente(perimetre),
    lireServices(perimetre),
    lireFermetures(),
    mode === "HORS_EQUIPE" ? compterFileAttente({ mode: "EQUIPE", idManager }) : 0,
  ]);
  const filtres: Filtres = {
    mode,
    mois: estMois(params.mois) ? params.mois : moisCourant(),
    service: params.service && services.includes(params.service) ? params.service : null,
  };

  if (espace === "manager" && services.length === 0 && file.length === 0)
    return (
      <CarteVerre className="flex items-start gap-3 p-6 text-sm text-texte-2">
        <UsersRound size={20} aria-hidden="true" className="shrink-0" />
        <p>Aucun salarié en poste ne vous est rattaché directement. Cet espace affichera votre équipe dès qu’un salarié vous aura pour manager.</p>
      </CarteVerre>
    );

  const aTraiter = new Set(file.map((d) => d.id));
  const nomEspace = espace === "manager" ? "Espace Manager" : "Espace Expert";
  return (
    <DemandesATraiter demandes={file} fermetures={fermetures}>
      <div className="space-y-6">
        {espace === "manager" ? (
          <p className="text-sm text-texte-2">Votre équipe directe uniquement : les salariés dont vous êtes le manager.</p>
        ) : (
          <div className="space-y-3">
            <div data-tour="expert-perimetre" className="flex scroll-mt-6 flex-wrap items-center gap-x-4 gap-y-2">
              <div role="group" aria-label="Périmètre affiché" className="inline-flex flex-wrap gap-1 rounded-xl border border-bord bg-surface/70 p-1 backdrop-blur-md">
                {(["HORS_EQUIPE", "ENTREPRISE"] as const).map((m) => (
                  <Link
                    key={m}
                    href={lienEspace(vue, { ...filtres, mode: m })}
                    scroll={false}
                    aria-current={m === mode ? "true" : undefined}
                    className={`inline-flex h-8 items-center rounded-lg px-3 text-sm ${
                      m === mode ? "degrade-action font-medium text-white" : "text-texte-2 hover:text-texte"
                    }`}
                  >
                    {LIBELLES_PERIMETRE[m]}
                    {m === "HORS_EQUIPE" && " (par défaut)"}
                  </Link>
                ))}
              </div>
              <p className="text-sm text-texte-2">Backup RH : traitez les demandes des autres équipes ou des salariés sans manager.</p>
            </div>
            {dansMonEquipe > 0 && (
              <p role="note" className="flex items-start gap-2 text-sm text-texte-2">
                <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
                <span>
                  {dansMonEquipe} demande{dansMonEquipe > 1 ? "s" : ""} de votre équipe directe à traiter dans l’
                  <Link href={lienEspace("validation", { mode: "EQUIPE" })} className={LIEN}>
                    Espace Manager
                  </Link>
                  .
                </span>
              </p>
            )}
          </div>
        )}
        {/* Visible sur toutes les rubriques : absents de la semaine (demandes à traiter cliquables) et soldes moyens. */}
        <SyntheseEquipe perimetre={perimetre} aTraiter={aTraiter} />
        <nav aria-label={`Rubriques de l'${nomEspace}`}>
          <ul className="flex flex-wrap gap-2">
            {VUES.map((v) => {
              const { cle } = v;
              const Icone = ICONES[cle];
              const actif = cle === vue;
              return (
                <li key={cle}>
                  <Link
                    href={lienEspace(cle, filtres)}
                    aria-current={actif ? "page" : undefined}
                    className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm ${
                      actif
                        ? "degrade-action border-transparent font-medium text-white"
                        : "border-bord-champ text-texte-2 hover:text-texte"
                    }`}
                  >
                    <Icone size={16} aria-hidden="true" />
                    {libelleVue(v, espace)}
                    {cle === "validation" && file.length > 0 && (
                      <span className={`rounded-full px-1.5 text-xs font-semibold ${actif ? "bg-white/25" : "bg-[#ffbd62] text-[#0c1127]"}`}>
                        {file.length}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {vue === "validation" && (
          <div data-tour="equipe-validation" className="scroll-mt-6 space-y-3">
            <BandeauLoiCcn court />
            <FileValidation demandes={file} fermetures={fermetures} />
          </div>
        )}
        {vue === "planning" && <Planning filtres={filtres} services={services} perimetre={perimetre} aTraiter={aTraiter} />}
        {vue === "variables" &&
          (espace === "manager" ? <Variables filtres={filtres} services={services} perimetre={perimetre} /> : <Soldes filtres={filtres} services={services} perimetre={perimetre} />)}
      </div>
    </DemandesATraiter>
  );
}
