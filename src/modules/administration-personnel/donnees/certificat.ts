import "server-only";
import type { PoolClient } from "pg";
import { nomPropre } from "@/core/auth/identite";
import { enPoste } from "@/core/auth/session";
import { db, enTransaction } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import { ajouterJours, type TypeContrat } from "./reglesContrat";
import { CIVILITES } from "./reglesDossier";
import { TAILLE_MORCEAU_DOCUMENT } from "./reglesDocuments";

/*
 * Certificat de travail d'un contrat qui se termine (migration 0066) : PDF rangé aussitôt dans « Mon dossier > Mes documents », sans signature
 * à suivre. Quand le générer, et le motif de sortie : module Parcours (`src/workflows/certificat-travail.ts`), qui vérifie les droits.
 * Rien ici ne lit la session : la tâche quotidienne n'a pas de compte connecté.
 */

let presente = false;
/** La migration 0066 est appliquée ? Seul le résultat positif est mémorisé. */
export async function certificatsDisponibles(): Promise<boolean> {
  if (presente) return true;
  const { rows } = await db().query("select 1 from information_schema.columns where table_schema = 'public' and table_name = 'documents_generes' and column_name = 'date_sortie'");
  presente = rows.length > 0;
  return presente;
}

/** Condition SQL : un autre contrat, ou un avenant, prend la suite de la période `p` sans un jour de coupure. */
const SUIVIE = `exists (select 1 from public.adp_periodes_contrat n where n.id_collaborateur = p.id_collaborateur and n.type_contrat <> 'Stage'
                         and (n.date_debut, n.id) > (p.date_debut, p.id) and n.date_debut <= p.date_fin + 1)`;
const JOUR = "(now() at time zone 'Europe/Paris')::date";

export type FinCertifiee = { salarie: number; periode: number; fin: string };

/** CDD et alternances (apprentissage et professionnalisation, non distingués en base) dont le terme tombe d'ici `jours` jours, sans suite prévue. */
export async function contratsATerme(jours: number, salarie: number | null = null): Promise<FinCertifiee[]> {
  const { rows } = await db().query<FinCertifiee>(
    `select p.id_collaborateur as salarie, p.id::int as periode, p.date_fin::text as fin
       from public.adp_periodes_contrat p join public.collaborateurs c on c.id_collaborateur = p.id_collaborateur and ${salarieConserve("c")}
      where p.type_contrat in ('CDD', 'Alternance') and p.date_fin between ${JOUR} and ${JOUR} + $1::int and not ${SUIVIE}
        and ($2::int is null or p.id_collaborateur = $2)
      order by p.date_fin, p.id_collaborateur`,
    [jours, salarie],
  );
  return rows;
}

export type CertificatDepose = { id: number; salarie: number; periode: number | null; fin: string; perime: boolean };
/**
 * Certificats des sorties à venir ou des 30 derniers jours. `perime` : la date de fin a changé depuis, le contrat est prolongé ou renouvelé,
 * ou sa période a été supprimée.
 */
export async function lireCertificats(): Promise<CertificatDepose[]> {
  const { rows } = await db().query<CertificatDepose>(
    `select g.id::int, g.id_collaborateur as salarie, g.id_periode::int as periode, g.date_sortie::text as fin,
            p.id is null or p.date_fin is distinct from g.date_sortie or ${SUIVIE} as perime
       from public.documents_generes g left join public.adp_periodes_contrat p on p.id = g.id_periode
      where g.type_document = 'certificat_travail' and g.date_sortie >= ${JOUR} - 30`,
  );
  return rows;
}

const SUPPRIMER = `with g as (delete from public.documents_generes where type_document = 'certificat_travail' and $CONDITION returning id_document)
  delete from public.adp_documents where id in (select id_document from g)`;

/** Retire des certificats qui ne sont plus valables, avec leur copie dans « Mes documents ». */
export async function retirerCertificats(ids: number[]): Promise<void> {
  if (ids.length) await db().query(SUPPRIMER.replace("$CONDITION", "id = any($1::int[])"), [ids]);
}
/** Sortie annulée : certificat retiré dans la transaction de l'appelant. */
export async function retirerCertificatsAVenir(client: PoolClient, salarie: number): Promise<void> {
  if (await certificatsDisponibles()) await client.query(SUPPRIMER.replace("$CONDITION", `id_collaborateur = $1 and date_sortie >= ${JOUR}`), [salarie]);
}

/* ---------------------------------------------------------------- Contenu */

type Periode = { id: number; type: TypeContrat; debut: string; fin: string | null; poste: string; avenant: boolean };
export type Emploi = { debut: string; fin: string; poste: string };

/**
 * Emplois occupés sans un jour de coupure jusqu'à la période `cible`, dans l'ordre. Un avenant qui garde le poste prolonge la ligne précédente ;
 * un nouveau contrat a toujours la sienne. Un stage n'est pas un emploi salarié : il interrompt la suite.
 */
