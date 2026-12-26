"use client";

import { useActionState, useId, useState } from "react";
import { Building2, Save } from "lucide-react";
import { enregistrerEntreprise } from "../donnees/actions";
import { CHAMPS_ENTREPRISE, controlerEntreprise, type Entreprise as FicheEntreprise, type EtatAction } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";
import { surSoumission } from "./soumission";
import { BOUTON_PRINCIPAL, CHAMP, Retour, TitreBloc } from "./commun";

/** Groupes de champs de la fiche, pour une lecture par thème. */
const GROUPES: { titre: string; cles: (keyof FicheEntreprise)[] }[] = [
  { titre: "Identité légale", cles: ["raisonSociale", "formeJuridique", "siren", "siret"] },
  { titre: "Activité", cles: ["secteurActivite", "codeNaf", "conventionCollective", "effectifCiblePme"] },
  { titre: "Siège social", cles: ["adresseSiege", "codePostal", "ville"] },
];

/** Champs courts, sur une demi-largeur ; tous les autres occupent la largeur de la carte. */
const COURTS: (keyof FicheEntreprise)[] = ["siren", "siret", "codePostal", "ville"];
/** Numéros : chiffres seuls. */
const NUMERIQUES: Partial<Record<keyof FicheEntreprise, number>> = { siren: 9, siret: 14 };

const DEFINITION = Object.fromEntries(CHAMPS_ENTREPRISE.map((c) => [c.cle, c])) as Record<
  keyof FicheEntreprise,
  (typeof CHAMPS_ENTREPRISE)[number]
>;

/** Onglet Entreprise : fiche d'identité légale et sectorielle, modifiable par les RH / Admin. */
export function Entreprise({ fiche }: { fiche: FicheEntreprise }) {
  const id = useId();
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(enregistrerEntreprise, null);
  const [valeurs, setValeurs] = useState<FicheEntreprise>(fiche);
  const [tente, setTente] = useState(false);

  const nettoyees = { ...valeurs };
  for (const cle of Object.keys(nettoyees) as (keyof FicheEntreprise)[]) nettoyees[cle] = nettoyees[cle].trim();
  const erreurs = controlerEntreprise(nettoyees);
  const modifiee = CHAMPS_ENTREPRISE.some(({ cle }) => nettoyees[cle] !== fiche[cle]);

  const changer = (cle: keyof FicheEntreprise, v: string) => {
    const longueur = NUMERIQUES[cle];
    setValeurs((p) => ({ ...p, [cle]: longueur ? v.replace(/\D/g, "").slice(0, longueur) : v }));
  };

  return (
    <section aria-labelledby={`${id}-titre`}>
      <TitreBloc
        id={`${id}-titre`}
        icone={<Building2 size={20} aria-hidden="true" />}
        titre="Entreprise"
        sousTitre="Fiche d'identité légale et sectorielle, reprise par l'ensemble des modules."
      />
      <form
        onSubmit={(e) => {
          setTente(true);
          if (erreurs.length > 0) {
            e.preventDefault();
            return;
          }
          surSoumission(envoyer)(e);
        }}
        noValidate
        className="space-y-4 [&_input]:scroll-my-28"
      >
        <div data-tour="param-entreprise-fiche" className="scroll-mt-20 grid gap-4 lg:grid-cols-3">
          {GROUPES.map((g) => (
            <CarteVerre key={g.titre} as="div" className="h-fit p-5">
              <h3 className="mb-3 font-titre text-base font-semibold">{g.titre}</h3>
              <div className="grid grid-cols-2 gap-3">
                {g.cles.map((cle) => {
                  const { libelle, max } = DEFINITION[cle];
                  const numerique = NUMERIQUES[cle];
                  const v = nettoyees[cle];
                  const invalide =
                    v === "" ||
                    (numerique !== undefined && v.length !== numerique) ||
                    (cle === "siret" && nettoyees.siren.length === 9 && !v.startsWith(nettoyees.siren));
                  return (
                    <div key={cle} className={COURTS.includes(cle) ? "" : "col-span-2"}>
                      <label htmlFor={`${id}-${cle}`} className="mb-1.5 block text-xs font-medium text-texte-2">
                        {libelle}
                      </label>
                      <input
                        id={`${id}-${cle}`}
                        name={cle}
                        required
                        maxLength={max}
                        inputMode={numerique ? "numeric" : undefined}
                        pattern={numerique ? `\\d{${numerique}}` : undefined}
                        value={valeurs[cle]}
                        onChange={(e) => changer(cle, e.target.value)}
                        aria-invalid={tente && invalide ? true : undefined}
                        className={`${CHAMP} ${numerique ? "font-mono tracking-wide" : ""}`}
                      />
                    </div>
                  );
                })}
              </div>
            </CarteVerre>
          ))}
        </div>

        {/* Toujours à l'écran, avec le message qui explique un refus. */}
        <div className="sticky bottom-0 z-10 -mx-4 space-y-2 border-t border-bord bg-fond px-4 py-3">
          {tente && erreurs.length > 0 && (
            <ul role="alert" className="max-h-32 list-inside overflow-y-auto list-disc space-y-0.5 text-sm text-erreur">
              {erreurs.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          <Retour etat={etat} />

          <div className="flex justify-end">
            <button data-tour="param-entreprise-enregistrer" type="submit" disabled={enCours || !modifiee} className={BOUTON_PRINCIPAL}>
              <Save size={16} aria-hidden="true" />
              {enCours ? "Enregistrement…" : "Enregistrer la fiche"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
