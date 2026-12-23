"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, Check, Download, Eye, EyeOff, FilePlus2, LoaderCircle, Trash2, X } from "lucide-react";
import { acquitterNotifications } from "@/core/alertes/actions";
import { ApercuDocument } from "./ApercuDocument";
import { MarquerLu } from "./MarquerLu";
import { PastilleOrange, miseEnValeur } from "./PastilleOrange";
import {
  abandonnerDocument,
  ajouterMorceauDocument,
  commencerDocument,
  finaliserDocument,
  supprimerDocument,
  traiterDocument,
} from "../donnees/actionsDocuments";
import { ouvrirDocument } from "./fichierDocument";
import {
  ACCEPT_DOCUMENT,
  LONGUEUR_LIBELLE,
  LONGUEUR_MESSAGE,
  STATUTS_DOCUMENT,
  TAILLE_MORCEAU_DOCUMENT,
  erreurFichier,
  formaterHorodatage,
  formaterTailleDocument,
  libelleCategorie,
  lienDocumentSalarie,
  type CategorieDocument,
  type DocumentAdministratif,
  type ResultatDocuments,
  type StatutDocument,
} from "../donnees/reglesDocuments";
import { proposes, type TypeDocument } from "../donnees/reglesReferentiels";

const champ = "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte";
const bouton =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord px-2.5 text-xs hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";
const principal = "degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:opacity-50";
const secondaire = "inline-flex h-10 items-center rounded-xl border border-bord px-5 text-sm hover:bg-surface-2";

const BADGES: Record<StatutDocument, string> = {
  EN_ATTENTE: "bg-alerte/15 text-alerte",
  VALIDE: "bg-emerald-500/15 text-emerald-500",
  REFUSE: "bg-erreur/15 text-erreur",
};

/**
 * Documents administratifs d'un salarié. `espace` SALARIE (« Mon dossier ») : dépôt de ses pièces, suppression tant
 * qu'elles ne sont pas validées ; RH (« Dossier personnel ») : consultation, Valider / Refuser (motif obligatoire)
 * et dépôt direct d'un document, validé à la date du jour.
 */
