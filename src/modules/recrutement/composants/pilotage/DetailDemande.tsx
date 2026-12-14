import Link from "next/link";
import { ArrowRight, History, MessageSquareReply, MessageSquareWarning, Radar } from "lucide-react";
import { service } from "@/core/auth/identite";
import { LIBELLES_ACTION, lireHistorique } from "../../donnees/historique";
import { lienProduction, lienSalarie } from "../../donnees/liens";
import { LIBELLES_EXPERIENCE, LIBELLES_MOTIF, LIBELLES_STATUT_ANALYSE, type DemandeDetail } from "../../donnees/typesPilotage";
import { Etiquette } from "../BadgeStatut";
import { BadgeDemande, BadgeOffre, BadgePriorite, BadgeRetard, Carte, dateFr, dateHeureFr, Info } from "./Statuts";

/**
 * Détail d'une demande (L2-B05, L2-D02), commun au manager et au profil recrutement : fiche, commentaire RH
 * et réponse, offres liées, analyse de compatibilité (Lot 3) et historique complet (auteur, date, ancienne et
 * nouvelle valeur, commentaire). `rh` : liens vers l'écran production.
 */
export async function DetailDemande({ d, rh, actions }: { d: DemandeDetail; rh: boolean; actions?: React.ReactNode }) {
  const historique = await lireHistorique("DEMANDE", d.id);
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <article aria-labelledby="titre-demande" className="space-y-5 rounded-2xl border border-bord bg-surface p-5 sm:p-6">
        <div>
          <p className="text-xs text-texte-2">
            {d.reference} · créée le {dateFr(d.creeLe)} par {d.demandeur}
            {d.soumiseLe && ` · envoyée le ${dateFr(d.soumiseLe)}`}
          </p>
          <h2 id="titre-demande" className="font-titre text-xl font-semibold">
            {d.intitule}
          </h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <BadgeDemande statut={d.statut} />
            <BadgePriorite priorite={d.priorite} />
            {d.enRetard && <BadgeRetard jours={d.joursSansAction} />}
          </div>
        </div>

        {d.commentaireRh && (d.statut === "COMPLEMENT" || d.statut === "REFUSEE" || rh) && (
          <div className={`rounded-xl border p-4 text-sm ${d.statut === "COMPLEMENT" || d.statut === "REFUSEE" ? "border-alerte/70" : "border-bord"}`}>
            <p className="mb-1 flex items-center gap-1.5 font-medium">
              <MessageSquareWarning size={16} aria-hidden="true" />
              {d.statut === "REFUSEE" ? "Motif du refus" : d.statut === "COMPLEMENT" ? "Complément demandé" : "Dernier commentaire RH"}
            </p>
            <p className="whitespace-pre-line">{d.commentaireRh}</p>
          </div>
        )}
        {d.reponseManager && (
          <div className="rounded-xl border border-bord p-4 text-sm">
            <p className="mb-1 flex items-center gap-1.5 font-medium">
              <MessageSquareReply size={16} aria-hidden="true" />
              Réponse du manager
            </p>
            <p className="whitespace-pre-line">{d.reponseManager}</p>
          </div>
        )}

        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <Info terme="Équipe">
            Équipe de {d.managerEquipe} · {service(d.codeService).libelle}
          </Info>
          <Info terme="Lieu">{d.lieu || "—"}</Info>
          <Info terme="Contrat · postes">
            {d.typeContrat} · {d.nbPostes} poste(s)
          </Info>
          <Info terme="Prise de poste souhaitée">{dateFr(d.datePrisePoste)}</Info>
          <Info terme="Motif">
            {LIBELLES_MOTIF[d.motif]}
            {d.motifPrecision && ` : ${d.motifPrecision}`}
          </Info>
          <Info terme="Expérience">{d.niveauExperience ? LIBELLES_EXPERIENCE[d.niveauExperience] : "—"}</Info>
          <Info terme="Chargé de recrutement">{d.charge ?? "Non affecté"}</Info>
          <Info terme="Décision">{d.decideeLe ? `${dateFr(d.decideeLe)}${d.decideur ? ` par ${d.decideur}` : ""}` : "—"}</Info>
          <Info terme="Missions" large>
            <span className="whitespace-pre-line">{d.missions || "—"}</span>
          </Info>
          <Info terme="Compétences attendues" large>
            {d.competences.length ? (
              <ul className="flex flex-wrap gap-1.5">
                {d.competences.map((c) => (
                  <li key={c} className="rounded-full border border-bord px-2.5 py-0.5 text-xs">
                    {c}
                  </li>
                ))}
              </ul>
            ) : (
              "—"
            )}
          </Info>
          {d.qualifications && (
            <Info terme="Qualifications" large>
              <span className="whitespace-pre-line">{d.qualifications}</span>
            </Info>
          )}
          <Info terme="Justification" large>
            <span className="whitespace-pre-line">{d.justification || "—"}</span>
          </Info>
          {d.informations && (
            <Info terme="Informations complémentaires" large>
              <span className="whitespace-pre-line">{d.informations}</span>
            </Info>
          )}
        </dl>

        {/* L2-N04 : de la demande vers l'offre liée et ses candidatures. */}
        {d.offres.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-medium">Offre liée</h3>
            <ul className="space-y-2">
              {d.offres.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <BadgeOffre statut={o.statut} />
                  <Link href={rh ? lienProduction({ onglet: "offres", offre: o.id }) : lienSalarie({ onglet: "mon-equipe", offre: o.id })} className="inline-flex items-center gap-1 text-accent underline underline-offset-2">
                    {o.reference}
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                  <Link href={rh ? lienProduction({ onglet: "candidatures", offre: o.id }) : lienSalarie({ onglet: "mon-equipe", offre: o.id })} className="text-accent underline underline-offset-2">
                    Voir les candidatures
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {d.analyse && (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <Etiquette icone={Radar} ton="accent">
              {LIBELLES_STATUT_ANALYSE[d.analyse.statut]}
            </Etiquette>
            <span className="text-texte-2">
              le {dateFr(d.analyse.demandeeLe)}
              {d.analyse.demandeePar && ` par ${d.analyse.demandeePar}`} · résultats fournis par le Lot 3 (analyse de compatibilité interne)
            </span>
          </p>
        )}
      </article>

      <div className="space-y-6">
        {actions}
        <Carte titre="Historique" id="titre-historique-demande">
          <ol className="space-y-3 text-sm">
            {historique.map((h) => (
              <li key={h.id} className="border-l-2 border-bord pl-3">
                <p className="flex items-center gap-1.5 font-medium">
                  <History size={14} aria-hidden="true" />
                  {LIBELLES_ACTION[h.action] ?? h.action}
                </p>
                {(h.ancienneValeur || h.nouvelleValeur) && (
                  <p className="text-texte-2">
                    {h.ancienneValeur ?? "—"} → {h.nouvelleValeur ?? "—"}
                  </p>
                )}
                {h.commentaire && <p className="whitespace-pre-line text-texte-2">« {h.commentaire} »</p>}
                <p className="text-xs text-texte-2">
                  {h.auteur} · {dateHeureFr(h.creeLe)}
                </p>
              </li>
            ))}
            {historique.length === 0 && <li className="text-texte-2">Aucune action enregistrée.</li>}
          </ol>
        </Carte>
      </div>
    </div>
  );
}
