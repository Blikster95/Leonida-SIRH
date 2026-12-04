import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { PRESENT } from "@/core/auth/session";
import { JOURS_CORBEILLE, type Alerte, type Message, type ModuleOrigine, type Niveau } from "./types";

type Ligne = {
  id: string;
  module: ModuleOrigine;
  niveau: Niveau;
  intitule: string;
  lien: string;
  genere_le: Date;
  lu: boolean;
  exp_prenom: string | null;
  exp_nom: string | null;
};
type LigneMessage = Ligne & {
  corps: string;
  exp_id: number | null;
  exp_actif: boolean | null;
  dest_prenom: string;
  dest_nom: string;
  copies: { id: number; prenom: string; nom: string; actif: boolean }[];
  supprime: boolean;
};

const FORMAT = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** « 04/12/2026 à 14:03:22 », heure de Paris. */
function formaterDateHeure(d: Date): string {
  const p = Object.fromEntries(FORMAT.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} à ${p.hour}:${p.minute}:${p.second}`;
}

const nomComplet = (prenom: string, nom: string) => `${prenom} ${nomPropre(nom)}`;

const versAlerte = (l: Ligne): Alerte => ({
  id: Number(l.id),
  module: l.module,
  niveau: l.niveau,
  intitule: l.intitule,
  lien: l.lien,
  genereLe: formaterDateHeure(l.genere_le),
  lu: l.lu,
  expediteur: l.exp_prenom && l.exp_nom ? nomComplet(l.exp_prenom, l.exp_nom) : null,
});

const SELECT = `select a.id, a.module, a.niveau, a.intitule, a.lien, a.genere_le, a.lu,
                       e.prenom as exp_prenom, e.nom as exp_nom
                  from public.alertes a
                  left join public.collaborateurs e on e.id_collaborateur = a.id_expediteur`;
const DANS_CORBEILLE = `a.deleted_at is not null and a.deleted_at > now() - interval '${JOURS_CORBEILLE} days'`;

/** Purge définitive des alertes passées en corbeille depuis plus de 30 jours (au plus une fois par requête). */
const purgerCorbeille = cache(async () => {
  await db().query(`delete from public.alertes where deleted_at <= now() - interval '${JOURS_CORBEILLE} days'`);
});

/** Alertes non supprimées du destinataire, les plus récentes d'abord. */
export const lireBoiteReception = cache(async (idDestinataire: number): Promise<Alerte[]> => {
  await purgerCorbeille();
  const { rows } = await db().query<Ligne>(
    `${SELECT} where a.id_destinataire = $1 and a.deleted_at is null order by a.genere_le desc, a.id desc`,
    [idDestinataire],
  );
  return rows.map(versAlerte);
});

/** Alertes en corbeille depuis moins de 30 jours. */
export async function lireCorbeille(idDestinataire: number): Promise<Alerte[]> {
  await purgerCorbeille();
  const { rows } = await db().query<Ligne>(
    `${SELECT} where a.id_destinataire = $1 and ${DANS_CORBEILLE} order by a.deleted_at desc, a.id desc`,
    [idDestinataire],
  );
  return rows.map(versAlerte);
}

/** Message complet (en-têtes et corps), en boîte de réception ou en corbeille, du destinataire uniquement. */
export async function lireMessage(idDestinataire: number, id: number): Promise<Message | null> {
  await purgerCorbeille();
  const { rows } = await db().query<LigneMessage>(
    `select a.id, a.module, a.niveau, a.intitule, a.lien, a.genere_le, a.lu, a.corps,
            e.prenom as exp_prenom, e.nom as exp_nom, e.id_collaborateur as exp_id,
            ${PRESENT.replaceAll("c.", "e.")} as exp_actif,
            d.prenom as dest_prenom, d.nom as dest_nom,
            a.deleted_at is not null as supprime,
            coalesce((select json_agg(json_build_object('id', c.id_collaborateur, 'prenom', c.prenom, 'nom', c.nom,
                                                        'actif', ${PRESENT}) order by c.nom, c.prenom)
                        from public.collaborateurs c where c.id_collaborateur = any (a.ids_copie)), '[]') as copies
       from public.alertes a
       join public.collaborateurs d on d.id_collaborateur = a.id_destinataire
       left join public.collaborateurs e on e.id_collaborateur = a.id_expediteur
      where a.id = $2 and a.id_destinataire = $1 and (a.deleted_at is null or ${DANS_CORBEILLE})`,
    [idDestinataire, id],
  );
  const l = rows[0];
  if (!l) return null;
  return {
    ...versAlerte(l),
    corps: l.corps,
    expediteurPersonne:
      l.exp_id && l.exp_prenom && l.exp_nom
        ? { id: l.exp_id, nom: nomComplet(l.exp_prenom, l.exp_nom), actif: Boolean(l.exp_actif) }
        : null,
    destinataire: nomComplet(l.dest_prenom, l.dest_nom),
    copies: l.copies.map((c) => ({ id: c.id, nom: nomComplet(c.prenom, c.nom), actif: c.actif })),
    dansCorbeille: l.supprime,
  };
}
