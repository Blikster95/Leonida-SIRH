import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { CalendarDays, Lock } from "lucide-react";
import { formaterDate, joursFeries, numeroJour } from "../donnees/calendrier";
import { lireJoursFeries } from "../donnees/lectureGta";
import { ANNEES } from "../donnees/typesGta";
import { CarteVerre } from "./CarteVerre";
import { AjoutJour, SupprimerJour } from "./JoursFeriesActions";
import { TitreBloc } from "./commun";

type Nature = "LEGAL" | "FERIE" | "PONT";
const BADGES: Record<Nature, { libelle: string; classe: string }> = {
  LEGAL: { libelle: "Férié légal", classe: "border-bord bg-surface-2 text-texte-2" },
  FERIE: { libelle: "Férié ajouté", classe: "border-[#3b5ccd]/60 bg-[#3b5ccd]/15 text-texte" },
  PONT: { libelle: "Pont / fermeture", classe: "border-[#da4ec6]/60 bg-[#da4ec6]/15 text-texte" },
};

const lienAnnee = (annee: number) => `/parametrage?onglet=gta&sous=feries&annee=${annee}`;

/**
 * Jours non travaillés de l'année choisie. Les fériés légaux sont verrouillés ;
 * les ponts, fermetures et fériés ajoutés se suppriment. Tous sont exclus des jours ouvrés des demandes.
 */
export async function JoursFeries({ annee }: { annee: (typeof ANNEES)[number] }) {
  const jours = await lireJoursFeries(annee);
  const legaux = joursFeries(annee);
  const lignes = jours.map((j) => {
    const n = numeroJour(j.date);
    const nature: Nature = n !== null && legaux.has(n) ? "LEGAL" : j.pont ? "PONT" : "FERIE";
    return { ...j, nature };
  });
  const nbPonts = lignes.filter((l) => l.nature !== "LEGAL").length;

  return (
    <section aria-labelledby="titre-jours-feries">
      <TitreBloc
        id="titre-jours-feries"
        icone={<CalendarDays size={20} aria-hidden="true" />}
        titre="Calendrier des jours fériés & ponts"
        sousTitre="Ces jours sont exclus du calcul des jours ouvrés des demandes d'absence."
      />

      <nav aria-label="Année du calendrier" className="mb-4">
        <ul className="flex flex-wrap gap-2">
          {ANNEES.map((a) => {
            const actif = a === annee;
            return (
              <li key={a}>
                <Link
                  href={lienAnnee(a)}
                  scroll={false}
                  aria-current={actif ? "page" : undefined}
                  className={`inline-flex h-9 items-center rounded-full border px-4 text-sm ${
                    actif ? "degrade-action border-transparent font-medium text-white" : "border-bord-champ text-texte-2 hover:text-texte"
                  }`}
                >
                  {a}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div data-tour="param-gta-feries" className="scroll-mt-20 grid gap-4 lg:grid-cols-[1fr_22rem]">
        <CarteVerre>
          <p className="border-b border-bord px-4 py-3 text-sm text-texte-2">
            {lignes.length} jour{lignes.length > 1 ? "s" : ""} en {annee}, dont {nbPonts} pont{nbPonts > 1 ? "s" : ""}, fermeture
            {nbPonts > 1 ? "s" : ""} ou férié{nbPonts > 1 ? "s" : ""} ajouté{nbPonts > 1 ? "s" : ""}
          </p>
          {lignes.length === 0 ? (
            <p className="p-4 text-sm text-texte-2">Aucun jour enregistré pour {annee}.</p>
          ) : (
            <ul aria-label={`Jours non travaillés ${annee}`}>
              {lignes.map((l) => (
                <li key={l.id} className="flex items-center gap-3 border-b border-bord px-4 py-2 last:border-b-0 hover:bg-surface-2/40">
                  <time dateTime={l.date} className="w-44 shrink-0 text-sm first-letter:uppercase">
                    {formaterDate(l.date, { weekday: "long", day: "numeric", month: "long" })}
                  </time>
                  <span className="min-w-0 flex-1 truncate text-sm" title={l.libelle}>
                    {l.libelle}
                  </span>
                  <span className={`hidden shrink-0 rounded-full border px-2 py-0.5 text-xs sm:inline ${BADGES[l.nature].classe}`}>
                    {BADGES[l.nature].libelle}
                  </span>
                  {l.nature === "LEGAL" ? (
                    <span className="grid size-9 shrink-0 place-items-center text-texte-2" title="Férié légal : non supprimable">
                      <Lock size={14} aria-label="Férié légal, non supprimable" />
                    </span>
                  ) : (
                    <SupprimerJour id={l.id} description={`${formaterDate(l.date)} (${l.libelle})`} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </CarteVerre>

        <CarteVerre className="h-fit p-5">
          <AjoutJour key={annee} annee={annee} />
        </CarteVerre>
      </div>
    </section>
  );
}
