import { redirect } from "next/navigation";
import { ANNUAIRE, DOSSIERS_PERSONNELS, MON_DOSSIER } from "../donnees/chemins";
import { accesContrats } from "../donnees/contrats";
import { exigerUtilisateur } from "@/core/auth/session";

/**
 * « /administration » : premier onglet de l'ADP (recherche salarié en haut) pour le service RH et RH_ADMIN ; les autres profils
 * gardent l'ancien renvoi vers l'Annuaire, qui dirige lui-même un collaborateur vers « Mon dossier ».
 */
export async function AccueilAdministration() {
  redirect(accesContrats(await exigerUtilisateur()) ? DOSSIERS_PERSONNELS : ANNUAIRE);
}

/** Anciennes adresses : renvoi vers les écrans, qui vérifient eux-mêmes les droits. */
export function VersMonDossier() {
  redirect(MON_DOSSIER);
}

export async function VersDossier({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`${ANNUAIRE}/${encodeURIComponent(id)}`);
}
