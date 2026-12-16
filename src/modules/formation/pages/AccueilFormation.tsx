import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookOpenCheck, ClipboardList, Lightbulb, Settings2, Users } from "lucide-react";
import { relancerPropositions } from "../donnees/actionsPropositions";
import { lireFiche } from "../donnees/catalogue";
import { lireAcces } from "../donnees/droits";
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

export const metadata: Metadata = { title: "Formation" };

/**
 * Accueil du module Formation (une seule route, `/formation`), Lot 1 – Catalogue Formation :
 *   - tous les salariés (stagiaires, alternants, freelances compris) : Catalogue, Mes demandes, Propositions ;
 *   - managers : + Mon équipe (demandes de leurs collaborateurs directs) ;
 *   - équipe formation (`formation_equipe`) : + Gestion (catalogue, sessions, listes, export, suivi).
 * Un onglet non autorisé forcé dans l'adresse renvoie vers le catalogue.
 */
export default async function AccueilFormation({ searchParams }: { searchParams: Promise<ParamsFormation & { reinit?: string; envoi?: string }> }) {
  const [acces, params] = await Promise.all([lireAcces(), searchParams]);
  const onglet = (params.onglet ?? "catalogue") as OngletFormation;
  const autorises: Record<OngletFormation, boolean> = {
    catalogue: true,
    demandes: true,
    propositions: true,
    equipe: acces.manager,
    gestion: acces.roleEquipe !== null,
  };
  if (!(onglet in autorises) || !autorises[onglet]) redirect("/formation");
  // Une relance qui échoue ne bloque jamais l’affichage du module.
  if (acces.gestion) await relancerPropositions().catch((e) => console.error("Relance Formation impossible :", e instanceof Error ? e.message : e));
  const aValider = (await lirePropositionsAValider(acces)).length;

  const onglets = [
    { cle: "catalogue", libelle: "Catalogue", icone: BookOpenCheck },
    { cle: "demandes", libelle: "Mes demandes", icone: ClipboardList },
    { cle: "propositions", libelle: "Propositions e-learning", icone: Lightbulb, compteur: aValider },
    ...(autorises.equipe ? [{ cle: "equipe", libelle: "Mon équipe", icone: Users }] : []),
    ...(autorises.gestion ? [{ cle: "gestion", libelle: "Gestion", icone: Settings2 }] : []),
  ].map((o) => ({ ...o, href: o.cle === "catalogue" ? "/formation" : `/formation?onglet=${o.cle}`, actif: o.cle === onglet }));

  const idFormation = Number(params.formation);
  const idProposition = Number(params.proposition);
  let contenu: React.ReactNode;
  if (onglet === "catalogue" && Number.isSafeInteger(idFormation) && idFormation > 0) {
    const fiche = await lireFiche(idFormation, acces);
    contenu = fiche ? <FicheFormation f={fiche} acces={acces} retour="/formation" /> : <p className={`${CARTE} text-sm`}>Formation introuvable ou non disponible.</p>;
  } else if (onglet === "demandes") contenu = <MesDemandes acces={acces} />;
  else if (onglet === "propositions")
    contenu = <Propositions acces={acces} idProposition={Number.isSafeInteger(idProposition) && idProposition > 0 ? idProposition : null} nouvelle={params.nouvelle === "1"} envoi={params.envoi} />;
  else if (onglet === "equipe") contenu = <Equipe acces={acces} />;
  else if (onglet === "gestion") contenu = <Gestion acces={acces} params={params} />;
  else contenu = <Catalogue acces={acces} params={params} />;

  return (
    <div className="max-w-7xl">
      <EnTete sousTitre="Catalogue des formations, demandes d’inscription et modules e-learning internes" />
      <Onglets onglets={onglets} />
      {contenu}
    </div>
  );
}
