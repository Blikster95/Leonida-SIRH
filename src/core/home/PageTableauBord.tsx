import type { Metadata } from "next";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import {
  Briefcase,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
  Hourglass,
  LayoutGrid,
  ListChecks,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";
import { exigerUtilisateur, type Role, type Utilisateur } from "@/core/auth/session";
import { nomPropre, service } from "@/core/auth/identite";
import { BandeauRaccourcis } from "./BandeauRaccourcis";
import { CartesModules } from "./CarteModule";
import { construireVisite } from "./fichesUtilisationSirh";
import {
  CONTRATS,
  lireActionsRh,
  lireDernieresDemandes,
  lireEffectif,
  lireEquipeDuJour,
  lireIdManager,
  lireRecrutementManager,
  lireRecrutementRh,
  lireSoldes,
  lireValidationsEquipe,
  type MembreEquipe,
  type Soldes,
} from "./tableauBord";
import { VisiteGuideeAccueil } from "./VisiteGuideeAccueil";
import { BadgeEtat, BadgeStatut, Carte, dateCourte, jourCourt, Kpi, nombreFr, Vide } from "./Widgets";

export const metadata: Metadata = { title: "Accueil" };

const ROLES: Record<Role, string> = { COLLABORATEUR: "Collaborateur", MANAGER: "Manager", RH_ADMIN: "RH / Admin" };

const DATE_DU_JOUR = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Paris",
});

/** Tableau de bord d'accueil, personnalisé selon le rôle relu en base. */
export default async function PageTableauBord() {
  const u = await exigerUtilisateur();
  const jour = DATE_DU_JOUR.format(new Date());
  const s = service(u.code_service);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-16">
      <header
        data-tour="accueil-entete"
        className="relative scroll-mt-20 overflow-hidden rounded-2xl border border-bord bg-surface/70 p-6 backdrop-blur-md sm:p-8"
        style={{
          backgroundImage:
            "radial-gradient(40rem 12rem at 15% 130%, rgb(59 92 205 / 0.22), transparent 70%), radial-gradient(36rem 12rem at 60% 140%, rgb(218 78 198 / 0.18), transparent 70%), radial-gradient(30rem 10rem at 100% 120%, rgb(255 189 98 / 0.16), transparent 70%)",
        }}
      >
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: "var(--degrade)" }} />
        <p className="text-sm text-texte-2 first-letter:uppercase">{jour}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-4">
          <h1 className="min-w-0 flex-1 font-titre text-2xl font-semibold">Bonjour {nomPropre(u.prenom)}</h1>
          <VisiteGuideeAccueil idCollaborateur={u.id} etapes={construireVisite(u.role, u.code_service)} />
          <div className="mt-3 flex basis-full flex-wrap items-center gap-2 text-xs">
            <span className="degrade-action rounded-full px-3 py-1 font-medium text-white">{ROLES[u.role]}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-bord bg-surface-2/70 px-3 py-1 text-texte-2">
              <span aria-hidden="true" className="size-2 rounded-full" style={{ background: s.couleur }} />
              {s.libelle}
            </span>
          </div>
        </div>
      </header>

      <BandeauRaccourcis idCollaborateur={u.id} role={u.role} service={u.code_service} />

      <section data-tour="tableau-bord" aria-labelledby="titre-tableau-bord" className="scroll-mt-20">
        <h2 id="titre-tableau-bord" className="mb-3 font-titre text-xl font-semibold">
          Mon tableau de bord
        </h2>
        {u.role === "RH_ADMIN" ? (
          <TableauRh u={u} />
        ) : u.role === "MANAGER" ? (
          <TableauManager u={u} />
        ) : (
          <TableauCollaborateur u={u} />
        )}
      </section>

      <section data-tour="espaces" aria-labelledby="titre-espaces" className="scroll-mt-20">
        <h2 id="titre-espaces" className="mb-3 flex items-center gap-2 font-titre text-base font-semibold">
          <LayoutGrid size={18} className="text-accent" aria-hidden="true" />
          Tous les espaces SIRH
        </h2>
        <CartesModules role={u.role} service={u.code_service} compact />
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- Collaborateur */

