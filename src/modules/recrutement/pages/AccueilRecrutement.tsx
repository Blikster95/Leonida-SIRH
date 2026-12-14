import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/core/db";
import { EcranProduction } from "../composants/production/EcranProduction";
import { EcranSalarie } from "../composants/salarie/EcranSalarie";
import { EnTete } from "../composants/EnTete";
import { Recherche } from "../composants/pilotage/Recherche";
import { lireAcces } from "../donnees/droits";
import { BASE, lienProduction, lienSalarie, type ParamsRecrutement } from "../donnees/liens";
import { lireParametres } from "../donnees/parametres";

export const metadata: Metadata = { title: "Recrutement" };

/**
 * Accueil du module Recrutement (une seule route, `/recrutement`) :
 *   - écran salarié par défaut, pour tous les profils (onglet Cooptation) ;
 *   - écran production (`?vue=production`) pour le seul profil recrutement ; forcé dans l'adresse par un
 *     autre profil, il renvoie vers l'écran salarié.
 * La bascule de l'en-tête conserve le contexte : offre ou cooptation consultée (L1-G01).
 */
export default async function AccueilRecrutement({ searchParams }: { searchParams: Promise<ParamsRecrutement> }) {
  const [acces, params, parametres] = await Promise.all([lireAcces(), searchParams, lireParametres()]);
  const production = params.vue === "production";
  if (production && !acces.production) redirect("/recrutement");

  return (
    <div className="max-w-7xl">
      <EnTete production={production} bascule={acces.production ? await liensBascule(params, production) : null} />
      {(production || acces.manager) && (
        <Recherche acces={acces} q={params.q} cache={production ? { vue: "production", onglet: params.onglet } : { onglet: params.onglet }} />
      )}
      {production ? (
        <EcranProduction acces={acces} params={params} parametres={parametres} />
      ) : (
        <EcranSalarie acces={acces} params={params} parametres={parametres} />
      )}
    </div>
  );
}

const lireId = (v?: string) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

/** Liens de la bascule, chacun ramenant sur l'élément équivalent de l'autre écran. */
async function liensBascule(p: ParamsRecrutement, production: boolean): Promise<{ salarie: string; production: string }> {
  const offre = lireId(p.offre);
  const cooptation = lireId(p.cooptation);
  if (!production)
    return {
      salarie: BASE,
      // Fiche d'offre consultée -> même offre dans l'onglet Offres de l'écran production.
      production: offre ? lienProduction({ onglet: "offres", offre }) : lienProduction({ onglet: "accueil" }),
    };
  // Cooptation consultée -> fiche de son offre côté salarié ; offre consultée -> même fiche.
  let idOffre = p.onglet === "offres" ? offre : null;
  if (cooptation && !idOffre) {
    const { rows } = await db().query<{ id: number }>("select id_offre::int as id from public.recrutement_cooptations where id = $1", [cooptation]);
    idOffre = rows[0]?.id ?? null;
  }
  return { salarie: idOffre ? lienSalarie({ offre: idOffre }) : BASE, production: lienProduction({ onglet: "accueil" }) };
}
