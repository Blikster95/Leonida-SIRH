import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { EtatAction } from "../../donnees/types";

/** Éléments communs aux formulaires de l'Espace Paramétrage (serveur et navigateur). */

export const CHAMP = "h-10 w-full rounded-lg border border-bord-champ bg-fond px-3 text-sm text-texte";
export const BOUTON_PRINCIPAL =
  "degrade-action inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";
export const BOUTON_SECONDAIRE =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte";
export const BOUTON_ICONE =
  "grid size-9 shrink-0 place-items-center rounded-xl text-texte-2 hover:bg-surface-2 hover:text-texte disabled:opacity-50";

/** Message de retour d'une action (succès ou erreur), annoncé aux lecteurs d'écran. */
export function Retour({ etat }: { etat: EtatAction }) {
  if (!etat) return null;
  return (
    <p role={etat.ok ? "status" : "alert"} className={`flex items-start gap-1.5 text-sm ${etat.ok ? "text-texte" : "text-erreur"}`}>
      {etat.ok ? (
        <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-[#2ee6a6]" />
      ) : (
        <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      )}
      {etat.ok ? etat.message : etat.erreur}
    </p>
  );
}

/** Titre de bloc avec icône et sous-titre. */
export function TitreBloc({ id, icone, titre, sousTitre }: { id: string; icone: React.ReactNode; titre: string; sousTitre: string }) {
  return (
    <div className="mb-3">
      <h2 id={id} className="flex items-center gap-2 font-titre text-xl font-semibold">
        {icone}
        {titre}
      </h2>
      <p className="text-sm text-texte-2">{sousTitre}</p>
    </div>
  );
}