export function DocumentsAdministratifs({
  matricule,
  idConnecte,
  espace,
  documentsInitiaux,
  types,
  nonLus = [],
}: {
  /** Espace SALARIE : liens des notifications non lues (refus), mise en valeur orange de la ligne. */
  nonLus?: string[];
  matricule: number;
  idConnecte: number;
  espace: "SALARIE" | "RH";
  documentsInitiaux: DocumentAdministratif[];
  /** Types de pièces du Paramétrage (les actifs sont attendus et proposés au dépôt). */
  types: TypeDocument[];
}) {
  const [documents, setDocuments] = useState(documentsInitiaux);
  const [depot, setDepot] = useState(false);
  const [refus, setRefus] = useState<{ id: number; motif: string } | null>(null);
  const [suppression, setSuppression] = useState<DocumentAdministratif | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [chargement, setChargement] = useState<number | null>(null);
  const [apercu, setApercu] = useState<number | null>(null);
  const [enCours, demarrer] = useTransition();
  const rh = espace === "RH";
  const nonLu = (id: number) => !rh && nonLus.includes(lienDocumentSalarie(id));
  // Consultation (aperçu, téléchargement) : la notification du document est lue.
  const consulter = (id: number) => {
    if (nonLu(id)) acquitterNotifications([lienDocumentSalarie(id)]).catch(() => undefined);
  };

  const appliquer = (r: ResultatDocuments) => {
    if (!r.ok) {
      setErreur(r.erreur);
      return false;
    }
    setDocuments(r.documents);
    setErreur(null);
    setInfo(r.message ?? null);
    return true;
  };
  const executer = (action: () => Promise<ResultatDocuments>, suite?: () => void) =>
    demarrer(async () => {
      const r = await action().catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Réessayez." }));
      if (appliquer(r)) suite?.();
    });

  const ouvrir = async (d: DocumentAdministratif, telecharger: boolean) => {
    setErreur(null);
    setChargement(d.id);
    try {
      await ouvrirDocument(d, telecharger);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(null);
    }
  };

  return (
    // `id` : ancre visée par les notifications de validation / refus (« Mon dossier#documents-administratifs »).
    <section id="documents-administratifs" data-saisie-en-cours={!!refus?.motif.trim() || undefined} aria-labelledby={`titre-documents-${espace}`} className="scroll-mt-6 rounded-2xl border border-bord bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id={`titre-documents-${espace}`} className="font-titre text-base font-medium text-accent">
            {rh ? "Documents administratifs du salarié" : "Mes documents déposés"}
          </h2>
          <p className="text-xs text-texte-2">
            PDF, JPG ou PNG, 10 Mo au maximum par pièce jointe.
            {rh ? " Un document déposé ici est validé à la date du jour." : " Chaque document est vérifié par le service RH."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setInfo(null);
            setDepot(true);
          }}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-accent/60 px-3 text-sm font-medium text-accent hover:bg-accent/10"
        >
          <FilePlus2 size={16} aria-hidden="true" /> Déposer un document
        </button>
      </div>

      {erreur && (
        <p role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur}
        </p>
      )}
      {info && !erreur && (
        <p role="status" className="mb-3 rounded-xl border border-bord bg-surface-2 p-3 text-sm">
          {info}
        </p>
      )}

      {/* Côté salarié, ce suivi est dans la vue « Synthèse ». */}
      {rh && <PiecesAttendues types={types} documents={documents} />}

      {documents.length === 0 ? (
        <p className="rounded-xl border border-dashed border-bord p-6 text-center text-sm text-texte-2">Aucun document déposé.</p>
      ) : (
        <ul className="divide-y divide-bord rounded-xl border border-bord">
          {documents.map((d) => {
            const verrouille = rh && d.statut === "EN_ATTENTE" && matricule === idConnecte;
            return (
              <li key={d.id} className={`space-y-2 p-4 text-sm ${miseEnValeur(nonLu(d.id))}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-medium">
                      {nonLu(d.id) && <PastilleOrange libelle="Refus non lu" />}
                      {libelleCategorie(d, types)}
                    </p>
                    <p className="text-xs break-all text-texte-2">
                      {d.nom_fichier} · {formaterTailleDocument(d.taille_octets)}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${BADGES[d.statut]}`}>{STATUTS_DOCUMENT[d.statut]}</span>
                </div>
                <dl className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="inline text-texte-2">Déposé le </dt>
                    <dd className="inline tabular-nums">
                      {formaterHorodatage(d.date_depot)}
                      {d.depose_par_rh && " par le service RH"}
                    </dd>
                  </div>
                  {d.statut === "VALIDE" && d.date_validation && (
                    <div>
                      <dt className="inline text-texte-2">Validé le </dt>
                      <dd className="inline tabular-nums">{formaterHorodatage(d.date_validation)}</dd>
                    </div>
                  )}
                  {d.statut === "REFUSE" && d.date_refus && (
                    <div>
                      <dt className="inline text-texte-2">Refusé le </dt>
                      <dd className="inline tabular-nums">{formaterHorodatage(d.date_refus)}</dd>
                    </div>
                  )}
                </dl>
                {d.statut === "REFUSE" && d.motif_refus && (
                  <p className="rounded-lg border border-erreur/40 bg-erreur/5 p-2 text-xs">
                    <span className="font-medium text-erreur">Motif du refus : </span>
                    <span className="whitespace-pre-line">{d.motif_refus}</span>
                  </p>
                )}
                {d.message_salarie && (
                  <p className="rounded-lg bg-surface-2 p-2 text-xs">
                    <span className="text-texte-2">{d.depose_par_rh ? "Commentaire du service RH : " : rh ? "Message du salarié : " : "Votre message : "}</span>
                    <span className="whitespace-pre-line">{d.message_salarie}</span>
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    className={`${bouton} ${apercu === d.id ? "border-accent/60 text-accent" : ""}`}
                    aria-expanded={apercu === d.id}
                    onClick={() => {
                      consulter(d.id);
                      setApercu(apercu === d.id ? null : d.id);
                    }}
                  >
                    {apercu === d.id ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                    Consulter
                  </button>
                  <button type="button" className={bouton} disabled={chargement !== null} onClick={() => {
                    consulter(d.id);
                    ouvrir(d, true);
                  }}>
                    {chargement === d.id ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> : <Download size={14} aria-hidden="true" />}
                    Télécharger
                  </button>
                  {nonLu(d.id) && <MarquerLu lien={lienDocumentSalarie(d.id)} />}
                  {!rh && d.statut !== "VALIDE" && (
                    <button type="button" className={`${bouton} hover:text-erreur`} disabled={enCours} onClick={() => setSuppression(d)}>
                      <Trash2 size={14} aria-hidden="true" /> Supprimer
                    </button>
                  )}
                  {rh && d.statut === "EN_ATTENTE" && (
                    <>
                      <span aria-hidden="true" className="mx-1 h-5 w-px bg-bord" />
                      <button
                        type="button"
                        className={`${bouton} border-emerald-500/60 text-emerald-500 hover:bg-emerald-500/10`}
                        disabled={enCours || verrouille}
                        title={verrouille ? "Un document vous concernant doit être traité par un autre gestionnaire" : undefined}
                        onClick={() => executer(() => traiterDocument(d.id, "VALIDE"))}
                      >
                        <Check size={14} aria-hidden="true" /> Valider
                      </button>
                      <button
                        type="button"
                        className={`${bouton} border-erreur/60 text-erreur hover:bg-erreur/10`}
                        disabled={enCours || verrouille}
                        onClick={() => setRefus(refus?.id === d.id ? null : { id: d.id, motif: "" })}
                        aria-expanded={refus?.id === d.id}
                      >
                        <X size={14} aria-hidden="true" /> Refuser
                      </button>
                    </>
                  )}
                </div>

                {rh && refus?.id === d.id && (
                  <div className="space-y-2 rounded-xl border border-erreur/40 p-3">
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
                        onClick={() => executer(() => traiterDocument(d.id, "REFUSE", refus.motif), () => setRefus(null))}
                      >
                        Confirmer le refus
                      </button>
                    </div>
                  </div>
                )}
                {/* Aperçu intégré, déplié sous la ligne et sa zone de validation. */}
                {apercu === d.id && <ApercuDocument key={d.id} document={d} fermer={() => setApercu(null)} />}
              </li>
            );
          })}
        </ul>
      )}

      {depot && (
        <ModaleDepot
          matricule={matricule}
          espace={espace}
          types={types}
          fermer={() => setDepot(false)}
          deposer={(r) => {
            if (appliquer(r)) setDepot(false);
          }}
        />
      )}

      <Confirmation
        ouverte={suppression !== null}
        texte={suppression ? `Supprimer le document « ${libelleCategorie(suppression, types)} » (${suppression.nom_fichier}) ? Cette action est irréversible.` : ""}
        fermer={() => setSuppression(null)}
        confirmer={() => {
          const d = suppression;
          if (d) executer(() => supprimerDocument(d.id), () => setSuppression(null));
        }}
        enCours={enCours}
      />
    </section>
  );
}

function Confirmation({ ouverte, texte, fermer, confirmer, enCours }: { ouverte: boolean; texte: string; fermer: () => void; confirmer: () => void; enCours: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (ouverte && d && !d.open) d.showModal();
    if (!ouverte && d?.open) d.close();
  }, [ouverte]);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        fermer();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-bord bg-surface p-6 text-sm leading-6 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
    >
      <p>{texte}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={secondaire} onClick={fermer}>Non</button>
        <button type="button" className="inline-flex h-10 items-center rounded-xl bg-erreur px-5 text-sm font-medium text-white disabled:opacity-50" onClick={confirmer} disabled={enCours}>
          Oui, supprimer
        </button>
      </div>
    </dialog>
  );
}

