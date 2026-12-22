"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { Pencil, Plus, Power, PowerOff, X } from "lucide-react";
import { basculerElementAdp, enregistrerElementAdp } from "../donnees/actionsAdp";
import type { EtatAction } from "../donnees/types";
import {
  CODE_SERVICE_PROTEGE,
  LONGUEURS,
  TYPES_MOTIF,
  cleComparaison,
  libelleEnDoublon,
  type Element,
  type Referentiel as CleReferentiel,
} from "../donnees/typesAdp";
import { CarteVerre } from "./CarteVerre";
import { Pagination } from "./Pagination";
import { surSoumission } from "./soumission";
import { BOUTON_ICONE, BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CHAMP, Retour } from "./commun";

/** Champs propres au référentiel, en plus du libellé. */
export type OptionsReferentiel = {
  /** Code saisi à la création et modifiable ensuite (services). */
  code?: boolean;
  /** Service de rattachement (postes) : services du référentiel, actifs ou non. */
  services?: Element[];
  /** Ville / adresse courte (sites). */
  adresse?: boolean;
  /** Case « Obligatoire » (types de documents). */
  obligatoire?: boolean;
  /** Indicateurs « avec option » / « avec famille », fixés à la création (régimes de mutuelle). */
  indicateursMutuelle?: boolean;
  /** Type du motif, fixé à la création (motifs de protection sociale). */
  typeMotif?: boolean;
};

type Props = {
  ref_: CleReferentiel;
  titre: string;
  /** Libellé d'un élément au singulier (« un service », « un poste »…), pour les boutons. */
  unElement: string;
  aide?: string;
  elements: Element[];
  options?: OptionsReferentiel;
};

const BADGE = "rounded-full border border-bord bg-surface-2 px-2 py-0.5";
/** Éléments par page : la liste tient à l'écran sans défilement. */
const PAR_PAGE = 8;

/**
 * Liste paginée d'un référentiel (actifs d'abord), modification en ligne dans la liste (la page courante est
 * gardée) et formulaire d'ajout à côté. Libellés (et codes de service) en doublon signalés dès la saisie.
 */
