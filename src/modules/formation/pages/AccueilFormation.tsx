import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BookOpenCheck, ClipboardList, Gauge, Lightbulb, ListChecks, Radar, Route, Settings2, Users } from "lucide-react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { lancerAutomatismes } from "../donnees/automatismes";
import { lireDemandesNotes } from "../donnees/competences";
import { lireBesoinsAValider } from "../donnees/suivi";
import { Besoins } from "../composants/suivi/Besoins";
import { Budget } from "../composants/suivi/Budget";
import { Suivi } from "../composants/suivi/Suivi";
import { Competences } from "../composants/competences/Competences";
import { lireFiche } from "../donnees/catalogue";
import { lireAcces, type AccesFormation } from "../donnees/droits";
import { droitsVisite, ecranAffiche } from "../donnees/ecran";
import { construireVisite } from "../donnees/fichesUtilisation";
import type { OngletFormation, ParamsFormation } from "../donnees/liens";
import { lirePropositionsAValider } from "../donnees/propositions";
import { Catalogue } from "../composants/Catalogue";
import { EnTete, Onglets } from "../composants/EnTete";
import { Equipe } from "../composants/Equipe";
import { FicheFormation } from "../composants/FicheFormation";
import { Gestion } from "../composants/gestion/Gestion";
import { MesDemandes } from "../composants/MesDemandes";
import { Propositions } from "../composants/Propositions";
import { CARTE } from "../composants/styles";
import { VisiteGuidee } from "../composants/VisiteGuidee";

export const metadata: Metadata = { title: "Formation" };

/**
 * Accueil du module Formation (une seule route, `/formation`).
 * Lot 1 – Catalogue Formation :
 *   - tous les salariés (stagiaires, alternants, freelances compris) : Catalogue, Mes demandes, Propositions ;
 *   - managers : + Mon équipe (demandes de leurs collaborateurs directs) ;
 *   - équipe formation habilitée (`formation_equipe` RESPONSABLE, GESTIONNAIRE ; PARAMETRAGE pour les seules listes) : + Gestion.
 * Lot 2 – Besoins (managers et équipe formation ; le collaborateur suit les siens dans « Mes formations »), Suivi (Mes formations, Mon équipe, Pilotage), Budget (managers, RH, paie, comptabilité).
 * Lot 3 – Compétences (mes compétences, tableau, cartographie, radar, analyses, validations, référentiel).
 * Un onglet non autorisé forcé dans l'adresse renvoie vers le catalogue.
 */
