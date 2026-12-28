import { FICHES_SIRH } from "@/core/home/fichesUtilisationSirh";
import { normaliser, type FicheSource } from "@/core/assistant/normaliser";
import type { FicheAssistant } from "@/core/assistant/types";
import { FICHES_ADP } from "@/modules/administration-personnel";
import { ADRESSES_COMMUNICATION, FICHES_COMMUNICATION } from "@/modules/communication";
import { FICHES_ENTRETIENS } from "@/modules/entretiens";
import { FICHES_FORMATION } from "@/modules/formation";
import { FICHES_GTA } from "@/modules/gta";
import { FICHES_PARCOURS } from "@/modules/parcours";
import { FICHES_PARAMETRAGE } from "@/modules/parametrage";
import { FICHES_RECRUTEMENT } from "@/modules/recrutement";
import { FICHES_VUE_GLOBALE } from "@/modules/vue-globale";

/*
 * Base de connaissances de l'assistant : toutes les fiches d'utilisation (`fichesUtilisation*.ts`), sans copie. Leurs miroirs
 * `docs/FICHES_UTILISATION_*.md` portent les mêmes textes ; `npm run test:assistant` vérifie qu'ils ne divergent pas.
 * Ajouter un module : exporter ses fiches de son `index.ts` et l'ajouter à `CORPUS`.
 */

const MON_DOSSIER = "/administration/mon-dossier";
const PAGES_ADP: Record<string, string> = {
  "dossiers-personnels": "/administration/dossiers-personnels",
  contrats: "/administration/contrats",
  evenements: "/administration/evenements",
  "protection-sociale": "/administration/protection-sociale",
  annuaire: "/administration/annuaire",
  informations: MON_DOSSIER,
  synthese: `${MON_DOSSIER}?onglet=documents`,
  demandes: `${MON_DOSSIER}?onglet=documents&vue=demandes`,
  depots: `${MON_DOSSIER}?onglet=documents&vue=depots`,
  espace: `${MON_DOSSIER}?onglet=espace`,
};
const ESPACES_ADP = { adp: "Administration du personnel", annuaire: "Annuaire", "mon-dossier": "Mon dossier" };
const ACCUEILS_ADP = { adp: "/administration", annuaire: "/administration/annuaire", "mon-dossier": MON_DOSSIER };

/** Fiches sans adresse dans leur module ; une fiche absente d'ici s'ouvre sur l'accueil de son espace. */
const ADRESSES: Record<string, string> = {
  "gta-espace-manager": "/gta?onglet=manager",
  "gta-espace-expert": "/gta?onglet=expert",
  "gta-infos-utiles": "/gta?onglet=infos",
  "gta-espace-parametrage": "/parametrage?onglet=gta",
  "entretiens-mes-entretiens": "/entretiens?onglet=mes-entretiens",
  "entretiens-mon-equipe": "/entretiens?onglet=equipe",
  "entretiens-campagnes": "/entretiens?onglet=campagnes",
  "entretiens-9box-talents": "/entretiens?onglet=9box",
  "vue-globale-export": "/vue-globale?onglet=export",
  "vue-globale-recapitulatif": "/vue-globale?onglet=recapitulatif",
  "vue-globale-recapitulatif-equipe": "/vue-globale?onglet=recapitulatif",
  "vue-globale-tableau": "/vue-globale?onglet=tableau",
  "vue-globale-tableau-equipe": "/vue-globale?onglet=tableau",
  "parcours-nouvelle-embauche": "/parcours?vue=nouvelle",
  "parcours-sortie": "/parcours?onglet=sortie",
  "parcours-integration": "/parcours?onglet=integration",
  "parcours-integration-suivi": "/parcours?onglet=integration",
};

