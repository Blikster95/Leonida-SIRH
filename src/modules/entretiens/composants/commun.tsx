import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { lienDossier, STATUTS_DOSSIER, STATUTS_OBJECTIF, type DossierSuivi, type EtatAction, type StatutDossier, type StatutObjectif } from "../donnees/types";

/** Éléments communs du module (serveur et navigateur). */

export const CHAMP = "h-10 w-full rounded-lg border border-bord-champ bg-fond px-3 text-sm text-texte";
export const BOUTON_PRINCIPAL =
  "degrade-action inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";
export const BOUTON_SECONDAIRE =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte";
/** Carte « verre dépoli » de la charte : surface translucide floutée, contour fin. */
export const CARTE = "rounded-2xl border border-bord bg-surface/70 shadow-[0_8px_32px_rgb(5_8_22/0.25)] backdrop-blur-md";

/** Pastille de couleur par statut ; le texte, toujours présent, garde le contraste des deux thèmes. */
const COULEURS: Record<StatutDossier, string> = {
  BROUILLON: "bg-[#8b93b8]",
  EN_COURS: "bg-[#3b5ccd]",
  SOUMIS: "bg-[#ffbd62]",
  SIGNE: "bg-[#2ec48f]",
};

export function PointStatut({ statut }: { statut: StatutDossier }) {
  return <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${COULEURS[statut]}`} />;
}

export function BadgeStatut({ statut }: { statut: StatutDossier }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-bord bg-surface-2 px-2 py-0.5 text-xs whitespace-nowrap">
      <PointStatut statut={statut} />
      {STATUTS_DOSSIER[statut]}
    </span>
  );
}

const COULEURS_OBJECTIF: Record<StatutObjectif, string> = {
  NON_DEMARRE: "bg-[#8b93b8]",
  EN_COURS: "bg-[#3b5ccd]",
  ATTEINT: "bg-[#2ec48f]",
  NON_ATTEINT: "bg-[#fe6b8f]",
};

export function BadgeObjectif({ statut }: { statut: StatutObjectif }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-bord bg-surface-2 px-2 py-0.5 text-xs whitespace-nowrap">
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${COULEURS_OBJECTIF[statut]}`} />
      {STATUTS_OBJECTIF[statut]}
    </span>
  );
}

export function BadgeRetard() {
  return <span className="rounded-full border border-erreur/40 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-erreur">En retard</span>;
}

/** Message de retour d'une action (succès ou erreur), annoncé aux lecteurs d'écran. */
export function Retour({ etat }: { etat: EtatAction }) {
  if (!etat) return null;
  return (
    <p role={etat.ok ? "status" : "alert"} className={`flex items-start gap-1.5 text-sm ${etat.ok ? "text-texte" : "text-erreur"}`}>
      {etat.ok ? (
        <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-[#2ec48f]" />
      ) : (
        <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      )}
      {etat.ok ? etat.message : etat.erreur}
    </p>
  );
}

/** Espace sans contenu : icône, titre et explication. */
export function EtatVide({ icone, titre, children }: { icone: React.ReactNode; titre: string; children: React.ReactNode }) {
  return (
    <div className={`${CARTE} px-6 py-14 text-center`}>
      <span className="degrade-action mx-auto grid size-14 place-items-center rounded-2xl text-white">{icone}</span>
      <p className="mt-4 font-titre text-base font-semibold">{titre}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-texte-2">{children}</p>
    </div>
  );
}

/** Salarié d'une ligne de suivi de campagne, lien vers son dossier. */
export function LienSalarie({ dossier: d }: { dossier: DossierSuivi }) {
  return (
    <p className="min-w-40 grow text-sm">
      <Link href={lienDossier(d.id)} className="underline-offset-2 hover:underline">
        {d.prenom} {nomPropre(d.nom)}
      </Link>{" "}
      <span className="text-xs text-texte-2">· {service(d.service).libelle}</span>
    </p>
  );
}
