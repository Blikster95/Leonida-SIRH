"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, Download, Eye, EyeOff, LoaderCircle, Paperclip, Send } from "lucide-react";
import { commencerReponseDemande, finaliserReponseDemande } from "../donnees/actionsDemandes";
import { abandonnerDocument, ajouterMorceauDocument } from "../donnees/actionsDocuments";
import {
  BADGES_DEMANDE,
  LONGUEUR_REPONSE,
  STATUTS_DEMANDE,
  demandeOuverte,
  fichierDemande,
  type DemandeDocument,
} from "../donnees/reglesDemandes";
import {
  ACCEPT_DOCUMENT,
  TAILLE_MORCEAU_DOCUMENT,
  erreurFichier,
  formaterHorodatage,
  formaterTailleDocument,
  libelleCategorie,
  lienDemandeSalarie,
} from "../donnees/reglesDocuments";
import type { Choix } from "../donnees/reglesReferentiels";
import { acquitterNotifications } from "@/core/alertes/actions";
import { ApercuDocument } from "./ApercuDocument";
import { MarquerLu } from "./MarquerLu";
import { PastilleOrange, miseEnValeur } from "./PastilleOrange";
import { envoyerParMorceaux, ouvrirDocument } from "./fichierDocument";

const bouton =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord px-2.5 text-xs hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";

/**
 * Vue « Demandes » de Mon dossier > Mes documents : demandes reçues (en attente et refusées en tête ;
 * mises en valeur en orange tant que la demande ou le refus n'est pas lu), réponse par fichier (10 Mo au plus) et / ou commentaire, aperçu intégré.
 */
