import { CalendarDays, MessageSquareText, Paperclip, UserRound } from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { decrireJours, enJours, retirerJours } from "../../donnees/annulation";
import { decrirePeriode, decrireVolume, type Fermetures } from "../../donnees/calendrier";
import { LIBELLES_TYPE, annulationEnCours, justificatifPour, type DemandeAValider } from "../../donnees/types";
import { BadgeAnnulation } from "../BadgeStatut";
import { ApercuJustificatif } from "../Justificatif";
import { ActionsAnnulation } from "./ActionsAnnulation";
import { ActionsValidation } from "./ActionsValidation";

const DEPOSE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

type Props = { demande: DemandeAValider; fermes: Fermetures };

/** Demande à traiter : salarié, motif, période, justificatif et annulation demandée. Partagé par la file et la modale. */
export function DetailDemande({ demande: d, fermes }: Props) {
  const s = service(d.codeService);
  const annulation = annulationEnCours(d) ? d.annulation : null;
  const jours = annulation?.jours ?? null;
  // Volume retiré, calculé comme à l'acceptation ; absent si les dates ont changé depuis.
  const retrait = jours && retirerJours(d, d.nbJoursOuvres, jours, fermes);
  return (
    <div className="min-w-0 flex-1 basis-72">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">
          {d.prenom} {nomPropre(d.nom)}
        </span>
        {annulation && <BadgeAnnulation libelle={`Demande d’annulation ${jours ? "partielle" : "totale"}`} />}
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
        !annulation &&
        justificatifPour(d.type) === "OBLIGATOIRE" && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-alerte/50 bg-alerte/10 px-2.5 py-0.5 text-xs text-alerte">
            <Paperclip size={12} aria-hidden="true" />
            Justificatif requis manquant
          </p>
        )
      )}
      {annulation && (
        <div className="mt-2 space-y-1 rounded-lg border border-[#ff7a59]/50 bg-[#ff7a59]/10 px-3 py-2 text-sm break-words">
          <p>
            <span className="font-medium">{jours ? "Jours à retirer : " : "À annuler : "}</span>
            {jours ? decrireJours(jours) : "toute la demande"}
            {retrait && ` · ${enJours(retrait.retires)} sur ${enJours(d.nbJoursOuvres)}`}
          </p>
          <p>
            <span className="font-medium">Motif de l’annulation : </span>
            {annulation.motif || "aucun motif indiqué"}
          </p>
        </div>
      )}
      <p className="mt-1.5 text-xs text-texte-2">
        {annulation
          ? `Demande déjà validée · Annulation demandée le ${DEPOSE.format(new Date(annulation.demandeeLe))}`
          : `Déposée le ${DEPOSE.format(new Date(d.creeLe))}`}
      </p>
    </div>
  );
}

/** Actions de la demande, selon qu'elle attend une validation ou une annulation. `surPlace` et `onFait` : voir `DemandesATraiter`. */
export function ActionsDemande({ demande: d, surPlace, onFait }: Props & { surPlace?: boolean; onFait?: (message: string) => void }) {
  const annulation = annulationEnCours(d) ? d.annulation : null;
  const jours = annulation?.jours ?? null;
  const resume =
    `${LIBELLES_TYPE[d.type]} de ${d.prenom} ${nomPropre(d.nom)} : ${decrirePeriode(d)}` +
    (jours ? `, jours à retirer : ${decrireJours(jours)}` : "");
  return annulation ? (
    <ActionsAnnulation id={d.id} resume={resume} partielle={!!jours} onFait={onFait} />
  ) : (
    <ActionsValidation id={d.id} avecJustificatif={justificatifPour(d.type) !== "AUCUN"} resume={resume} surPlace={surPlace} onFait={onFait} />
  );
}
