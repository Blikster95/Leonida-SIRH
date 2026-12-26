import { DefilementOnglets } from "@/core/navigation/DefilementOnglets";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { Suspense } from "react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { lireDonneesEntretiens } from "../donnees/lectureEntretiens";
import { SOUS_ONGLETS_ENTRETIENS, type SousOngletEntretiens } from "../donnees/typesEntretiens";
import { Competences } from "./Competences";
import { Delais, Echelles, Matrice } from "./ReglagesEntretiens";

/** Onglet « Entretiens & Performance » : 4 sous-onglets (`?onglet=entretiens&sous=…`). */
export function Entretiens({ sous }: { sous: SousOngletEntretiens }) {
  return (
    <div>
      <DefilementOnglets aria-label="Réglages des entretiens" className="mb-6">
        <ul className="flex min-w-max gap-1.5">
          {SOUS_ONGLETS_ENTRETIENS.map(({ cle, libelle }) => {
            const actif = cle === sous;
            return (
              <li key={cle}>
                <Link
                  href={`/parametrage?onglet=entretiens&sous=${cle}`}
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
        <Rubrique sous={sous} />
      </Suspense>
    </div>
  );
}

async function Rubrique({ sous }: { sous: SousOngletEntretiens }) {
  const donnees = await lireDonneesEntretiens();
  if (!donnees)
    return <p className="text-sm text-texte-2">Réglages introuvables : appliquez la migration `supabase/migrations/0043_entretiens_socle.sql`.</p>;
  if (sous === "competences") return <Competences competences={donnees.competences} />;
  if (sous === "echelles") return <Echelles parametres={donnees.parametres} />;
  if (sous === "matrice") return <Matrice parametres={donnees.parametres} />;
  return <Delais parametres={donnees.parametres} />;
}
