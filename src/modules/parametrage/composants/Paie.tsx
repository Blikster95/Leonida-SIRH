import { lireParametresPaie } from "../donnees/lecturePaie";
import { ReglagesPaie } from "./ReglagesPaie";

/** Onglet « Paie » : réglages de la simulation de paie (`public.paie_parametres`). */
export async function Paie() {
  const parametres = await lireParametresPaie();
  if (!parametres)
    return <p className="text-sm text-texte-2">Réglages introuvables : appliquez la migration `supabase/migrations/0054_paie_socle.sql`.</p>;
  return <ReglagesPaie parametres={parametres} />;
}
