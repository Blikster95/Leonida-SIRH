import { redirect } from "next/navigation";
import { ANNUAIRE, MON_DOSSIER } from "../donnees/chemins";

/** Anciennes adresses : renvoi vers les sous-onglets, qui vérifient eux-mêmes les droits. */
export function VersAnnuaire() {
  redirect(ANNUAIRE);
}

export function VersMonDossier() {
  redirect(MON_DOSSIER);
}

export async function VersDossier({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`${ANNUAIRE}/${encodeURIComponent(id)}`);
}
