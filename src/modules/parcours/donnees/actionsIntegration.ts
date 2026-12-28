"use server";

import { revalidatePath } from "next/cache";
import { acquitterPourTous } from "@/core/alertes";
import { nomPropre } from "@/core/auth/identite";
import { exigerUtilisateur, PRESENT } from "@/core/auth/session";
import { db, enTransaction } from "@/core/db";
import { aujourdhuiParis, DATE_ISO, idPositif } from "@/core/outils";
import { RefusEssai, lireEssais, renouvelerFinEssai } from "@/workflows/integration";
import { exigerParcours } from "./embauches";
import {
  destinatairesRh,
  exigerManagerDirect,
  integrationMigree,
  lireAProgrammer,
  lireJoursOuvres,
  notifier,
  prevenirManagers,
  programmerDans,
} from "./integration";
import {
  CRENEAUX_JOURNEE,
  DEMI_JOURNEES,
  ELEMENTS,
  MON_ESPACE,
  TYPES_ENTRETIEN,
  estCreneauJournee,
  estDemiJournee,
  estStatutElement,
  lienEntretien,
  lienIntegration,
  type CreneauJournee,
  type DemiJournee,
  type StatutElement,
  type TypeEntretien,
} from "./reglesIntegration";

/** Chaque action revérifie le droit en base : service RH pour le suivi, manager direct pour un entretien, salarié pour sa propre checklist. */

export type ResultatIntegration = { ok: true; message: string } | { ok: false; erreur: string };
class Refus extends Error {}
const refus = (erreur: string): ResultatIntegration => ({ ok: false, erreur });
const NON_MIGRE = "La base de données n'est pas encore à jour : cette action n'est pas disponible.";
const fr = (iso: string) => iso.split("-").reverse().join("/");
const dateValide = (v: unknown): v is string => typeof v === "string" && DATE_ISO.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

/** Écran RH, « Mon espace », planning et contrat montrent la même donnée. */
const rafraichir = () => revalidatePath("/", "layout");

async function executer(travail: () => Promise<string>): Promise<ResultatIntegration> {
  if (!(await integrationMigree())) return refus(NON_MIGRE);
  try {
    const message = await travail();
    rafraichir();
    return { ok: true, message };
  } catch (e) {
    if (e instanceof Refus || e instanceof RefusEssai) return refus(e.message);
    if ((e as { constraint?: string }).constraint === "parcours_renouvellements_uk") return refus("La période d'essai de ce contrat a déjà été renouvelée.");
    throw e;
  }
}

const libelleElement = (code: unknown) => {
  const e = ELEMENTS.find((x) => x.code === code);
  if (!e) throw new Refus("Élément inconnu : rechargez la page.");
  return e;
};
async function salarieSuivi(salarie: unknown) {
  const id = idPositif(salarie);
  const [e] = id === null ? [] : await lireEssais([id]);
  if (!e) throw new Refus("Salarié introuvable, déjà sorti ou sans contrat : rechargez la page.");
  return e;
}

/* ---------------------------------------------------------------- Service RH */

/** Statut d'un élément. « Remis » porte la date de remise (aujourd'hui par défaut) et vaut validation. */
export async function definirElement(salarie: number, code: string, statut: StatutElement, date: string): Promise<ResultatIntegration> {
  const u = await exigerParcours();
  return executer(async () => {
    const element = libelleElement(code);
    if (!estStatutElement(statut)) throw new Refus("Statut inconnu.");
    const jour = aujourdhuiParis();
    const remise = statut === "REMIS" ? date || jour : null;
    if (remise !== null && (!dateValide(remise) || remise > jour || remise < "2000-01-01")) throw new Refus("La date de remise doit être valide et ne pas être dans le futur.");
    const { id } = await salarieSuivi(salarie);
    // Un élément déjà validé garde son auteur : seule la date de remise est corrigée.
    await db().query(
      `insert into public.parcours_integration_elements as x (id_collaborateur, code, libelle, statut, date_remise, valide_par, valide_le)
       values ($1, $2, $3, $4, $5::date, case when $4 = 'REMIS' then $6::int end, case when $4 = 'REMIS' then now() end)
       on conflict (id_collaborateur, code) do update
         set statut = excluded.statut, date_remise = excluded.date_remise, modifie_le = now(),
             valide_par = case when x.statut = 'REMIS' and excluded.statut = 'REMIS' then x.valide_par else excluded.valide_par end,
             valide_le = case when x.statut = 'REMIS' and excluded.statut = 'REMIS' then x.valide_le else excluded.valide_le end,
             valide_par_salarie = x.valide_par_salarie and x.statut = 'REMIS' and excluded.statut = 'REMIS'`,
      [id, element.code, element.libelle, statut, remise, u.id],
    );
    return `${element.libelle} : enregistré.`;
  });
}

