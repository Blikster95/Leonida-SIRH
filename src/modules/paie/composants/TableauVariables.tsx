"use client";

import { useState, useTransition } from "react";
import { Download, Lock, Save, Search } from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { enregistrerVariables, importerDepuisGta } from "../donnees/actions";
import {
  BORNES_VARIABLES,
  formaterEuros,
  formaterNombre,
  libelleMois,
  LIBELLES_STATUT,
  MAX_LIBELLE_PRIME,
  type EtatAction,
  type LigneRecapitulatif,
  type LigneVariables,
  type PeriodePaie,
  type SaisieVariables,
  type Variables,
} from "../donnees/types";
import { CalculPeriode } from "./CalculPeriode";
import { BOUTON, BOUTON_PRINCIPAL, CarteVerre, CHAMP, Retour } from "./commun";

const ENTETE = "sticky top-0 z-10 border-b border-bord bg-surface px-3 py-2.5 text-xs font-medium whitespace-nowrap text-texte-2";
const CASE = "h-9 rounded-lg border border-bord-champ bg-fond px-2 text-sm text-texte tabular-nums disabled:opacity-60";

/** Un zéro s'affiche en case vide : seules les vraies variables ressortent. */
const versSaisie = (matricule: number, v: Variables): SaisieVariables => ({
  matricule,
  heuresSup: v.heuresSup ? String(v.heuresSup) : "",
  tauxHeuresSup: String(v.tauxHeuresSup),
  prime: v.prime ? String(v.prime) : "",
  libellePrime: v.libellePrime,
  absences: v.absences ? String(v.absences) : "",
});
const sansAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const aDesVariables = (v: Variables) => v.heuresSup > 0 || v.prime > 0 || v.absences > 0;

/**
 * Saisie des variables du mois, une ligne par salarié, puis calcul des bulletins. Période validée : lecture seule (le
 * serveur refuse aussi) et `bulletins` enregistrés.
 */
