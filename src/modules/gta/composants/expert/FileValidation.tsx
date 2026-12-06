import { CalendarDays, Inbox, MessageSquareText, Paperclip, UserRound } from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { decrirePeriode, decrireVolume } from "../../donnees/calendrier";
import { LIBELLES_TYPE, justificatifPour, type DemandeAValider } from "../../donnees/types";
import { CarteVerre } from "../CarteVerre";
import { ApercuJustificatif } from "../Justificatif";
import { ActionsValidation } from "./ActionsValidation";

const DEPOSE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** File des demandes EN_ATTENTE de toute l'entreprise (phase de build), les plus anciennes d'abord. */
export function FileValidation({ demandes }: { demandes: DemandeAValider[] }) {
  if (demandes.length === 0)
    return (
      <CarteVerre className="flex items-center gap-3 p-6 text-sm text-texte-2">
        <Inbox size={20} aria-hidden="true" />
        Aucune demande en attente de validation.
      </CarteVerre>
    );

  return (
    <section aria-labelledby="titre-file">
      <h2 id="titre-file" className="mb-1 font-titre text-xl font-semibold">
        Demandes en attente
      </h2>
      <p className="mb-3 text-sm text-texte-2">
        Phase de développement : toutes les demandes de l’entreprise sont affichées, avec le manager rattaché.
      </p>
      <CarteVerre className="overflow-hidden">
        <ul className="divide-y divide-bord">
          {demandes.map((d) => {
            const s = service(d.codeService);
            return (
              <li key={d.id} className="flex flex-wrap items-start gap-x-6 gap-y-3 px-5 py-4">
                <div className="min-w-0 flex-1 basis-72">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-medium">
                      {d.prenom} {nomPropre(d.nom)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs text-texte-2">
                      <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: s.couleur }} />
                      {s.libelle}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-texte-2">
                      <UserRound size={12} aria-hidden="true" />
                      Manager : {d.manager ?? "aucun"}
                    </span>
                  </p>
                  <p className="mt-1.5 text-sm">
                    <span className="font-medium">{LIBELLES_TYPE[d.type]}</span>
                    <span className="text-texte-2"> · {decrireVolume(d)}</span>
                  </p>
                  <p className="mt-1 flex items-start gap-1.5 text-sm text-texte-2">
                    <CalendarDays size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                    {decrirePeriode(d)}
                  </p>
                  {d.commentaire && (
                    <p className="mt-1 flex items-start gap-1.5 text-sm break-words text-texte-2">
                      <MessageSquareText size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                      {d.commentaire}
                    </p>
                  )}
                  {d.justificatif ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <ApercuJustificatif idDemande={d.id} info={d.justificatif} />
                    </div>
                  ) : (
                    justificatifPour(d.type) === "OBLIGATOIRE" && (
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-alerte/50 bg-alerte/10 px-2.5 py-0.5 text-xs text-alerte">
                        <Paperclip size={12} aria-hidden="true" />
                        Justificatif requis manquant
                      </p>
                    )
                  )}
                  <p className="mt-1.5 text-xs text-texte-2">Déposée le {DEPOSE.format(new Date(d.creeLe))}</p>
                </div>
                <ActionsValidation
                  id={d.id}
                  avecJustificatif={justificatifPour(d.type) !== "AUCUN"}
                  resume={`${LIBELLES_TYPE[d.type]} de ${d.prenom} ${nomPropre(d.nom)} : ${decrirePeriode(d)}`}
                />
              </li>
            );
          })}
        </ul>
      </CarteVerre>
    </section>
  );
}