/** Date de la journée d'intégration : placée aussitôt dans le planning du salarié, avec une alerte verte. Date vide : journée retirée. */
export async function definirJournee(salarie: number, date: string, creneau: CreneauJournee): Promise<ResultatIntegration> {
  const u = await exigerParcours();
  return executer(async () => {
    const e = await salarieSuivi(salarie);
    if (!date) {
      await db().query("delete from public.parcours_journees_integration where id_collaborateur = $1", [e.id]);
      return "Journée d'intégration retirée du planning.";
    }
    if (!dateValide(date) || !estCreneauJournee(creneau)) throw new Refus("Date ou créneau invalide.");
    if (date < e.debut) throw new Refus(`La journée d'intégration ne peut pas précéder l'arrivée, le ${fr(e.debut)}.`);
    if (date > `${Number(e.debut.slice(0, 4)) + 2}${e.debut.slice(4)}`) throw new Refus("La journée d'intégration est trop éloignée de l'arrivée : vérifiez l'année.");
    if (!(await lireJoursOuvres())(date)) throw new Refus("Choisissez un jour ouvré : ni week-end, ni jour férié, ni fermeture.");
    const { rowCount } = await db().query(
      `insert into public.parcours_journees_integration as j (id_collaborateur, date_journee, creneau, saisie_par) values ($1, $2, $3, $4)
       on conflict (id_collaborateur) do update
         set date_journee = excluded.date_journee, creneau = excluded.creneau, saisie_par = excluded.saisie_par, saisie_le = now(),
             valide_par = null, valide_le = null, valide_par_salarie = false
       where (j.date_journee, j.creneau) is distinct from (excluded.date_journee, excluded.creneau)`,
      [e.id, date, creneau, u.id],
    );
    if (!rowCount) return "Journée d'intégration inchangée.";
    const quand = `${fr(date)} (${CRENEAUX_JOURNEE[creneau].toLowerCase()})`;
    if (date >= aujourdhuiParis()) {
      await notifier([e.id], { niveau: "VERT", intitule: `Journée d'intégration le ${fr(date)}`, lien: MON_ESPACE, corps: `Votre journée d'intégration est prévue le ${quand}. Elle est inscrite dans votre planning.` });
      await notifier((await destinatairesRh(e.referents, u.id)).filter((id) => id !== e.id), {
        niveau: "VERT",
        intitule: `Journée d'intégration planifiée : ${e.nom}`,
        lien: lienIntegration(e.id),
        corps: `La journée d'intégration de ${e.nom} est prévue le ${quand}. Elle est inscrite dans son planning.`,
      });
    }
    return `Journée d'intégration placée dans le planning du salarié, le ${quand}.`;
  });
}

/** Journée d'intégration réalisée, ou non. `salarie` null : le compte connecté, depuis « Mon espace ». */
async function marquerJournee(id: number, auteur: number, faite: boolean, parSalarie: boolean) {
  const { rows } = await db().query<{ date: string }>("select date_journee::text as date from public.parcours_journees_integration where id_collaborateur = $1", [id]);
  if (!rows[0]) throw new Refus("Aucune journée d'intégration n'est planifiée.");
  if (faite && rows[0].date > aujourdhuiParis()) throw new Refus(`La journée d'intégration a lieu le ${fr(rows[0].date)} : elle pourra être validée à partir de ce jour.`);
  const { rowCount } = await db().query(
    faite
      ? "update public.parcours_journees_integration set valide_par = $2, valide_le = now(), valide_par_salarie = $3 where id_collaborateur = $1 and valide_le is null"
      : "update public.parcours_journees_integration set valide_par = null, valide_le = null, valide_par_salarie = false where id_collaborateur = $1 and valide_le is not null and (valide_par_salarie or not $3) and $2::int is not null",
    [id, auteur, parSalarie],
  );
  if (!rowCount && !faite) throw new Refus("Validation faite par le service RH : lui seul peut la retirer.");
  return faite ? "Journée d'intégration validée." : "Validation de la journée d'intégration retirée.";
}

