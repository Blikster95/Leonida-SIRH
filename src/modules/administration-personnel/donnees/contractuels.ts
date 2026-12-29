import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { nomPropre } from "@/core/auth/identite";
import { PRESENT, utilisateurCourant, type Utilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import { aujourdhuiParis, idPositif } from "@/core/outils";
import { salarieConserve } from "@/core/securite";
import { accesContrats, exigerAccesContrats } from "./contrats";
import { TYPES_CONTRACTUELS, type Contractuel, type ResultatContractuel, type StatutContractuel, type TypeContractuel } from "./reglesContractuels";
import { CATEGORIES, STATUTS, estDate, type Categorie, type Statut } from "./reglesContrat";
import { CIVILITES } from "./reglesDossier";

/*
 * Contrats de travail (CDI, CDD) et avenants « Changement de cycle horaire » : données fusionnées dans le modèle Word du Paramétrage
 * (`src/workflows/documents-contractuels.ts`), PDF enregistré dans `documents_generes`. Aucune donnée sensible (NIR, IBAN) n'y entre.
 */

let presente = false;
/** La table existe (migration 0065 appliquée) ? Seul le résultat positif est mémorisé. */
export async function contractuelsDisponibles(): Promise<boolean> {
  if (presente) return true;
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.documents_generes') is not null as ok");
  presente = rows[0]?.ok ?? false;
  return presente;
}
export const CONTRACTUELS_INDISPONIBLES = "La base de données n'est pas encore à jour (migration 0065) : cette action n'est pas disponible.";

/** Type de document d'une période : contrat initial CDI / CDD, ou avenant de temps de travail ; les autres périodes n'en ont pas. */
const TYPE_SQL = `case when p.type_contrat not in ('CDI', 'CDD') then null when p.avenant_motif = 'CYCLE' then 'avenant_temps_travail'
                       when p.avenant_motif is null then 'contrat_' || lower(p.type_contrat) end`;

type Ligne = {
  id: number | null; type: TypeContractuel; periode: number | null; effet: string | null; statut: StatutContractuel | null; genere_le: Date | null; par: string | null;
  envoye_le: Date | null; signe_le: string | null; archive: boolean; a_verifier: boolean;
};
const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);
const presenter = (l: Ligne): Contractuel => ({
  id: l.id, type: l.type, periode: l.periode, effet: l.effet, statut: l.statut, genereLe: iso(l.genere_le), generePar: l.par,
  envoyeLe: iso(l.envoye_le), signeLe: l.signe_le, archive: l.archive, aVerifier: l.a_verifier,
});
const CHAMPS = `g.id::int, g.statut, g.genere_le, g.genere_par_nom as par, g.envoye_le, g.date_signature::text as signe_le,
  g.id_document is not null as archive, coalesce(g.statut <> 'SIGNE' and (g.id_periode is null or p.modifie_le > g.genere_le), false) as a_verifier`;

/**
 * Documents d'un salarié : ceux déjà générés, puis ceux qui peuvent l'être pour son contrat le plus récent (contrat initial et avenants de
 * temps de travail depuis). Contrôle d'accès compris.
 */
export async function lireContractuels(salarie: number): Promise<Contractuel[]> {
  await exigerAccesContrats();
  if (!(await contractuelsDisponibles())) return [];
  const { rows } = await db().query<Ligne>(
    `select ${CHAMPS}, coalesce(g.type_document, ${TYPE_SQL}) as type, p.id::int as periode, p.date_debut::text as effet
       from (select x.* from public.adp_periodes_contrat x join public.collaborateurs c on c.id_collaborateur = x.id_collaborateur and ${salarieConserve("c")}
              where x.id_collaborateur = $1) p
       full join (select * from public.documents_generes where id_collaborateur = $1 and type_document <> 'certificat_travail') g on g.id_periode = p.id
      where g.id is not null
         or (${TYPE_SQL} is not null
             and p.date_debut >= (select max(y.date_debut) from public.adp_periodes_contrat y where y.id_collaborateur = $1 and y.avenant_motif is null))
      order by p.date_debut nulls first, g.id`,
    [salarie],
  );
  return rows.map(presenter);
}

export type ContractuelEnCours = Contractuel & { salarie: number; nom: string };
/**
 * Documents à faire signer, tous salariés : ceux générés dont l'exemplaire signé n'est pas revenu, puis les avenants de temps de travail des 3
 * derniers mois jamais générés (la période d'essai étant souvent finie, rien d'autre n'y mène ; un contrat se retrouve par la liste).
 */
