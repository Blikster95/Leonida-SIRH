import { ShieldCheck } from "lucide-react";
import { CarteVerre } from "./CarteVerre";
import { TitreBloc } from "./commun";

/** Onglet « Cybersécurité » : emplacement réservé, aucun réglage n'est encore développé. */
export function Cybersecurite() {
  return (
    <section aria-labelledby="titre-cybersecurite">
      <TitreBloc
        id="titre-cybersecurite"
        icone={<ShieldCheck size={20} aria-hidden="true" />}
        titre="Cybersécurité"
        sousTitre="Réglages de sécurité de la plateforme."
      />
      <CarteVerre className="p-6 text-sm text-texte-2">Cet onglet n’est pas encore disponible : aucun réglage n’est à faire ici pour le moment.</CarteVerre>
    </section>
  );
}