export function MesDemandesDocuments({ demandes, types, nonLus }: { demandes: DemandeDocument[]; types: Choix[]; /** Liens des notifications non lues. */ nonLus: string[] }) {
  const nonLu = (id: number) => nonLus.includes(lienDemandeSalarie(id));
  // Consultation (aperçu, téléchargement, saisie d'une réponse) : la notification de la demande est lue.
  const consulter = (id: number) => {
    if (nonLu(id)) acquitterNotifications([lienDemandeSalarie(id)]).catch(() => undefined);
  };
  const [apercu, setApercu] = useState<number | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState<number | null>(null);

  const telecharger = async (d: DemandeDocument) => {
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
    <section aria-labelledby="titre-mes-demandes" data-tour="mon-dossier-demandes" className="mb-6 rounded-2xl border border-bord bg-surface p-5">
      <h2 id="titre-mes-demandes" className="font-titre text-lg font-semibold">Demandes du service RH</h2>
      <p className="mt-1 mb-4 text-sm text-texte-2">
        Documents que le service RH vous demande. Joignez le fichier (PDF, JPG ou PNG, 10 Mo au maximum) et / ou répondez par écrit.
      </p>
      {erreur && (
        <p role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur}
        </p>
      )}
      {demandes.length === 0 && (
        <p className="rounded-xl border border-dashed border-bord p-6 text-center text-sm text-texte-2">Le service RH ne vous a demandé aucun document.</p>
      )}
      <ul className="space-y-3">
        {demandes.map((d) => {
          const f = fichierDemande(d);
          const ouvert = apercu === d.id && f !== null;
          const aRepondre = demandeOuverte(d);
          return (
            <li
              key={d.id}
              className={`rounded-xl border border-bord p-4 text-sm ${miseEnValeur(nonLu(d.id))}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-medium">
                    {nonLu(d.id) && <PastilleOrange libelle={d.statut === "REFUSE" ? "Refus non lu" : "Nouvelle demande non lue"} />}
                    {libelleCategorie({ categorie: d.type_document_code, libelle_autre: d.libelle_autre }, types)}
                  </p>
                  <p className="text-xs text-texte-2">
                    Demandé le {formaterHorodatage(d.created_at)}
                    {d.demandeur && ` par ${d.demandeur}`}
                  </p>
                </div>
                <span className="flex flex-wrap items-center gap-2">
                  {nonLu(d.id) && <MarquerLu lien={lienDemandeSalarie(d.id)} />}
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${BADGES_DEMANDE[d.statut]}`}>{STATUTS_DEMANDE[d.statut]}</span>
                </span>
              </div>

              {d.instructions && (
                <p className="mt-3 rounded-lg bg-surface-2 p-3 text-xs whitespace-pre-line">
                  <span className="mb-1 block font-medium text-texte-2">Précisions du service RH</span>
                  {d.instructions}
                </p>
              )}
              {d.statut === "REFUSE" && d.motif_refus && (
                <p className="mt-3 rounded-lg border border-erreur/40 bg-erreur/5 p-3 text-xs">
                  <span className="font-medium text-erreur">Réponse refusée{d.date_traitement ? ` le ${formaterHorodatage(d.date_traitement)}` : ""} : </span>
                  <span className="whitespace-pre-line">{d.motif_refus}</span>
                  <span className="mt-1 block text-texte-2">Vous pouvez répondre à nouveau ci-dessous.</span>
                </p>
              )}

              {d.date_depot && (
                <div className="mt-3 text-xs">
                  <p className="text-texte-2">
                    {d.statut === "REFUSE" ? "Dernière réponse" : "Votre réponse"} du {formaterHorodatage(d.date_depot)}
                    {d.statut === "VALIDE" && d.date_traitement && <span className="text-emerald-500"> · validée le {formaterHorodatage(d.date_traitement)}</span>}
                  </p>
                  {d.reponse_salarie && <p className="mt-1 whitespace-pre-line">{d.reponse_salarie}</p>}
                  {f && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 break-all">
                        <Paperclip size={12} aria-hidden="true" /> {f.nom_fichier}
                        {d.fichier_taille && <span className="text-texte-2"> · {formaterTailleDocument(d.fichier_taille)}</span>}
                      </span>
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
                    </div>
                  )}
                  {ouvert && f && <ApercuDocument key={f.id} document={f} fermer={() => setApercu(null)} />}
                </div>
              )}

              {aRepondre && (
                <div onFocus={() => consulter(d.id)}>
                  <FormulaireReponse demande={d} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Réponse à une demande : fichier facultatif (contrôlé dès le choix, 10 Mo au plus) et commentaire. */
function FormulaireReponse({ demande }: { demande: DemandeDocument }) {
  const router = useRouter();
  const [fichier, setFichier] = useState<File | null>(null);
  const [reponse, setReponse] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [progression, setProgression] = useState<number | null>(null);
  const id = `reponse-${demande.id}`;

  const choisir = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    const probleme = f ? erreurFichier(f) : null;
    if (probleme) {
      // Contrôle immédiat : un fichier trop lourd (ou d'un autre format) n'est jamais retenu.
      e.target.value = "";
      setFichier(null);
      return setErreur(probleme);
    }
    setErreur(null);
    setFichier(f);
  };

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fichier && !reponse.trim()) return setErreur("Joignez le document demandé ou écrivez une réponse.");
    if (fichier && erreurFichier(fichier)) return setErreur(erreurFichier(fichier));
    setErreur(null);
    setEnvoi(true);
    let idDocument: number | null = null;
    try {
      if (fichier) {
        const debut = await commencerReponseDemande(demande.id, fichier.name, fichier.size);
        if (!debut.ok) throw new Error(debut.erreur);
        idDocument = debut.id;
        setProgression(0);
        await envoyerParMorceaux(fichier, debut.id, TAILLE_MORCEAU_DOCUMENT, ajouterMorceauDocument, setProgression);
      }
      const r = await finaliserReponseDemande(demande.id, idDocument, reponse);
      idDocument = null;
      if (!r.ok) throw new Error(r.erreur);
      router.refresh();
    } catch (err) {
      if (idDocument) await abandonnerDocument(idDocument).catch(() => undefined);
      setErreur(err instanceof Error && err.message ? err.message : "Le serveur n'a pas répondu. Réessayez.");
    } finally {
      setProgression(null);
      setEnvoi(false);
    }
  };

  return (
    <form onSubmit={envoyer} data-saisie-en-cours={fichier !== null || reponse.trim() !== "" || undefined} className="mt-4 space-y-3 border-t border-bord pt-4">
      <div>
        <label htmlFor={`${id}-fichier`} className="mb-1 block text-xs font-medium text-texte-2">Document (PDF, JPG ou PNG, 10 Mo maximum)</label>
        <input
          id={`${id}-fichier`}
          type="file"
          accept={ACCEPT_DOCUMENT}
          onChange={choisir}
          disabled={envoi}
          className="block w-full text-xs text-texte-2 file:mr-3 file:rounded-lg file:border file:border-bord file:bg-surface-2 file:px-3 file:py-1.5 file:text-xs file:text-texte"
        />
        {fichier && <p className="mt-1 text-xs text-texte-2">{fichier.name} · {formaterTailleDocument(fichier.size)}</p>}
      </div>
      <div>
        <label htmlFor={`${id}-texte`} className="mb-1 block text-xs font-medium text-texte-2">Réponse / commentaire</label>
        <textarea
          id={`${id}-texte`}
          rows={3}
          maxLength={LONGUEUR_REPONSE}
          value={reponse}
          onChange={(e) => setReponse(e.target.value)}
          disabled={envoi}
          placeholder="Ex. : voici mon attestation pour la période demandée."
          className="w-full rounded-xl border border-bord-champ bg-surface p-2 text-sm text-texte"
        />
      </div>
      {erreur && (
        <p role="alert" className="flex items-start gap-2 text-xs text-erreur">
          <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" /> {erreur}
        </p>
      )}
      <div className="flex items-center justify-end gap-3">
        {progression !== null && <span className="text-xs text-texte-2 tabular-nums">Envoi… {Math.round(progression * 100)} %</span>}
        <button type="submit" disabled={envoi} className="degrade-action inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white disabled:opacity-50">
          {envoi ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />} Envoyer ma réponse
        </button>
      </div>
    </form>
  );
}
