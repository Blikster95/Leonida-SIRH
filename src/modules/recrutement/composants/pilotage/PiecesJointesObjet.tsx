import type { AccesRecrutement } from "../../donnees/droits";
import { lireParametresPilotage } from "../../donnees/parametresPilotage";
import { droitsPiecesJointes, listerPiecesJointes, type ObjetPieceJointe } from "../../donnees/piecesJointes";
import { PiecesJointes } from "./PiecesJointes";

const AIDES: Record<ObjetPieceJointe, string> = {
  DEMANDE: "Fiche de poste, organigramme ou tout document utile. Visible du manager de l’équipe et de l’équipe recrutement.",
  OFFRE: "Documents internes de l’offre (fiche de poste, grille…). Réservés à l’équipe recrutement.",
  CANDIDATURE: "CV, lettre et autres documents. Le manager du périmètre ne voit que le CV et la lettre.",
};

/** Pièces jointes d'un objet, droits recalculés côté serveur ; rien n'est rendu si l'objet est invisible. */
export async function PiecesJointesObjet({ objet, id, acces, titre }: { objet: ObjetPieceJointe; id: number; acces: AccesRecrutement; titre?: string }) {
  const droits = await droitsPiecesJointes(objet, id, acces);
  if (!droits?.lire) return null;
  const [pieces, p] = await Promise.all([listerPiecesJointes(objet, id), lireParametresPilotage()]);
  return (
    <PiecesJointes
      objet={objet}
      id={id}
      titre={titre}
      aide={AIDES[objet]}
      pieces={pieces.map((x) => ({ ...x, supprimable: droits.supprimerTout || (droits.ajouter && x.idAuteur === acces.utilisateur.id) }))}
      peutAjouter={droits.ajouter}
      formats={p.pjFormats}
      tailleMaxKo={p.pjTailleMaxKo}
    />
  );
}
