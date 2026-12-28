import { DefilementOnglets } from "@/core/navigation/DefilementOnglets";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { BookOpen, LifeBuoy, UserRound, UsersRound } from "lucide-react";

export const ONGLETS = [
  { cle: "utilisateur", libelle: "Espace Utilisateur", icone: UserRound },
  { cle: "manager", libelle: "Espace Manager", icone: UsersRound },
  { cle: "expert", libelle: "Espace Expert (Backup RH)", icone: LifeBuoy },
  { cle: "infos", libelle: "Infos utiles", icone: BookOpen },
] as const;
export type CleOnglet = (typeof ONGLETS)[number]["cle"];

const href = (cle: CleOnglet) => (cle === "utilisateur" ? "/gta" : `/gta?onglet=${cle}`);

/** Navigation interne du module : un lien par onglet autorisé, l'actif souligné du dégradé signature. */
export function Onglets({ actif, visibles }: { actif: CleOnglet; visibles: readonly CleOnglet[] }) {
  return (
    <DefilementOnglets aria-label="Espaces GTA">
      <ul className="flex min-w-max gap-1 border-b border-bord">
        {ONGLETS.filter((o) => visibles.includes(o.cle)).map(({ cle, libelle, icone: Icone }) => {
          const estActif = cle === actif;
          return (
            <li key={cle}>
              <Link
                href={href(cle)}
                aria-current={estActif ? "page" : undefined}
                className={`relative flex items-center gap-2 px-3 py-2.5 text-sm whitespace-nowrap ${
                  estActif ? "font-medium text-texte" : "text-texte-2 hover:text-texte"
                }`}
              >
                <Icone size={16} aria-hidden="true" />
                {libelle}
                {estActif && <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-(image:--degrade)" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </DefilementOnglets>
  );
}
