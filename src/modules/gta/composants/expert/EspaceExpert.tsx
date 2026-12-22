import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { CalendarRange, ClipboardCheck, TableProperties } from "lucide-react";
import { estMois, moisCourant } from "../../donnees/calendrier";
import { lireFileAttente, lireServices } from "../../donnees/expert";
import { lireFermetures } from "../../donnees/parametrage";
import { synchroniserReposSeul } from "../../donnees/repos";
import { BandeauLoiCcn } from "../ReperesIdcc";
import { FileValidation } from "./FileValidation";
import { Planning } from "./Planning";
import { SyntheseEquipe } from "./SyntheseEquipe";
import { Variables } from "./Variables";
import { lienExpert, VUES, type Filtres, type Vue } from "./liens";

export type ParamsExpert = { vue?: string; mois?: string; service?: string };

const ICONES = { validation: ClipboardCheck, planning: CalendarRange, variables: TableProperties } as const;

/**
 * Espace Expert (Manager / RH) : file de validation, planning d'équipe, variables et soldes.
 * Réservé aux managers (leurs subordonnés directs, `idManager`) et aux RH / Admin (toute l'entreprise, `idManager` null).
 */
export async function EspaceExpert({ params, idManager }: { params: ParamsExpert; idManager: number | null }) {
  const vue: Vue = VUES.some((v) => v.cle === params.vue) ? (params.vue as Vue) : "validation";
  // Soldes RTT / JDR du périmètre à jour (périodes ADP, acquisitions, péremption) avant tout affichage.
  await synchroniserReposSeul({ idManager });
  const [file, services, fermetures] = await Promise.all([lireFileAttente(idManager), lireServices(idManager), lireFermetures()]);
  const filtres: Filtres = {
    mois: estMois(params.mois) ? params.mois : moisCourant(),
    service: params.service && services.includes(params.service) ? params.service : null,
  };

  return (
    <div className="space-y-6">
      {/* Tableau de bord du manager, visible sur toutes les rubriques : absents de la semaine et soldes moyens. */}
      <SyntheseEquipe idManager={idManager} />
      <nav aria-label="Rubriques de l'Espace Expert">
        <ul className="flex flex-wrap gap-2">
          {VUES.map(({ cle, libelle }) => {
            const Icone = ICONES[cle];
            const actif = cle === vue;
            return (
              <li key={cle}>
                <Link
                  href={lienExpert(cle, filtres)}
                  aria-current={actif ? "page" : undefined}
                  className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm ${
                    actif
                      ? "degrade-action border-transparent font-medium text-white"
                      : "border-bord-champ text-texte-2 hover:text-texte"
                  }`}
                >
                  <Icone size={16} aria-hidden="true" />
                  {libelle}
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
        <div data-tour="expert-validation" className="scroll-mt-6 space-y-3">
          <BandeauLoiCcn court />
          <FileValidation demandes={file} fermetures={fermetures} />
        </div>
      )}
      {vue === "planning" && <Planning filtres={filtres} services={services} idManager={idManager} />}
      {vue === "variables" && <Variables filtres={filtres} services={services} idManager={idManager} />}
    </div>
  );
}