async function TableauCollaborateur({ u }: { u: Utilisateur }) {
  const [soldes, demandes, idManager] = await Promise.all([lireSoldes(u.id), lireDernieresDemandes(u.id), lireIdManager(u.id)]);
  const equipe = (await lireEquipeDuJour(idManager, u.id)).filter((m) => m.etat !== null);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Carte titre="Mes soldes GTA" icone={Wallet} lien="/gta" libelleLien="Ouvrir la GTA">
        <GrilleSoldes soldes={soldes} />
      </Carte>

      <Carte titre="Mes dernières demandes" icone={ListChecks}>
        {demandes.length === 0 ? (
          <Vide>Aucune demande pour le moment.</Vide>
        ) : (
          <ul className="flex flex-col divide-y divide-bord">
            {demandes.map((d) => (
              <li key={d.cle}>
                <Link href={d.lien} className="flex items-center justify-between gap-3 rounded-lg py-2.5 hover:bg-surface-2/60">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{d.libelle}</span>
                    <span className="text-xs text-texte-2">Le {dateCourte(d.date)}</span>
                  </span>
                  <BadgeStatut statut={d.statut} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Carte>

      <Carte titre="Mon équipe aujourd'hui" icone={UsersRound}>
        {equipe.length === 0 ? (
          <Vide>Aucun collègue absent ou en télétravail aujourd&apos;hui.</Vide>
        ) : (
          <ListeEquipe membres={equipe} />
        )}
      </Carte>
    </div>
  );
}

function GrilleSoldes({ soldes, compact = false }: { soldes: Soldes; compact?: boolean }) {
  return (
    <div className={`grid gap-3 ${compact ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3"}`}>
      <Kpi libelle="CP restants" valeur={nombreFr(soldes.cp)} unite="j" />
      {soldes.afficherRtt && <Kpi libelle="RTT / JDR" valeur={nombreFr(soldes.rtt)} unite="j" />}
      {!compact && soldes.afficherRecup && <Kpi libelle="Récupération" valeur={nombreFr(soldes.recup)} unite="h" />}
    </div>
  );
}

function ListeEquipe({ membres, max = 8 }: { membres: MembreEquipe[]; max?: number }) {
  return (
    <>
      <ul className="flex flex-col divide-y divide-bord">
        {membres.slice(0, max).map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 py-2">
            <span className="truncate text-sm">
              {nomPropre(m.prenom)} {nomPropre(m.nom)}
            </span>
            <BadgeEtat etat={m.etat} />
          </li>
        ))}
      </ul>
      {membres.length > max && <p className="mt-2 text-xs text-texte-2">Et {membres.length - max} autre(s).</p>}
    </>
  );
}

/* ---------------------------------------------------------------- Manager */

async function TableauManager({ u }: { u: Utilisateur }) {
  const [validations, equipe, recrutement, soldes] = await Promise.all([
    lireValidationsEquipe(u.id),
    lireEquipeDuJour(u.id, u.id),
    lireRecrutementManager(u.id),
    lireSoldes(u.id),
  ]);
  const absents = equipe.filter((m) => m.etat === "ABSENT").length;
  const teletravail = equipe.filter((m) => m.etat === "TELETRAVAIL").length;
  const presents = equipe.length - absents - teletravail;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Carte titre="Demandes GTA à valider" icone={ClipboardCheck} lien="/gta?onglet=expert" libelleLien="Traiter">
        <Kpi libelle="En attente de ma validation" valeur={validations.total} href="/gta?onglet=expert" accent={validations.total > 0} />
        {validations.recentes.length === 0 ? (
          <Vide>Aucune demande en attente.</Vide>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-bord">
            {validations.recentes.map((d) => (
              <li key={d.id} className="py-2">
                <span className="block truncate text-sm font-medium">{nomPropre(d.salarie)}</span>
                <span className="text-xs text-texte-2">
                  {d.libelle} · {d.du === d.au ? `le ${jourCourt(d.du)}` : `du ${jourCourt(d.du)} au ${jourCourt(d.au)}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Carte>

      <Carte titre="Mon équipe aujourd'hui" icone={UsersRound} lien="/gta?onglet=expert&vue=planning" libelleLien="Planning">
        {equipe.length === 0 ? (
          <Vide>Aucun collaborateur rattaché.</Vide>
        ) : (
          <>
            <div className="mb-3 grid grid-cols-3 gap-2">
              <Kpi libelle="Présents" valeur={presents} />
              <Kpi libelle="Absents" valeur={absents} />
              <Kpi libelle="Télétravail" valeur={teletravail} />
            </div>
            {absents + teletravail === 0 ? (
              <Vide>Toute l&apos;équipe est présente.</Vide>
            ) : (
              <ListeEquipe membres={equipe.filter((m) => m.etat !== null)} max={6} />
            )}
          </>
        )}
      </Carte>

      <Carte titre="Recrutement de mon périmètre" icone={Briefcase} lien="/recrutement" libelleLien="Pilotage">
        <div className="grid grid-cols-3 gap-2">
          <Kpi libelle="Demandes en cours" valeur={recrutement.demandes} href="/recrutement" />
          <Kpi libelle="Offres ouvertes" valeur={recrutement.offres} href="/recrutement" />
          <Kpi libelle="Candidatures actives" valeur={recrutement.candidatures} href="/recrutement" />
        </div>
        <h4 className="mt-5 mb-2 text-xs font-medium tracking-wide text-texte-2 uppercase">Mes soldes</h4>
        <GrilleSoldes soldes={soldes} compact />
      </Carte>
    </div>
  );
}

/* ---------------------------------------------------------------- RH / Admin */

async function TableauRh({ u }: { u: Utilisateur }) {
  const [effectif, actions, recrutement] = await Promise.all([lireEffectif(), lireActionsRh(u.id), lireRecrutementRh()]);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Carte titre="Effectif actif Leonida" icone={Users} lien="/administration/annuaire" libelleLien="Annuaire">
        <p className="flex items-baseline gap-2">
          <span className="font-titre text-4xl font-semibold">{effectif.total}</span>
          <span className="text-sm text-texte-2">salariés présents</span>
        </p>
        <ul className="mt-4 flex flex-col gap-2">
          {CONTRATS.map((t) => {
            const n = effectif.parContrat[t] ?? 0;
            const part = effectif.total ? Math.round((n / effectif.total) * 100) : 0;
            return (
              <li key={t} className="text-sm">
                <span className="flex justify-between">
                  <span>{t}</span>
                  <span className="text-texte-2">
                    {n} <span className="text-xs">({part} %)</span>
                  </span>
                </span>
                <span aria-hidden="true" className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <span className="block h-full rounded-full" style={{ width: `${part}%`, background: "var(--degrade)" }} />
                </span>
              </li>
            );
          })}
        </ul>
      </Carte>

      <Carte titre="Actions RH en attente" icone={Hourglass}>
        <div className="grid grid-cols-2 gap-3">
          <Kpi libelle="Demandes GTA" valeur={actions.gta} href="/gta?onglet=expert" accent={actions.gta > 0} />
          <Kpi libelle="Documents à vérifier" valeur={actions.documents} href="/communication/documents" accent={actions.documents > 0} />
          <Kpi libelle="Tickets ouverts" valeur={actions.tickets} href="/communication/tickets" accent={actions.tickets > 0} />
          <Kpi libelle="Alertes & messages non lus"valeur={actions.nonLus} href="/mes-echanges" accent={actions.nonLus > 0} />
        </div>
      </Carte>

      <Carte titre="Pilotage Recrutement" icone={ClipboardList} lien="/recrutement" libelleLien="Ouvrir">
        <div className="grid grid-cols-2 gap-3">
          <Kpi libelle="Offres publiées" valeur={recrutement.offres} href="/recrutement" />
          <Kpi libelle="Candidatures actives" valeur={recrutement.candidatures} href="/recrutement" />
        </div>
        <p className="mt-4 flex items-center gap-2 text-xs text-texte-2">
          <CalendarCheck size={14} aria-hidden="true" />
          Candidatures en cours de traitement, hors finalisées et refusées.
        </p>
      </Carte>
    </div>
  );
}
