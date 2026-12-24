import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { Briefcase, ClipboardList, Search, UserRound } from "lucide-react";
import type { AccesRecrutement } from "../../donnees/droits";
import { rechercherRecrutement } from "../../donnees/recherche";
import { CHAMP } from "../production/FormAction";

const ICONES = { DEMANDE: ClipboardList, OFFRE: Briefcase, CANDIDATURE: UserRound };

/**
 * L2-N05 : recherche du module (demandes, offres, candidatures) selon les droits. Formulaire GET sans
 * JavaScript : la recherche reste dans l'adresse et le bouton « Précédent » la retrouve.
 */
export async function Recherche({ acces, q, cache }: { acces: AccesRecrutement; q: string | undefined; cache: Record<string, string | undefined> }) {
  const resultats = q ? await rechercherRecrutement(q, acces) : [];
  return (
    <div className="mb-4">
      <form role="search" action="/recrutement" data-tour="recrutement-recherche" className="flex max-w-xl gap-2">
        {Object.entries(cache).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
        <label htmlFor="recherche-recrutement" className="sr-only">
          Rechercher une demande, une offre ou une candidature
        </label>
        <input
          id="recherche-recrutement"
          name="q"
          type="search"
          defaultValue={q ?? ""}
          minLength={2}
          maxLength={80}
          placeholder="Rechercher une demande, une offre, une candidature…"
          className={`${CHAMP} w-full`}
        />
        <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-bord-champ px-3 text-sm hover:bg-surface-2">
          <Search size={16} aria-hidden="true" />
          Rechercher
        </button>
      </form>
      {q && (
        <div className="mt-3 max-w-xl rounded-2xl border border-bord bg-surface p-3">
          <p role="status" className="mb-2 text-xs text-texte-2">
            {resultats.length === 0 ? `Aucun résultat pour « ${q} » dans votre périmètre.` : `${resultats.length} résultat(s) pour « ${q} »`}
          </p>
          <ul className="space-y-1">
            {resultats.map((r) => {
              const Icone = ICONES[r.type];
              return (
                <li key={`${r.type}-${r.id}`}>
                  <Link href={r.href} className="flex items-start gap-2 rounded-xl p-2 text-sm hover:bg-surface-2">
                    <Icone size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-texte-2" />
                    <span>
                      <span className="font-medium">{r.libelle}</span>
                      <span className="block text-xs text-texte-2">{r.detail}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
