import { DefilementOnglets } from "@/core/navigation/DefilementOnglets";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { Suspense } from "react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { aujourdhuiParis } from "@/core/outils";
import { lireCycles } from "../donnees/lecture";
import { lireBaseJdr, lireMajorations } from "../donnees/lectureGta";
import { ANNEES, SOUS_ONGLETS_GTA, type SousOngletGta } from "../donnees/typesGta";
import { Cycles } from "./Cycles";
import { JoursFeries } from "./JoursFeries";
import { Majorations } from "./Majorations";

/** Année du calendrier : celle de l'URL, sinon l'année en cours si elle est proposée, sinon la première. */
function choisirAnnee(demandee: string | undefined, enCours: number): (typeof ANNEES)[number] {
  const parmi = (a: number) => ANNEES.find((x) => x === a);
  return parmi(Number(demandee)) ?? parmi(enCours) ?? ANNEES[0];
}

/** Onglet « GTA » : 3 sous-onglets (`?onglet=gta&sous=…`) regroupant tous les réglages de la GTA. */
export function Gta({ sous, annee }: { sous: SousOngletGta; annee?: string }) {
  const enCours = Number(aujourdhuiParis().slice(0, 4));
  return (
    <div>
      <DefilementOnglets aria-label="Réglages de la GTA" className="mb-6">
        <ul className="flex min-w-max gap-1.5">
          {SOUS_ONGLETS_GTA.map(({ cle, libelle }) => {
            const actif = cle === sous;
            return (
              <li key={cle}>
                <Link
                  href={`/parametrage?onglet=gta&sous=${cle}`}
                  aria-current={actif ? "page" : undefined}
                  scroll={false}
                  className={`block rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap ${
                    actif ? "border-transparent bg-(image:--degrade) font-medium text-white" : "border-bord text-texte-2 hover:bg-surface-2 hover:text-texte"
                  }`}
                >
                  {libelle}
                </Link>
              </li>
            );
          })}
        </ul>
      </DefilementOnglets>
      <Suspense key={sous} fallback={<ChargementContenu />}>
        {sous === "cycles" && <OngletCycles annee={enCours} />}
        {sous === "majorations" && <OngletMajorations />}
        {sous === "feries" && <JoursFeries annee={choisirAnnee(annee, enCours)} />}
      </Suspense>
    </div>
  );
}

async function OngletMajorations() {
  return <Majorations regles={await lireMajorations()} />;
}

async function OngletCycles({ annee }: { annee: number }) {
  const [cycles, base] = await Promise.all([lireCycles(), lireBaseJdr(annee)]);
  return <Cycles cycles={cycles} baseJdr={base} />;
}
