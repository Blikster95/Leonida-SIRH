import "server-only";
import { nomPropre } from "@/core/auth/identite";
import { debutEmploi, PRESENT } from "@/core/auth/session";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import { lireCandidatsAEmbaucher } from "./embauches";
import { cle } from "./preremplissage";

export type FicheProposee = { id: number; nom: string; poste: string; service: string; arrivee: string; /** Null si présent ou à venir. */ sortie: string | null; memeNom: boolean };

/** Lettres seules : « Le Goff », « LE-GOFF » et « Legoff » se valent. */
const lettres = (s: string) => cle(s).replace(/[^a-z]/g, "");

/** Fiches sans candidature, proposées pour un candidat à embaucher : au même nom sans saisie, sinon par nom ou matricule (10 au plus). */
export async function proposerFiches(candidature: number, saisie: string): Promise<FicheProposee[]> {
  const candidat = (await lireCandidatsAEmbaucher()).find((k) => k.id === candidature);
  if (!candidat) return [];
  const { rows } = await db().query<Omit<FicheProposee, "memeNom"> & { prenom: string }>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.intitule_poste as poste, c.code_service as service, ${debutEmploi("c")}::text as arrivee,
            case when not ${PRESENT} then c.date_fin_contrat end::text as sortie
       from public.collaborateurs c
      where ${salarieConserve("c")}
        and not exists (select 1 from public.parcours_embauches e where e.id_collaborateur = c.id_collaborateur and e.id_candidature is not null)
      order by c.nom, c.prenom, c.id_collaborateur`,
  );
  const mots = cle(saisie).split(" ").filter(Boolean);
  return rows
    .map(({ prenom, nom, ...r }) => ({ ...r, nom: `${prenom} ${nomPropre(nom)}`, memeNom: lettres(prenom + nom) === lettres(candidat.prenom + candidat.nom) }))
    .filter((f) => (mots.length ? mots.every((m) => cle(`${f.nom} ${f.id}`).includes(m)) : f.memeNom))
    .slice(0, 10);
}
