"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertTriangle, Check, Download, Eye, EyeOff, FilePlus2, LoaderCircle, X } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { traiterDemande } from "../donnees/actionsDemandes";
import {
  BADGES_DEMANDE,
  FILTRES_DEMANDES,
  LONGUEUR_REPONSE,
  STATUTS_DEMANDE,
  fichierDemande,
  type FiltreDemandes,
  type LigneDemande,
  type SuiviDemandes,
} from "../donnees/reglesDemandes";
import { FILE_DOCUMENTS, formaterHorodatage, lienDemandeRh, formaterTailleDocument, libelleCategorie } from "../donnees/reglesDocuments";
import type { Choix } from "../donnees/reglesReferentiels";
import { ApercuDocument } from "./ApercuDocument";
import { BadgeService } from "./Badges";
import { ouvrirDocument } from "./fichierDocument";
import { ModaleDemandeDocument } from "./ModaleDemandeDocument";
import type { SalarieRecherche } from "./RechercheSalarie";
import { Pagination } from "./Pagination";
import { MarquerLu } from "./MarquerLu";
import { PastilleOrange, miseEnValeur } from "./PastilleOrange";
import { acquitterNotifications } from "@/core/alertes/actions";

const bouton =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord px-2.5 text-xs hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";
const colonnes =
  "xl:grid xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)_9rem_minmax(0,1fr)] xl:items-start xl:gap-3";

/** Adresse du suivi des demandes pour un filtre, une page et un périmètre (« Tous » : RH_ADMIN). */
const adresse = (filtre: FiltreDemandes, page: number, tous: boolean) => {
  const q = new URLSearchParams({ demandes: filtre });
  if (page > 1) q.set("pd", String(page));
  if (tous) q.set("perimetre", "tous");
  return `${FILE_DOCUMENTS}?${q}`;
};

/**
 * « Demandes de documents » du sous-onglet Suivi document : bouton « Demander un document », filtres (à vérifier,
 * en attente du salarié, terminées), réponse et fichier du salarié avec aperçu intégré, « Valider » / « Refuser ».
 * Pastille orange sur chaque demande déposée, à vérifier.
 */
