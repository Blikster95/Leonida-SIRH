"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import { nomPropre, normaliser, service } from "@/lib/libelles";
import type { CollaborateurResume } from "@/lib/types";
import { Avatar, BadgeContrat, BadgeService } from "./Elements";

const champ = "h-11 rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte";
const colonnes =
  "md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_11.5rem_6.5rem_1.25rem] md:items-center md:gap-4";

export function Annuaire({ collaborateurs }: { collaborateurs: CollaborateurResume[] }) {
  const [recherche, setRecherche] = useState("");
  const [codeService, setCodeService] = useState("");
  const [contrat, setContrat] = useState("");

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
    () => collaborateurs.map((c) => ({ c, texte: normaliser(`${c.prenom} ${c.nom} ${c.intitule_poste}`) })),
    [collaborateurs],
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
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Nom, prénom ou poste"
            aria-label="Rechercher par nom, prénom ou poste"
            className={`${champ} w-full pl-10 placeholder:text-texte-2`}
          />
        </div>
        <select
          value={codeService}
          onChange={(e) => setCodeService(e.target.value)}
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
          onChange={(e) => setContrat(e.target.value)}
          aria-label="Filtrer par type de contrat"
          className={champ}
        >
          <option value="">Tous les contrats</option>
          {contrats.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      <div className="mb-3 flex min-h-8 items-center gap-4 text-sm text-texte-2">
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
          </div>
          <ul className="divide-y divide-bord">
            {resultats.map(({ c }) => (
              <li key={c.id_collaborateur}>
                <Link
                  href={`/annuaire/${c.id_collaborateur}`}
                  scroll={false}
                  className={`block px-4 py-3 transition-colors hover:bg-surface-2 focus-visible:-outline-offset-2 ${colonnes}`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar prenom={c.prenom} nom={c.nom} code={c.code_service} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{c.prenom} {nomPropre(c.nom)}</span>
                      <span className="block truncate text-xs text-texte-2">{c.email}</span>
                    </span>
                  </span>
                  <span className="mt-2 block text-sm md:mt-0">{c.intitule_poste}</span>
                  <span className="mt-2 mr-3 inline-block md:m-0"><BadgeService code={c.code_service} /></span>
                  <span className="inline-block"><BadgeContrat type={c.type_contrat} /></span>
                  <ChevronRight size={18} className="hidden text-texte-2 md:block" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
