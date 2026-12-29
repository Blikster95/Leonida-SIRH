"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { LoaderCircle, Search } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { formaterDateCourte } from "../donnees/formats";
import { FILE_DOCUMENTS } from "../donnees/reglesDocuments";
import { filtrerSalaries } from "../donnees/suiviSalarie";
import { BadgeService } from "./Badges";
import type { SalarieRecherche } from "./RechercheSalarie";

const MAX_RESULTATS = 8;

/** Recherche d'un salarié (nom, prénom ou matricule) : son choix ouvre la liste de ses documents (`?salarie=<matricule>`). */
export function RechercheDocuments({ salaries }: { salaries: SalarieRecherche[] }) {
  const router = useRouter();
  const [saisie, setSaisie] = useState("");
  const [actif, setActif] = useState(0);
  const [enCours, demarrer] = useTransition();
  const resultats = useMemo(() => filtrerSalaries(salaries, saisie, MAX_RESULTATS), [salaries, saisie]);
  const ouvrir = (s: SalarieRecherche) => {
    setSaisie("");
    demarrer(() => router.push(`${FILE_DOCUMENTS}?salarie=${s.id_collaborateur}`));
  };
  return (
    <div data-tour="communication-documents-recherche" className="relative mb-6 max-w-xl">
      <label htmlFor="recherche-documents" className="mb-1 block text-sm font-medium">Documents d&apos;un salarié</label>
      <div className="relative">
        {enCours ? <LoaderCircle size={16} aria-label="Ouverture" className="absolute top-3 left-3 animate-spin text-accent" /> : <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-3 left-3 text-texte-2" />}
        <input
          id="recherche-documents"
          value={saisie}
          onChange={(e) => {
            setSaisie(e.target.value);
            setActif(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setSaisie("");
            else if (e.key === "Enter" && resultats[actif]) {
              e.preventDefault();
              ouvrir(resultats[actif]);
            } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && resultats.length) {
              e.preventDefault();
              setActif((i) => (i + (e.key === "ArrowDown" ? 1 : resultats.length - 1)) % resultats.length);
            }
          }}
          autoComplete="off"
          role="combobox"
          aria-expanded={Boolean(saisie.trim())}
          aria-controls="recherche-documents-liste"
          aria-activedescendant={resultats[actif] ? `recherche-documents-${resultats[actif].id_collaborateur}` : undefined}
          placeholder="Nom, prénom ou matricule"
          className="h-10 w-full rounded-xl border border-bord-champ bg-surface pr-3 pl-9 text-sm text-texte"
        />
      </div>
      {saisie.trim() && (
        <ul id="recherche-documents-liste" role="listbox" aria-label="Salariés trouvés" className="absolute z-20 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border border-bord bg-surface text-sm shadow-carte">
          {resultats.length === 0 && <li className="px-3 py-2 text-texte-2">Aucun salarié ne correspond.</li>}
          {resultats.map((s, i) => (
            <li
              key={s.id_collaborateur}
              id={`recherche-documents-${s.id_collaborateur}`}
              role="option"
              aria-selected={i === actif}
              onMouseEnter={() => setActif(i)}
              onClick={() => ouvrir(s)}
              className={`flex cursor-pointer items-center justify-between gap-3 border-b border-bord px-3 py-2 last:border-b-0 ${i === actif ? "bg-blue-600/15" : ""}`}
            >
              <span>
                {s.prenom} {nomPropre(s.nom)} <span className="text-xs text-texte-2 tabular-nums">· {s.id_collaborateur}{s.date_sortie && ` · sorti le ${formaterDateCourte(s.date_sortie)}`}</span>
              </span>
              <BadgeService code={s.code_service} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
