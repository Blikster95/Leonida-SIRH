import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ArrowLeft, CheckCircle2, ChevronRight, FilePlus2, PenLine } from "lucide-react";
import { service, SERVICES } from "@/core/auth/identite";
import { lireDemande, lireMesDemandes } from "../../donnees/demandes";
import type { AccesRecrutement } from "../../donnees/droits";
import { lienSalarie, type ParamsRecrutement } from "../../donnees/liens";
import { lireReferentielCompetences } from "../../donnees/offres";
import { lireParametresPilotage } from "../../donnees/parametresPilotage";
import { lireEquipesDemande } from "../../donnees/perimetre";
import { STATUTS_DEMANDE_MODIFIABLES, type DemandeDetail, type SaisieDemande } from "../../donnees/typesPilotage";
import { BOUTON_PRINCIPAL } from "../production/FormAction";
import { SupprimerBrouillon } from "./ActionsDemande";
import { DetailDemande } from "./DetailDemande";
import { FormulaireDemande } from "./FormulaireDemande";
import { PiecesJointesObjet } from "./PiecesJointesObjet";
import { BadgeActionAttendue, BadgeDemande, BadgePriorite, dateFr, Vide } from "./Statuts";
import { idPositif } from "@/core/outils";

const vierge = (idEquipe: number, codeService: string): SaisieDemande => ({
  intitule: "",
  idManagerEquipe: String(idEquipe),
  codeService,
  lieu: "",
  typeContrat: "",
  nbPostes: "1",
  motif: "",
  motifPrecision: "",
  datePrisePoste: "",
  missions: "",
  competences: [],
  qualifications: "",
  niveauExperience: "",
  priorite: "NORMALE",
  justification: "",
  informations: "",
});

const depuis = (d: DemandeDetail): SaisieDemande => ({
  intitule: d.intitule,
  idManagerEquipe: String(d.idManagerEquipe),
  codeService: d.codeService,
  lieu: d.lieu,
  typeContrat: d.typeContrat,
  nbPostes: String(d.nbPostes),
  motif: d.motif,
  motifPrecision: d.motifPrecision ?? "",
  datePrisePoste: d.datePrisePoste ?? "",
  missions: d.missions,
  competences: d.competences,
  qualifications: d.qualifications,
  niveauExperience: d.niveauExperience ?? "",
  priorite: d.priorite,
  justification: d.justification,
  informations: d.informations,
});

/**
 * Onglet Besoin (L2-B) : mes demandes (périmètre hiérarchique), création, brouillons, suivi des statuts,
 * réponse à un complément ou à un refus. Mobile d'abord.
 */
