import Link from "next/link";
import { CalendarRange, ClipboardCheck, TableProperties } from "lucide-react";
import { estMois, moisCourant } from "../../donnees/calendrier";
import { lireFileAttente, lireServices } from "../../donnees/expert";
import { FileValidation } from "./FileValidation";
import { Planning } from "./Planning";
import { Variables } from "./Variables";
import { lienExpert, VUES, type Filtres, type Vue } from "./liens";

export type ParamsExpert = { vue?: string; mois?: string; service?: string };

const ICONES = { validation: ClipboardCheck, planning: CalendarRange, variables: TableProperties } as const;

/**
 * Espace Expert (Manager / RH) : file de validation, planning d'équipe, variables et soldes.
 * Phase de build : accessible à tout salarié connecté, sur toute l'entreprise (voir CLAUDE.md).
 */
export async function EspaceExpert({ params }: { params: ParamsExpert }) {
  const vue: Vue = VUES.some((v) => v.cle === params.vue) ? (params.vue as Vue) : "validation";
  const [file, services] = await Promise.all([lireFileAttente(), lireServices()]);
  const filtres: Filtres = {
    mois: estMois(params.mois) ? params.mois : moisCourant(),
    service: params.service && services.includes(params.service) ? params.service : null,
  };

  return (
    <div className="space-y-6">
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

      {vue === "validation" && <FileValidation demandes={file} />}
      {vue === "planning" && <Planning filtres={filtres} services={services} />}
      {vue === "variables" && <Variables filtres={filtres} services={services} />}
    </div>
  );
}