export default async function AccueilFormation({ searchParams }: { searchParams: Promise<ParamsFormation & { reinit?: string; envoi?: string }> }) {
  const [acces, params] = await Promise.all([lireAcces(), searchParams]);
  const onglet = (params.onglet ?? "catalogue") as OngletFormation;
  // Matrice des droits (CF-58, BS-01, BS-47) : « Gestion » réservée à l'équipe formation habilitée (gestion du catalogue
  // ou paramétrage des listes ; le rôle BUDGET n'y a pas accès) ; « Besoins » affiché aux managers et à l'équipe formation.
  // Le collaborateur suit ses besoins depuis « Mes formations » ; la fiche d'un besoin reste ouvrable par lien direct
  // (notifications), lireBesoin() n'en montrant que ce que son profil autorise.
  const pilotageBesoins = acces.manager || acces.gestion;
  const autorises: Record<OngletFormation, boolean> = {
    catalogue: true,
    demandes: true,
    propositions: true,
    equipe: acces.manager,
    gestion: acces.gestion || acces.parametrage,
    besoins: pilotageBesoins || params.vue === "mes" || Number(params.besoin) > 0,
    suivi: true,
    budget: acces.manager || acces.budget,
    competences: true,
  };
  // Écran ouvert par la visite guidée : lecture seule, les automatismes (idempotents) attendront la prochaine ouverture ordinaire.
  const visite = params.visite === "1";
  if (!(onglet in autorises) || !autorises[onglet]) redirect(visite ? "/formation?visite=1" : "/formation");
  // Seul le démarrage des modules échus est attendu (une fois par jour) : états et compteurs en dépendent. Rappels et relances suivent la page.
  if (!visite) await lancerAutomatismes(acces.utilisateur.id, acces.gestion);
  const [propositions, besoinsAValider, notes] = await Promise.all([lirePropositionsAValider(acces), lireBesoinsAValider(acces), lireDemandesNotes(acces)]);
  const aValider = propositions.length;

  const onglets = [
    { cle: "catalogue", libelle: "Catalogue", icone: BookOpenCheck },
    { cle: "demandes", libelle: "Mes demandes", icone: ClipboardList },
    ...(pilotageBesoins ? [{ cle: "besoins", libelle: "Besoins", icone: ListChecks, compteur: besoinsAValider.length }] : []),
    { cle: "suivi", libelle: pilotageBesoins ? "Suivi" : "Mes formations", icone: Route },
    ...(autorises.budget ? [{ cle: "budget", libelle: "Budget", icone: Gauge }] : []),
    { cle: "competences", libelle: "Compétences", icone: Radar, compteur: notes.aValider.length },
    { cle: "propositions", libelle: "Propositions e-learning", icone: Lightbulb, compteur: aValider },
    ...(autorises.equipe ? [{ cle: "equipe", libelle: "Mon équipe", icone: Users }] : []),
    ...(autorises.gestion ? [{ cle: "gestion", libelle: "Gestion", icone: Settings2 }] : []),
  ].map((o) => ({ ...o, href: o.cle === "catalogue" ? "/formation" : `/formation?onglet=${o.cle}`, actif: o.cle === onglet || (!pilotageBesoins && onglet === "besoins" && o.cle === "suivi") }));

  const ecran = ecranAffiche(acces, onglet, params, besoinsAValider.length);
  const idFormation = Number(params.formation);
  const idProposition = Number(params.proposition);
  let contenu: React.ReactNode;
  const fiche = onglet === "catalogue" && Number.isSafeInteger(idFormation) && idFormation > 0;
  if (fiche) contenu = <Fiche id={idFormation} acces={acces} />;
  else if (onglet === "demandes") contenu = <MesDemandes acces={acces} />;
  else if (onglet === "propositions")
    contenu = <Propositions acces={acces} idProposition={Number.isSafeInteger(idProposition) && idProposition > 0 ? idProposition : null} nouvelle={params.nouvelle === "1"} envoi={params.envoi} />;
  else if (onglet === "equipe") contenu = <Equipe acces={acces} />;
  else if (onglet === "gestion") contenu = <Gestion acces={acces} params={params} />;
  else if (onglet === "besoins") contenu = <Besoins acces={acces} params={params} />;
  else if (onglet === "suivi") contenu = <Suivi acces={acces} params={params} />;
  else if (onglet === "budget") contenu = <Budget acces={acces} params={params} />;
  else if (onglet === "competences") contenu = <Competences acces={acces} params={params} />;
  else contenu = <Catalogue acces={acces} params={params} />;

  return (
    <div className="max-w-7xl min-w-0">
      <EnTete sousTitre="Catalogue, besoins et suivi des formations, budget et référentiel de compétences">
        <VisiteGuidee etapes={construireVisite(droitsVisite(acces), ecran)} page={ecran} />
      </EnTete>
      <Onglets onglets={onglets} />
      {/* Clé : un autre onglet, ou la fiche d'une formation, affiche le squelette ; un filtre garde l'écran en place. */}
      <Suspense key={fiche ? `fiche-${idFormation}` : onglet} fallback={<ChargementContenu />}>
        {contenu}
      </Suspense>
    </div>
  );
}

async function Fiche({ id, acces }: { id: number; acces: AccesFormation }) {
  const fiche = await lireFiche(id, acces);
  if (!fiche) return <p className={`${CARTE} text-sm`}>Formation introuvable ou non disponible.</p>;
  return <FicheFormation f={fiche} acces={acces} retour="/formation" />;
}
