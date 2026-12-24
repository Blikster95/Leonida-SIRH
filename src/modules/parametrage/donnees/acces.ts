import "server-only";
import { nomPropre } from "@/core/auth/identite";
import { PRESENT } from "@/core/auth/session";
import { db } from "@/core/db";
import { exigerSecurite } from "./droitsSecurite";
import { ECARTS, ETATS_COMPTE, LIBELLES_ROLE, type CompteAcces, type FiltresAcces } from "./typesAcces";

const PAR_PAGE = 25;

/** Valeur de filtre reconnue, sinon null. */
const parmi = (choix: object, v?: string) => (v && Object.hasOwn(choix, v) ? v : null);

/**
 * Comptes de tous les salariés, en lecture seule. Colonnes nommées une à une : ni empreinte de mot de passe, ni secret de double
 * authentification, ni salaire, NIR ou IBAN ne sont lus. `$1` à `$6` : filtres, null si absents.
 */
const COMPTES = `
  with comptes as (
    select c.id_collaborateur as id, c.nom, c.prenom, c.email, c.code_service, coalesce(s.libelle, c.code_service) as service,
           m.prenom as manager_prenom, m.nom as manager_nom, c.profil_acces as role, e.equipe,
           case when not ${PRESENT} then 'SORTI'
                when a.id_collaborateur is null then 'SANS_COMPTE'
                when a.bloque_jusqua > now() then 'BLOQUE'
                else 'ACTIF' end as etat,
           a.bloque_jusqua,
           f.active_le is not null as double_auth,
           case when not ${PRESENT} then null
                when c.profil_acces = 'COLLABORATEUR' and e.equipe > 0 then 'ENCADRE_SANS_ROLE'
                when c.profil_acces = 'MANAGER' and e.equipe = 0 then 'ROLE_SANS_EQUIPE' end as ecart
      from public.collaborateurs c
      left join public.param_adp_services s on s.code = c.code_service
      left join public.collaborateurs m on m.id_collaborateur = c.id_manager
      left join public.comptes_acces a on a.id_collaborateur = c.id_collaborateur
      left join public.comptes_2fa f on f.id_collaborateur = c.id_collaborateur
     cross join lateral (select count(*)::int as equipe from public.collaborateurs r
                          where r.id_manager = c.id_collaborateur and ${PRESENT.replaceAll("c.", "r.")}) e
  ), retenus as (
    select * from comptes
     where ($1::text[] is null or concat_ws(' ', prenom, nom, email, id) ilike all ($1::text[]))
       and ($2::text is null or role = $2)
       and ($3::text is null or code_service = $3)
       and ($4::text is null or etat = $4)
       and ($5::boolean is null or double_auth = $5)
       and ($6::text is null or ecart = $6 or ($6 = 'TOUS' and ecart is not null))
  )`;

type Ligne = Omit<CompteAcces, "manager" | "bloqueJusqua" | "doubleAuth"> & {
  manager_prenom: string | null;
  manager_nom: string | null;
  bloque_jusqua: Date | null;
  double_auth: boolean;
};

/** Page de l'annuaire des accès et choix du filtre « Service ». Vrai compte et compte simulé RH_ADMIN, revérifiés ici. */
export async function lireAnnuaireAcces(filtres: FiltresAcces, demandee?: string) {
  const s = await exigerSecurite();
  const q = (filtres.q ?? "").trim().slice(0, 100);
  // Recherche littérale : % et _ neutralisés.
  const mots = q ? q.split(/\s+/).map((m) => `%${m.replace(/[\\%_]/g, "\\$&")}%`) : null;
  const { rows: services } = await db().query<{ code: string; libelle: string }>(
    `select distinct c.code_service as code, coalesce(s.libelle, c.code_service) as libelle
       from public.collaborateurs c left join public.param_adp_services s on s.code = c.code_service order by 2`,
  );
  const valeurs = [
    mots,
    parmi(LIBELLES_ROLE, filtres.role),
    services.find((x) => x.code === filtres.service)?.code ?? null,
    parmi(ETATS_COMPTE, filtres.etat),
    filtres.double_auth === "oui" ? true : filtres.double_auth === "non" ? false : null,
    filtres.ecart === "TOUS" ? "TOUS" : parmi(ECARTS, filtres.ecart),
  ];
  const { rows: compte } = await db().query<{ n: number }>(`${COMPTES} select count(*)::int as n from retenus`, valeurs);
  const total = compte[0].n;
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(demandee ?? "1", 10) || 1));
  const { rows } = await db().query<Ligne>(
    `${COMPTES} select id, nom, prenom, email, service, manager_prenom, manager_nom, role, equipe, etat, bloque_jusqua, double_auth, ecart
       from retenus order by nom, prenom, id limit ${PAR_PAGE} offset $7`,
    [...valeurs, (page - 1) * PAR_PAGE],
  );
  const comptes: CompteAcces[] = rows.map(({ manager_prenom, manager_nom, bloque_jusqua, double_auth, ...r }) => ({
    ...r,
    nom: nomPropre(r.nom),
    manager: manager_nom ? `${manager_prenom} ${nomPropre(manager_nom)}` : null,
    bloqueJusqua: r.etat === "BLOQUE" ? bloque_jusqua : null,
    doubleAuth: double_auth,
  }));
  return { comptes, services, total, page, pages, moi: s.reel.id, simulation: s.simulation };
}