export function Referentiel({ ref_, titre, unElement, aide, elements, options = {} }: Props) {
  const id = useId();
  const [page, setPage] = useState(1);
  const [edition, setEdition] = useState<string | null>(null);
  const [retour, setRetour] = useState<EtatAction>(null);
  const [enBascule, demarrer] = useTransition();
  const pages = Math.max(1, Math.ceil(elements.length / PAR_PAGE));
  // Page gardée après un enregistrement ; ramenée sur la dernière si la liste a raccourci.
  const p = Math.min(page, pages);
  const visibles = elements.slice((p - 1) * PAR_PAGE, p * PAR_PAGE);
  const actifs = elements.filter((e) => e.actif).length;

  const basculer = (e: Element) =>
    demarrer(async () => {
      setRetour(await basculerElementAdp(ref_, e.cle, !e.actif));
      if (edition === e.cle) setEdition(null);
    });
  const libelleService = (code?: string) => options.services?.find((s) => s.cle === code)?.libelle ?? code;

  return (
    <section aria-labelledby={`${id}-titre`} className="grid gap-4 lg:grid-cols-[1fr_22rem]">
      <div className="min-w-0">
        <h3 id={`${id}-titre`} className="font-titre text-base font-semibold">
          {titre}{" "}
          <span className="text-sm font-normal text-texte-2">
            ({actifs} actif{actifs > 1 ? "s" : ""} sur {elements.length})
          </span>
        </h3>
        {aide && <p className="mt-0.5 text-xs text-texte-2">{aide}</p>}
        <div className="mt-2 min-h-6">
          <Retour etat={retour} />
        </div>
        <CarteVerre data-tour="param-adp-liste" className="scroll-mt-20 mt-1 overflow-hidden">
          <ul className="divide-y divide-bord">
            {visibles.map((e) =>
              edition === e.cle ? (
                <li key={e.cle} className="bg-surface-2 px-4 py-4">
                  <Formulaire
                    ref_={ref_}
                    unElement={unElement}
                    element={e}
                    elements={elements}
                    options={options}
                    annuler={() => setEdition(null)}
                    termine={(r) => {
                      setRetour(r);
                      setEdition(null);
                    }}
                  />
                </li>
              ) : (
                <li key={e.cle} className={`flex items-center gap-3 px-4 py-3 ${e.actif ? "" : "opacity-60"}`}>
                  <div className="min-w-0 grow">
                    <p className="text-sm font-medium break-words">{e.libelle}</p>
                    <p className="mt-1 flex flex-wrap gap-1.5 text-xs text-texte-2">
                      {e.code && <span className={`${BADGE} font-mono`}>{e.code}</span>}
                      {e.codeService && <span className={BADGE}>{libelleService(e.codeService)}</span>}
                      {e.adresse && <span>{e.adresse}</span>}
                      {e.type && <span className={BADGE}>{TYPES_MOTIF[e.type]}</span>}
                      {e.obligatoire && <span className="rounded-full bg-accent/15 px-2 py-0.5 font-medium text-accent">Obligatoire</span>}
                      {e.avecOption && <span className={BADGE}>Avec option</span>}
                      {e.avecFamille && <span className={BADGE}>Avec famille</span>}
                      {!e.actif && <span className="rounded-full border border-bord px-2 py-0.5">Inactif</span>}
                      <span>
                        {e.utilisations} fiche{e.utilisations > 1 ? "s" : ""}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRetour(null);
                      setEdition(e.cle);
                    }}
                    aria-label={`Modifier ${e.libelle}`}
                    title="Modifier"
                    className={BOUTON_ICONE}
                  >
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => basculer(e)}
                    disabled={enBascule}
                    aria-label={`${e.actif ? "Désactiver" : "Réactiver"} ${e.libelle}`}
                    title={e.actif ? "Désactiver (les fiches existantes le conservent)" : "Réactiver"}
                    className={`${BOUTON_ICONE} ${e.actif ? "hover:text-erreur" : "text-[#2ee6a6]"}`}
                  >
                    {e.actif ? <PowerOff size={16} aria-hidden="true" /> : <Power size={16} aria-hidden="true" />}
                  </button>
                </li>
              ),
            )}
            {elements.length === 0 && <li className="px-4 py-6 text-sm text-texte-2">Aucun élément paramétré.</li>}
          </ul>
        </CarteVerre>
        <Pagination
          page={p}
          pages={pages}
          total={elements.length}
          unite={["élément", "éléments"]}
          aller={(n) => {
            setPage(n);
            setEdition(null);
          }}
        />
      </div>

      <CarteVerre data-tour="param-adp-ajout" className="scroll-mt-20 h-fit p-5 lg:mt-14">
        <Formulaire ref_={ref_} unElement={unElement} element={null} elements={elements} options={options} />
      </CarteVerre>
    </section>
  );
}

