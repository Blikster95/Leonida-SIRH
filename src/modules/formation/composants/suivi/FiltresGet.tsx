import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { Filter, RotateCcw } from "lucide-react";
import { BOUTON, CARTE, CHAMP, LIBELLE } from "../styles";

/** Champ d'un formulaire de filtres : liste déroulante ou date. */
export type ChampFiltre =
  | { type: "select"; nom: string; libelle: string; valeur?: string | null; options: [string, string][]; tous?: string }
  | { type: "date"; nom: string; libelle: string; valeur?: string | null };

/**
 * Filtres combinables en paramètres d'URL (GET) : partageables, conservés au rechargement, sans JavaScript.
 * `fixes` porte l'onglet et la vue ; « Réinitialiser » revient à la vue sans filtre.
 */
export function FiltresGet({ libelle, fixes, champs }: { libelle: string; fixes: Record<string, string | number | undefined>; champs: ChampFiltre[] }) {
  const base = `/formation?${new URLSearchParams(Object.entries(fixes).filter(([, v]) => v !== undefined && v !== "") as [string, string][])}`;
  const actifs = champs.filter((c) => c.valeur).length;
  return (
    <form method="get" action="/formation" role="search" aria-label={libelle} className={`${CARTE} grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6`}>
      {Object.entries(fixes).map(([k, v]) => (v !== undefined && v !== "" ? <input key={k} type="hidden" name={k} value={String(v)} /> : null))}
      {champs.map((c) => (
        <label key={c.nom} className="block">
          <span className={LIBELLE}>{c.libelle}</span>
          {c.type === "select" ? (
            <select name={c.nom} defaultValue={c.valeur ?? ""} className={CHAMP}>
              <option value="">{c.tous ?? "Tous"}</option>
              {c.options.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          ) : (
            <input type="date" name={c.nom} defaultValue={c.valeur ?? ""} className={CHAMP} />
          )}
        </label>
      ))}
      <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-4 xl:col-span-6">
        <button type="submit" className={BOUTON}>
          <Filter size={16} aria-hidden="true" />
          Filtrer
        </button>
        {actifs > 0 && (
          <Link href={base} className={BOUTON}>
            <RotateCcw size={16} aria-hidden="true" />
            Réinitialiser ({actifs} filtre{actifs > 1 ? "s" : ""})
          </Link>
        )}
      </div>
    </form>
  );
}