export async function lireSignaturesEnCours(): Promise<ContractuelEnCours[]> {
  await exigerAccesContrats();
  if (!(await contractuelsDisponibles())) return [];
  const { rows } = await db().query<Ligne & { salarie: number; nom: string; prenom: string }>(
    `select ${CHAMPS}, g.type_document as type, p.id::int as periode, p.date_debut::text as effet, c.id_collaborateur as salarie, c.nom, c.prenom
       from public.documents_generes g
       join public.collaborateurs c on c.id_collaborateur = g.id_collaborateur and ${salarieConserve("c")}
       left join public.adp_periodes_contrat p on p.id = g.id_periode
      where g.statut in ('EN_ATTENTE', 'ENVOYE')
     union all
     select null, null, null, null, null, null, false, false, 'avenant_temps_travail', p.id::int, p.date_debut::text, c.id_collaborateur, c.nom, c.prenom
       from public.adp_periodes_contrat p
       join public.collaborateurs c on c.id_collaborateur = p.id_collaborateur and ${salarieConserve("c")} and ${PRESENT}
      where p.type_contrat in ('CDI', 'CDD') and p.avenant_motif = 'CYCLE' and p.date_debut >= current_date - 90
        and not exists (select 1 from public.documents_generes g where g.id_periode = p.id and g.type_document = 'avenant_temps_travail')
      order by genere_le nulls last, effet`,
  );
  return rows.map((l) => ({ ...presenter(l), salarie: l.salarie, nom: `${l.prenom} ${nomPropre(l.nom)}` }));
}

/* ---------------------------------------------------------------- Génération */

const fr = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");
const euros = (n: number | null) => (n === null ? "" : `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);
const nombre = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

type Temps = { heures: number | null; forfait: boolean | null; jours: number | null; etp: number | null };
/** « 28 heures par semaine, soit 80 % d'un temps plein de 35 heures » : le cycle donne le temps plein, l'ETP de la période le taux. */
function tempsTravail({ heures, forfait, jours, etp }: Temps): string {
  const taux = etp ?? 1;
  if (forfait) return `${jours ? `${jours} jours par an` : "un nombre annuel de jours"} (forfait annuel en jours)${taux < 1 ? `, au taux d'activité de ${nombre(taux * 100)} %` : ""}`;
  if (!heures) return "";
  if (taux >= 1) return `${nombre(heures)} heures par semaine, à temps plein`;
  return `${nombre(heures * taux)} heures par semaine, à temps partiel, soit ${nombre(taux * 100)} % d'un temps plein de ${nombre(heures)} heures`;
}

type Donnees = {
  type: TypeContractuel | null; matricule: number; nom: string; prenom: string; naissance: string | null; civilite: keyof typeof CIVILITES | null; ville_naissance: string | null;
  adresse: string | null; code_postal: string | null; ville: string | null; contrat: string; debut: string; effet: string; fin: string | null; poste: string; service: string;
  categorie: Categorie; statut_cadre: Statut; lieu: string | null; m_nom: string | null; m_prenom: string | null; salaire: number | null; essai: string | null; renouvelable: boolean;
  heures: number | null; forfait: boolean | null; jours: number | null; etp: number | null;
  a_heures: number | null; a_forfait: boolean | null; a_jours: number | null; a_etp: number | null; signataire_poste: string | null;
};

