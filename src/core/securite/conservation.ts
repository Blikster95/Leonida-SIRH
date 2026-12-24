import "server-only";

/*
 * Conditions SQL de conservation (RGPD) : exactement l'inverse des critères de purge de la migration 0048. Une donnée échue est
 * exclue de toute lecture nominative dès son échéance, que la purge quotidienne soit déjà passée ou non. Toute nouvelle lecture de
 * dossier salarié (ADP), de candidature ou de cooptation doit les reprendre. Seuls les outils RGPD (effacement, portabilité) s'en passent.
 */

/** Salarié (`alias` de `public.collaborateurs`) présent, ou sorti depuis 3 ans au plus. */
export const salarieConserve = (alias: string) =>
  `(${alias}.date_fin_contrat is null or (${alias}.date_fin_contrat + interval '3 years')::date >= (now() at time zone 'Europe/Paris')::date)`;

const conserve = (alias: string, cle: string) =>
  `(${alias}.anonymisee_le is not null or ${alias}.dernier_contact_le >= now() - make_interval(months => coalesce((select (rp.valeur #>> '{}')::integer from public.recrutement_parametres rp where rp.cle = '${cle}'), 24)))`;

/** Candidature encore dans sa durée de conservation, ou déjà anonymisée. */
export const candidatureConservee = (alias: string) => conserve(alias, "retention_candidatures_mois");

/** Cooptation encore dans sa durée de conservation, ou déjà anonymisée. */
export const cooptationConservee = (alias: string) => conserve(alias, "retention_mois");