export function emploisSuccessifs(periodes: readonly Periode[], cible: number, sortie: string): Emploi[] {
  const triees = [...periodes].sort((a, b) => a.debut.localeCompare(b.debut) || a.id - b.id);
  const rang = triees.findIndex((p) => p.id === cible);
  if (rang < 0) return [];
  let premier = rang;
  while (premier > 0) {
    const avant = triees[premier - 1];
    if (avant.type === "Stage" || (avant.fin !== null && avant.fin < ajouterJours(triees[premier].debut, -1))) break;
    premier--;
  }
  const emplois: Emploi[] = [];
  triees.slice(premier, rang + 1).forEach((p, i, suite) => {
    // Une période ne dépasse jamais le début de la suivante, même si sa date de fin n'a pas été saisie.
    const fin = i === suite.length - 1 ? sortie : ajouterJours(suite[i + 1].debut, -1);
    const precedent = emplois.at(-1);
    if (p.avenant && precedent?.poste === p.poste) precedent.fin = fin;
    else emplois.push({ debut: p.debut, fin, poste: p.poste });
  });
  return emplois;
}

/** Garanties maintenues : celles auxquelles le salarié adhère à sa sortie. Vide : aucune, donc aucune portabilité. */
export const garantiesMaintenues = (mutuelle: boolean, prevoyance: boolean) => [mutuelle && "santé", prevoyance && "prévoyance"].filter(Boolean).join(" et ");

type Donnees = {
  nom: string; prenom: string; naissance: string | null; civilite: keyof typeof CIVILITES | null; ville_naissance: string | null; adresse: string | null; code_postal: string | null; ville: string | null; type: TypeContrat; fin: string | null; suivie: boolean;
  mutuelle: boolean | null; prevoyance: boolean | null; s_id: number | null; s_nom: string | null; s_prenom: string | null; s_poste: string | null; periodes: Periode[];
};

/** Signataire : le compte demandé s'il est en poste, sinon le RH référent du contrat, le RRH, puis un RH / Admin du service RH ; jamais le salarié. */
async function lireDonnees(periode: number, signataire: number | null): Promise<Donnees | null> {
  const { rows } = await db().query<Donnees>(
    `select c.nom, c.prenom, c.date_naissance::text as naissance, d.civilite, d.ville_naissance, nullif(concat_ws(', ', nullif(trim(d.adresse_1), ''), nullif(trim(d.adresse_2), '')), '') as adresse, d.code_postal, d.ville,
            p.type_contrat as type, p.date_fin::text as fin, ${SUIVIE} as suivie, a.mutuelle = 'ADHERENT' as mutuelle, a.prevoyance = 'ADHERENT' as prevoyance,
            s.id_collaborateur as s_id, s.nom as s_nom, s.prenom as s_prenom, s.intitule_poste as s_poste,
            (select json_agg(json_build_object('id', x.id, 'type', x.type_contrat, 'debut', x.date_debut, 'fin', x.date_fin, 'poste', x.intitule_poste, 'avenant', x.avenant_motif is not null))
               from public.adp_periodes_contrat x where x.id_collaborateur = p.id_collaborateur) as periodes
       from public.adp_periodes_contrat p
       join public.collaborateurs c on c.id_collaborateur = p.id_collaborateur and ${salarieConserve("c")}
       left join public.adp_dossiers_personnels d on d.id_collaborateur = c.id_collaborateur
       left join lateral (select x.mutuelle, x.prevoyance from public.adp_protection_periodes x
                           where x.id_collaborateur = c.id_collaborateur and x.date_debut <= p.date_fin and (x.date_fin is null or x.date_fin >= p.date_fin)
                           order by x.date_debut desc limit 1) a on true
       left join lateral (select z.id_collaborateur, z.nom, z.prenom, z.intitule_poste from public.collaborateurs z
                           where z.id_collaborateur <> c.id_collaborateur and ${enPoste("z")}
                             and (z.id_collaborateur in ($2, p.rh_referent_id, p.rrh_referent_id) or (z.profil_acces = 'RH_ADMIN' and z.code_service = 'RH'))
                           order by coalesce(z.id_collaborateur = $2, false) desc, coalesce(z.id_collaborateur = p.rh_referent_id, false) desc,
                                    coalesce(z.id_collaborateur = p.rrh_referent_id, false) desc, z.id_collaborateur limit 1) s on true
      where p.id = $1`,
    [periode, signataire],
  );
  return rows[0] ?? null;
}

const fr = (d: string) => d.split("-").reverse().join("/");
const sansAccent = (s: string) => s.normalize("NFD").replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, "_");

/** `sans` : aucun certificat à remettre (stage, contrat qui continue, période disparue). */
export type ResultatCertificat = { etat: "depose"; manquantes: string[] } | { etat: "sans" } | { etat: "refus"; erreur: string };

/**
 * Génère le certificat de la période qui met fin au contrat et le range, validé, dans « Mes documents » ; un certificat déjà déposé pour cette
 * période est remplacé. `portable` : le motif ouvre droit à la portabilité ; sinon son passage est retiré, comme sans mutuelle ni prévoyance. `auteur` : compte qui a
 * enregistré la sortie, signataire du document ; null pour la tâche quotidienne.
 */
