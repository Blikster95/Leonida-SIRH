import { CalendarDays, MessageSquareText, Undo2, X } from "lucide-react";
import { annulerDemande } from "../donnees/actions";
import { decrireJours } from "../donnees/annulation";
import { decalerMois, decrirePeriode, decrireVolume } from "../donnees/calendrier";
import { LIBELLES_TYPE, annulationEnCours, justificatifPour, type Demande } from "../donnees/types";
import { BadgeAnnulation, BadgeStatut } from "./BadgeStatut";
import { CarteVerre } from "./CarteVerre";
import { BoutonConsulter, BoutonReprendre } from "./DemandesInteractives";
import { FiltreAnnulees, SupprimerDemande } from "./FiltreHistorique";
import { ApercuJustificatif, RemplacerJustificatif } from "./Justificatif";
import { ListeHistoriqueFiltrable, type LigneHistorique } from "./RechercheHistorique";

const periode = decrirePeriode;
const volume = decrireVolume;

const DEPOSE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric" });

/**
 * Historique personnel, le plus récent d'abord, avec recherche et filtres rapides (`RechercheHistorique`).
 * Les demandes annulées sont masquées par défaut (interrupteur de `FiltreAnnulees`) et peuvent être supprimées
 * définitivement. Un brouillon se reprend ou se supprime. `aide` : phrase de l'état vide, adaptée aux motifs ouverts au profil (voir `EspaceUtilisateur`).
 */
