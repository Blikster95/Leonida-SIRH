import { FolderOpen, UserRound, Sprout } from "lucide-react";
import { ChargementModule } from "@/core/navigation/ChargementModule";
import { modulesPour } from "@/core/navigation/menu";

const icone = (Icone: typeof UserRound) => <Icone size={16} aria-hidden="true" />;
/** Onglets de l'ADP, les mêmes pour le service RH et RH_ADMIN ; clé : dernier segment de leur adresse. */
const ONGLETS = (modulesPour("RH_ADMIN").find((m) => m.id === "administration-personnel")?.onglets ?? []).map((o) => ({
  cle: o.href.split("/").pop()!,
  libelle: o.libelle,
  icone: icone(o.icone),
}));

/** Squelette des onglets de l'ADP (`loading.tsx`) : titre et onglets réels. */
export const ChargementAdp = () => (
  <ChargementModule className="max-w-7xl" titre="Administration du personnel" sousTitre="Dossiers et informations des salariés" onglets={ONGLETS} />
);

/** Squelette de « Mon dossier » (`loading.tsx`) : titre et onglets réels. */
export const ChargementMonDossier = () => (
  <ChargementModule
    className="max-w-3xl"
    titre="Mon dossier"
    sousTitre="Vos informations administratives et vos pièces justificatives"
    onglets={[
      { cle: "informations", libelle: "Informations", icone: icone(UserRound) },
      { cle: "documents", libelle: "Mes documents", icone: icone(FolderOpen) },
      { cle: "espace", libelle: "Mon espace", icone: icone(Sprout) },
    ]}
  />
);
