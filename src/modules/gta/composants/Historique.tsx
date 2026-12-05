import { CalendarDays, MessageSquareText, X } from "lucide-react";
import { annulerDemande } from "../donnees/actions";
import { decrirePeriode, decrireVolume } from "../donnees/calendrier";
import { LIBELLES_STATUT, LIBELLES_TYPE, justificatifPour, type Demande, type Statut } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";
import { FiltreAnnulees, SupprimerDemande } from "./FiltreHistorique";
import { ApercuJustificatif, RemplacerJustificatif } from "./Justificatif";

/** Couleurs normalisées des statuts (pastille, fond et contour du badge). */
const COULEURS: Record<Statut, string> = {
  BROUILLON: "#a3abcd",
  EN_ATTENTE: "#ffbd62",
  VALIDEE: "#2ee6a6",
  REFUSEE: "#ff4d6d",
  ANNULEE: "#6b75a5",
};

export function BadgeStatut({ statut }: { statut: Statut }) {
  const c = COULEURS[statut];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-texte"
      style={{ borderColor: `${c}80`, backgroundColor: `${c}26` }}
    >
      <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: c }} />
      {LIBELLES_STATUT[statut]}
    </span>
  );
}

const periode = decrirePeriode;
const volume = decrireVolume;

const DEPOSE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric" });

/**
 * Historique personnel, le plus récent d'abord. Les demandes annulées sont masquées par défaut
 * (interrupteur de `FiltreAnnulees`) et peuvent être supprimées définitivement.
 */
export function Historique({ demandes }: { demandes: Demande[] }) {
  const annulees = demandes.filter((d) => d.statut === "ANNULEE").length;
  if (demandes.length === 0)
    return (
      <FiltreAnnulees nombre={0}>
        <CarteVerre className="p-6 text-sm text-texte-2">
          Aucune demande pour l’instant. Utilisez « Nouvelle demande » pour poser une absence, du télétravail ou des heures
          supplémentaires.
        </CarteVerre>
      </FiltreAnnulees>
    );

  return (
    <FiltreAnnulees nombre={annulees}>
      <CarteVerre as="div" className="overflow-hidden">
        {/* Toutes les demandes sont annulées et masquées : la carte ne reste pas vide. */}
        {annulees === demandes.length && (
          <p className="hidden p-6 text-sm text-texte-2 in-data-masquer-annulees:block">
            Aucune demande en cours. Vos demandes annulées sont masquées.
          </p>
        )}
        {/* Filet en haut de chaque ligne ; celui de la première ligne visible passe sous le bord de la carte. */}
        <ul className="-mt-px">
          {demandes.map((d) => (
            <li
              key={d.id}
              className={`flex flex-wrap items-start gap-x-4 gap-y-2 border-t border-bord px-5 py-4 ${d.statut === "ANNULEE" ? "in-data-masquer-annulees:hidden" : ""}`}
            >
              <div className="min-w-0 flex-1 basis-64">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{LIBELLES_TYPE[d.type]}</span>
                  <BadgeStatut statut={d.statut} />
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
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-texte-2">Déposée le {DEPOSE.format(new Date(d.creeLe))}</span>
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
                {d.statut === "ANNULEE" && (
                  <SupprimerDemande id={d.id} resume={`${LIBELLES_TYPE[d.type].toLowerCase()} : ${periode(d)}`} />
                )}
              </div>
            </li>
          ))}
        </ul>
      </CarteVerre>
    </FiltreAnnulees>
  );
}
