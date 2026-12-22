import { Archive, DatabaseBackup, Scale } from "lucide-react";
import { RGPD } from "../donnees/fichesUtilisation";
import { lireEtatRgpd } from "../donnees/rgpd";
import { CarteVerre } from "./CarteVerre";
import { ListeControles } from "./Posture";
import { EffacementRgpd, ExportRgpdFormulaire } from "./RgpdFormulaires";

const TITRE = "flex items-center gap-2 font-titre text-base font-semibold";
const REGLES = [
  { id: "exceptions", titre: "Quand refuser un effacement (art. 17 §3)", Icone: Scale, lignes: RGPD.exceptions },
  { id: "sauvegardes", titre: "Effacement et sauvegardes", Icone: DatabaseBackup, lignes: RGPD.sauvegardes },
];

/** Sous-onglet « RGPD » : état des garde-fous, exceptions à l'effacement, sauvegardes, export et effacement d'une personne. */
export async function Rgpd({ simulation, doubleAuth }: { simulation: boolean; doubleAuth: boolean }) {
  const controles = await lireEtatRgpd();
  return (
    <div className="space-y-6">
      <section data-tour="param-cyber-rgpd-etat" aria-labelledby="rgpd-etat" className="scroll-mt-20">
        <h3 id="rgpd-etat" className={`mb-3 ${TITRE}`}>
          <Archive size={18} aria-hidden="true" />
          Conservation et garde-fous
        </h3>
        {controles ? (
          <ListeControles controles={controles} />
        ) : (
          <p className="rounded-2xl border border-orange-400/60 bg-orange-400/15 px-4 py-3 text-sm">
            La migration 0048 n&apos;est pas appliquée : les garde-fous RGPD ne sont pas en place.
          </p>
        )}
      </section>

      <div data-tour="param-cyber-rgpd-regles" className="grid scroll-mt-20 gap-4 lg:grid-cols-2">
        {REGLES.map(({ id, titre, Icone, lignes }) => (
          <CarteVerre key={id} as="section" aria-labelledby={`rgpd-${id}`} className="p-5">
            <h3 id={`rgpd-${id}`} className={TITRE}>
              <Icone size={18} aria-hidden="true" />
              {titre}
            </h3>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-texte-2">
              {lignes.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </CarteVerre>
        ))}
      </div>

      {simulation ? (
        <CarteVerre className="p-5 text-sm text-texte-2">Quittez le mode proxy pour exporter ou effacer les données d&apos;une personne.</CarteVerre>
      ) : (
        controles && (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <ExportRgpdFormulaire />
            <EffacementRgpd doubleAuth={doubleAuth} />
          </div>
        )
      )}
    </div>
  );
}
