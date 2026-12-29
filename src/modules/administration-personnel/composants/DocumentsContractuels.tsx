import { LienSurvol } from "@/core/navigation/LienSurvol";
import { aujourdhuiParis } from "@/core/outils";
import { contractuelsDisponibles, lireContractuels, lireSignaturesEnCours } from "../donnees/contractuels";
import { exigerAccesContrats } from "../donnees/contrats";
import { STATUTS_CONTRACTUELS, TYPES_CONTRACTUELS, lienSuiviSignature } from "../donnees/reglesContractuels";
import { formaterJour } from "../donnees/reglesDocuments";
import { LigneContractuel } from "./aLaDemande";

const CARTE = "rounded-2xl border border-bord bg-surface p-5";

/** Contrat et avenants d'un salarié, avec le suivi de leur signature (« Parcours > Intégration », par `src/workflows/suivi-signature.ts`). */
export async function DocumentsContractuels({ salarie }: { salarie: number }) {
  const u = await exigerAccesContrats();
  const [disponible, documents] = await Promise.all([contractuelsDisponibles(), lireContractuels(salarie)]);
  return (
    <section aria-labelledby="titre-contractuels" data-tour="parcours-integration-contrat" className={CARTE}>
      <h3 id="titre-contractuels" className="font-titre text-lg font-semibold">Contrat et avenants</h3>
      <p className="mt-1 text-sm text-texte-2">
        {!disponible
          ? "Disponible une fois la base de données à jour (migration 0065)."
          : documents.length === 0
            ? "Aucun contrat CDI ou CDD, ni avenant de changement de temps de travail, à générer pour ce salarié."
            : "Générez le PDF, faites-le signer, puis marquez-le comme reçu : il est alors rangé dans les documents du salarié."}
      </p>
      {documents.length > 0 && (
        <ul className="mt-1 divide-y divide-bord">
          {documents.map((d) => (
            <LigneContractuel key={d.id ?? `p${d.periode}`} d={d} aujourdhui={aujourdhuiParis()} propre={u.id === salarie} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Documents générés pas encore signés et avenants récents à générer, tous salariés : un avenant concerne souvent quelqu'un dont la période d'essai est finie. */
export async function SignaturesEnCours() {
  const documents = await lireSignaturesEnCours();
  if (documents.length === 0) return null;
  return (
    <section aria-labelledby="titre-signatures" className={`${CARTE} mb-6`}>
      <h2 id="titre-signatures" className="font-titre text-lg font-semibold">Contrats et avenants à faire signer</h2>
      <ul className="mt-2 max-h-80 divide-y divide-bord overflow-y-auto text-sm">
        {documents.map((d) => (
          <li key={d.id ?? `p${d.periode}`}>
            <LienSurvol href={lienSuiviSignature(d.salarie)} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-lg px-2 py-2.5 hover:bg-surface-2">
              <span><span className="font-medium">{d.nom}</span> <span className="text-texte-2">· {TYPES_CONTRACTUELS[d.type].libelle}</span></span>
              <span className={`text-xs ${d.statut === "ENVOYE" ? "text-alerte" : "text-texte-2"}`}>
                {d.id === null ? `À générer · à effet du ${d.effet?.split("-").reverse().join("/")}` : d.statut === "ENVOYE" && d.envoyeLe ? `${STATUTS_CONTRACTUELS.ENVOYE} le ${formaterJour(d.envoyeLe)}` : `${STATUTS_CONTRACTUELS.EN_ATTENTE} · généré le ${formaterJour(d.genereLe!)}`}
              </span>
            </LienSurvol>
          </li>
        ))}
      </ul>
    </section>
  );
}
