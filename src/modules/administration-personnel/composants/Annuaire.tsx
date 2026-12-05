"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { LogOut, Search, X } from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { Avatar } from "@/core/navigation/Avatar";
import { formaterDateCourte, normaliser } from "../donnees/formats";
import { ANNUAIRE } from "../donnees/chemins";
import { nombreDePages, TAILLE_PAGE } from "../donnees/pagination";
import { trier, TRIS, type Tri } from "../donnees/tri";
import type { CollaborateurResume } from "../donnees/types";
import { BadgeContrat, BadgeService } from "./Badges";
import { Pagination } from "./Pagination";

const champ = "h-11 rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte";
const colonnes =
  "xl:grid xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1.1fr)_10.75rem_5.75rem_5.5rem_5.5rem] xl:items-center xl:gap-3";

/**
 * Liste filtrable des salariés. `base` : adresse ouverte au clic (`base/<matricule>`), le dossier de l'annuaire
 * par défaut ; `pageEntiere` : la cible est une page entière (retour en haut de page), pas le panneau latéral.
 */
export function Annuaire({
  collaborateurs,
  base = ANNUAIRE,
  pageEntiere = false,
}: {
  collaborateurs: CollaborateurResume[];
  base?: string;
  pageEntiere?: boolean;
}) {
  const [recherche, setRecherche] = useState("");
  const [codeService, setCodeService] = useState("");
  const [contrat, setContrat] = useState("");
  const [tri, setTri] = useState<Tri>("defaut");
  const [pageVoulue, setPageVoulue] = useState(1);
  const haut = useRef<HTMLDivElement>(null);

  /** Tout changement de recherche, de filtre ou de tri ramène à la première page. */
  const enPage1 = <T,>(modifier: (v: T) => void) => (v: T) => {
    modifier(v);
    setPageVoulue(1);
  };

  const services = useMemo(
    () =>
      [...new Set(collaborateurs.map((c) => c.code_service))].sort((a, b) =>
        service(a).libelle.localeCompare(service(b).libelle, "fr"),
      ),
    [collaborateurs],
  );
  const contrats = useMemo(
    () => [...new Set(collaborateurs.map((c) => c.type_contrat))].sort((a, b) => a.localeCompare(b, "fr")),
    [collaborateurs],
  );
  const index = useMemo(
    () =>
      trier(collaborateurs, tri).map((c) => ({
        c,
        texte: normaliser(`${c.prenom} ${c.nom} ${c.id_collaborateur} ${c.intitule_poste}`),
      })),
    [collaborateurs, tri],
  );

  const mots = normaliser(recherche).split(/\s+/).filter(Boolean);
  const resultats = index.filter(
    ({ c, texte }) =>
      (!codeService || c.code_service === codeService) &&
      (!contrat || c.type_contrat === contrat) &&
      mots.every((m) => texte.includes(m)),
  );

  const filtre = recherche !== "" || codeService !== "" || contrat !== "";
  const reinitialiser = () => {
    setRecherche("");
    setCodeService("");
    setContrat("");
    setPageVoulue(1);
  };

  // Borné : la liste peut raccourcir si les données changent entre deux affichages.
  const page = Math.min(pageVoulue, nombreDePages(resultats.length));
  const visibles = resultats.slice((page - 1) * TAILLE_PAGE, page * TAILLE_PAGE);
  const allerA = (p: number) => {
    setPageVoulue(p);
    if (haut.current && haut.current.getBoundingClientRect().top < 0) haut.current.scrollIntoView();
  };

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <div className="relative grow sm:min-w-72">
          <Search
            size={18}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texte-2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={recherche}
            onChange={(e) => enPage1(setRecherche)(e.target.value)}
            placeholder="Nom, prénom, matricule ou poste"
            aria-label="Rechercher par nom, prénom, matricule ou poste"
            className={`${champ} w-full pl-10 placeholder:text-texte-2`}
          />
        </div>
        <select
          value={codeService}
          onChange={(e) => enPage1(setCodeService)(e.target.value)}
          aria-label="Filtrer par service"
          className={champ}
        >
          <option value="">Tous les services</option>
          {services.map((s) => (
            <option key={s} value={s}>{service(s).libelle} ({s})</option>
          ))}
        </select>
        <select
          value={contrat}
          onChange={(e) => enPage1(setContrat)(e.target.value)}
          aria-label="Filtrer par type de contrat"
          className={champ}
        >
          <option value="">Tous les contrats</option>
          {contrats.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <select
          value={tri}
          onChange={(e) => enPage1(setTri)(e.target.value as Tri)}
          aria-label="Trier la liste"
          className={champ}
        >
          {Object.entries(TRIS).map(([cle, libelle]) => (
            <option key={cle} value={cle}>{libelle}</option>
          ))}
        </select>
      </div>

      <div ref={haut} className="mb-3 flex min-h-8 scroll-mt-16 items-center gap-4 text-sm text-texte-2">
        <p role="status">
          {resultats.length} collaborateur{resultats.length > 1 ? "s" : ""}
          {filtre && ` sur ${collaborateurs.length}`}
        </p>
        {filtre && (
          <button
            type="button"
            onClick={reinitialiser}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-accent hover:underline"
          >
            <X size={16} aria-hidden="true" /> Réinitialiser
          </button>
        )}
      </div>

      {resultats.length === 0 ? (
        <div className="rounded-2xl border border-bord bg-surface px-6 py-16 text-center">
          <p className="font-titre text-base font-medium">Aucun collaborateur trouvé</p>
          <p className="mt-1 text-sm text-texte-2">Modifiez la recherche ou réinitialisez les filtres.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-bord bg-surface">
          <div
            aria-hidden="true"
            className={`hidden border-b border-bord px-4 py-3 text-xs font-medium text-texte-2 ${colonnes}`}
          >
            <span>Collaborateur</span>
            <span>Poste</span>
            <span>Service</span>
            <span>Contrat</span>
            <span>Date d’entrée</span>
            <span>Date de sortie</span>
          </div>
          <ul className="divide-y divide-bord">
            {visibles.map(({ c }) => (
              <li key={c.id_collaborateur}>
                <Link
                  href={`${base}/${c.id_collaborateur}`}
                  scroll={pageEntiere}
                  className={`block px-4 py-3 transition-colors hover:bg-surface-2 focus-visible:-outline-offset-2 ${
                    c.date_fin_contrat && tri.startsWith("sortie") ? "border-l-4 border-alerte bg-surface-2" : ""
                  } ${colonnes}`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar prenom={c.prenom} nom={c.nom} code={c.code_service} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{c.prenom} {nomPropre(c.nom)}</span>
                      <span className="block truncate text-xs text-texte-2">{c.email}</span>
                    </span>
                  </span>
                  <span className="mt-2 block text-sm xl:mt-0">{c.intitule_poste}</span>
                  <span className="mt-2 mr-3 inline-block xl:m-0"><BadgeService code={c.code_service} /></span>
                  <span className="inline-block"><BadgeContrat type={c.type_contrat} /></span>
                  <span className="mt-2 block text-xs text-texte-2 tabular-nums xl:mt-0">
                    <span className="xl:hidden">Entrée </span>
                    {formaterDateCourte(c.date_embauche)}
                  </span>
                  {/* Cellule toujours présente : vide si le salarié n'est pas sorti. */}
                  <span className="block text-xs font-medium text-alerte tabular-nums">
                    {c.date_fin_contrat && (
                      <span className="mt-1 flex items-center gap-1 xl:mt-0">
                        <LogOut size={12} className="shrink-0" aria-hidden="true" />
                        <span className="xl:hidden">Sortie </span>
                        {formaterDateCourte(c.date_fin_contrat)}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {resultats.length > 0 && <Pagination page={page} total={resultats.length} onChange={allerA} />}
    </>
  );
}
