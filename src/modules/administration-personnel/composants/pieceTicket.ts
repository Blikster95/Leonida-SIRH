import { abandonnerPieceTicket, ajouterMorceauPieceTicket, commencerPieceTicket, finaliserPieceTicket } from "../donnees/actionsTickets";
import { TAILLE_MORCEAU_DOCUMENT } from "../donnees/reglesDocuments";
import { envoyerParMorceaux } from "./fichierDocument";

/**
 * Téléverse la pièce jointe d'un ticket (déclaration, morceaux de 512 Kio, contrôle serveur) et renvoie son identifiant,
 * à transmettre avec le message. En cas d'échec, l'envoi partiel est supprimé et une erreur lisible est levée.
 */
export async function televerserPieceTicket(fichier: File, progression: (p: number) => void): Promise<number> {
  const debut = await commencerPieceTicket(fichier.name, fichier.size);
  if (!debut.ok) throw new Error(debut.erreur);
  try {
    await envoyerParMorceaux(fichier, debut.id, TAILLE_MORCEAU_DOCUMENT, ajouterMorceauPieceTicket, progression);
    const fin = await finaliserPieceTicket(debut.id);
    if (!fin.ok) throw new Error(fin.erreur);
    return debut.id;
  } catch (e) {
    await abandonnerPieceTicket(debut.id).catch(() => {});
    throw new Error(e instanceof Error && e.message ? e.message : "Connexion interrompue pendant l'envoi du fichier.");
  }
}