export function Historique({ demandes, aide }: { demandes: Demande[]; aide: string }) {
  const annulees = demandes.filter((d) => d.statut === "ANNULEE").length;
  if (demandes.length === 0)
    return (
      <FiltreAnnulees nombre={0}>
        <CarteVerre className="p-6 text-sm text-texte-2">{aide}</CarteVerre>
      </FiltreAnnulees>
    );

  // Lignes rendues ici (actions serveur, justificatifs) ; la recherche et les filtres s'appliquent dans le navigateur.
  const lignes: LigneHistorique[] = demandes.map((d) => ({
    id: d.id,
    statut: d.statut,
    texte: [LIBELLES_TYPE[d.type], d.commentaire, d.motifRefus, d.annulation && `annulation ${d.annulation.motif ?? ""}`].filter(Boolean).join(" "),
    mois: moisCouverts(d.dateDebut, d.dateFin),
    contenu: (
      <>
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-2">
            {d.statut === "EN_ATTENTE" || d.statut === "VALIDEE" ? (
              <BoutonConsulter id={d.id} className="text-left font-medium hover:text-accent hover:underline">
                {LIBELLES_TYPE[d.type]}
              </BoutonConsulter>
            ) : (
              <span className="font-medium">{LIBELLES_TYPE[d.type]}</span>
            )}
            <BadgeStatut statut={d.statut} />
            {annulationEnCours(d) && <BadgeAnnulation libelle={d.annulation?.jours ? "Annulation partielle en attente" : undefined} />}
          </div>
          <p className="mt-1 flex items-start gap-1.5 text-sm text-texte-2">
            <CalendarDays size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
            {periode(d)} · {volume(d)}
          </p>
          {d.commentaire && (
            <p className="mt-1 flex items-start gap-1.5 text-sm break-words text-texte-2">
              <MessageSquareText size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
              {d.commentaire}
            </p>
          )}
          {(d.justificatif || (d.statut === "EN_ATTENTE" && justificatifPour(d.type) !== "AUCUN")) && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {d.justificatif && <ApercuJustificatif idDemande={d.id} info={d.justificatif} />}
              {d.statut === "EN_ATTENTE" && justificatifPour(d.type) !== "AUCUN" && (
                <RemplacerJustificatif
                  idDemande={d.id}
                  existe={!!d.justificatif}
                  resume={`${LIBELLES_TYPE[d.type]} : ${periode(d)}`}
                />
              )}
            </div>
          )}
          {d.statut === "REFUSEE" && (
            <p className="mt-2 rounded-lg border border-[#ff4d6d]/50 bg-[#ff4d6d]/10 px-3 py-2 text-sm">
              <span className="font-medium">Motif du refus : </span>
              {d.motifRefus || "aucun motif indiqué"}
            </p>
          )}
          {[...d.annulationsPassees, ...(d.annulation ? [d.annulation] : [])].map((a) => (
            <TraceAnnulation key={a.demandeeLe} a={a} />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-texte-2">
            {d.statut === "BROUILLON" ? "Enregistré" : "Déposée"} le {DEPOSE.format(new Date(d.creeLe))}
          </span>
          {d.statut === "BROUILLON" && (
            <>
              <BoutonReprendre id={d.id} resume={`${LIBELLES_TYPE[d.type].toLowerCase()} : ${periode(d)}`} />
              <SupprimerDemande id={d.id} objet="le brouillon" resume={`${LIBELLES_TYPE[d.type].toLowerCase()} : ${periode(d)}`} />
            </>
          )}
          {d.statut === "EN_ATTENTE" && (
            <form action={annulerDemande}>
              <input type="hidden" name="id" value={d.id} />
              <button
                type="submit"
                aria-label={`Annuler la demande de ${LIBELLES_TYPE[d.type].toLowerCase()} : ${periode(d)}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord-champ px-3 text-sm text-texte-2 hover:border-erreur hover:text-erreur"
              >
                <X size={14} aria-hidden="true" />
                Annuler
              </button>
            </form>
          )}
          {d.statut === "VALIDEE" && d.type !== "PREAVIS" && !annulationEnCours(d) && (
            <BoutonConsulter
              id={d.id}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord-champ px-3 text-sm text-texte-2 hover:border-erreur hover:text-erreur"
            >
              <Undo2 size={14} aria-hidden="true" />
              Demander l’annulation
            </BoutonConsulter>
          )}
          {annulationEnCours(d) && (
            <BoutonConsulter
              id={d.id}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord-champ px-3 text-sm text-texte-2 hover:border-accent hover:text-accent"
            >
              <Undo2 size={14} aria-hidden="true" />
              Retirer la demande d’annulation
            </BoutonConsulter>
          )}
          {/* Absence validée puis annulée avec accord : conservée, la trace de la décision ne se supprime pas. */}
          {d.statut === "ANNULEE" && !d.annulation && (
            <SupprimerDemande id={d.id} objet="la demande annulée" resume={`${LIBELLES_TYPE[d.type].toLowerCase()} : ${periode(d)}`} />
          )}
        </div>
      </>
    ),
  }));

  return (
    <FiltreAnnulees nombre={annulees}>
      <ListeHistoriqueFiltrable lignes={lignes} />
    </FiltreAnnulees>
  );
}

/** Trace d'une demande d'annulation : jours concernés, dates, décision et motifs. */
function TraceAnnulation({ a }: { a: NonNullable<Demande["annulation"]> }) {
  const le = (iso: string) => DEPOSE.format(new Date(iso));
  return (
    <p className="mt-2 text-xs break-words text-texte-2">
      {a.jours ? `Annulation partielle (${decrireJours(a.jours)})` : "Annulation"} demandée le {le(a.demandeeLe)}
      {a.motif && ` (${a.motif})`}
      {a.decideeLe && `, ${a.statut === "ACCEPTEE" ? "acceptée" : "refusée"} le ${le(a.decideeLe)}`}
      {a.motifRefus && ` : ${a.motifRefus}`}.
    </p>
  );
}

/** Mois (« AAAA-MM ») touchés par une période, du mois de début au mois de fin inclus. */
function moisCouverts(debut: string, fin: string): string[] {
  const dernier = fin.slice(0, 7);
  const mois = [debut.slice(0, 7)];
  // Garde-fou : un congé sabbatique dure au plus 11 mois, on s'arrête bien au-delà.
  while (mois[mois.length - 1] < dernier && mois.length < 36) mois.push(decalerMois(mois[mois.length - 1], 1));
  return mois;
}
