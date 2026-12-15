/**
 * Référentiels de l'ADP gérés dans Paramétrage > Administration du personnel (migration 0035), partagés
 * serveur / navigateur. Un élément inactif n'est plus proposé à la saisie mais reste affiché sur les fiches.
 */

export type Choix = { code: string; libelle: string; actif: boolean };
export type TypeDocument = Choix & { obligatoire: boolean };
export type RegimeMutuelle = Choix & { avec_option: boolean; avec_famille: boolean };
export type Site = { libelle: string; adresse: string | null; actif: boolean };

export type Referentiels = {
  services: Choix[];
  sites: Site[];
  documents: TypeDocument[];
  tickets: Choix[];
  mutuelle: RegimeMutuelle[];
  prevoyance: Choix[];
  /** Motifs de dispense d'adhésion à la mutuelle (type DISPENSE). */
  motifsDispense: Choix[];
};

/** Libellé d'un code (actif ou non) ; le code lui-même s'il est inconnu. */
export const libelleDe = (liste: readonly Choix[], code: string | null | undefined) =>
  code ? liste.find((c) => c.code === code)?.libelle ?? code : "";

/** Éléments proposés dans un menu : les actifs, plus la valeur actuelle de la fiche même désactivée. */
export const proposes = <T extends Choix>(liste: readonly T[], actuel?: string | null) =>
  liste.filter((c) => c.actif || c.code === actuel);

/** Code valide à l'enregistrement : actif, ou inchangé par rapport à la fiche. */
export const codeAutorise = (liste: readonly Choix[], code: string, actuel?: string | null) =>
  liste.some((c) => c.code === code && (c.actif || c.code === actuel));

/** Libellé d'une option de menu, marqué s'il est désactivé dans le paramétrage. */
export const libelleOption = (c: Choix) => (c.actif ? c.libelle : `${c.libelle} (désactivé)`);
