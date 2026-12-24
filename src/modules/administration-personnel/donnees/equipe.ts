import "server-only";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import { exigerUtilisateur } from "@/core/auth/session";
import { accesContrats } from "./contrats";
import type { Equipe, MembreEquipe } from "./reglesEquipe";

const present = (alias: string) =>
  `(${alias}.date_fin_contrat is null or ${alias}.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)`;

const COLONNES = (alias: string) =>
  `${alias}.id_collaborateur as id, ${alias}.nom, ${alias}.prenom, ${alias}.intitule_poste, ${alias}.code_service`;

/**
 * Organigramme d'un salarié : manager (N+1), membres de son équipe (même manager), collaborateurs qu'il encadre (N-1),
 * RH référent et RRH référent de sa période de contrat en vigueur.
 * Accès : le salarié lui-même, le service RH / RH_ADMIN, et le manager direct du salarié (comme l'annuaire).
 * null si le salarié n'existe pas ou n'est pas autorisé (cas indiscernables).
 */
export async function lireEquipe(id: number): Promise<Equipe | null> {
  const u = await exigerUtilisateur();
  const { rows } = await db().query<MembreEquipe & { id_manager: number | null; rh_id: number | null; rrh_id: number | null }>(
    `select ${COLONNES("c")}, c.id_manager, p.rh_referent_id as rh_id, p.rrh_referent_id as rrh_id
       from public.collaborateurs c
       left join lateral (
         select rh_referent_id, rrh_referent_id from public.adp_periodes_contrat x, (select (now() at time zone 'Europe/Paris')::date as jour) j
          where x.id_collaborateur = c.id_collaborateur
          order by (x.date_debut <= j.jour) desc, case when x.date_debut <= j.jour then x.date_debut end desc nulls last, x.date_debut, x.id desc
          limit 1) p on true
      where c.id_collaborateur = $1 and ${salarieConserve("c")}
        and ($2::boolean or c.id_collaborateur = $3::int or ($4::text = 'MANAGER' and c.id_manager = $3::int))`,
    [id, accesContrats(u), u.id, u.role],
  );
  const s = rows[0];
  if (!s) return null;
  const idManager = s.id_manager !== null && s.id_manager !== s.id ? s.id_manager : null;

  const { rows: liees } = await db().query<MembreEquipe & { lien: "MANAGER" | "COLLEGUE" | "ENCADRE" | "RH" | "RRH" }>(
    `select ${COLONNES("c")}, l.lien
       from (values ($1::int, 'MANAGER'), ($2::int, 'RH'), ($3::int, 'RRH')) l (id, lien)
       join public.collaborateurs c on c.id_collaborateur = l.id and ${salarieConserve("c")}
     union all
     select ${COLONNES("c")}, 'COLLEGUE' from public.collaborateurs c
      where $1::int is not null and c.id_manager = $1::int and c.id_collaborateur not in ($4::int, $1::int) and ${present("c")}
     union all
     select ${COLONNES("c")}, 'ENCADRE' from public.collaborateurs c
      where c.id_manager = $4::int and c.id_collaborateur <> $4::int and ${present("c")}
     order by 2, 3`,
    [idManager, s.rh_id, s.rrh_id, s.id],
  );
  const membre = ({ id, nom, prenom, intitule_poste, code_service }: MembreEquipe): MembreEquipe => ({ id, nom, prenom, intitule_poste, code_service });
  const un = (lien: string) => {
    const m = liees.find((l) => l.lien === lien);
    return m ? membre(m) : null;
  };
  const tous = (lien: string) => liees.filter((l) => l.lien === lien).map(membre);
  return {
    salarie: membre(s),
    manager: un("MANAGER"),
    collegues: tous("COLLEGUE"),
    encadres: tous("ENCADRE"),
    rh: un("RH"),
    rrh: un("RRH"),
    idConnecte: u.id,
  };
}
