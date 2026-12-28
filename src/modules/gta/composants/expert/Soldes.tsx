import { ArrowRight, History } from "lucide-react";
import { nomPropre, SERVICES } from "@/core/auth/identite";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { lireEquipe, lireRegularisations } from "../../donnees/expert";
import { formaterNombre, LIBELLES_COMPTEUR, type Perimetre } from "../../donnees/types";
import { CarteVerre } from "../CarteVerre";
import { Filtres } from "./Filtres";
import type { Filtres as TFiltres } from "./liens";
import { Regularisation } from "./Regularisation";

const LIBELLES_SERVICES = Object.fromEntries(Object.entries(SERVICES).map(([k, v]) => [k, v.libelle]));
const LE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** « Soldes & régularisations » des espaces Manager et Expert. `recapitulatif` : la Vue globale, où se trouve le récapitulatif mensuel, est ouverte au compte. */
export function Soldes({ filtres, services, perimetre, recapitulatif }: { filtres: TFiltres; services: string[]; perimetre: Perimetre; recapitulatif: boolean }) {
  return (
    <div className="space-y-6">
      {recapitulatif && (
        <CarteVerre className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
          <p className="min-w-0 flex-1 basis-72 text-texte-2">Les variables du mois et leurs exports Excel, CSV et PDF sont dans la Vue globale.</p>
          <Link
            data-tour="soldes-recapitulatif"
            href={`/vue-globale?onglet=recapitulatif&mois=${filtres.mois}`}
            className="degrade-action inline-flex h-10 scroll-mt-6 items-center gap-2 rounded-xl px-5 font-medium text-white"
          >
            Récapitulatif mensuel
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </CarteVerre>
      )}
      <Filtres vue="variables" filtres={filtres} services={services} libelles={LIBELLES_SERVICES} sansMois />
      <div data-tour="soldes-regularisations" className="scroll-mt-6">
        <ListeSoldes service={filtres.service} perimetre={perimetre} />
      </div>
    </div>
  );
}

/** Régularisation manuelle d'un solde, journalisée, et dernières régularisations du périmètre. */
async function ListeSoldes({ service, perimetre }: { service: string | null; perimetre: Perimetre }) {
  const [equipe, regularisations] = await Promise.all([lireEquipe(service, perimetre), lireRegularisations(perimetre)]);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Regularisation
        salaries={equipe.map((s) => ({ id: s.id, nom: `${nomPropre(s.nom)} ${s.prenom}`, cp: s.cp, rtt: s.rtt, recup: s.recup, repos: s.repos }))}
      />

      <section aria-labelledby="titre-journal">
        <h2 id="titre-journal" className="mb-3 flex items-center gap-2 font-titre text-xl font-semibold">
          <History size={20} aria-hidden="true" />
          Dernières régularisations
        </h2>
        {regularisations.length === 0 ? (
          <CarteVerre className="p-5 text-sm text-texte-2">Aucune régularisation enregistrée.</CarteVerre>
        ) : (
          <CarteVerre className="overflow-hidden">
            <ul className="divide-y divide-bord">
              {regularisations.map((r) => {
                const ecart = r.nouvelle - r.ancienne;
                return (
                  <li key={r.id} className="px-5 py-3 text-sm">
                    <p className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium">{r.salarie}</span>
                      <span className="text-xs text-texte-2">{LE.format(new Date(r.le))}</span>
                    </p>
                    <p className="mt-0.5 text-texte-2">
                      {LIBELLES_COMPTEUR[r.compteur]} : {formaterNombre(r.ancienne)} → {formaterNombre(r.nouvelle)}{" "}
                      <span className={ecart > 0 ? "text-[#2ee6a6]" : "text-erreur"}>
                        ({ecart > 0 ? "+" : ""}
                        {formaterNombre(ecart)})
                      </span>
                    </p>
                    <p className="mt-0.5 break-words">{r.motif}</p>
                    <p className="mt-0.5 text-xs text-texte-2">Par {r.auteur ?? "un compte supprimé"}</p>
                  </li>
                );
              })}
            </ul>
          </CarteVerre>
        )}
      </section>
    </div>
  );
}