export async function validerJournee(salarie: number, faite: boolean): Promise<ResultatIntegration> {
  const u = await exigerParcours();
  return executer(async () => marquerJournee((await salarieSuivi(salarie)).id, u.id, faite === true, false));
}

const signales = (programmes: number, prevenus: number) =>
  prevenus === programmes ? "Le manager est prévenu." : prevenus ? "Certains salariés n'ont pas de manager : rattachez-les dans leur contrat." : "Aucun manager n'est rattaché : personne n'a été prévenu.";

/** « Renouveler la période d'essai » (CDI seulement) : nouvelle fin écrite dans le contrat, et 3e entretien programmé, ensemble ou pas du tout. */
export async function renouvelerEssai(salarie: number, date: string): Promise<ResultatIntegration> {
  const u = await exigerParcours();
  return executer(async () => {
    const id = idPositif(salarie);
    if (id === null || !dateValide(date)) throw new Refus("Salarié ou date invalide.");
    const { nom, fin, programmes } = await enTransaction(async (c) => {
      const r = await renouvelerFinEssai(c, id, date);
      await c.query(
        "insert into public.parcours_renouvellements_essai (id_collaborateur, debut_contrat, ancienne_fin, nouvelle_fin, renouvele_par) values ($1, $2, $3, $4, $5)",
        [id, r.debut, r.ancienne, r.fin, u.id],
      );
      return { nom: r.nom, fin: r.fin, programmes: await programmerDans(c, id) };
    });
    const prevenus = await prevenirManagers(programmes);
    const suite = programmes.length ? `3e entretien programmé. ${signales(programmes.length, prevenus)}` : "Aucun 3e entretien : sa date serait déjà passée.";
    return `Période d'essai de ${nom} renouvelée jusqu'au ${fr(fin)}${fin === date ? "" : " (jour ouvré suivant)"}, dans son contrat. ${suite}`;
  });
}

/** Programme les entretiens manquants, ou à recalculer après une modification du contrat. `salarie` null : tous les salariés suivis. */
export async function programmerEntretiens(salarie: number | null): Promise<ResultatIntegration> {
  await exigerParcours();
  return executer(async () => {
    const ids = salarie === null ? await lireAProgrammer() : [(await salarieSuivi(salarie)).id];
    const programmes = await enTransaction((c) => programmerDans(c, ids));
    if (!programmes.length) return "Tous les entretiens sont déjà programmés.";
    const n = programmes.length;
    return `${n} entretien${n > 1 ? "s programmés" : " programmé"}. ${signales(n, await prevenirManagers(programmes))}`;
  });
}

/** Renvoie l'alerte orange au manager actuel, par exemple après un changement de manager. */
export async function relancerManager(salarie: number): Promise<ResultatIntegration> {
  await exigerParcours();
  return executer(async () => {
    const { id } = await salarieSuivi(salarie);
    const { rows } = await db().query<{ id: number }>("select id::int from public.parcours_entretiens_essai where id_collaborateur = $1 and statut = 'A_VALIDER'", [id]);
    if (!(await prevenirManagers(rows.map((r) => r.id)))) throw new Refus("Aucun entretien à valider, ou aucun manager rattaché à ce salarié.");
    return "Le manager a reçu une nouvelle alerte.";
  });
}

/* ---------------------------------------------------------------- Manager */