export async function deposerCertificat({ salarie, periode, fin }: FinCertifiee, portable: boolean, auteur: number | null): Promise<ResultatCertificat> {
  const d = await lireDonnees(periode, auteur);
  if (!d || d.type === "Stage" || d.fin !== fin || d.suivie) return { etat: "sans" };
  if (d.s_id === null) return { etat: "refus", erreur: "aucun signataire en poste au service RH" };
  const emplois = emploisSuccessifs(d.periodes, periode, fin);
  const garanties = garantiesMaintenues(d.mutuelle === true, d.prevoyance === true);
  const nom = nomPropre(d.nom);
  const signataire = `${d.s_prenom} ${nomPropre(d.s_nom!)}`;
  // Chargé à la demande : l'index du Paramétrage réunit toutes ses pages.
  const { produireDocument, ModeleInvalide } = await import("@/workflows/documents-contractuels");
  let produit: Awaited<ReturnType<typeof produireDocument>>;
  try {
    produit = await produireDocument(
      "certificat_travail",
      {
        signataire_nom_prenom: signataire, signataire_nom: nomPropre(d.s_nom!), signataire_prenom: d.s_prenom!, signataire_fonction: d.s_poste ?? "",
        salarie_civilite: d.civilite ? CIVILITES[d.civilite] : "", salarie_date_naissance: d.naissance ? fr(d.naissance) : "", salarie_ville_naissance: d.ville_naissance ?? "",
        salarie_nom: d.nom.toLocaleUpperCase("fr"), salarie_prenom: d.prenom, salarie_matricule: String(salarie), salarie_adresse: d.adresse ?? "",
        salarie_code_postal: d.code_postal ?? "", salarie_ville: d.ville ?? "", certificat_date_debut: fr(emplois[0].debut), certificat_date_fin: fr(fin),
        certificat_garanties: garanties, date_document: fr(fin),
      },
      `Certificat de travail — ${d.prenom} ${nom}`,
      { periodes: emplois.map((e) => ({ dates: `Du ${fr(e.debut)} au ${fr(e.fin)}`, emploi: e.poste })), portabilite: portable && garanties !== "" },
    );
  } catch (e) {
    if (e instanceof ModeleInvalide) return { etat: "refus", erreur: "modèle Word inutilisable, à corriger dans Paramétrage > Document" };
    throw e;
  }
  const fichier = `Certificat_de_travail_${sansAccent(nom)}_${sansAccent(d.prenom)}.pdf`;
  const range = await enTransaction(async (c) => {
    // Fiche tenue : deux passages simultanés ne déposent jamais deux certificats, et la date est relue après une éventuelle annulation.
    await c.query("select 1 from public.collaborateurs where id_collaborateur = $1 for update", [salarie]);
    const { rows: valides } = await c.query(`select 1 from public.adp_periodes_contrat p where p.id = $1 and p.date_fin = $2::date and not ${SUIVIE}`, [periode, fin]);
    if (!valides.length) return false;
    const { rows } = await c.query<{ id: number }>(
      `insert into public.adp_documents (matricule, categorie, nom_fichier, type_mime, taille_octets, depose_par, statut, date_validation, traite_par)
       values ($1, 'CERTIFICAT_TRAVAIL', $2, 'application/pdf', $3, $4, 'VALIDE', now(), $4) returning id::int`,
      [salarie, fichier, produit.pdf.length, auteur],
    );
    const { id } = rows[0];
    await c.query("update public.adp_documents set url_fichier = 'adp-documents/' || matricule || '/' || id where id = $1", [id]);
    for (let rang = 0; rang * TAILLE_MORCEAU_DOCUMENT < produit.pdf.length; rang++) {
      const morceau = produit.pdf.subarray(rang * TAILLE_MORCEAU_DOCUMENT, (rang + 1) * TAILLE_MORCEAU_DOCUMENT);
      await c.query("insert into public.adp_documents_morceaux (id_document, rang, contenu) values ($1, $2, $3)", [id, rang, morceau]);
    }
    // Certificat déjà déposé pour cette période, ou resté sans période : remplacé.
    await c.query(SUPPRIMER.replace("$CONDITION", `id_collaborateur = $1 and (id_periode = $2 or (id_periode is null and date_sortie >= ${JOUR}))`), [salarie, periode]);
    await c.query(
      `insert into public.documents_generes (id_collaborateur, type_document, id_periode, id_modele, nom_fichier, pdf, statut, genere_par, genere_par_nom, id_document, date_sortie)
       values ($1, 'certificat_travail', $2, $3, $4, $5, 'DEPOSE', $6, $7, $8, $9::date)`,
      [salarie, periode, produit.idModele, fichier, produit.pdf, d.s_id, signataire, id, fin],
    );
    return true;
  });
  return range ? { etat: "depose", manquantes: produit.manquantes } : { etat: "sans" };
}