async function lireDonnees(periode: number, signataire: number): Promise<Donnees | null> {
  const { rows } = await db().query<Donnees>(
    `select ${TYPE_SQL} as type, c.id_collaborateur as matricule, c.nom, c.prenom, c.date_naissance::text as naissance, d.civilite, d.ville_naissance,
            nullif(concat_ws(', ', nullif(trim(d.adresse_1), ''), nullif(trim(d.adresse_2), '')), '') as adresse, d.code_postal, d.ville,
            p.type_contrat as contrat, o.debut::text, p.date_debut::text as effet, f.fin::text, p.intitule_poste as poste, coalesce(s.libelle, p.code_service) as service,
            p.categorie, p.statut_cadre, p.lieu_travail as lieu, m.nom as m_nom, m.prenom as m_prenom, p.salaire_brut::float8 as salaire,
            coalesce(p.essai_fin_manuelle, p.essai_fin_prevue)::text as essai, p.essai_renouvelable as renouvelable,
            y.heures_hebdo::float8 as heures, y.est_forfait_jours as forfait, y.jours_forfait_annuel::int as jours, p.etp::float8 as etp,
            ay.heures_hebdo::float8 as a_heures, ay.est_forfait_jours as a_forfait, ay.jours_forfait_annuel::int as a_jours, a.etp::float8 as a_etp,
            (select z.intitule_poste from public.collaborateurs z where z.id_collaborateur = $2) as signataire_poste
       from public.adp_periodes_contrat p
       join public.collaborateurs c on c.id_collaborateur = p.id_collaborateur and ${salarieConserve("c")}
       left join public.adp_dossiers_personnels d on d.id_collaborateur = c.id_collaborateur
       left join public.param_adp_services s on s.code = p.code_service
       left join public.collaborateurs m on m.id_collaborateur = coalesce(p.manager_id, c.id_manager)
       left join public.gta_cycles_travail y on y.code = p.cycle_travail
       left join lateral (select x.* from public.adp_periodes_contrat x where x.id_collaborateur = p.id_collaborateur and x.date_debut < p.date_debut
                           order by x.date_debut desc, x.id desc limit 1) a on true
       left join public.gta_cycles_travail ay on ay.code = a.cycle_travail
       left join lateral (select max(x.date_debut) as debut from public.adp_periodes_contrat x
                           where x.id_collaborateur = p.id_collaborateur and x.avenant_motif is null and x.date_debut <= p.date_debut) o on true
       -- Un avenant clôt la période précédente : le terme du contrat est celui de sa dernière période.
       left join lateral (select x.date_fin as fin from public.adp_periodes_contrat x
                           where x.id_collaborateur = p.id_collaborateur and x.date_debut >= p.date_debut and (x.id = p.id or x.avenant_motif is not null)
                             and not exists (select 1 from public.adp_periodes_contrat n where n.id_collaborateur = p.id_collaborateur and n.avenant_motif is null
                                              and n.date_debut > p.date_debut and n.date_debut <= x.date_debut)
                           order by x.date_debut desc, x.id desc limit 1) f on true
      where p.id = $1`,
    [periode, signataire],
  );
  return rows[0] ?? null;
}

function phraseEssai(d: Donnees): string {
  if (!d.essai || d.essai < d.effet) return "Le contrat ne comporte pas de période d'essai.";
  const suite = d.contrat === "CDI" && d.renouvelable ? " Elle peut être renouvelée une fois, avec l'accord écrit des deux parties." : "";
  return `Le contrat comporte une période d'essai qui se termine le ${fr(d.essai)} inclus.${suite}`;
}

const sansAccent = (s: string) => s.normalize("NFD").replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, "_");
const enumerer = (l: string[]) => l.map((x) => x.toLocaleLowerCase("fr")).join(", ");

