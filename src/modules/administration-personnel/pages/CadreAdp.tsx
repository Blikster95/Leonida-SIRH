import { nomPropre } from "@/core/auth/identite";
import { modulesPour } from "@/core/navigation/menu";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { lirePastillesMenu, totalPastilles } from "@/core/navigation/pastilles";
import { aujourdhuiParis } from "@/core/outils";
import { RechercheSalarie } from "../composants/RechercheSalarie";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { DOSSIERS_PERSONNELS } from "../donnees/chemins";
import { exigerAccesContrats, lirePeriodes, lireResumeSalarie, listerSalariesRecherche } from "../donnees/contrats";
import { emploiContinu } from "../donnees/emploiContinu";
import { construireVisite, type PageVisite } from "../donnees/fichesUtilisation";
import { formaterDateCourte } from "../donnees/formats";

/** Page de la visite guidée : dernier segment de l'adresse de l'onglet. */
const pageVisite = (href: string) => href.split("/").pop() as PageVisite;

/** Paramètre `?periode=` : un numéro ou « toutes » ; toute autre valeur est ignorée. */
const lirePeriodeChoisie = (brut: string | string[] | undefined) => (typeof brut === "string" && /^([1-9]\d{0,2}|toutes)$/.test(brut) ? brut : null);

/**
 * Cadre commun aux 4 onglets de l'ADP (service RH et RH_ADMIN) : titre, récapitulatif du salarié sélectionné, recherche commune
 * et onglets. La sélection vit dans l'adresse (« /administration/<onglet>/<matricule>?periode=N ») : les onglets la reprennent
 * telle quelle, et un rechargement ou un lien direct la conserve.
 */
export async function CadreAdp({
  actif,
  id = null,
  periode: brut,
  children,
}: {
  /** Adresse de l'onglet affiché (`donnees/chemins.ts`). */
  actif: string;
  id?: number | null;
  periode?: string | string[];
  children: React.ReactNode;
}) {
  const u = await exigerAccesContrats();
  const [salaries, pastilles, resume, periodes] = await Promise.all([
    listerSalariesRecherche(),
    lirePastillesMenu(u.id),
    id === null ? null : lireResumeSalarie(id),
    id === null ? [] : lirePeriodes(id),
  ]);
  const periode = lirePeriodeChoisie(brut);
  const suite = id === null ? "" : `/${id}${periode ? `?periode=${periode}` : ""}`;
  const onglets = (modulesPour(u.role, u.code_service).find((m) => m.id === "administration-personnel")?.onglets ?? []).map((o) => ({
    cle: o.href,
    libelle: o.libelle,
    href: o.href + suite,
    icone: o.icone,
    pastille: totalPastilles(pastilles, o.href),
  }));
  const emploi = resume && emploiContinu(periodes, resume.date_embauche, resume.date_fin_contrat, aujourdhuiParis());
  // Dossier personnel : non lié à une période, celle qui est sélectionnée pour les autres onglets est donc rappelée ici.
  const rappel = actif === DOSSIERS_PERSONNELS && periode ? periodes[Number(periode) - 1] : undefined;

  return (
    <div className="max-w-7xl">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="mb-1 font-titre text-2xl font-semibold">Administration du personnel</h1>
          <p className="text-sm text-texte-2">Dossiers et informations des salariés</p>
        </div>
        <VisiteGuidee
          etapes={construireVisite("adp", u.role, u.code_service)}
          page={pageVisite(actif)}
          adresses={Object.fromEntries(onglets.map((o) => [pageVisite(o.cle), o.href]))}
        />
      </header>
      {resume && emploi && (
        <section aria-label="Salarié sélectionné" data-tour="adp-salarie" className="mt-4 rounded-2xl border border-bord bg-surface p-5">
          <p className="font-titre text-2xl font-semibold break-words sm:text-4xl">
            {nomPropre(resume.nom)} {resume.prenom}
          </p>
          <dl className="mt-2 flex flex-wrap items-baseline gap-x-8 gap-y-1">
            <Donnee libelle="Matricule" valeur={String(id)} />
            <Donnee libelle="Date d'embauche" valeur={formaterDateCourte(emploi.debut)} moyenne />
            {emploi.fin && <Donnee libelle="Date de fin" valeur={formaterDateCourte(emploi.fin)} moyenne />}
          </dl>
        </section>
      )}
      <RechercheSalarie key={`${id}-${periode}`} salaries={salaries} base={actif} sansPeriode={actif === DOSSIERS_PERSONNELS} selection={id !== null} />
      {rappel && (
        <p className="mt-2 text-sm text-texte-2">
          Période sélectionnée : n° {periode} · {rappel.type_contrat} du {formaterDateCourte(rappel.date_debut)}
          {rappel.date_fin && ` au ${formaterDateCourte(rappel.date_fin)}`}
        </p>
      )}
      <div data-tour="adp-onglets" className="mt-5">
        <OngletsHorizontaux onglets={onglets} actif={actif} libelle="Rubriques de l'Administration du personnel" />
      </div>
      <div className="pt-6">{children}</div>
    </div>
  );
}

function Donnee({ libelle, valeur, moyenne = false }: { libelle: string; valeur: string; moyenne?: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-sm text-texte-2">{libelle}</dt>
      <dd className={`font-medium tabular-nums ${moyenne ? "text-xl" : "text-base"}`}>{valeur}</dd>
    </div>
  );
}
