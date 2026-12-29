"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertTriangle, Check, Download, Eye, EyeOff, LoaderCircle, X } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { traiterDocument } from "../donnees/actionsDocuments";
import {
  FILE_DOCUMENTS,
  LONGUEUR_MESSAGE,
  STATUTS_DOCUMENT,
  formaterHorodatage,
  libelleCategorie,
  type LigneFileDocuments,
  type OngletFile,
  lienDocumentRh,
} from "../donnees/reglesDocuments";
import type { Choix } from "../donnees/reglesReferentiels";
import { ApercuDocument } from "./ApercuDocument";
import { BadgeService } from "./Badges";
import { Pagination } from "./Pagination";
import { PastilleOrange, miseEnValeur } from "./PastilleOrange";
import { acquitterNotifications } from "@/core/alertes/actions";
import { ouvrirDocument } from "./fichierDocument";

type File = { lignes: LigneFileDocuments[]; total: number; page: number; compteurs: Record<OngletFile, number> };

const bouton =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord px-2.5 text-xs hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";
const colonnes =
  "xl:grid xl:grid-cols-[4.5rem_minmax(0,1.1fr)_10rem_minmax(0,1.2fr)_9.5rem_minmax(0,1fr)_14rem] xl:items-start xl:gap-3";

/** Adresse de la file pour un onglet, une page et un périmètre donnés. */
const adresse = (onglet: OngletFile, page: number, tous: boolean) => {
  const q = new URLSearchParams();
  if (onglet === "TERMINE") q.set("onglet", "termine");
  if (page > 1) q.set("page", String(page));
  if (tous) q.set("perimetre", "tous");
  const s = q.toString();
  return s ? `${FILE_DOCUMENTS}?${s}` : FILE_DOCUMENTS;
};

/**
 * File de validation paginée (10 lignes, comme l'Annuaire) : « En attente » (à traiter) et « Terminé » (validés et
 * refusés). « Consulter » déplie l'aperçu intégré sous la ligne.
 */