function Formulaire({
  ref_,
  unElement,
  element,
  elements,
  options,
  annuler,
  termine,
}: {
  ref_: CleReferentiel;
  unElement: string;
  /** null : ajout ; sinon modification en ligne de cet élément. */
  element: Element | null;
  /** Tout le référentiel, pour signaler les doublons dès la saisie. */
  elements: Element[];
  options: OptionsReferentiel;
  annuler?: () => void;
  /** Modification enregistrée : message remonté à la liste, qui referme le formulaire. */
  termine?: (r: EtatAction) => void;
}) {
  const id = useId();
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(async (precedent, f) => {
    const r = await enregistrerElementAdp(precedent, f);
    if (r?.ok && element) termine?.(r);
    return r;
  }, null);
  const servicesActifs = options.services?.filter((s) => s.actif || s.cle === element?.codeService) ?? [];
  const vierge = {
    code: "",
    libelle: "",
    codeService: servicesActifs[0]?.cle ?? "",
    adresse: "",
    obligatoire: false,
    avecOption: false,
    avecFamille: false,
    type: "DISPENSE",
  };
  const [v, setV] = useState(
    element
      ? {
          ...vierge,
          code: element.code ?? "",
          libelle: element.libelle,
          codeService: element.codeService ?? vierge.codeService,
          adresse: element.adresse ?? "",
          obligatoire: Boolean(element.obligatoire),
          avecOption: Boolean(element.avecOption),
          avecFamille: Boolean(element.avecFamille),
          type: element.type ?? "DISPENSE",
        }
      : vierge,
  );
  const maj = <K extends keyof typeof v>(k: K, valeur: (typeof v)[K]) => setV((p) => ({ ...p, [k]: valeur }));

  // Après un ajout réussi : formulaire vidé (une fois par réponse du serveur), le service et le type choisis sont gardés.
  const [jetonTraite, setJetonTraite] = useState<number | null>(null);
  if (etat?.ok && etat.jeton !== jetonTraite) {
    setJetonTraite(etat.jeton);
    if (!element) setV({ ...vierge, codeService: v.codeService, type: v.type });
  }

  const creation = element === null;
  const case_ = "size-4 accent-[#6647c1]";
  const codeProtege = !creation && element.cle === CODE_SERVICE_PROTEGE;

  // Contrôles immédiats ; le serveur refait les mêmes (et renvoie le champ en faute).
  const doublon = v.libelle.trim().length >= 2 ? libelleEnDoublon(elements, v.libelle, element?.cle) : undefined;
  const erreurLibelle = doublon
    ? `Ce libellé est déjà utilisé : « ${doublon.libelle} » existe déjà.`
    : etat?.ok === false && etat.champ === "libelle"
      ? etat.erreur
      : null;
  const codeDoublon =
    options.code && v.code.length >= 2
      ? elements.find((e) => e.cle !== element?.cle && cleComparaison(e.code ?? "") === cleComparaison(v.code))
      : undefined;
  const erreurCode = codeDoublon
    ? `Ce code est déjà utilisé par un autre service (« ${codeDoublon.libelle} »).`
    : etat?.ok === false && etat.champ === "code"
      ? etat.erreur
      : null;
  const erreurGenerale = etat?.ok === false && etat.champ !== "libelle" && etat.champ !== "code" ? etat : null;

  return (
    <form onSubmit={surSoumission(envoyer)} className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="flex items-center gap-2 font-titre text-base font-semibold">
          {creation ? <Plus size={18} aria-hidden="true" /> : <Pencil size={16} aria-hidden="true" />}
          {creation ? `Ajouter ${unElement}` : `Modifier « ${element.libelle} »`}
        </h3>
        {!creation && (
          <button type="button" onClick={annuler} aria-label="Annuler la modification" title="Annuler" className={BOUTON_ICONE}>
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      <input type="hidden" name="ref" value={ref_} />
      <input type="hidden" name="cle" value={element?.cle ?? ""} />

      <div className={creation ? "space-y-4" : "grid gap-4 sm:grid-cols-2"}>
        {options.code && (
          <div>
            <label htmlFor={`${id}-code`} className="mb-1.5 block text-sm font-medium">Code</label>
            <input
              id={`${id}-code`}
              name="code"
              required
              maxLength={20}
              disabled={codeProtege}
              placeholder="Ex. QUALITE"
              value={v.code}
              onChange={(e) => maj("code", e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""))}
              aria-invalid={erreurCode ? true : undefined}
              aria-describedby={`${id}-code-aide`}
              className={`${CHAMP} font-mono disabled:opacity-60 aria-[invalid=true]:border-erreur`}
            />
            {erreurCode ? (
              <p id={`${id}-code-aide`} role="alert" className="mt-1 text-xs text-erreur">{erreurCode}</p>
            ) : (
              <p id={`${id}-code-aide`} className="mt-1 text-xs text-texte-2">
                {codeProtege
                  ? "Non modifiable : il porte les droits d'accès du service RH."
                  : creation
                    ? "Majuscules, chiffres et « _ »."
                    : "Un nouveau code est reporté sur les salariés, contrats, postes et demandes de recrutement."}
              </p>
            )}
          </div>
        )}

        {options.typeMotif && (
          <div>
            <label htmlFor={`${id}-type`} className="mb-1.5 block text-sm font-medium">Type de motif</label>
            <select
              id={`${id}-type`}
              name="type"
              value={v.type}
              disabled={!creation}
              onChange={(e) => maj("type", e.target.value)}
              className={`${CHAMP} disabled:opacity-60`}
            >
              {Object.entries(TYPES_MOTIF).map(([code, libelle]) => (
                <option key={code} value={code}>{libelle}</option>
              ))}
            </select>
            {!creation && <p className="mt-1 text-xs text-texte-2">Le type est fixé à la création.</p>}
          </div>
        )}

        <div>
          <label htmlFor={`${id}-libelle`} className="mb-1.5 block text-sm font-medium">Libellé</label>
          <input
            id={`${id}-libelle`}
            name="libelle"
            required
            minLength={2}
            maxLength={LONGUEURS[ref_]}
            value={v.libelle}
            onChange={(e) => maj("libelle", e.target.value)}
            aria-invalid={erreurLibelle ? true : undefined}
            aria-describedby={erreurLibelle ? `${id}-libelle-erreur` : undefined}
            className={`${CHAMP} aria-[invalid=true]:border-erreur`}
          />
          {erreurLibelle && (
            <p id={`${id}-libelle-erreur`} role="alert" className="mt-1 text-xs text-erreur">{erreurLibelle}</p>
          )}
        </div>

        {options.services && (
          <div>
            <label htmlFor={`${id}-service`} className="mb-1.5 block text-sm font-medium">Service de rattachement</label>
            <select id={`${id}-service`} name="codeService" required value={v.codeService} onChange={(e) => maj("codeService", e.target.value)} className={CHAMP}>
              {servicesActifs.map((s) => (
                <option key={s.cle} value={s.cle}>
                  {s.libelle} ({s.cle}){s.actif ? "" : " — inactif"}
                </option>
              ))}
            </select>
          </div>
        )}

        {options.adresse && (
          <div>
            <label htmlFor={`${id}-adresse`} className="mb-1.5 block text-sm font-medium">
              Ville / adresse courte <span className="font-normal text-texte-2">(facultatif)</span>
            </label>
            <input id={`${id}-adresse`} name="adresse" maxLength={160} value={v.adresse} onChange={(e) => maj("adresse", e.target.value)} className={CHAMP} />
          </div>
        )}
      </div>

      {options.obligatoire && (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" name="obligatoire" role="switch" checked={v.obligatoire} onChange={(e) => maj("obligatoire", e.target.checked)} className={case_} />
          Pièce obligatoire
        </label>
      )}

      {options.indicateursMutuelle && (
        <fieldset className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" name="avecOption" checked={v.avecOption} disabled={!creation} onChange={(e) => maj("avecOption", e.target.checked)} className={case_} />
            Avec option (choix d&apos;une option exigé)
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" name="avecFamille" checked={v.avecFamille} disabled={!creation} onChange={(e) => maj("avecFamille", e.target.checked)} className={case_} />
            Avec famille (ayants droit)
          </label>
          {!creation && <p className="text-xs text-texte-2">Ces indicateurs sont fixés à la création, pour la cohérence des fiches existantes.</p>}
        </fieldset>
      )}

      <Retour etat={erreurGenerale ?? (etat?.ok && creation ? etat : null)} />

      <div className="flex flex-wrap justify-end gap-2">
        {!creation && (
          <button type="button" onClick={annuler} className={BOUTON_SECONDAIRE}>Annuler</button>
        )}
        <button
          type="submit"
          disabled={
            enCours ||
            v.libelle.trim().length < 2 ||
            Boolean(doublon) ||
            Boolean(codeDoublon) ||
            (options.code === true && v.code.length < 2) ||
            (options.services !== undefined && !v.codeService)
          }
          className={BOUTON_PRINCIPAL}
        >
          {enCours ? "Enregistrement…" : creation ? "Ajouter" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