/** Modale « Déposer un document » : catégorie, précision (Autre), fichier (PDF / JPG / PNG, 10 Mo), message au RH. */
/** Pièces attendues (types actifs du Paramétrage, hors « Autre ») : badge Obligatoire et état du dernier dépôt. */
function PiecesAttendues({ types, documents }: { types: TypeDocument[]; documents: DocumentAdministratif[] }) {
  const attendues = types.filter((t) => t.actif && t.code !== "AUTRE");
  if (attendues.length === 0) return null;
  const priorite: StatutDocument[] = ["VALIDE", "EN_ATTENTE", "REFUSE"];
  const etat = (code: string) =>
    priorite.find((s) => documents.some((d) => d.categorie === code && d.statut === s)) ?? null;
  const manquantes = attendues.filter((t) => t.obligatoire && etat(t.code) !== "VALIDE" && etat(t.code) !== "EN_ATTENTE").length;
  return (
    <div className="mb-4 rounded-xl border border-bord p-3">
      <p className="mb-2 text-xs font-medium text-texte-2">
        Pièces attendues
        {manquantes > 0 && <span className="ml-2 text-alerte">· {manquantes} pièce{manquantes > 1 ? "s" : ""} obligatoire{manquantes > 1 ? "s" : ""} à fournir</span>}
      </p>
      <ul className="flex flex-wrap gap-2">
        {attendues.map((t) => {
          const e = etat(t.code);
          return (
            <li key={t.code} className="inline-flex items-center gap-1.5 rounded-lg border border-bord bg-surface-2 px-2.5 py-1 text-xs">
              {t.libelle}
              {t.obligatoire && <span className="rounded-full bg-accent/15 px-1.5 py-0.5 font-medium text-accent">Obligatoire</span>}
              <span className={e === "VALIDE" ? "text-emerald-500" : e === "REFUSE" ? "text-erreur" : "text-texte-2"}>
                · {e ? STATUTS_DOCUMENT[e] : "À fournir"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ModaleDepot({
  matricule,
  espace,
  types,
  fermer,
  deposer,
}: {
  matricule: number;
  espace: "SALARIE" | "RH";
  types: TypeDocument[];
  fermer: () => void;
  deposer: (r: ResultatDocuments) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [categorie, setCategorie] = useState<CategorieDocument | "">("");
  const [libelle, setLibelle] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [progression, setProgression] = useState<number | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const envoi = progression !== null;
  const choisir = (f: File | null) => {
    setFichier(f);
    setErreur(f ? erreurFichier(f) : null);
  };

  const envoyer = async () => {
    if (!categorie) return setErreur("Choisissez la catégorie du document.");
    if (categorie === "AUTRE" && !libelle.trim()) return setErreur("Précisez le libellé du justificatif.");
    if (!fichier) return setErreur("Joignez le fichier du document.");
    const e = erreurFichier(fichier);
    if (e) return setErreur(e);
    setErreur(null);
    setProgression(0);
    let id: number | null = null;
    try {
      const debut = await commencerDocument(matricule, espace, {
        categorie,
        libelle_autre: libelle,
        nom_fichier: fichier.name,
        taille: fichier.size,
        message,
      });
      if (!debut.ok) throw new Error(debut.erreur);
      id = debut.id;
      const morceaux = Math.ceil(fichier.size / TAILLE_MORCEAU_DOCUMENT);
      for (let rang = 0; rang < morceaux; rang++) {
        const f = new FormData();
        f.set("id", String(id));
        f.set("rang", String(rang));
        f.set("morceau", fichier.slice(rang * TAILLE_MORCEAU_DOCUMENT, (rang + 1) * TAILLE_MORCEAU_DOCUMENT));
        const r = await ajouterMorceauDocument(f);
        if (!r.ok) throw new Error(r.erreur);
        setProgression((rang + 1) / morceaux);
      }
      const fin = await finaliserDocument(id);
      id = null;
      if (!fin.ok) throw new Error(fin.erreur);
      deposer(fin);
    } catch (x) {
      if (id !== null) await abandonnerDocument(id).catch(() => {});
      setErreur(x instanceof Error && x.message ? x.message : "Connexion interrompue pendant l'envoi du fichier.");
      setProgression(null);
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="titre-depot-document"
      onCancel={(e) => {
        e.preventDefault();
        if (!envoi) fermer();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-bord bg-surface p-6 text-sm text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
    >
      <h2 id="titre-depot-document" className="mb-4 font-titre text-lg font-semibold">Déposer un document</h2>
      <div className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Catégorie de document *</span>
          <select className={champ} value={categorie} disabled={envoi} onChange={(e) => setCategorie(e.target.value as CategorieDocument | "")}>
            <option value="">Choisissez une catégorie</option>
            {proposes(types).map((t) => (
              <option key={t.code} value={t.code}>{t.libelle}{t.obligatoire ? " (obligatoire)" : ""}</option>
            ))}
          </select>
        </label>
        {categorie === "AUTRE" && (
          <label className="block">
            <span className="mb-1 block text-xs text-texte-2">Précision / Libellé *</span>
            <input className={champ} maxLength={LONGUEUR_LIBELLE} value={libelle} disabled={envoi} onChange={(e) => setLibelle(e.target.value)} placeholder="Ex. : attestation employeur précédent" />
          </label>
        )}
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Fichier joint * (PDF, JPG ou PNG, 10 Mo au maximum)</span>
          <input
            type="file"
            accept={ACCEPT_DOCUMENT}
            disabled={envoi}
            onChange={(e) => choisir(e.target.files?.[0] ?? null)}
            className="block w-full text-sm file:mr-3 file:h-9 file:rounded-lg file:border file:border-bord file:bg-surface-2 file:px-3 file:text-sm file:text-texte"
          />
          {fichier && !erreurFichier(fichier) && <span className="mt-1 block text-xs text-texte-2">{fichier.name} · {formaterTailleDocument(fichier.size)}</span>}
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">{espace === "RH" ? "Commentaire (facultatif)" : "Commentaire / Message pour le service RH (facultatif)"}</span>
          <textarea rows={3} maxLength={LONGUEUR_MESSAGE} value={message} disabled={envoi} onChange={(e) => setMessage(e.target.value)} className="w-full rounded-xl border border-bord-champ bg-fond p-2 text-sm" />
        </label>

        {erreur && (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
            <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur}
          </p>
        )}
        {envoi && (
          <div aria-live="polite">
            <div className="mb-1 flex justify-between text-xs text-texte-2">
              <span>Envoi en cours…</span>
              <span className="tabular-nums">{Math.round((progression ?? 0) * 100)} %</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(progression ?? 0) * 100}%` }} />
            </div>
          </div>
        )}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className={secondaire} onClick={fermer} disabled={envoi}>Annuler</button>
        <button type="button" className={principal} onClick={envoyer} disabled={envoi || !categorie || !fichier || erreurFichier(fichier) !== null}>
          {envoi && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />} Déposer
        </button>
      </div>
    </dialog>
  );
}