export function SuiviDemandesDocuments({
  suivi,
  filtre,
  tous,
  admin,
  idConnecte,
  types,
  salaries,
  nonLus,
  ouvrir,
}: {
  /** Liens des notifications non lues de l'utilisateur : pastille de ligne, acquittée à l'ouverture. */
  nonLus: string[];
  /** Élément à déplier d'emblée (ouverture depuis une notification). */
  ouvrir: number | null;
  suivi: SuiviDemandes;
  filtre: FiltreDemandes;
  tous: boolean;
  admin: boolean;
  idConnecte: number;
  types: Choix[];
  salaries: SalarieRecherche[];
}) {
  const router = useRouter();
  const [creation, setCreation] = useState(false);
  const [refus, setRefus] = useState<{ id: number; motif: string } | null>(null);
  const [apercu, setApercu] = useState<number | null>(ouvrir);
  const nonLu = (id: number) => nonLus.includes(lienDemandeRh(id));
  // Consultation (aperçu, téléchargement) : la notification de l'élément est lue (bandeau, menu, sous-onglet).
  const consulter = (id: number) => {
    if (nonLu(id)) acquitterNotifications([lienDemandeRh(id)]).catch(() => undefined);
  };
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [chargement, setChargement] = useState<number | null>(null);
  const [enCours, demarrer] = useTransition();

  const traiter = (d: LigneDemande, decision: "VALIDE" | "REFUSE", motif = "") =>
    demarrer(async () => {
      const r = await traiterDemande(d.id, decision, motif).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Réessayez." }));
      if (!r.ok) return setErreur(r.erreur);
      setErreur(null);
      setRefus(null);
      setApercu(null);
      setInfo(r.message ?? null);
      router.refresh();
    });

  const telecharger = async (d: LigneDemande) => {
    const f = fichierDemande(d);
    if (!f) return;
    setErreur(null);
    setChargement(d.id);
    try {
      await ouvrirDocument(f, true);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(null);
    }
  };

  return (
    <section aria-labelledby="titre-demandes" data-saisie-en-cours={!!refus?.motif.trim() || undefined} className="mb-10">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="titre-demandes" className="font-titre text-lg font-semibold">Demandes de documents</h2>
          <p className="text-sm text-texte-2">Documents réclamés aux salariés par le service RH, et leurs réponses.</p>
        </div>
        <button
          type="button"
          data-tour="communication-demandes-nouvelle"
          onClick={() => setCreation(true)}
          disabled={!suivi.disponible}
          className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:opacity-50"
        >
          <FilePlus2 size={16} aria-hidden="true" /> Demander un document
        </button>
      </div>

      {!suivi.disponible ? (
        <p className="rounded-2xl border border-dashed border-bord p-6 text-sm text-texte-2">
          Les demandes de documents seront disponibles une fois la migration 0037 appliquée.
        </p>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-bord">
          <div role="tablist" aria-label="Statut des demandes" data-tour="communication-demandes-statuts" className="flex flex-wrap">
            {FILTRES_DEMANDES.map((f) => (
              <Link
                key={f.cle}
                href={adresse(f.cle, 1, tous)}
                role="tab"
                aria-selected={filtre === f.cle}
                className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm ${
                  filtre === f.cle ? "border-accent font-medium text-accent" : "border-transparent text-texte-2 hover:text-texte"
                }`}
              >
                {f.libelle}
                {f.cle === "deposees" && suivi.compteurs.deposees > 0 ? (
                  <PastilleOrange nombre={suivi.compteurs.deposees} libelle="demande(s) déposée(s) à vérifier" />
                ) : (
                  <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${filtre === f.cle ? "bg-accent/15" : "bg-surface-2"}`}>{suivi.compteurs[f.cle]}</span>
                )}
              </Link>
            ))}
          </div>
          {admin && (
            <div role="group" aria-label="Périmètre des demandes" data-tour="communication-demandes-perimetre" className="mb-2 inline-flex rounded-xl border border-bord p-0.5 text-sm">
              {[
                { valeur: false, libelle: "Mes salariés" },
                { valeur: true, libelle: "Tous" },
              ].map((o) => (
                <Link
                  key={o.libelle}
                  href={adresse(filtre, 1, o.valeur)}
                  aria-pressed={tous === o.valeur}
                  className={`rounded-lg px-3 py-1.5 ${tous === o.valeur ? "degrade-action font-medium text-white" : "text-texte-2 hover:text-texte"}`}
                >
                  {o.libelle}
                </Link>
              ))}
            </div>
          )}
          </div>

          {erreur && (
            <p role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
              <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur}
            </p>
          )}
          {info && !erreur && <p role="status" className="mb-3 rounded-xl border border-bord bg-surface-2 p-3 text-sm">{info}</p>}

          {suivi.lignes.length === 0 ? (
            <div data-tour="communication-demandes-liste" className="rounded-2xl border border-bord bg-surface px-6 py-10 text-center">
              <p className="font-titre text-base font-medium">
                {filtre === "deposees" ? "Aucune réponse à vérifier" : filtre === "attente" ? "Aucune demande en attente du salarié" : "Aucune demande terminée"}
              </p>
              <p className="mt-1 text-sm text-texte-2">
                {tous ? "Aucune demande dans toute l'entreprise." : "Vos demandes et celles des salariés dont vous êtes RH référent ou RRH référent apparaissent ici."}
              </p>
            </div>
          ) : (
            <div data-tour="communication-demandes-liste" className="overflow-hidden rounded-2xl border border-bord bg-surface">
              <div aria-hidden="true" className={`hidden border-b border-bord px-4 py-3 text-xs font-medium text-texte-2 ${colonnes}`}>
                <span>Salarié</span>
                <span>Document demandé</span>
                <span>Instructions du RH</span>
                <span>Réponse du salarié</span>
                <span>Fichier déposé</span>
                <span>Statut</span>
                <span>Actions</span>
              </div>
              <ul className="divide-y divide-bord">
                {suivi.lignes.map((d) => {
                  const soi = d.salarie_id === idConnecte;
                  const f = fichierDemande(d);
                  const ouvert = apercu === d.id && f !== null;
                  return (
                    <li key={d.id} className={`px-4 py-3 text-sm ${miseEnValeur(nonLu(d.id))}`}>
                      <div className={colonnes}>
                        <span className="block">
                          <span className="flex items-center gap-2 font-medium">
                            {nonLu(d.id) && <PastilleOrange libelle="Nouvelle réponse non consultée" />}
                            {d.prenom} {nomPropre(d.nom)}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-texte-2 tabular-nums">
                            {d.salarie_id} <BadgeService code={d.code_service} />
                          </span>
                        </span>
                        <span className="mt-2 block xl:mt-0">
                          <span className="block">{libelleCategorie({ categorie: d.type_document_code, libelle_autre: d.libelle_autre }, types)}</span>
                          <span className="block text-xs text-texte-2">
                            Demandé le {formaterHorodatage(d.created_at)}
                            {d.demandeur && ` par ${d.demandeur}`}
                          </span>
                        </span>
                        <span className="mt-1 block text-xs whitespace-pre-line xl:mt-0">{d.instructions ?? <span className="text-texte-2">—</span>}</span>
                        <span className="mt-1 block text-xs whitespace-pre-line xl:mt-0">
                          {d.reponse_salarie ?? <span className="text-texte-2">{d.statut === "EN_ATTENTE" ? "En attente de réponse" : "—"}</span>}
                        </span>
                        <span className="mt-1 block min-w-0 text-xs xl:mt-0">
                          {d.fichier_nom ? (
                            <>
                              <span className="block break-all">{d.fichier_nom}</span>
                              {d.fichier_taille && <span className="block text-texte-2">{formaterTailleDocument(d.fichier_taille)}</span>}
                            </>
                          ) : (
                            <span className="text-texte-2">{d.statut === "EN_ATTENTE" ? "—" : "Réponse écrite seule"}</span>
                          )}
                        </span>
                        <span className="mt-1 block text-xs text-texte-2 tabular-nums xl:mt-0">
                          <span className={`mb-1 inline-block rounded-full px-2 py-0.5 font-medium ${BADGES_DEMANDE[d.statut]}`}>{STATUTS_DEMANDE[d.statut]}</span>
                          {d.date_depot && <span className="block">Déposé le {formaterHorodatage(d.date_depot)}</span>}
                          {d.date_traitement && d.statut !== "DEPOSE" && (
                            <span className={`block ${d.statut === "VALIDE" ? "text-emerald-500" : "text-erreur"}`}>
                              {d.statut === "VALIDE" ? "Validé" : "Refusé"} le {formaterHorodatage(d.date_traitement)}
                            </span>
                          )}
                        </span>
                        <span className="mt-2 flex flex-wrap gap-1.5 xl:mt-0">
                          {/* Réponse écrite seule : rien à ouvrir, la lecture se confirme ici. */}
                          {!f && nonLu(d.id) && <MarquerLu lien={lienDemandeRh(d.id)} />}
                          {f && (
                            <>
                              <button
                                type="button"
                                className={`${bouton} ${ouvert ? "border-accent/60 text-accent" : ""}`}
                                aria-expanded={ouvert}
                                onClick={() => {
                                  consulter(d.id);
                                  setApercu(ouvert ? null : d.id);
                                }}
                                aria-label={`${ouvert ? "Fermer l'aperçu de" : "Prévisualiser"} ${f.nom_fichier}`}
                              >
                                {ouvert ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />} Prévisualiser
                              </button>
                              <button type="button" className={bouton} disabled={chargement !== null} onClick={() => {
                                consulter(d.id);
                                telecharger(d);
                              }} aria-label={`Télécharger ${f.nom_fichier}`}>
                                {chargement === d.id ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> : <Download size={14} aria-hidden="true" />}
                                Télécharger
                              </button>
                            </>
                          )}
                          {d.statut === "DEPOSE" && (
                            <>
                              <button
                                type="button"
                                className={`${bouton} border-emerald-500/60 text-emerald-500 hover:bg-emerald-500/10`}
                                disabled={enCours || soi}
                                title={soi ? "Une demande vous concernant doit être traitée par un autre gestionnaire" : undefined}
                                onClick={() => traiter(d, "VALIDE")}
                              >
                                <Check size={14} aria-hidden="true" /> Valider
                              </button>
                              <button
                                type="button"
                                className={`${bouton} border-erreur/60 text-erreur hover:bg-erreur/10`}
                                disabled={enCours || soi}
                                aria-expanded={refus?.id === d.id}
                                onClick={() => setRefus(refus?.id === d.id ? null : { id: d.id, motif: "" })}
                              >
                                <X size={14} aria-hidden="true" /> Refuser
                              </button>
                            </>
                          )}
                        </span>
                      </div>
                      {d.statut === "REFUSE" && d.motif_refus && (
                        <p className="mt-2 rounded-lg border border-erreur/40 bg-erreur/5 p-2 text-xs">
                          <span className="font-medium text-erreur">Motif du refus : </span>
                          <span className="whitespace-pre-line">{d.motif_refus}</span>
                        </p>
                      )}
                      {refus?.id === d.id && (
                        <div className="mt-3 space-y-2 rounded-xl border border-erreur/40 p-3">
                          <label className="block text-xs">
                            <span className="mb-1 block text-texte-2">Motif du refus * (visible par le salarié, qui pourra répondre à nouveau)</span>
                            <textarea
                              autoFocus
                              rows={3}
                              maxLength={LONGUEUR_REPONSE}
                              value={refus.motif}
                              onChange={(e) => setRefus({ id: d.id, motif: e.target.value })}
                              placeholder="Ex. : document illisible, mauvaise période…"
                              className="w-full rounded-xl border border-bord-champ bg-fond p-2 text-sm"
                            />
                          </label>
                          <div className="flex justify-end gap-2">
                            <button type="button" className={bouton} onClick={() => setRefus(null)}>Annuler</button>
                            <button
                              type="button"
                              className={`${bouton} border-erreur bg-erreur text-white hover:bg-erreur/90`}
                              disabled={enCours || !refus.motif.trim()}
                              onClick={() => traiter(d, "REFUSE", refus.motif)}
                            >
                              Confirmer le refus
                            </button>
                          </div>
                        </div>
                      )}
                      {ouvert && f && <ApercuDocument key={f.id} document={f} fermer={() => setApercu(null)} />}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {suivi.total > 0 && <Pagination page={suivi.page} total={suivi.total} unite="demande" onChange={(p) => router.push(adresse(filtre, p, tous))} />}
        </>
      )}

      {creation && (
        <ModaleDemandeDocument
          salaries={salaries}
          types={types}
          idConnecte={idConnecte}
          fermer={() => setCreation(false)}
          envoye={(message) => {
            setCreation(false);
            setErreur(null);
            setInfo(message);
            router.push(adresse("attente", 1, tous));
            router.refresh();
          }}
        />
      )}
    </section>
  );
}