/** Droits qui ouvrent l'écran à un salarié dont le rôle ne suffit pas à le dire (encadrant de fait, évaluateur désigné, directeur, manager d'une équipe). */
const DROITS: Record<string, string[]> = {
  "gta-espace-manager": ["gta:manager"],
  "gta-espace-expert": ["gta:expert"],
  "entretiens-mon-equipe": ["entretiens:manager"],
  "vue-globale-module": ["vue-globale:tableau", "vue-globale:tableau-equipe"],
  "vue-globale-recapitulatif-equipe": ["vue-globale:recapitulatif-equipe"],
  "vue-globale-tableau": ["vue-globale:tableau"],
  "vue-globale-tableau-equipe": ["vue-globale:tableau-equipe"],
};

/** Sans l'onglet « Besoins » ni le libellé « Suivi », un collaborateur retrouve ces écrans dans « Mes formations ». */
const PILOTES_BESOINS = ["formation:manager", "formation:gestion"];
const MES_FORMATIONS = { sauf: PILOTES_BESOINS, onglet: "Mes formations", chemin: "Formation > Mes formations", href: "/formation?onglet=suivi" };
const VARIANTES_FORMATION: Record<string, FicheAssistant["variante"]> = {
  "formation-besoins-mes": MES_FORMATIONS,
  "formation-besoin": MES_FORMATIONS,
  "formation-suivi-mes": MES_FORMATIONS,
};

/** Les chemins détaillent parfois un second emplacement (« ; pour l'équipe recrutement : … ») : le premier suffit. */
const premierChemin = <F extends FicheSource>(f: F): F => (f.chemin ? { ...f, chemin: f.chemin.split(" ; ")[0] } : f);
const prefixer = (espace: string, droits?: string[]) => droits?.map((d) => `${espace}:${d}`) ?? null;
/** Module à fiches simples : adresse et droits particuliers dans les tables ci-dessus. */
const simples = (espace: string, accueil: string, fiches: FicheSource[]) =>
  fiches.map((f) => normaliser(espace, f, { href: ADRESSES[f.id] ?? accueil, droits: DROITS[f.id] }));

/** Espaces qui ont leurs propres fiches, plus précises que le résumé qu'en donne la fiche SIRH. */
const DETAILLES = new Set(["administration-personnel", "communication", "recrutement", "gta", "entretiens", "formation", "parcours", "vue-globale", "tableau-bord-rh", "parametrage", "mon-dossier", "annuaire"]);

export const CORPUS: FicheAssistant[] = [
  ...FICHES_SIRH.filter((f) => !DETAILLES.has(f.id)).map((f) => normaliser(f.type === "MODULE" ? f.titre : "SIRH", { ...f, chemin: f.titre }, { href: f.route })),
  ...FICHES_ADP.map((f) => normaliser(ESPACES_ADP[f.espace], f, { href: (f.page && PAGES_ADP[f.page]) ?? ACCUEILS_ADP[f.espace] })),
  ...simples("GTA", "/gta", FICHES_GTA),
  ...simples("Entretiens & Performance", "/entretiens", FICHES_ENTRETIENS),
  ...FICHES_FORMATION.map((f) =>
    normaliser("Formation", premierChemin(f), { href: f.adresse ?? "/formation", droits: prefixer("formation", f.droits), variante: VARIANTES_FORMATION[f.id] }),
  ),
  ...FICHES_RECRUTEMENT.map((f) => normaliser("Recrutement", premierChemin(f), { href: f.adresse ?? "/recrutement", droits: prefixer("recrutement", f.droits) })),
  ...simples("Parcours", "/parcours", FICHES_PARCOURS),
  ...simples("Vue globale", "/vue-globale", FICHES_VUE_GLOBALE),
  ...FICHES_COMMUNICATION.map((f) => normaliser("Communication", f, { href: (f.ecran && ADRESSES_COMMUNICATION[f.ecran]) ?? "/communication/tickets" })),
  ...FICHES_PARAMETRAGE.map((f) => normaliser("Paramétrage", f, { href: f.route })),
];
