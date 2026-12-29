import { FileText, ListChecks } from "lucide-react";
import { lireModeles, modeleRemplacable } from "../donnees/modeles/generation";
import { TYPES_MODELES, variablesDe, type TypeModele } from "../donnees/modeles/variables";
import { exigerRhAdmin } from "../donnees/droits";
import { CarteModele } from "./CarteModele";
import { CarteVerre } from "./CarteVerre";
import { TitreBloc } from "./commun";

const DATE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });

/** « Document » : modèles Word des contrats, avenants et certificats de travail (téléchargement, aperçu, remplacement) et variables disponibles. */
export async function ModelesDocuments() {
  await exigerRhAdmin();
  const types = Object.keys(TYPES_MODELES) as TypeModele[];
  const [modeles, possibles] = await Promise.all([lireModeles(), Promise.all(types.map(modeleRemplacable))]);
  const remplacables = new Set(types.filter((_, i) => possibles[i]));
  // Variable absente de certains modèles : précisée à côté de son nom.
  const parVariable = new Map<string, TypeModele[]>();
  for (const t of types) for (const v of variablesDe(t).flatMap((g) => g.variables)) parVariable.set(v.nom, [...(parVariable.get(v.nom) ?? []), t]);
  const groupes = Map.groupBy(types.flatMap(variablesDe), (g) => g.titre);
  const court: Record<TypeModele, string> = { contrat_cdi: "CDI", contrat_cdd: "CDD", avenant_temps_travail: "avenant", certificat_travail: "certificat" };
  const reserve = (pour: TypeModele[]) => ` (${new Intl.ListFormat("fr").format(pour.map((t) => court[t]))} seulement)`;

  return (
    <div className="space-y-8">
      <section aria-labelledby="titre-modeles" data-tour="param-document-modeles">
        <TitreBloc id="titre-modeles" icone={<FileText size={20} aria-hidden="true" className="text-accent" />} titre="Modèles Word" sousTitre="Ils servent à générer les contrats, avenants et certificats de travail en PDF. L'apprentissage et la professionnalisation passent par un Cerfa." />
        {remplacables.size < types.length && (
          <p role="status" className="mb-3 rounded-xl border border-alerte/50 bg-alerte/10 p-3 text-sm">
            Le remplacement de certains modèles sera possible une fois les migrations 0065 et 0066 appliquées. Les modèles d&apos;origine se consultent dès maintenant.
          </p>
        )}
        <ul className="grid gap-4 lg:grid-cols-2">
          {modeles.map((m) => (
            <CarteModele
              key={m.type}
              type={m.type}
              nomFichier={m.nomFichier}
              origine={m.importe ? `Importé le ${DATE.format(new Date(m.importe.le))}${m.importe.par ? ` par ${m.importe.par}` : ""}` : "Modèle d'origine de l'application, à relire avant usage"}
              remplacable={remplacables.has(m.type)}
            />
          ))}
        </ul>
      </section>

      <section aria-labelledby="titre-variables" data-tour="param-document-variables">
        <TitreBloc
          id="titre-variables"
          icone={<ListChecks size={20} aria-hidden="true" className="text-accent" />}
          titre="Variables disponibles"
          sousTitre="Écrivez-les telles quelles dans Word, avec leurs accolades : chacune est remplacée par sa valeur à la génération."
        />
        <CarteVerre className="grid gap-x-8 gap-y-6 p-5 lg:grid-cols-2">
          {[...groupes].map(([titre, liste]) => {
            // Groupe réservé à certains modèles : précisé une fois, sous son titre.
            const duGroupe = types.filter((t) => variablesDe(t).some((g) => g.titre === titre));
            return (
              <div key={titre}>
                <h3 className="font-medium">{titre}</h3>
                <p className="mb-2 text-xs text-texte-2">{liste[0].source}{duGroupe.length < types.length && reserve(duGroupe)}</p>
                <dl className="space-y-1.5 text-sm">
                  {[...new Map(liste.flatMap((g) => g.variables).map((v) => [v.nom, v])).values()].map((v) => {
                    const pour = parVariable.get(v.nom) ?? [];
                    return (
                      <div key={v.nom} className="flex flex-wrap items-baseline gap-x-2">
                        <dt>
                          <code className="rounded bg-surface-2 px-1.5 py-0.5 text-xs break-all text-accent">{`{{${v.nom}}}`}</code>
                        </dt>
                        <dd className="text-texte-2">
                          {v.description}
                          {pour.length < duGroupe.length && reserve(pour)}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            );
          })}
          <p className="text-xs text-texte-2 lg:col-span-2">
            Une information absente du dossier est laissée en pointillés et signalée à la génération. Le PDF reprend textes, styles, listes, tableaux et images ; ses polices sont Arial, Times ou Courier. Zones de texte, colonnes, notes de bas de page et modifications suivies sont refusées à l&apos;import.
          </p>
        </CarteVerre>
      </section>
    </div>
  );
}
