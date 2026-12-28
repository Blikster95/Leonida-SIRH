import "server-only";
import { redirect } from "next/navigation";
import { aujourdhuiParis } from "@/core/outils";
import { lireRecapitulatifMensuel, type LigneRecapitulatif } from "@/workflows/variables-mensuelles";
import { lireAccesVueGlobale } from "./droits";
import { COLONNES, estMois, lireListe, type Colonne, type Option, type ParametresRecapitulatif, type Selection } from "./selectionRecapitulatif";
import { lireLibellesServices } from "./tableauBord";

export type LigneAffichee = Pick<LigneRecapitulatif, "id" | "nom" | "prenom" | "service" | "finContrat"> & {
  /** Dans l'ordre des colonnes cochées. */
  valeurs: number[];
};

export type Recapitulatif = {
  /** Subordonnés directs de ce manager ; null : toute l'entreprise. */
  equipe: number | null;
  selection: Selection;
  /** Paramètres de l'adresse écartés car inconnus. */
  ignores: string[];
  services: Option[];
  colonnes: Colonne[];
  /** Colonnes cochées, dans l'ordre. */
  affichees: Colonne[];
  lignes: LigneAffichee[];
  totaux: number[];
  /** Salariés ayant au moins une valeur dans les colonnes cochées. */
  avecVariables: number;
  /** Ventilation des heures sup impossible ou incomplète. */
  alerte: string | null;
};

const TAUX = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/** Récapitulatif de l'adresse : même lecture pour l'écran et les exports. Le calcul vient de la GTA, par le workflow. RH : toute l'entreprise ; manager : son équipe directe, sans choix possible. */
export async function lireRecapitulatif(p: ParametresRecapitulatif): Promise<Recapitulatif> {
  const perimetre = (await lireAccesVueGlobale())?.recapitulatif;
  if (!perimetre) redirect("/accueil");
  const ignores: string[] = [];
  const moisDemande = p.mois === "" ? undefined : p.mois;
  if (moisDemande !== undefined && !estMois(moisDemande)) ignores.push("mois");
  const mois = estMois(moisDemande) ? moisDemande : aujourdhuiParis().slice(0, 7);
  const [recap, libelles] = await Promise.all([lireRecapitulatifMensuel(mois, perimetre.equipe), lireLibellesServices()]);

  const colonnes: Colonne[] = [
    ...COLONNES,
    ...recap.majorations.map((m) => ({ cle: m.cle, libelle: `HS à ${TAUX.format(m.taux)} %`, unite: "h" as const, detail: m.detail })),
  ];
  // Un service du Paramétrage sans salarié ce mois-ci reste valable : changer de mois garde le choix.
  const duMois = [...new Set(recap.lignes.map((l) => l.service))];
  const libelle = (code: string) => libelles.get(code) ?? code;
  const codes = [...new Set([...duMois, ...libelles.keys()])].sort((a, b) => libelle(a).localeCompare(libelle(b), "fr"));
  const toutServices = p.services === undefined || p.services === "";
  const choixServices = lireListe(p.services, toutServices ? codes.filter((c) => duMois.includes(c)) : codes);
  const choixColonnes = lireListe(p.colonnes, colonnes.map((c) => c.cle));
  if (choixServices.ignore) ignores.push("services");
  if (choixColonnes.ignore) ignores.push("colonnes");

  const affichees = colonnes.filter((c) => choixColonnes.valeurs.includes(c.cle));
  const valeur = (l: LigneRecapitulatif, cle: string) => l.majorees[cle] ?? (l[cle as (typeof COLONNES)[number]["cle"]] as number);
  const lignes = recap.lignes
    .filter((l) => choixServices.valeurs.includes(l.service))
    .map((l) => ({ id: l.id, nom: l.nom, prenom: l.prenom, service: l.service, finContrat: l.finContrat, valeurs: affichees.map((c) => valeur(l, c.cle)) }));
  return {
    equipe: perimetre.equipe,
    selection: { mois, services: choixServices.valeurs, colonnes: affichees.map((c) => c.cle) },
    ignores,
    services: codes.filter((c) => duMois.includes(c) || (!toutServices && choixServices.valeurs.includes(c))).map((c) => ({ valeur: c, libelle: libelle(c) })),
    colonnes,
    affichees,
    lignes,
    totaux: affichees.map((_, i) => lignes.reduce((t, l) => t + l.valeurs[i], 0)),
    avecVariables: lignes.filter((l) => l.valeurs.some((v) => v > 0)).length,
    alerte: recap.alerte,
  };
}