/** Validation d'un entretien par le manager direct, avec la date et la demi-journée retenues. Il entre alors dans le planning du salarié. */
export async function validerEntretien(entretien: number, date: string, creneau: DemiJournee): Promise<ResultatIntegration> {
  const u = await exigerManagerDirect();
  return executer(async () => {
    const id = idPositif(entretien);
    if (id === null || !dateValide(date) || !estDemiJournee(creneau)) throw new Refus("Entretien, date ou créneau invalide.");
    if (date < aujourdhuiParis()) throw new Refus("Choisissez une date à partir d'aujourd'hui.");
    if (!(await lireJoursOuvres())(date)) throw new Refus("Choisissez un jour ouvré : ni week-end, ni jour férié, ni fermeture.");
    const r = await enTransaction(async (c) => {
      const { rows } = await c.query<{ salarie: number; type: TypeEntretien; nom: string; prenom: string; debut: string; fin: string; journee: string | null }>(
        `select e.id_collaborateur as salarie, e.type, c.nom, c.prenom, e.debut_contrat::text as debut, e.fin_essai::text as fin, j.date_journee::text as journee
           from public.parcours_entretiens_essai e join public.collaborateurs c using (id_collaborateur)
           left join public.parcours_journees_integration j using (id_collaborateur)
          where e.id = $1 and c.id_manager = $2 and c.id_collaborateur <> $2 and ${PRESENT} for update of e`,
        [id, u.id],
      );
      const x = rows[0];
      if (!x) throw new Refus("Entretien introuvable, ou salarié qui n'est pas dans votre équipe directe.");
      if (date < x.debut || date > x.fin) throw new Refus(`La date doit rester dans la période d'essai, du ${fr(x.debut)} au ${fr(x.fin)}.`);
      await c.query(
        "update public.parcours_entretiens_essai set date_prevue = $2, creneau = $3, statut = 'VALIDE', date_validee = $2, valide_par = $4, valide_le = now() where id = $1",
        [id, date, creneau, u.id],
      );
      return x;
    });
    await acquitterPourTous("ADP", [lienEntretien(id)]);
    const nom = `${r.prenom} ${nomPropre(r.nom)}`;
    const quand = `${fr(date)} (${DEMI_JOURNEES[creneau].toLowerCase()})`;
    const [essai] = await lireEssais([r.salarie]);
    await notifier((await destinatairesRh(essai?.referents ?? [], u.id)).filter((x) => x !== r.salarie), {
      niveau: "VERT",
      intitule: `Entretien validé : ${nom}`,
      lien: lienIntegration(r.salarie),
      corps: `${TYPES_ENTRETIEN[r.type]} de ${nom} : validé par son manager pour le ${quand}. Le rendez-vous est inscrit dans le planning du salarié.${r.journee ? ` Journée d'intégration confirmée le ${fr(r.journee)}.` : ""}`,
    });
    return `Entretien de ${nom} validé pour le ${quand}. Il est inscrit dans son planning.`;
  });
}

/* ---------------------------------------------------------------- Salarié (« Mon espace ») */

/** Le salarié coche un élément reçu, ou retire sa propre validation. L'identifiant ne vient jamais du navigateur. `code` « JOURNEE » : journée d'intégration. */
export async function cocherMonElement(code: string, coche: boolean): Promise<ResultatIntegration> {
  const u = await exigerUtilisateur();
  return executer(async () => {
    if (code === "JOURNEE") return marquerJournee(u.id, u.id, coche === true, true);
    const element = libelleElement(code);
    if (coche === true) {
      await db().query(
        `insert into public.parcours_integration_elements as x (id_collaborateur, code, libelle, statut, date_remise, valide_par, valide_le, valide_par_salarie)
         values ($1, $2, $3, 'REMIS', $4::date, $1, now(), true)
         on conflict (id_collaborateur, code) do update
           set statut = 'REMIS', date_remise = excluded.date_remise, valide_par = excluded.valide_par, valide_le = now(), valide_par_salarie = true, modifie_le = now()
         where x.statut <> 'REMIS'`,
        [u.id, element.code, element.libelle, aujourdhuiParis()],
      );
      return `${element.libelle} : réception validée.`;
    }
    const { rowCount } = await db().query(
      `update public.parcours_integration_elements
          set statut = 'EN_ATTENTE', date_remise = null, valide_par = null, valide_le = null, valide_par_salarie = false, modifie_le = now()
        where id_collaborateur = $1 and code = $2 and statut = 'REMIS' and valide_par_salarie`,
      [u.id, element.code],
    );
    if (!rowCount) throw new Refus("Remise validée par le service RH : lui seul peut la modifier.");
    return `${element.libelle} : validation retirée.`;
  });
}
