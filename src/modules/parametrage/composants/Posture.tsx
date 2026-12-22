import { lirePosture, type Controle, type EtatControle } from "../donnees/posture";
import { CarteVerre } from "./CarteVerre";
import { EntetesHttp } from "./EntetesHttp";

const ETATS: Record<EtatControle, { libelle: string; classe: string }> = {
  ACTIF: { libelle: "Actif", classe: "border-emerald-500/50 bg-emerald-500/10" },
  A_VERIFIER: { libelle: "À vérifier", classe: "border-orange-400/60 bg-orange-400/15" },
  INFO: { libelle: "Facultatif", classe: "border-bord bg-surface-2" },
};

/** Cartes d'état, communes à la synthèse et au sous-onglet RGPD. */
export function ListeControles({ controles, ...attributs }: { controles: Controle[]; "data-tour"?: string }) {
  return (
    <ul {...attributs} className="scroll-mt-20 grid gap-4 md:grid-cols-2">
      {controles.map((c) => (
        <li key={c.titre}>
          <CarteVerre className="h-full p-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-medium">{c.titre}</h3>
              <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${ETATS[c.etat].classe}`}>{ETATS[c.etat].libelle}</span>
            </div>
            <p className="mt-2 text-sm">{c.valeur}</p>
            <p className="mt-1 text-xs text-texte-2">{c.detail}</p>
          </CarteVerre>
        </li>
      ))}
    </ul>
  );
}

/** Synthèse des contrôles : uniquement des valeurs lues sur le serveur, en base ou dans une vraie réponse HTTP. */
export async function Posture() {
  const controles = await lirePosture();
  return (
    <div className="space-y-4">
      <ListeControles data-tour="param-cyber-synthese" controles={controles} />
      <EntetesHttp />
    </div>
  );
}