/** Génère (ou remplace, tant qu'il n'est pas signé) le document d'une période. Le signataire est l'utilisateur connecté. Droits vérifiés par l'appelant. */
export async function genererContractuel(u: Utilisateur, periode: number, motifCdd: string): Promise<ResultatContractuel> {
  if (!(await contractuelsDisponibles())) return { ok: false, erreur: CONTRACTUELS_INDISPONIBLES };
  const d = await lireDonnees(periode, u.id);
  if (!d) return { ok: false, erreur: "Période de contrat introuvable : rechargez la page." };
  if (!d.type) return { ok: false, erreur: "Seuls un CDI, un CDD ou un avenant de changement de temps de travail se génèrent ici (alternance : Cerfa)." };
  if (d.matricule === u.id) return { ok: false, erreur: "Vous ne pouvez pas générer votre propre contrat : un autre membre du service RH doit le faire." };
  const motif = motifCdd.trim().replace(/\s+/g, " ").replace(/\.$/, "");
  if (d.type === "contrat_cdd" && !motif) return { ok: false, erreur: "Indiquez le motif du recours au CDD : la loi l'exige dans le contrat." };
  if (d.type === "contrat_cdd" && !estDate(d.fin)) return { ok: false, erreur: "Ce CDD n'a pas de date de fin : complétez d'abord le contrat." };

  const nom = nomPropre(d.nom);
  const signataire = `${u.prenom} ${nomPropre(u.nom)}`;
  const { libelle, fichier } = TYPES_CONTRACTUELS[d.type];
  // Chargé à la demande : l'index du Paramétrage réunit toutes ses pages.
  const { produireDocument, ModeleInvalide } = await import("@/workflows/documents-contractuels");
  let produit: Awaited<ReturnType<typeof produireDocument>>;
  try {
    produit = await produireDocument(
      d.type,
      {
        signataire_nom_prenom: signataire, signataire_nom: nomPropre(u.nom), signataire_prenom: u.prenom, signataire_fonction: d.signataire_poste ?? "",
        salarie_civilite: d.civilite ? CIVILITES[d.civilite] : "", salarie_nom: nom, salarie_prenom: d.prenom, salarie_matricule: String(d.matricule), salarie_date_naissance: fr(d.naissance),
        salarie_ville_naissance: d.ville_naissance ?? "", salarie_adresse: d.adresse ?? "", salarie_code_postal: d.code_postal ?? "", salarie_ville: d.ville ?? "",
        contrat_type: d.contrat, contrat_date_debut: fr(d.debut), contrat_date_fin: fr(d.fin), contrat_motif_cdd: motif, contrat_poste: d.poste, contrat_service: d.service,
        contrat_categorie: CATEGORIES[d.categorie] ?? d.categorie, contrat_statut: STATUTS[d.statut_cadre] ?? d.statut_cadre, contrat_lieu_travail: d.lieu ?? "",
        contrat_manager: d.m_nom ? `${d.m_prenom} ${nomPropre(d.m_nom)}` : "", contrat_temps_travail: tempsTravail(d), contrat_taux_activite: `${nombre((d.etp ?? 1) * 100)} %`,
        contrat_salaire_brut_mensuel: euros(d.salaire), contrat_salaire_brut_annuel: euros(d.salaire === null ? null : d.salaire * 12),
        contrat_periode_essai: phraseEssai(d), contrat_fin_essai: fr(d.essai), avenant_date_effet: fr(d.effet),
        avenant_ancien_temps_travail: tempsTravail({ heures: d.a_heures, forfait: d.a_forfait, jours: d.a_jours, etp: d.a_etp }), avenant_nouveau_temps_travail: tempsTravail(d),
        date_document: fr(aujourdhuiParis()),
      },
      `${libelle} — ${d.prenom} ${nom}`,
    );
  } catch (e) {
    if (e instanceof ModeleInvalide) return { ok: false, erreur: `Le modèle Word ne peut pas être utilisé : ${e.message} Corrigez-le dans Paramétrage > Document.` };
    throw e;
  }
  const { rows } = await db().query<{ id: number }>(
    `insert into public.documents_generes (id_collaborateur, type_document, id_periode, id_modele, nom_fichier, pdf, genere_par, genere_par_nom)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (id_periode, type_document) do update
        set id_modele = excluded.id_modele, nom_fichier = excluded.nom_fichier, pdf = excluded.pdf, statut = 'EN_ATTENTE', genere_le = now(),
            genere_par = excluded.genere_par, genere_par_nom = excluded.genere_par_nom, envoye_le = null
      where documents_generes.statut <> 'SIGNE'
     returning id::int`,
    [d.matricule, d.type, periode, produit.idModele, `${fichier}_${sansAccent(nom)}_${sansAccent(d.prenom)}.pdf`, produit.pdf, u.id, signataire],
  );
  if (!rows[0]) return { ok: false, erreur: "Ce document est déjà signé : il ne peut plus être remplacé." };
  const genere = d.type === "avenant_temps_travail" ? "Avenant généré" : "Contrat de travail généré";
  const avis = [
    produit.manquantes.length ? ` À compléter, laissé en pointillés : ${enumerer(produit.manquantes)}.` : "",
    produit.remplaces.length ? ` Caractères absents des polices du PDF, écrits au plus proche : ${produit.remplaces.join(" ")}.` : "",
  ].join("");
  return { ok: true, id: rows[0].id, message: `${genere} en PDF.${avis}` };
}

/** Contrat initial le plus récent d'un salarié (écran de réussite d'une embauche). */
export async function periodeContratInitial(salarie: number): Promise<number | null> {
  const { rows } = await db().query<{ id: number }>(
    "select id::int from public.adp_periodes_contrat where id_collaborateur = $1 and avenant_motif is null order by date_debut desc, id desc limit 1",
    [salarie],
  );
  return rows[0]?.id ?? null;
}

/** `GET /api/administration/documents-generes?id=…` : PDF généré, pour le service RH et RH_ADMIN. */
export async function ouvrirDocumentGenere(request: NextRequest) {
  const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status, headers: { "Cache-Control": "no-store" } });
  const u = await utilisateurCourant();
  if (!u || !accesContrats(u)) return refus("Accès réservé au service RH.", 403);
  const id = idPositif(request.nextUrl.searchParams.get("id"));
  if (!id || !(await contractuelsDisponibles())) return refus("Document introuvable.", 404);
  const { rows } = await db().query<{ nom: string; pdf: Buffer }>(
    `select g.nom_fichier as nom, g.pdf from public.documents_generes g
       join public.collaborateurs c on c.id_collaborateur = g.id_collaborateur and ${salarieConserve("c")} where g.id = $1`,
    [id],
  );
  if (!rows[0]) return refus("Document introuvable.", 404);
  return new NextResponse(new Uint8Array(rows[0].pdf), {
    headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store", "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(rows[0].nom)}` },
  });
}
