import "server-only";
import { verifierAccesIndicateursRh } from "@/core/auth/indicateurs";
import { aujourdhuiParis } from "@/core/outils";
import { entretiensMigres, lireAcces } from "./droits";
import { requeteCampagnes } from "./lecture";
import { avancement, estEnRetard } from "./types";

export type IndicateursEntretiens = {
  /** Campagnes ouvertes aujourd'hui, dont celles dont la clôture est dépassée alors qu'il reste des entretiens à signer. */
  ouvertes: number;
  enRetard: number;
  /** Dossiers attendus des campagnes ouvertes. */
  dossiers: number;
  signes: number;
  /** Part de dossiers signés, arrondie à l'inférieur ; null sans dossier attendu. */
  avancement: number | null;
  /** Écran du module ouvert à ce compte. */
  lien: string;
};

/**
 * Avancement des campagnes ouvertes, pour le tableau de bord de la Vue globale. Des totaux seulement : ni nom, ni note, ni potentiel ;
 * la matrice 9-box reste dans le module, pour RH_ADMIN.
 */
export async function lireIndicateursEntretiens(): Promise<IndicateursEntretiens> {
  await verifierAccesIndicateursRh();
  if (!(await entretiensMigres())) throw new Error("Migration 0043 non appliquée.");
  const [acces, campagnes] = await Promise.all([lireAcces(), requeteCampagnes()]);
  const aujourdhui = aujourdhuiParis();
  const ouvertes = campagnes.filter((c) => c.statut === "OUVERTE");
  const dossiers = ouvertes.reduce((n, c) => n + c.total, 0);
  const signes = ouvertes.reduce((n, c) => n + c.nombres.SIGNE, 0);
  return {
    ouvertes: ouvertes.length,
    enRetard: ouvertes.filter((c) => estEnRetard(c, aujourdhui)).length,
    dossiers,
    signes,
    avancement: dossiers ? avancement({ signes, total: dossiers }) : null,
    lien: acces.campagnes ? "/entretiens?onglet=campagnes" : acces.equipe ? "/entretiens?onglet=equipe" : "/entretiens",
  };
}
