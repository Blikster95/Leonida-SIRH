import "server-only";
import { db } from "@/core/db";
import { PRESENT } from "@/core/auth/session";
import { lireValideursRh } from "./droits";
import { notifier } from "./notifications";
import { lireEnveloppes } from "./suivi";

/** Managers présents des salariés donnés (copie des notifications de planification, report et annulation). */
export async function managersDe(ids: number[]): Promise<number[]> {
  if (!ids.length) return [];
  const { rows } = await db().query<{ id: number }>(
    `select distinct m.id_collaborateur as id from public.collaborateurs c join public.collaborateurs m on m.id_collaborateur = c.id_manager
      where c.id_collaborateur = any($1) and (m.date_fin_contrat is null or m.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)`,
    [ids],
  );
  return rows.map((r) => r.id);
}

/**
 * Alerte budgétaire (F2-22, F2-23) : quand une enveloppe franchit le seuil d'attention (80 % par défaut) ou 100 %,
 * les managers de l'équipe et l'équipe formation sont notifiés une seule fois par niveau et par année.
 */
export async function alerterSeuilsBudget(services: string[], annee: number): Promise<void> {
  if (!services.length) return;
  const enveloppes = await lireEnveloppes(annee, [...new Set(services)]);
  for (const e of enveloppes.filter((x) => x.etat !== "NORMAL")) {
    const { rowCount } = await db().query(
      "insert into public.formation_alertes_budget (code_service, annee, niveau) values ($1, $2, $3) on conflict do nothing",
      [e.codeService, annee, e.etat],
    );
    if (!rowCount) continue;
    const { rows } = await db().query<{ id: number }>(
      `select distinct c.id_manager as id from public.collaborateurs c where c.code_service = $1 and c.id_manager is not null and ${PRESENT}`,
      [e.codeService],
    );
    const rh = (await lireValideursRh()).map((v) => v.id);
    const depasse = e.etat === "DEPASSE";
    await notifier(
      [...rows.map((r) => r.id), ...rh],
      depasse ? "ROUGE" : "ORANGE",
      `${depasse ? "Enveloppe dépassée" : "Enveloppe à surveiller"} : ${e.service} ${annee} (${e.pourcentage.toLocaleString("fr-FR")} %)`.slice(0, 120),
      "/formation?onglet=budget",
      depasse
        ? `L’enveloppe formation ${e.service} ${annee} dépasse 100 % (${e.pourcentage.toLocaleString("fr-FR")} %). Toute nouvelle acceptation demande une dérogation RH.`
        : `L’enveloppe formation ${e.service} ${annee} atteint ${e.pourcentage.toLocaleString("fr-FR")} % (seuil d’attention).`,
    );
  }
}
