import Link from "next/link";
import { lireDonneesEntretiens } from "../donnees/lectureEntretiens";
import { SOUS_ONGLETS_ENTRETIENS, type SousOngletEntretiens } from "../donnees/typesEntretiens";
import { Competences } from "./Competences";
import { Delais, Echelles, Matrice } from "./ReglagesEntretiens";

/** Onglet « Entretiens & Performance » : 4 sous-onglets (`?onglet=entretiens&sous=…`). */
export async function Entretiens({ sous }: { sous: SousOngletEntretiens }) {
  const donnees = await lireDonneesEntretiens();
  if (!donnees)
    return <p className="text-sm text-texte-2">Réglages introuvables : appliquez la migration `supabase/migrations/0043_entretiens_socle.sql`.</p>;
  return (
    <div>
      <nav aria-label="Réglages des entretiens" className="-mx-4 mb-6 overflow-x-auto px-4 [scrollbar-width:none]">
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
      </nav>
      {sous === "competences" && <Competences competences={donnees.competences} />}
      {sous === "echelles" && <Echelles parametres={donnees.parametres} />}
      {sous === "matrice" && <Matrice parametres={donnees.parametres} />}
      {sous === "parcours" && <Delais parametres={donnees.parametres} />}
    </div>
  );
}
