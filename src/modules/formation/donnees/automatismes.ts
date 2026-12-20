import "server-only";
import { db } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { lireValideursRh } from "./droits";
import { tracer } from "./historique";
import { notifier } from "./notifications";
import { lireParametresFormation } from "./parametres";

/*
 * Automatismes du Lot 2, rejoués à l'ouverture du module (idempotents, sans planificateur externe) :
 *   - module e-learning interne planifié dont la date est atteinte → « En cours » (F2-14) ;
 *   - rappel au salarié N jours avant le début (F2-19, paramètre `rappel_debut_jours`) ;
 *   - rappel à l'équipe formation quand une formation présentielle ou externe a dépassé sa fin sans être clôturée.
 * Un échec n'empêche jamais l'affichage du module.
 */
export async function synchroniserSuivi() {
  const jour = aujourdhuiParis();
  const p = await lireParametresFormation();
  const { rows: demarres } = await db().query<{ id: number }>(
    `update public.formation_realisations r set statut = 'EN_COURS', debut_le = now(), updated_at = now()
       from public.formation_formations f
      where f.id = r.id_formation and f.module_interne and r.statut = 'PLANIFIE' and r.date_debut <= $1::date
      returning r.id::int as id`,
    [jour],
  );
  const systeme = demarres.length ? ((await lireValideursRh())[0]?.id ?? null) : null;
  if (systeme) for (const r of demarres) await tracer({ objet: "REALISATION", idObjet: r.id, action: "REALISATION_ETAT", auteur: systeme, ancienne: "PLANIFIE", nouvelle: "EN_COURS", commentaire: "Démarrage automatique (module interne)" });

  const { rows: aRappeler } = await db().query<{ id: number; collab: number; intitule: string; debut: string }>(
    `update public.formation_realisations set rappel_debut_le = now()
      where statut = 'PLANIFIE' and not liste_attente and rappel_debut_le is null and date_debut is not null
        and date_debut > $1::date and date_debut <= $1::date + make_interval(days => $2::int)
      returning id::int as id, id_collaborateur as collab, intitule, date_debut::text as debut`,
    [jour, p.rappelDebutJours],
  );
  for (const r of aRappeler)
    await notifier([r.collab], "VERT", `Rappel : formation le ${r.debut}`, "/formation?onglet=suivi", `Votre formation « ${r.intitule} » commence le ${r.debut}.`);

  const { rows: aCloturer } = await db().query<{ id: number; charge: number | null; intitule: string }>(
    `update public.formation_realisations r set rappel_fin_le = now()
       from public.formation_realisations x left join public.formation_formations f on f.id = x.id_formation
      where x.id = r.id and r.statut in ('PLANIFIE', 'EN_COURS') and r.rappel_fin_le is null and not coalesce(f.module_interne, false)
        and coalesce(r.date_fin_prevue, r.date_debut) < $1::date
      returning r.id::int as id, r.id_charge as charge, r.intitule`,
    [jour],
  );
  if (aCloturer.length) {
    const rh = (await lireValideursRh()).map((v) => v.id);
    const charges = [...new Set(aCloturer.map((r) => r.charge).filter((x): x is number => !!x))];
    await notifier(charges.length ? charges : rh, "ORANGE", `${aCloturer.length} formation(s) à clôturer`, "/formation?onglet=suivi&vue=pilotage&statut=EN_COURS", "Des formations ont dépassé leur date de fin sans être clôturées (présence, coût réel, résultat).");
  }
}

