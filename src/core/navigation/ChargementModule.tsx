"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { ChargementContenu, Trait } from "./Chargement";

/** `icone` : élément déjà rendu (`<Icone size={16} />`), une fonction ne passe pas du serveur au navigateur. */
export type OngletEnAttente = { cle: string; libelle: string; icone: React.ReactNode };

/**
 * Squelette d'un module (`loading.tsx`) : vrai titre et vrais onglets, seul le contenu est en attente.
 * `onglets` : uniquement s'ils sont les mêmes pour tous les profils qui ouvrent la page ; sinon leur nombre, car les droits ne sont pas
 * encore lus. Onglet actif : `?onglet=`, sinon le dossier de l'adresse (`/communication/documents`), sinon le premier.
 */
export function ChargementModule({
  titre,
  sousTitre,
  onglets,
  parametre = "onglet",
  className = "max-w-6xl",
  children = <ChargementContenu />,
}: {
  titre: string;
  /** Absent : il dépend du profil ou d'une donnée, un trait le remplace. `null` : la page n'en a pas. */
  sousTitre?: string | null;
  onglets: readonly OngletEnAttente[] | number;
  parametre?: string;
  /** Largeur de la page, la même que celle du module. */
  className?: string;
  /** Squelette du contenu, si la page n'affiche pas une liste (fiche détaillée). */
  children?: React.ReactNode;
}) {
  const demande = useSearchParams().get(parametre);
  const dossiers = usePathname().split("/");
  const liste = typeof onglets === "number" ? [] : onglets;
  const actif = (liste.find((o) => o.cle === demande) ?? liste.find((o) => dossiers.includes(o.cle)) ?? liste[0])?.cle;
  return (
    <div className={className}>
      <div className="mb-5">
        <h1 className="mb-1 font-titre text-2xl font-semibold">{titre}</h1>
        {sousTitre === undefined ? <Trait className="my-1 h-3 w-72" /> : sousTitre && <p className="text-sm text-texte-2">{sousTitre}</p>}
      </div>
      <div className="-mx-4 overflow-hidden px-4">
        <ul className="flex h-[41px] min-w-max gap-1 border-b border-bord">
          {typeof onglets === "number"
            ? Array.from({ length: onglets }, (_, i) => (
                <li key={i} className="flex items-center px-3">
                  <Trait className={`h-3.5 ${i % 2 ? "w-20" : "w-28"}`} />
                </li>
              ))
            : onglets.map((o) => (
                <li key={o.cle} className={`relative flex items-center gap-2 px-3 text-sm whitespace-nowrap ${o.cle === actif ? "font-medium" : "text-texte-2"}`}>
                  {o.icone}
                  {o.libelle}
                  {o.cle === actif && <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-(image:--degrade)" />}
                </li>
              ))}
        </ul>
      </div>
      <div className="pt-6">
        {children}
      </div>
    </div>
  );
}
