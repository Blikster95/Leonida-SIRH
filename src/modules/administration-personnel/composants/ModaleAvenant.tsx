"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Save } from "lucide-react";
import { libelleDe, type Choix } from "../donnees/reglesReferentiels";
import { formaterDateCourte } from "../donnees/formats";
import {
  CATEGORIES,
  MOTIFS_AVENANT,
  STATUTS,
  erreurDateEffet,
  lireSalaire,
  type Avenant,
  type Categorie,
  type CycleContrat,
  type MotifAvenant,
  type Periode,
} from "../donnees/reglesContrat";

const champ =
  "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte disabled:cursor-not-allowed disabled:opacity-50";

/**
 * « Effectuer un avenant » : grande modale centrée qui se dévoile étape par étape
 * (motif → nouvelle valeur → date d'effet → Enregistrer).
 */
export function ModaleAvenant({
  periode,
  numero,
  cycles,
  postes,
  services,
  lieux,
  enCours,
  onFermer,
  onValider,
}: {
  periode: Periode;
  numero: number;
  cycles: CycleContrat[];
  postes: Record<string, string[]>;
  /** Services du Paramétrage : seuls les actifs sont proposés. */
  services: Choix[];
  /** Sites actifs du Paramétrage. */
  lieux: string[];
  enCours: boolean;
  onFermer: () => void;
  onValider: (a: Avenant) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const [motif, setMotif] = useState<MotifAvenant | "">("");
  const [valeur, setValeur] = useState("");
  const [service, setService] = useState("");
  const [effet, setEffet] = useState("");

  const choisirMotif = (m: MotifAvenant | "") => {
    setMotif(m);
    setValeur("");
    setService("");
  };

  // Étape 2 renseignée : une valeur valide et différente de l'actuelle.
  const actuelle: Record<MotifAvenant, string> = {
    CYCLE: periode.cycle_travail,
    REMUNERATION: periode.salaire_brut === null ? "" : String(periode.salaire_brut),
    CATEGORIE: periode.categorie,
    POSTE: periode.intitule_poste,
    SERVICE: periode.code_service,
    LIEU: periode.lieu_travail ?? "",
  };
  let erreurValeur: string | null = null;
  if (motif && valeur.trim()) {
    if (motif === "REMUNERATION") {
      const s = lireSalaire(valeur);
      if (s === null) erreurValeur = "Saisissez un montant valide (ex. 2 850,00).";
      else if (s === periode.salaire_brut) erreurValeur = "Montant identique à la rémunération actuelle.";
    } else if (motif !== "SERVICE" && valeur.trim() === actuelle[motif]) {
      erreurValeur = "Valeur identique à la valeur actuelle.";
    }
  }
  const valeurOk = Boolean(motif && valeur.trim() && !erreurValeur && (motif !== "SERVICE" || service));
  const erreurEffet = effet ? erreurDateEffet(effet, periode) : null;
  const effetOk = Boolean(effet) && !erreurEffet;

  const postesService = (code: string) => (postes[code] ?? []).filter((p) => code !== periode.code_service || p !== periode.intitule_poste);
  const cycleActuel = cycles.find((c) => c.code === periode.cycle_travail)?.libelle ?? periode.cycle_travail;

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
      aria-labelledby="titre-avenant"
      className="m-auto w-[calc(100%-2rem)] max-w-2xl rounded-2xl border border-bord bg-surface p-0 text-sm leading-6 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
    >
      <form
        className="p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (motif && valeurOk && effetOk && !enCours) onValider({ motif, valeur: valeur.trim(), code_service: service, date_effet: effet });
        }}
      >
        <h2 id="titre-avenant" className="font-titre text-lg font-semibold">
          Effectuer un avenant
        </h2>
        <p className="mt-1 text-texte-2">
          Sur la période actuelle (n° {numero}, {periode.type_contrat} depuis le {formaterDateCourte(periode.date_debut)}
          {periode.date_fin ? ` jusqu'au ${formaterDateCourte(periode.date_fin)}` : ""}).
        </p>

        <ol className="mt-5 space-y-5">
          <Etape numero={1} titre="Motif de l'avenant">
            <select aria-label="Motif de l'avenant" className={champ} value={motif} autoFocus onChange={(e) => choisirMotif(e.target.value as MotifAvenant | "")}>
              <option value="">Choisir un motif…</option>
              {Object.entries(MOTIFS_AVENANT).map(([code, libelle], i) => (
                <option key={code} value={code}>
                  {i + 1}. {libelle}
                </option>
              ))}
            </select>
          </Etape>

          {motif && (
            <Etape numero={2} titre="Nouvelle valeur">
              {motif === "CYCLE" && (
                <>
                  <select aria-label="Nouveau cycle de travail" className={champ} value={valeur} onChange={(e) => setValeur(e.target.value)}>
                    <option value="">Choisir le cycle…</option>
                    {cycles.map((c) => (
                      <option key={c.code} value={c.code} disabled={c.code === periode.cycle_travail}>
                        {c.libelle}
                      </option>
                    ))}
                  </select>
                  <Actuel>Cycle actuel : {cycleActuel}</Actuel>
                </>
              )}
              {motif === "REMUNERATION" && (
                <>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Nouvelle rémunération brute mensuelle (€)"
                    placeholder="Nouvelle rémunération brute mensuelle (€), ex. 2 850,00"
                    className={champ}
                    value={valeur}
                    onChange={(e) => setValeur(e.target.value)}
                  />
                  <Actuel>
                    Rémunération actuelle :{" "}
                    {periode.salaire_brut === null ? "non renseignée" : `${periode.salaire_brut.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`}
                  </Actuel>
                </>
              )}
              {motif === "CATEGORIE" && (
                <>
                  <select aria-label="Nouvelle catégorie professionnelle" className={champ} value={valeur} onChange={(e) => setValeur(e.target.value)}>
                    <option value="">Choisir la catégorie…</option>
                    {Object.entries(CATEGORIES).map(([code, libelle]) => (
                      <option key={code} value={code} disabled={code === periode.categorie}>
                        {libelle}
                      </option>
                    ))}
                  </select>
                  <Actuel>
                    Catégorie actuelle : {CATEGORIES[periode.categorie]}
                    {valeur in CATEGORIES && ` · nouveau statut : ${STATUTS[(valeur as Categorie) === "CADRE" ? "CADRE" : "NON_CADRE"]}`}
                  </Actuel>
                </>
              )}
              {motif === "POSTE" && (
                <>
                  <select aria-label="Nouveau poste" className={champ} value={valeur} onChange={(e) => setValeur(e.target.value)}>
                    <option value="">Choisir le poste…</option>
                    {postesService(periode.code_service).map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                  <Actuel>
                    Poste actuel : {periode.intitule_poste} ({libelleDe(services, periode.code_service)})
                  </Actuel>
                </>
              )}
              {motif === "SERVICE" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    aria-label="Nouveau service"
                    className={champ}
                    value={service}
                    onChange={(e) => {
                      setService(e.target.value);
                      setValeur("");
                    }}
                  >
                    <option value="">Choisir le service…</option>
                    {services
                      .filter((s) => s.actif && s.code !== periode.code_service)
                      .map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.libelle} ({s.code})
                        </option>
                      ))}
                  </select>
                  {service && (
                    <select aria-label="Nouveau poste" className={champ} value={valeur} onChange={(e) => setValeur(e.target.value)}>
                      <option value="">{(postes[service] ?? []).length ? "Choisir le poste…" : "Aucun poste pour ce service"}</option>
                      {(postes[service] ?? []).map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  )}
                  <Actuel>
                    Actuellement : {libelleDe(services, periode.code_service)}, {periode.intitule_poste}
                  </Actuel>
                </div>
              )}
              {motif === "LIEU" && (
                <>
                  <select aria-label="Nouveau lieu / site d'affectation" className={champ} value={valeur} onChange={(e) => setValeur(e.target.value)}>
                    <option value="">{lieux.length ? "Choisir le site…" : "Aucun site actif (Paramétrage)"}</option>
                    {lieux
                      .filter((l) => l !== periode.lieu_travail)
                      .map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                  </select>
                  <Actuel>Lieu actuel : {periode.lieu_travail ?? "non renseigné"}</Actuel>
                </>
              )}
              {erreurValeur && <Erreur>{erreurValeur}</Erreur>}
            </Etape>
          )}

          {valeurOk && (
            <Etape numero={3} titre="Date d'effet de l'avenant">
              <input
                type="date"
                aria-label="Date d'effet de l'avenant"
                aria-invalid={Boolean(erreurEffet)}
                className={`${champ} sm:max-w-60`}
                min={periode.date_debut}
                max={periode.date_fin ?? undefined}
                value={effet}
                onChange={(e) => setEffet(e.target.value)}
              />
              {erreurEffet ? (
                <Erreur>{erreurEffet}</Erreur>
              ) : (
                <Actuel>Une date future est possible (avenant signé à l&apos;avance).</Actuel>
              )}
            </Etape>
          )}

          {valeurOk && effetOk && (
            <Etape numero={4} titre="Enregistrer l'avenant">
              <p className="text-texte-2">
                La période n° {numero} se terminera le {formaterDateCourte(veille(effet))}. Une nouvelle période commencera le{" "}
                {formaterDateCourte(effet)}
                {periode.date_fin ? `, jusqu'au ${formaterDateCourte(periode.date_fin)}` : ", sans date de fin"}, avec la modification de l&apos;avenant.
              </p>
            </Etape>
          )}
        </ol>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" className="inline-flex h-10 items-center rounded-xl border border-bord px-5 text-sm hover:bg-surface-2" onClick={onFermer}>
            Annuler
          </button>
          {valeurOk && effetOk && (
            <button
              type="submit"
              disabled={enCours}
              className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save size={16} aria-hidden="true" /> Enregistrer
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}

const veille = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

function Etape({ numero, titre, children }: { numero: number; titre: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[2rem_1fr] gap-3">
      <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-accent/15 font-medium text-accent">
        {numero}
      </span>
      <div className="min-w-0 space-y-2">
        <p className="pt-1 font-medium">
          <span className="sr-only">Étape {numero} : </span>
          {titre}
        </p>
        {children}
      </div>
    </li>
  );
}

function Actuel({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-texte-2 sm:col-span-2">{children}</p>;
}

function Erreur({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-1.5 text-xs text-erreur">
      <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" /> {children}
    </p>
  );
}
