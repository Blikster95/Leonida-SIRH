import { LIBELLES_STATUT, type Statut } from "../donnees/types";

/** Couleurs normalisées des statuts (pastille, fond et contour du badge). */
const COULEURS: Record<Statut, string> = {
  BROUILLON: "#a3abcd",
  EN_ATTENTE: "#ffbd62",
  VALIDEE: "#2ee6a6",
  REFUSEE: "#ff4d6d",
  ANNULEE: "#6b75a5",
};

export function BadgeStatut({ statut }: { statut: Statut }) {
  return <Badge couleur={COULEURS[statut]}>{LIBELLES_STATUT[statut]}</Badge>;
}

/** Annulation d'une demande validée, en attente de décision. Corail : distinct de l'ambre d'une demande « En attente ». */
export const BadgeAnnulation = ({ libelle = "Annulation en attente" }: { libelle?: string }) => <Badge couleur="#ff7a59">{libelle}</Badge>;

function Badge({ couleur: c, children }: { couleur: string; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-texte"
      style={{ borderColor: `${c}80`, backgroundColor: `${c}26` }}
    >
      <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: c }} />
      {children}
    </span>
  );
}
