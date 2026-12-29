import { DefilementOnglets } from "@/core/navigation/DefilementOnglets";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { Building2, CalendarClock, FileText, History, KeyRound, Network, ShieldCheck, Target } from "lucide-react";

export const TITRE = "Paramétrage";
export const SOUS_TITRE = "Référentiels transverses de l'entreprise, communs à tous les modules";

export const ONGLETS = [
  { cle: "entreprise", libelle: "Entreprise", icone: Building2 },
  { cle: "gta", libelle: "GTA", icone: CalendarClock },
  { cle: "organisation", libelle: "Administration du personnel", icone: Network },
  { cle: "entretiens", libelle: "Entretiens & Performance", icone: Target },
  { cle: "document", libelle: "Document", icone: FileText },
  { cle: "acces", libelle: "Annuaire des accès", icone: KeyRound },
  { cle: "cybersecurite", libelle: "Cybersécurité", icone: ShieldCheck },
  { cle: "historique", libelle: "Historique", icone: History },
] as const;
export type CleOnglet = (typeof ONGLETS)[number]["cle"];

/** Navigation interne du module : un lien par onglet, l'actif souligné du dégradé signature. */
export function Onglets({ actif }: { actif: CleOnglet }) {
  return (
    <DefilementOnglets data-tour="param-onglets" aria-label="Rubriques du paramétrage">
      <ul className="flex min-w-max gap-1 border-b border-bord">
        {ONGLETS.map(({ cle, libelle, icone: Icone }) => {
          const estActif = cle === actif;
          return (
            <li key={cle}>
              <Link
                href={`/parametrage?onglet=${cle}`}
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
