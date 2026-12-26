import { Clock } from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { formaterDate, libelleMois, moisCourant, versFermetures, type JourFerme } from "../donnees/calendrier";
import { eligibilites, estFreelance, estStagiaire, sansCompteursCpRtt } from "../donnees/eligibilite";
import {
  disponible,
  lireCumulTransfertsCet,
  lireDemandes,
  lireFavoris,
  lireIdentiteReleve,
  lireProfilEligibilite,
  lireSoldes,
  type IdentiteReleve,
} from "../donnees/lecture";
import { rappelHoraire } from "../donnees/horaires";
import { calculerHypotheses } from "../donnees/idcc1513";
import { lireFermetures, lireHoraireSalarie } from "../donnees/parametrage";
import { calculerTransfertCet } from "../donnees/reglesCet";
import { lireRepos, synchroniserReposSeul, type EtatRepos } from "../donnees/repos";
import { formaterNombre, type Demande, type Soldes } from "../donnees/types";
import { Historique } from "./Historique";
import { consommation, Jauges, periodeEnCours } from "./Jauges";
import { BoutonNouvelleDemande, DemandesInteractives } from "./DemandesInteractives";
import { PlanningUtilisateur, type ParamsPlanning } from "./PlanningUtilisateur";
import { ReleveGta, type CompteurReleve, type DonneesReleve } from "./ReleveGta";
import { db } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";

const CYCLES: Record<string, string> = { "35H": "35H", "39H": "39H", FORFAIT_JOURS: "Forfait jours" };
const JJMMAAAA = { day: "2-digit", month: "2-digit", year: "numeric" } as const;
const periodeCourte = (p: { debut: string; fin: string }) => `${formaterDate(p.debut, JJMMAAAA)} au ${formaterDate(p.fin, JJMMAAAA)}`;

/**
 * Données imprimées sur le relevé GTA : identité, cycle et compteurs calculés comme les jauges.
 * `recuperation` à false (forfait jours) : pas de ligne Récupération, comme à l'écran.
 * `cpRtt` à false (stagiaires et freelances) : ni ligne Congés payés, ni RTT / JDR, ni détail des tranches.
 */
function donneesReleve(
  id: IdentiteReleve,
  s: Soldes,
  repos: EtatRepos,
  demandes: Demande[],
  jours: readonly JourFerme[],
  recuperation: boolean,
  cpRtt: boolean,
  hypotheses: DonneesReleve["hypotheses"],
): DonneesReleve {
  const f = versFermetures(jours);
  const pCp = periodeEnCours(false);
  // RTT et JDR : année civile.
  const pRepos = periodeEnCours(true);
  const compteurs: CompteurReleve[] = [];
  if (cpRtt)
    compteurs.push({
      libelle: "Congés payés",
      unite: "j",
      solde: s.cp,
      attente: s.enAttente.cp,
      disponible: s.cp - s.enAttente.cp,
      consommes: consommation(demandes, "CP", s.cp, pCp, f).consommes,
      periode: periodeCourte(pCp),
    });
  if (cpRtt && repos.droits)
    compteurs.push({
      libelle: repos.cycle === "JDR" ? "Jours de repos (JDR)" : "RTT",
      unite: "j",
      solde: s.rtt,
      attente: s.enAttente.rtt,
      disponible: s.rtt - s.enAttente.rtt,
      consommes: consommation(demandes, "RTT", s.rtt, pRepos, f).consommes,
      periode: periodeCourte(pRepos),
    });
  if (s.cet > 0 || s.enAttente.cet > 0)
    compteurs.push({ libelle: "Compte épargne-temps (CET)", unite: "j", solde: s.cet, attente: s.enAttente.cet, disponible: s.cet - s.enAttente.cet });
  if (recuperation)
    compteurs.push({
      libelle: "Récupération",
      unite: "h",
      solde: s.recupHeures,
      attente: s.enAttente.heuresSup,
      disponible: s.recupHeures,
    });

  return {
    matricule: id.id,
    nomComplet: `${id.prenom} ${nomPropre(id.nom)}`,
    service: service(id.codeService).libelle,
    cycle: id.cycle ? `${CYCLES[id.cycle] ?? id.cycle}${id.libelleCycle ? ` (${id.libelleCycle})` : ""}` : "Non renseigné",
    tempsTravail: `${formaterNombre(s.tauxTempsTravail * 100)} %`,
    dateEntree: id.dateEntree,
    compteurs,
    hypotheses,
    tranches: (cpRtt ? repos.tranches : []).map((t) => ({
      libelle:
        t.compteur === "JDR"
          ? `JDR ${t.periodeDebut.slice(0, 4)}`
          : `RTT ${t.enCours ? "En cours (N)" : "Acquis (N-1)"}, période ${[...new Set([t.periodeDebut.slice(0, 4), t.periodeFin.slice(0, 4)])].join("-")}`,
      solde: t.solde,
      validite: `jusqu'au ${formaterDate(t.expireLe, JJMMAAAA)}`,
    })),
  };
}