export function TableauVariables({ periode, lignes, bulletins }: { periode: PeriodePaie; lignes: LigneVariables[]; bulletins: LigneRecapitulatif[] | null }) {
  const verrouille = periode.statut === "VALIDEE";
  const [brouillons, setBrouillons] = useState<Record<number, SaisieVariables>>({});
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();
  const [recherche, setRecherche] = useState("");
  const [codeService, setCodeService] = useState("");

  const modifiees = lignes.filter((l) => brouillons[l.matricule]).map((l) => brouillons[l.matricule]);
  const services = [...new Set(lignes.map((l) => l.codeService))].sort((a, b) => service(a).libelle.localeCompare(service(b).libelle, "fr"));
  const mots = sansAccents(recherche).split(/\s+/).filter(Boolean);
  const visibles = lignes.filter((l) => {
    const texte = sansAccents(`${l.matricule} ${l.prenom} ${l.nom}`);
    return (!codeService || l.codeService === codeService) && mots.every((m) => texte.includes(m));
  });

  const changer = (l: LigneVariables, cle: Exclude<keyof SaisieVariables, "matricule">, valeur: string) =>
    setBrouillons((b) => {
      const origine = versSaisie(l.matricule, l.variables);
      const suivant = { ...(b[l.matricule] ?? origine), [cle]: valeur };
      const reste = { ...b };
      delete reste[l.matricule];
      // Revenue à sa valeur d'origine, la ligne n'est plus à enregistrer.
      return (Object.keys(origine) as (keyof SaisieVariables)[]).every((c) => origine[c] === suivant[c]) ? reste : { ...reste, [l.matricule]: suivant };
    });

  const executer = (action: () => Promise<EtatAction>) =>
    demarrer(async () => {
      const r = await action();
      setEtat(r);
      if (r?.ok) setBrouillons({});
      else if (r?.matricule) {
        // La ligne refusée doit être visible, même si un filtre la cachait.
        setRecherche("");
        setCodeService("");
      }
    });

  const enFaute = etat && !etat.ok ? etat.matricule : undefined;

  return (
    <div className="space-y-8">
      <section aria-labelledby="titre-variables" data-saisie-en-cours={modifiees.length > 0 || undefined} className="space-y-4">
        <div data-tour="paie-import" className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="titre-variables" className="flex flex-wrap items-center gap-2 font-titre text-xl font-semibold">
              <span className="first-letter:uppercase">{libelleMois(periode)}</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-bord bg-surface-2 px-2.5 py-0.5 font-sans text-xs font-medium">
                {verrouille && <Lock size={12} aria-hidden="true" />}
                {LIBELLES_STATUT[periode.statut]}
              </span>
            </h2>
            <p className="text-sm text-texte-2">
              {lignes.length} salarié{lignes.length > 1 ? "s" : ""} à payer, dont {lignes.filter((l) => aDesVariables(l.variables)).length} avec des variables.
              Hors freelances et contrats terminés avant le mois.
            </p>
          </div>
          {!verrouille && (
            <button
              type="button"
              disabled={enCours || modifiees.length > 0}
              title={modifiees.length > 0 ? "Enregistrez d'abord vos modifications" : "Heures sup et absences non rémunérées validées du mois"}
              onClick={() => executer(() => importerDepuisGta(periode.id))}
              className={BOUTON}
            >
              <Download size={16} aria-hidden="true" />
              Importer depuis la GTA
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="relative grow sm:max-w-xs">
            <span className="sr-only">Rechercher un salarié</span>
            <Search size={16} aria-hidden="true" className="absolute top-3 left-3 text-texte-2" />
            <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom ou matricule" className={`${CHAMP} w-full pl-9`} />
          </label>
          <label>
            <span className="sr-only">Service</span>
            <select value={codeService} onChange={(e) => setCodeService(e.target.value)} className={CHAMP}>
              <option value="">Tous les services</option>
              {services.map((s) => (
                <option key={s} value={s}>
                  {service(s).libelle}
                </option>
              ))}
            </select>
          </label>
        </div>

        <CarteVerre tour="paie-variables" className="max-h-[36rem] overflow-auto">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <caption className="sr-only">Variables de paie, {libelleMois(periode)}</caption>
            <thead>
              <tr>
                <th scope="col" className={`${ENTETE} left-0 z-20 text-left`}>Collaborateur</th>
                <th scope="col" className={`${ENTETE} text-left`}>Service</th>
                <th scope="col" className={`${ENTETE} text-left`}>Contrat / Cycle</th>
                <th scope="col" className={`${ENTETE} text-left`}>Ancienneté</th>
                <th scope="col" className={`${ENTETE} text-right`}>Salaire brut base</th>
                <th scope="col" className={`${ENTETE} text-left`}>Heures sup (nb, taux)</th>
                <th scope="col" className={`${ENTETE} text-left`}>Prime ponctuelle (montant, libellé)</th>
                <th scope="col" className={`${ENTETE} text-left`}>Absence non rém. (j)</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((l) => (
                <Ligne
                  key={l.matricule}
                  ligne={l}
                  saisie={brouillons[l.matricule] ?? versSaisie(l.matricule, l.variables)}
                  modifiee={Boolean(brouillons[l.matricule])}
                  enFaute={enFaute === l.matricule}
                  verrouille={verrouille}
                  inactif={enCours}
                  changer={changer}
                />
              ))}
              {visibles.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-texte-2">
                    Aucun salarié ne correspond.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CarteVerre>

        <div className="flex flex-wrap items-center justify-end gap-4">
          <Retour etat={etat} />
          {!verrouille && (
            <>
              {modifiees.length > 0 && (
                <p className="text-sm text-texte-2">
                  {modifiees.length} ligne{modifiees.length > 1 ? "s" : ""} non enregistrée{modifiees.length > 1 ? "s" : ""}
                </p>
              )}
              <button
                type="button"
                disabled={enCours || modifiees.length === 0}
                onClick={() => executer(() => enregistrerVariables(periode.id, modifiees))}
                className={BOUTON_PRINCIPAL}
              >
                <Save size={16} aria-hidden="true" />
                {enCours ? "En cours…" : "Enregistrer"}
              </button>
            </>
          )}
        </div>
      </section>
      {/* Variables enregistrées ou importées : l'ancienne prévisualisation ne vaut plus, elle est effacée. */}
      <CalculPeriode key={etat?.ok ? etat.jeton : 0} periode={periode} enregistres={bulletins} modifications={enCours || modifiees.length > 0} />
    </div>
  );
}

function Ligne({
  ligne: l,
  saisie,
  modifiee,
  enFaute,
  verrouille,
  inactif,
  changer,
}: {
  ligne: LigneVariables;
  saisie: SaisieVariables;
  modifiee: boolean;
  enFaute: boolean;
  verrouille: boolean;
  inactif: boolean;
  changer: (l: LigneVariables, cle: Exclude<keyof SaisieVariables, "matricule">, valeur: string) => void;
}) {
  const nom = `${l.prenom} ${nomPropre(l.nom)}`;
  const v = l.variables;
  const cellule = `border-b border-bord px-3 py-2 whitespace-nowrap ${enFaute ? "bg-erreur/10" : modifiee ? "bg-accent/10" : ""}`;
  const nombre = (cle: keyof typeof BORNES_VARIABLES, libelle: string, largeur: string) => (
    <input
      type="number"
      min={0}
      max={BORNES_VARIABLES[cle].max}
      step={BORNES_VARIABLES[cle].pas}
      value={saisie[cle]}
      disabled={inactif}
      placeholder="0"
      onChange={(e) => changer(l, cle, e.target.value)}
      aria-label={`${libelle}, ${nom}`}
      className={`${CASE} ${largeur} text-right`}
    />
  );
  const vide = <span className="text-texte-2">—</span>;
  return (
    <tr>
      <th scope="row" className="sticky left-0 z-1 border-b border-bord bg-surface px-3 py-2 text-left font-normal whitespace-nowrap">
        <span className="font-medium">{nom}</span>
        <span className="block text-xs text-texte-2 tabular-nums">
          {l.matricule}
          {v.sourceGta && <span className="ml-2 rounded-full border border-accent/40 px-1.5 text-accent">GTA</span>}
        </span>
      </th>
      <td className={cellule}>{service(l.codeService).libelle}</td>
      <td className={cellule}>
        {l.contrat}
        <span className="block text-xs text-texte-2">{l.cycle}</span>
      </td>
      <td className={cellule}>
        {l.annees} an{l.annees > 1 ? "s" : ""}
        <span className="block text-xs text-texte-2">{l.tauxAnciennete > 0 ? `Prime ${formaterNombre(l.tauxAnciennete)} %` : "Sans prime"}</span>
      </td>
      <td className={`${cellule} text-right tabular-nums`}>{formaterEuros(l.salaire)}</td>
      <td className={cellule}>
        {l.blocageHeuresSup ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs text-texte-2" title="Heures supplémentaires non ouvertes à ce salarié">
            <Lock size={12} aria-hidden="true" />
            {l.blocageHeuresSup}
          </span>
        ) : verrouille ? (
          v.heuresSup > 0 ? `${formaterNombre(v.heuresSup)} h à ${formaterNombre(v.tauxHeuresSup)} %` : vide
        ) : (
          <span className="flex items-center gap-1.5">
            {nombre("heuresSup", "Nombre d'heures sup", "w-20")}
            <span className="text-xs text-texte-2">h à</span>
            {nombre("tauxHeuresSup", "Taux de majoration en %", "w-20")}
            <span className="text-xs text-texte-2">%</span>
          </span>
        )}
      </td>
      <td className={cellule}>
        {verrouille ? (
          v.prime > 0 ? `${formaterEuros(v.prime)} · ${v.libellePrime}` : vide
        ) : (
          <span className="flex items-center gap-1.5">
            {nombre("prime", "Montant de la prime en euros", "w-24")}
            <span className="text-xs text-texte-2">€</span>
            <input
              value={saisie.libellePrime}
              maxLength={MAX_LIBELLE_PRIME}
              disabled={inactif}
              placeholder="Libellé"
              onChange={(e) => changer(l, "libellePrime", e.target.value)}
              aria-label={`Libellé de la prime, ${nom}`}
              className={`${CASE} w-44`}
            />
          </span>
        )}
      </td>
      <td className={cellule}>{verrouille ? (v.absences > 0 ? formaterNombre(v.absences) : vide) : nombre("absences", "Jours d'absence non rémunérée", "w-20")}</td>
    </tr>
  );
}