export function FileDocumentsSalaries({
  file,
  onglet,
  tous,
  admin,
  idConnecte,
  types,
  nonLus,
  ouvrir,
}: {
  /** Liens des notifications non lues de l'utilisateur : pastille de ligne, acquittée à l'ouverture. */
  nonLus: string[];
  /** Élément à déplier d'emblée (ouverture depuis une notification). */
  ouvrir: number | null;
  file: File;
  onglet: OngletFile;
  tous: boolean;
  admin: boolean;
  idConnecte: number;
  /** Types de documents du Paramétrage (libellés). */
  types: Choix[];
}) {
  const router = useRouter();
  const [refus, setRefus] = useState<{ id: number; motif: string } | null>(null);
  const [apercu, setApercu] = useState<number | null>(ouvrir);
  const nonLu = (id: number) => nonLus.includes(lienDocumentRh(id));
  // Consultation (aperçu, téléchargement) : la notification de l'élément est lue (bandeau, menu, sous-onglet).
  const consulter = (id: number) => {
    if (nonLu(id)) acquitterNotifications([lienDocumentRh(id)]).catch(() => undefined);
  };
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [chargement, setChargement] = useState<number | null>(null);
  const [enCours, demarrer] = useTransition();

  const traiter = (d: LigneFileDocuments, decision: "VALIDE" | "REFUSE", motif = "") =>
    demarrer(async () => {
      const r = await traiterDocument(d.id, decision, motif).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Réessayez." }));
      if (!r.ok) return setErreur(r.erreur);
      setErreur(null);
      setRefus(null);
      setApercu(null);
      setInfo(`${libelleCategorie(d, types)} de ${d.prenom} ${nomPropre(d.nom)} : ${decision === "VALIDE" ? "validé" : "refusé"}, le salarié est notifié.`);
      router.refresh();
    });

  const telecharger = async (d: LigneFileDocuments) => {
    setErreur(null);
    setChargement(d.id);
    try {
      await ouvrirDocument(d, true);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(null);
    }
  };

  const ongletLien = (o: OngletFile, libelle: string) => (
    <Link
      href={adresse(o, 1, tous)}
      role="tab"
      aria-selected={onglet === o}
      className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm ${
        onglet === o ? "border-accent font-medium text-accent" : "border-transparent text-texte-2 hover:text-texte"
      }`}
    >
      {libelle}
      <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${onglet === o ? "bg-accent/15" : "bg-surface-2"}`}>{file.compteurs[o]}</span>
    </Link>
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-bord">
        <div role="tablist" aria-label="Statut des documents" data-tour="communication-justificatifs-statuts" className="flex">
          {ongletLien("EN_ATTENTE", "En attente")}
          {ongletLien("TERMINE", "Terminé")}
        </div>
        {admin && (
          <div role="group" aria-label="Périmètre" data-tour="communication-justificatifs-perimetre" className="mb-2 inline-flex rounded-xl border border-bord p-0.5 text-sm">
            {[
              { valeur: false, libelle: "Mes salariés" },
              { valeur: true, libelle: "Tous" },
            ].map((o) => (
              <Link
                key={o.libelle}
                href={adresse(onglet, 1, o.valeur)}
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
      {info && !erreur && (
        <p role="status" className="mb-3 rounded-xl border border-bord bg-surface-2 p-3 text-sm">{info}</p>
      )}

      {file.lignes.length === 0 ? (
        <div data-tour="communication-justificatifs-liste" className="rounded-2xl border border-bord bg-surface px-6 py-16 text-center">
          <p className="font-titre text-base font-medium">{onglet === "EN_ATTENTE" ? "Aucun document en attente" : "Aucun document traité"}</p>
          <p className="mt-1 text-sm text-texte-2">
            {tous ? "Aucun document dans toute l'entreprise." : "Seuls les salariés dont vous êtes RH référent ou RRH référent apparaissent ici."}
          </p>
        </div>
      ) : (
        <div data-tour="communication-justificatifs-liste" className="overflow-hidden rounded-2xl border border-bord bg-surface">
          <div aria-hidden="true" className={`hidden border-b border-bord px-4 py-3 text-xs font-medium text-texte-2 ${colonnes}`}>
            <span>Matricule</span>
            <span>Salarié</span>
            <span>Service</span>
            <span>Document</span>
            <span>{onglet === "EN_ATTENTE" ? "Date de dépôt" : "Statut et dates"}</span>
            <span>Message du salarié</span>
            <span>Actions</span>
          </div>
          <ul className="divide-y divide-bord">
            {file.lignes.map((d) => {
              const soi = d.matricule === idConnecte;
              const ouvert = apercu === d.id;
              return (
                <li key={d.id} className={`px-4 py-3 text-sm ${miseEnValeur(nonLu(d.id))}`}>
                  <div className={colonnes}>
                    <span className="block text-xs text-texte-2 tabular-nums xl:text-sm xl:text-texte">
                      <span className="xl:hidden">Matricule </span>{d.matricule}
                    </span>
                    <span className="flex items-center gap-2 font-medium">
                      {nonLu(d.id) && <PastilleOrange libelle="Nouveau document non consulté" />}
                      {d.prenom} {nomPropre(d.nom)}
                    </span>
                    <span className="mt-1 inline-block xl:mt-0"><BadgeService code={d.code_service} /></span>
                    <span className="mt-2 block min-w-0 xl:mt-0">
                      <span className="block">{libelleCategorie(d, types)}</span>
                      <span className="block text-xs break-all text-texte-2">{d.nom_fichier}</span>
                      {d.date_expiration && <span className="block text-xs text-texte-2">Expire le {d.date_expiration.split("-").reverse().join("/")}</span>}
                    </span>
                    <span className="mt-1 block text-xs text-texte-2 tabular-nums xl:mt-0">
                      {d.statut !== "EN_ATTENTE" && (
                        <span
                          className={`mb-1 inline-block rounded-full px-2 py-0.5 font-medium ${
                            d.statut === "VALIDE" ? "bg-succes/15 text-succes" : "bg-erreur/15 text-erreur"
                          }`}
                        >
                          {STATUTS_DOCUMENT[d.statut]}
                        </span>
                      )}
                      <span className="block">Déposé le {formaterHorodatage(d.date_depot)}</span>
                      {d.statut === "VALIDE" && d.date_validation && (
                        <span className="block text-succes">Validé le {formaterHorodatage(d.date_validation)}</span>
                      )}
                      {d.statut === "REFUSE" && d.date_refus && <span className="block text-erreur">Refusé le {formaterHorodatage(d.date_refus)}</span>}
                    </span>
                    <span className="mt-1 block text-xs whitespace-pre-line xl:mt-0">
                      {d.message_salarie ?? <span className="text-texte-2">—</span>}
                    </span>
                    <span className="mt-2 flex flex-wrap gap-1.5 xl:mt-0">
                      <button
                        type="button"
                        className={`${bouton} ${ouvert ? "border-accent/60 text-accent" : ""}`}
                        aria-expanded={ouvert}
                        onClick={() => {
                          consulter(d.id);
                          setApercu(ouvert ? null : d.id);
                        }}
                        aria-label={`${ouvert ? "Fermer l'aperçu de" : "Consulter"} ${d.nom_fichier}`}
                      >
                        {ouvert ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />} Consulter
                      </button>
                      <button type="button" className={bouton} disabled={chargement !== null} onClick={() => {
                        consulter(d.id);
                        telecharger(d);
                      }} aria-label={`Télécharger ${d.nom_fichier}`}>
                        {chargement === d.id ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> : <Download size={14} aria-hidden="true" />}
                        Télécharger
                      </button>
                      {d.statut === "EN_ATTENTE" && (
                        <>
                          <button
                            type="button"
                            className={`${bouton} border-succes/60 text-succes hover:bg-succes/10`}
                            disabled={enCours || soi}
                            title={soi ? "Un document vous concernant doit être traité par un autre gestionnaire" : undefined}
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
                    <div data-saisie-en-cours={!!refus.motif.trim() || undefined} className="mt-3 space-y-2 rounded-xl border border-erreur/40 p-3">
                      <label className="block text-xs">
                        <span className="mb-1 block text-texte-2">Motif du refus *</span>
                        <textarea
                          autoFocus
                          rows={3}
                          maxLength={LONGUEUR_MESSAGE}
                          value={refus.motif}
                          onChange={(e) => setRefus({ id: d.id, motif: e.target.value })}
                          placeholder="Ex. : document illisible, pièce expirée…"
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
                  {ouvert && <ApercuDocument key={d.id} document={d} fermer={() => setApercu(null)} />}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {file.total > 0 && (
        <Pagination page={file.page} total={file.total} unite="document" onChange={(p) => router.push(adresse(onglet, p, tous))} />
      )}
    </>
  );
}
