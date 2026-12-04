import Link from "next/link";
import { Inbox } from "lucide-react";
import { lireBoiteReception } from "./donnees";
import { PastillesAlertes } from "./PastillesAlertes";

export const CHEMIN_ECHANGES = "/mes-echanges";

/** Centre de la barre supérieure : pastilles d'alertes et accès compact à « Mes échanges ». */
export async function BarreAlertes({ idUtilisateur }: { idUtilisateur: number }) {
  // Bulle : notifications non lues uniquement. Une fois ouverte (donc lue), elle n'y figure plus
  // mais reste consultable dans « Mes échanges ».
  const nonLues = (await lireBoiteReception(idUtilisateur)).filter((a) => !a.lu);
  return (
    <div className="flex items-center gap-2">
      <PastillesAlertes alertes={nonLues} />
      <Link
        href={CHEMIN_ECHANGES}
        title="Mes échanges"
        className="flex h-8 items-center gap-1.5 rounded-lg border border-bord bg-surface px-2 text-xs text-texte-2 hover:bg-surface-2 hover:text-texte"
      >
        <Inbox size={16} aria-hidden="true" className="shrink-0" />
        <span className="max-sm:sr-only">Mes échanges</span>
      </Link>
    </div>
  );
}