/**
 * Onglet par défaut, de haut en bas : compteurs du salarié connecté et nouvelle demande, planning cliquable,
 * puis version écrite des demandes. L'ordre de lecture est celui de l'usage : où j'en suis, quand, quoi.
 */
export async function EspaceUtilisateur({ idCollaborateur, params }: { idCollaborateur: number; params: ParamsPlanning }) {
  // Compteurs RTT / JDR recalculés d'après les périodes de contrat ADP (acquisitions, bascule, péremption).
  const recalcules = await synchroniserReposSeul({ ids: [idCollaborateur] });
  const aujourdhui = aujourdhuiParis();
  const annee = Number(aujourdhui.slice(0, 4));
  const [soldes, demandes, fermetures, profil, repos, identite, transfereCet, horaire] = await Promise.all([
    lireSoldes(idCollaborateur),
    lireDemandes(idCollaborateur),
    lireFermetures(),
    // Profil déjà lu par la page, avant la synchronisation : relu si les compteurs ont changé, ses droits RTT / JDR en dépendent.
    lireProfilEligibilite(idCollaborateur, recalcules ? db() : undefined),
    lireRepos(idCollaborateur),
    lireIdentiteReleve(idCollaborateur),
    lireCumulTransfertsCet(idCollaborateur, annee),
    lireHoraireSalarie(idCollaborateur),
  ]);
  const rappel = rappelHoraire(horaire);
  if (!soldes || !profil || !identite) return <p className="text-sm text-texte-2">Votre fiche salarié est introuvable.</p>;
  // Stagiaires et freelances : suivi uniquement déclaratif, sans CP, RTT ni récupération (compteurs masqués).
  const cpRtt = !sansCompteursCpRtt(profil);
  // Forfait jours, stagiaires et freelances : ni heures supplémentaires ni repos compensateur en heures,
  // le compteur Récupération est masqué.
  const recuperation = cpRtt && !profil.forfaitJours;
  // En-tête : statut à la place du temps de travail et du cycle pour un freelance ou un stagiaire.
  const statut = estFreelance(profil) ? "Prestataire indépendant (Freelance)" : estStagiaire(profil) ? "Stagiaire" : null;
  // Transfert vers le CET : aperçu calculé ici, recalculé sous verrous par `transfererVersCet`.
  // Stagiaires et freelances : carte CET masquée.
  const transfert = calculerTransfertCet({
    profil,
    cp: soldes.cp,
    cpEnAttente: soldes.enAttente.cp,
    tranches: repos.tranches,
    reposEnAttente: soldes.enAttente.rtt,
    cet: soldes.cet,
    dejaTransfere: transfereCet,
    aujourdhui,
  });
  const cet = transfert.etat === "MASQUE" ? null : { transfert, annee, transfere: transfereCet.total };
  // Hypothèses IDCC 1513 du mois en cours : relevé PDF seulement, jamais à l'écran (voir « Infos utiles » pour les repères).
  // Sans objet pour un stagiaire ou un freelance.
  const mois = moisCourant();
  const hypotheses = cpRtt ? { periode: libelleMois(mois), valeurs: calculerHypotheses(demandes, mois, versFermetures(fermetures)) } : null;
  // Un brouillon n'est pas une demande déposée : absent du relevé, qui vaut attestation.
  const deposees = demandes.filter((d) => d.statut !== "BROUILLON");
  const releve = donneesReleve(identite, soldes, repos, demandes, fermetures, recuperation, cpRtt, hypotheses);
  // Favoris par défaut et motifs proposés adaptés au contrat, à l'ancienneté et au solde CET.
  const favoris = await lireFavoris(idCollaborateur, profil);
  const motifs = eligibilites(profil);
  // État vide de « Mes demandes » : freelance (télétravail ou activité), heures sup non autorisées (forfait jours,
  // stagiaire), ou cycle horaire avec heures supplémentaires.
  const aide = `Aucune demande pour l’instant. Utilisez « Nouvelle demande » pour ${
    estFreelance(profil)
      ? "déclarer votre télétravail ou votre activité"
      : motifs.HEURES_SUP.etat !== "ACTIF"
        ? "poser une absence ou déclarer du télétravail"
        : "poser une absence, du télétravail ou des heures supplémentaires"
  }.`;

  const actives = demandes
    .filter((d) => d.statut === "EN_ATTENTE" || d.statut === "VALIDEE")
    .map(({ id, type, dateDebut, demiJourneeDebut, dateFin, demiJourneeFin }) => ({
      id,
      type,
      dateDebut,
      demiJourneeDebut,
      dateFin,
      demiJourneeFin,
    }));

  return (
    <DemandesInteractives
      disponible={disponible(soldes)}
      existantes={actives}
      fermetures={fermetures}
      favoris={favoris}
      eligibilites={motifs}
      dateEmbauche={profil.dateEmbauche}
      consultables={demandes.filter((d) => d.statut === "EN_ATTENTE" || d.statut === "VALIDEE")}
      brouillons={demandes.filter((d) => d.statut === "BROUILLON")}
    >
      <div className="space-y-6">
        <section aria-labelledby="titre-soldes">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="titre-soldes" className="font-titre text-xl font-semibold">
                Mes compteurs
              </h2>
              <p className="text-sm text-texte-2">
                {statut ? (
                  <>Statut : {statut}</>
                ) : (
                  <>
                    Temps de travail : {formaterNombre(soldes.tauxTempsTravail * 100)} %
                    {repos.libelleCycle && <> · Cycle : {repos.libelleCycle}</>}
                  </>
                )}
              </p>
              {rappel && (
                <p data-tour="horaire" className="mt-0.5 flex w-fit items-center gap-1.5 text-xs text-texte-2">
                  <Clock size={13} aria-hidden="true" className="shrink-0 text-accent" />
                  <span className="sr-only">Horaire collectif : </span>
                  {rappel}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ReleveGta releve={releve} demandes={deposees} />
              <BoutonNouvelleDemande />
            </div>
          </div>
          <Jauges soldes={soldes} repos={repos} demandes={demandes} fermetures={fermetures} recuperation={recuperation} cpRtt={cpRtt} cet={cet} />
        </section>

        <PlanningUtilisateur idCollaborateur={idCollaborateur} params={params} />

        <section data-tour="demandes" aria-labelledby="titre-historique" className="scroll-mt-6">
          {/* Titre « Mes demandes » et interrupteur des demandes annulées : voir FiltreHistorique. */}
          <Historique demandes={demandes} aide={aide} />
        </section>
      </div>
    </DemandesInteractives>
  );
}