export async function OngletBesoin({ acces, params }: { acces: AccesRecrutement; params: ParamsRecrutement }) {
  const idDemande = idPositif(params.demande);
  const nouvelle = params.nouvelle === "1";
  const modifier = params.statut === "modifier";

  if (nouvelle || idDemande) {
    const d = idDemande ? await lireDemande(idDemande, acces, false) : null;
    const retour = (
      <Link href={lienSalarie({ onglet: "besoin" })} className="mb-4 inline-flex h-10 items-center gap-1.5 text-sm text-texte-2 hover:text-texte">
        <ArrowLeft size={16} aria-hidden="true" />
        Mes demandes
      </Link>
    );
    if (idDemande && !d)
      return (
        <div>
          {retour}
          <Vide>Demande introuvable ou hors de votre périmètre.</Vide>
        </div>
      );
    const auteur = !d || d.idDemandeur === acces.utilisateur.id;
    const editable = auteur && (!d || STATUTS_DEMANDE_MODIFIABLES.includes(d.statut));
    if (nouvelle || (d && editable && (modifier || d.statut === "BROUILLON"))) {
      const [equipes, competences, pj] = await Promise.all([lireEquipesDemande(acces.utilisateur.id, acces.production), lireReferentielCompetences(), lireParametresPilotage()]);
      const services = Object.keys(SERVICES).map((code) => ({ code, libelle: service(code).libelle }));
      const moi = equipes.find((e) => e.id === acces.utilisateur.id);
      return (
        <section aria-labelledby="titre-formulaire-demande" className="max-w-3xl">
          {retour}
          <h2 id="titre-formulaire-demande" className="mb-1 font-titre text-xl font-semibold">
            {d ? (d.statut === "BROUILLON" ? `Brouillon ${d.reference}` : `Compléter la demande ${d.reference}`) : "Créer une demande de recrutement"}
          </h2>
          {d && d.statut === "BROUILLON" && (
            <div className="mb-4 flex flex-wrap gap-3">
              <SupprimerBrouillon id={d.id} />
            </div>
          )}
          <div className="rounded-2xl border border-bord bg-surface p-5 sm:p-6">
            <FormulaireDemande
              key={d?.id ?? "nouvelle"}
              id={d?.id ?? null}
              initial={d ? depuis(d) : vierge(moi?.id ?? acces.utilisateur.id, moi?.codeService ?? acces.utilisateur.code_service)}
              equipes={equipes}
              services={services}
              competences={competences}
              renvoi={!!d && d.statut !== "BROUILLON"}
              commentaireRh={d?.commentaireRh ?? null}
              piecesJointes={{ formats: pj.pjFormats, tailleMaxKo: pj.pjTailleMaxKo, max: pj.pjMaxParObjet }}
              versProduction={acces.production}
            />
          </div>
          {d && (
            <div className="mt-6">
              <PiecesJointesObjet objet="DEMANDE" id={d.id} acces={acces} />
            </div>
          )}
        </section>
      );
    }
    return (
      <div>
        {retour}
        {params.retour === "envoyee" && (
          <p role="status" className="mb-4 flex items-start gap-2 rounded-xl border border-[#2EC48F]/70 p-3 text-sm">
            <CheckCircle2 size={18} aria-hidden="true" className="shrink-0 text-[#7be0b9] [[data-theme=clair]_&]:text-[#146c4c]" />
            Accusé de réception : votre demande {d!.reference} est transmise à l’équipe recrutement. Vous serez notifié·e de sa décision.
          </p>
        )}
        {params.retour === "brouillon" && (
          <p role="status" className="mb-4 text-sm text-texte-2">
            Brouillon {d!.reference} enregistré.
          </p>
        )}
        <DetailDemande
          d={d!}
          rh={false}
          pieces={<PiecesJointesObjet objet="DEMANDE" id={d!.id} acces={acces} />}
          actions={
            editable && d!.statut !== "BROUILLON" ? (
              <div data-tour="recrutement-demande-repondre" className="rounded-2xl border border-alerte/70 bg-surface p-5">
                <p className="mb-3 text-sm">L’équipe recrutement attend votre réponse. Complétez la demande puis renvoyez-la.</p>
                <Link href={lienSalarie({ onglet: "besoin", demande: d!.id, statut: "modifier" })} className={BOUTON_PRINCIPAL}>
                  <PenLine size={16} aria-hidden="true" />
                  Répondre et renvoyer
                </Link>
              </div>
            ) : null
          }
        />
      </div>
    );
  }

  const demandes = await lireMesDemandes(acces);
  const aAgir = demandes.filter((d) => d.idDemandeur === acces.utilisateur.id && (d.statut === "COMPLEMENT" || d.statut === "REFUSEE" || d.statut === "BROUILLON"));
  return (
    <section aria-labelledby="titre-besoin" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titre-besoin" className="font-titre text-lg font-semibold">
          Mes demandes de recrutement
        </h2>
        <Link href={lienSalarie({ onglet: "besoin", nouvelle: true })} data-tour="recrutement-besoin-creer" className={BOUTON_PRINCIPAL}>
          <FilePlus2 size={16} aria-hidden="true" />
          Créer une demande de recrutement
        </Link>
      </div>
      {params.retour === "supprime" && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-[#2EC48F]/70 p-3 text-sm">
          <CheckCircle2 size={18} aria-hidden="true" className="shrink-0 text-[#7be0b9] [[data-theme=clair]_&]:text-[#146c4c]" />
          Le brouillon a été supprimé.
        </p>
      )}
      <p role="status" className="text-sm text-texte-2">
        {demandes.length === 0
          ? "Aucune demande pour le moment."
          : `${demandes.length} demande(s) dans votre périmètre${aAgir.length ? `, dont ${aAgir.length} attendant une action de votre part` : ""}.`}
      </p>
      {demandes.length === 0 ? (
        <Vide>Créez votre première demande : elle sera transmise à l’équipe recrutement après envoi.</Vide>
      ) : (
        <ul data-tour="recrutement-besoin-liste" className="space-y-2">
          {demandes.map((d) => {
            const action = d.idDemandeur === acces.utilisateur.id && (d.statut === "COMPLEMENT" || d.statut === "REFUSEE");
            return (
              <li key={d.id}>
                <Link
                  href={lienSalarie({ onglet: "besoin", demande: d.id })}
                  className={`flex items-center gap-3 rounded-2xl border bg-surface p-4 hover:bg-surface-2 ${action ? "border-alerte/70" : "border-bord"}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{d.intitule}</span>
                    <span className="block text-xs text-texte-2">
                      {d.reference} · {service(d.codeService).libelle} · équipe de {d.managerEquipe} · créée le {dateFr(d.creeLe)}
                    </span>
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      <BadgeDemande statut={d.statut} />
                      <BadgePriorite priorite={d.priorite} />
                      {action && <BadgeActionAttendue>Votre réponse est attendue</BadgeActionAttendue>}
                    </span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-texte-2" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
