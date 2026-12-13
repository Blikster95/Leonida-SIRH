/** Types de l'organigramme « Mon équipe » / « Équipe », partagés serveur / navigateur. */

export type MembreEquipe = { id: number; nom: string; prenom: string; intitule_poste: string; code_service: string };

export type Equipe = {
  /** Salarié sur lequel l'organigramme est centré. */
  salarie: MembreEquipe;
  /** Manager (N+1), null pour un salarié sans manager (direction, top-manager). */
  manager: MembreEquipe | null;
  /** Autres salariés présents rattachés au même manager. */
  collegues: MembreEquipe[];
  /** Salariés présents encadrés par le salarié (N-1). */
  encadres: MembreEquipe[];
  rh: MembreEquipe | null;
  rrh: MembreEquipe | null;
  /** Salarié connecté : aucune action « Envoyer un mail » vers soi-même. */
  idConnecte: number;
};

/** Messagerie interne : nouveau message, destinataire pré-rempli dans « À ». */
export const lienMail = (id: number) => `/mes-echanges?nouveau=1&a=${id}`;
