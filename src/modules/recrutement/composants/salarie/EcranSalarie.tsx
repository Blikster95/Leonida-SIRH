import { Suspense } from "react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import {
  Archive,
  ArrowLeft,
  Briefcase,
  CalendarClock,
  FileSignature,
  Hourglass,
  ListChecks,
  ListTodo,
  MapPin,
  SearchX,
  UserPlus,
  UsersRound,
  Home,
  ClipboardList,
} from "lucide-react";
import type { AccesRecrutement } from "../../donnees/droits";
import { AccueilManager, BoutonCreerDemande, OngletMonEquipe } from "../pilotage/EspaceManager";
import { OngletBesoin } from "../pilotage/OngletBesoin";
import { service, SERVICES } from "@/core/auth/identite";
import { lireCooptationsEquipe, lireMesCooptations } from "../../donnees/cooptations";
import { ongletSalarie } from "../../donnees/ecran";
import { lienSalarie, type ParamsRecrutement } from "../../donnees/liens";
import { lireFiltresOffres, lireOffreOuverte, lireOffresOuvertes, lireValeursFiltres } from "../../donnees/offres";
import { estArchivee, LIBELLE_CLOTURE_SALARIE, type CooptationEquipe, type MaCooptation, type OffreSalarie, type Parametres } from "../../donnees/types";
import { BadgeStatut, Etiquette } from "../BadgeStatut";
import { Onglets } from "../EnTete";
import { MontantPrime } from "../Prime";
import { RafraichissementAuto } from "../RafraichissementAuto";
import { FiltresOffres } from "./FiltresOffres";
import { FormulaireCooptation } from "./FormulaireCooptation";
import { PartageOffre } from "./PartageOffre";

const dateFr = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }).format(new Date(iso));

/**
 * Écran salarié (tous les profils) : catalogue, fiche de l'offre, formulaire, « Mes cooptations » et suivi du manager
 * du poste (Lot 1) ; pour les managers, accueil, Besoin et Mon équipe (Lot 2, mobile d'abord).
 */
export async function EcranSalarie({
  acces,
  params,
  parametres,
  integre = false,
}: {
  acces: AccesRecrutement;
  params: ParamsRecrutement;
  parametres: Parametres;
  /** Rendu dans l'espace recruteur : ses onglets remplacent ceux de l'écran. */
  integre?: boolean;
}) {
  const idUtilisateur = acces.utilisateur.id;
  const { manager, managerPoste } = acces;
  const onglet = ongletSalarie(params, acces);
  const archive = params.archive === "1";
  const [mes, equipe] = await Promise.all([lireMesCooptations(idUtilisateur), managerPoste ? lireCooptationsEquipe(idUtilisateur) : []]);
  const mesEnCours = mes.filter((c) => !c.archivee).length;
  const equipeEnCours = equipe.filter((c) => !estArchivee(c.statut)).length;

  return (
    <>
      {!integre && (
      <Onglets
        label="Cooptation"
        onglets={[
          ...(manager
            ? [
                { href: lienSalarie({ onglet: "accueil" }), libelle: "Accueil", icone: Home, actif: onglet === "accueil" },
                { href: lienSalarie({ onglet: "besoin" }), libelle: "Besoin", icone: ClipboardList, actif: onglet === "besoin" },
                { href: lienSalarie({ onglet: "mon-equipe" }), libelle: "Mon équipe", icone: UsersRound, actif: onglet === "mon-equipe" },
              ]
            : acces.production
              ? [{ href: lienSalarie({ onglet: "besoin" }), libelle: "Besoin", icone: ClipboardList, actif: onglet === "besoin" }]
              : []),
          { href: lienSalarie(), libelle: "Offres à coopter", icone: Briefcase, actif: onglet === "offres" },
          { href: lienSalarie({ onglet: "mes-cooptations" }), libelle: `Mes cooptations (${mesEnCours})`, icone: ListChecks, actif: onglet === "mes-cooptations" },
          ...(managerPoste
            ? [{ href: lienSalarie({ onglet: "suivi-equipe" }), libelle: `Suivi de mon équipe (${equipeEnCours})`, icone: UsersRound, actif: onglet === "suivi-equipe" }]
            : []),
        ]}
      />
      )}
      {manager && !integre && onglet !== "besoin" && (
        <div className="flex justify-end pt-4">
          <BoutonCreerDemande />
        </div>
      )}
      <div className={integre ? "" : "pt-6"}>
        <Suspense key={onglet} fallback={<ChargementContenu />}>
          {onglet === "accueil" ? (
            <AccueilManager acces={acces} />
          ) : onglet === "besoin" ? (
            <OngletBesoin acces={acces} params={params} />
          ) : onglet === "mon-equipe" ? (
            <OngletMonEquipe acces={acces} params={params} />
          ) : onglet === "mes-cooptations" ? (
            <MesCooptations lignes={mes} archive={archive} />
          ) : onglet === "suivi-equipe" ? (
            <SuiviEquipe lignes={equipe} archive={archive} parametres={parametres} />
          ) : params.offre ? (
            <FicheOffre idOffre={Number(params.offre)} coopter={params.coopter === "1"} parametres={parametres} />
          ) : (
            <Catalogue params={params} parametres={parametres} />
          )}
        </Suspense>
      </div>
    </>
  );
}

/** L1-02 : offres ouvertes à la cooptation, en cartes, avec filtres. */
async function Catalogue({ params, parametres }: { params: ParamsRecrutement; parametres: Parametres }) {
  const filtres = lireFiltresOffres(params);
  const [offres, valeurs] = await Promise.all([lireOffresOuvertes(filtres), lireValeursFiltres()]);
  // Référentiel des 9 services : seuls ceux qui ont une offre ouverte sont proposés.
  const services = Object.keys(SERVICES)
    .filter((c) => valeurs.services.includes(c))
    .map((code) => ({ code, libelle: service(code).libelle }));

  return (
    <section aria-labelledby="titre-catalogue">
      <RafraichissementAuto />
      <h2 id="titre-catalogue" className="sr-only">
        Offres ouvertes à la cooptation
      </h2>
      <FiltresOffres filtres={filtres} services={services} lieux={valeurs.lieux} />
      <p role="status" className="mt-4 mb-3 text-sm text-texte-2">
        {offres.length === 0 ? "Aucune offre ne correspond." : offres.length === 1 ? "1 offre ouverte à la cooptation" : `${offres.length} offres ouvertes à la cooptation`}
      </p>
      {offres.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-bord p-8 text-center text-sm text-texte-2">
          <SearchX size={28} aria-hidden="true" className="mx-auto mb-2" />
          Aucune offre n’est ouverte à la cooptation avec ces critères pour le moment.
        </div>
      ) : (
        <ul data-tour="recrutement-catalogue-liste" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {offres.map((o) => (
            <li key={o.id}>
              <CarteOffre offre={o} mention={parametres.primeMention} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function InfosOffre({ offre }: { offre: OffreSalarie }) {
  const s = service(offre.codeService);
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-texte-2">
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: s.couleur }} />
        <span className="sr-only">Service : </span>
        {s.libelle}
      </li>
      <li className="inline-flex items-center gap-1.5">
        <MapPin size={15} aria-hidden="true" />
        <span className="sr-only">Lieu : </span>
        {offre.lieu}
      </li>
      <li className="inline-flex items-center gap-1.5">
        <FileSignature size={15} aria-hidden="true" />
        <span className="sr-only">Contrat : </span>
        {offre.typeContrat}
      </li>
    </ul>
  );
}

function CarteOffre({ offre, mention }: { offre: OffreSalarie; mention: string }) {
  return (
    <article className="carte-module relative flex h-full flex-col rounded-2xl p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h3 className="font-titre text-base font-semibold">
          {/* Toute la carte est cliquable via ce lien (pseudo-élément), un seul arrêt de tabulation. */}
          <Link href={lienSalarie({ offre: offre.id })} className="after:absolute after:inset-0 after:rounded-2xl">
            {offre.intitule}
          </Link>
        </h3>
        {offre.primeMontant && <MontantPrime montant={offre.primeMontant} mention={mention} posteManager={offre.posteManager} />}
      </div>
      <InfosOffre offre={offre} />
      {offre.competences.length > 0 && (
        <ul aria-label="Compétences recherchées" className="mt-4 flex flex-wrap gap-1.5">
          {offre.competences.slice(0, 4).map((c) => (
            <li key={c} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs">
              {c}
            </li>
          ))}
          {offre.competences.length > 4 && <li className="px-1 text-xs text-texte-2">+{offre.competences.length - 4}</li>}
        </ul>
      )}
      {offre.cooptationFin && (
        <p className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs text-texte-2">
          <CalendarClock size={14} aria-hidden="true" />
          Cooptation ouverte jusqu’au {dateFr(offre.cooptationFin)}
        </p>
      )}
    </article>
  );
}

/** L1-03 : fiche détaillée, lien de partage et formulaire de cooptation (L1-04). */
async function FicheOffre({ idOffre, coopter, parametres }: { idOffre: number; coopter: boolean; parametres: Parametres }) {
  const offre = Number.isSafeInteger(idOffre) && idOffre > 0 ? await lireOffreOuverte(idOffre) : null;
  const retour = (
    <Link href={lienSalarie()} className="mb-4 inline-flex h-10 items-center gap-1.5 rounded-xl text-sm text-texte-2 hover:text-texte">
      <ArrowLeft size={16} aria-hidden="true" />
      Toutes les offres
    </Link>
  );
  if (!offre)
    return (
      <div>
        {retour}
        <div role="status" className="rounded-2xl border border-dashed border-bord p-8 text-center text-sm text-texte-2">
          <SearchX size={28} aria-hidden="true" className="mx-auto mb-2" />
          Cette offre n’est pas ou plus ouverte à la cooptation.
        </div>
      </div>
    );

  return (
    <div>
      {retour}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <article aria-labelledby="titre-offre" data-tour="recrutement-offre-lecture" className="rounded-2xl border border-bord bg-surface p-5 sm:p-6">
          <div className="mb-3 flex items-start justify-between gap-4">
            <div>
              <p className="mb-1 text-xs text-texte-2">Réf. {offre.reference}</p>
              <h2 id="titre-offre" className="font-titre text-xl font-semibold">
                {offre.intitule}
              </h2>
            </div>
            {offre.primeMontant && <MontantPrime montant={offre.primeMontant} mention={parametres.primeMention} posteManager={offre.posteManager} />}
          </div>
          <InfosOffre offre={offre} />
          {offre.cooptationFin && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-texte-2">
              <CalendarClock size={15} aria-hidden="true" />
              Cooptation ouverte jusqu’au {dateFr(offre.cooptationFin)}
            </p>
          )}
          <h3 className="mt-6 mb-2 text-sm font-medium">Missions</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-texte-2">
            {offre.missions
              .split("\n")
              .filter((m) => m.trim())
              .map((m, i) => (
                <li key={i}>{m.trim()}</li>
              ))}
          </ul>
          {offre.competences.length > 0 && (
            <>
              <h3 className="mt-6 mb-2 text-sm font-medium">Compétences recherchées</h3>
              <ul className="flex flex-wrap gap-1.5">
                {offre.competences.map((c) => (
                  <li key={c} className="rounded-full border border-bord bg-surface-2 px-3 py-1 text-xs">
                    {c}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="mt-6 border-t border-bord pt-5">
            <PartageOffre chemin={lienSalarie({ offre: offre.id })} intitule={offre.intitule} />
          </div>
          {!coopter && (
            <Link
              href={lienSalarie({ offre: offre.id, coopter: true })}
              scroll={false}
              className="degrade-action mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-base font-medium text-white sm:w-auto lg:hidden"
            >
              <UserPlus size={18} aria-hidden="true" />
              Recommander quelqu’un
            </Link>
          )}
        </article>
        <section aria-label="Formulaire de cooptation" data-tour="recrutement-offre-formulaire" className={`rounded-2xl border border-bord bg-surface p-5 sm:p-6 ${coopter ? "" : "hidden lg:block"}`}>
          <FormulaireCooptation
            offre={{ id: offre.id, intitule: offre.intitule }}
            regles={{
              relations: parametres.relations,
              commentaireObligatoire: parametres.commentaireObligatoire,
              cvTailleMaxKo: parametres.cvTailleMaxKo,
              cvFormats: parametres.cvFormats,
              informationCoopte: parametres.informationCoopte,
            }}
          />
        </section>
      </div>
    </div>
  );
}

/**
 * L1-06 : suivi de mes cooptations (recette C-35 à C-38). Aucun statut ni détail : seulement « en cours »
 * ou, une fois le traitement terminé, rangée dans les archives.
 */
function MesCooptations({ lignes, archive }: { lignes: MaCooptation[]; archive: boolean }) {
  if (lignes.length === 0 && !archive)
    return (
      <div className="rounded-2xl border border-dashed border-bord p-8 text-center text-sm text-texte-2">
        <UserPlus size={28} aria-hidden="true" className="mx-auto mb-2" />
        Vous n’avez encore recommandé personne.{" "}
        <Link href={lienSalarie()} className="text-accent underline underline-offset-2">
          Voir les offres ouvertes à la cooptation
        </Link>
      </div>
    );
  const enCours = lignes.filter((c) => !c.archivee);
  const archivees = lignes.filter((c) => c.archivee);
  const affichees = archive ? archivees : enCours;
  return (
    <section aria-labelledby="titre-mes" className="space-y-4">
      <RafraichissementAuto />
      <h2 id="titre-mes" className="sr-only">
        Mes cooptations
      </h2>
      <SousOnglets
        label="En cours ou archives"
        repere="recrutement-mes-vues"
        liens={[
          { href: lienSalarie({ onglet: "mes-cooptations" }), libelle: `En cours (${enCours.length})`, icone: ListTodo, actif: !archive },
          { href: lienSalarie({ onglet: "mes-cooptations", archive: true }), libelle: `Archives (${archivees.length})`, icone: Archive, actif: archive },
        ]}
      />
      <p className="text-xs text-texte-2">
        {archive
          ? "Le recrutement est clôturé pour ces cooptations. L’équipe recrutement vous a adressé sa décision par message, dans « Mes échanges »."
          : "Vos recommandations sont en cours d’étude par l’équipe recrutement. Vous recevrez un message de l’équipe recrutement avec la décision finale dès que le recrutement sera clôturé."}
      </p>
      {affichees.length === 0 ? (
        <p role="status" className="rounded-2xl border border-dashed border-bord p-6 text-center text-sm text-texte-2">
          {archive ? "Aucune cooptation archivée." : "Aucune cooptation en cours."}
        </p>
      ) : (
        <ul data-tour="recrutement-mes-liste" className="space-y-3">
          {affichees.map((c) => (
            <li key={c.id} className="flex flex-col gap-3 rounded-2xl border border-bord bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium">{c.candidat}</p>
                <p className="truncate text-sm text-texte-2">{c.intituleOffre}</p>
                <p className="text-xs text-texte-2">Déposée le {dateFr(c.deposeLe)}</p>
              </div>
              <Etiquette icone={c.archivee ? Archive : Hourglass} ton={c.archivee ? "neutre" : "accent"}>
                {c.archivee ? LIBELLE_CLOTURE_SALARIE : "En cours de traitement"}
              </Etiquette>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Recette C-35 : le manager du poste suit les cooptations de ses offres, statut compris (rien de confidentiel). */
function SuiviEquipe({ lignes, archive, parametres }: { lignes: CooptationEquipe[]; archive: boolean; parametres: Parametres }) {
  const enCours = lignes.filter((c) => !estArchivee(c.statut));
  const archivees = lignes.filter((c) => estArchivee(c.statut));
  const affichees = archive ? archivees : enCours;
  return (
    <section aria-labelledby="titre-equipe" className="space-y-4">
      <RafraichissementAuto />
      <h2 id="titre-equipe" className="sr-only">
        Cooptations sur les postes de mon équipe
      </h2>
      <SousOnglets
        label="En cours ou archives"
        repere="recrutement-suivi-vues"
        liens={[
          { href: lienSalarie({ onglet: "suivi-equipe" }), libelle: `En cours (${enCours.length})`, icone: ListTodo, actif: !archive },
          { href: lienSalarie({ onglet: "suivi-equipe", archive: true }), libelle: `Archives (${archivees.length})`, icone: Archive, actif: archive },
        ]}
      />
      <p className="text-xs text-texte-2">Cooptations reçues sur les offres dont vous êtes le manager du poste. Le traitement reste assuré par l’équipe recrutement.</p>
      {affichees.length === 0 ? (
        <p role="status" className="rounded-2xl border border-dashed border-bord p-6 text-center text-sm text-texte-2">
          Aucune cooptation {archive ? "archivée" : "en cours"}.
        </p>
      ) : (
        <div data-tour="recrutement-suivi-liste" className="overflow-x-auto rounded-2xl border border-bord">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">Cooptations sur les postes de mon équipe</caption>
            <thead className="bg-surface text-xs text-texte-2">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-medium">Date</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Personne recommandée</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Salarié à l’origine</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Offre</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {affichees.map((c) => (
                <tr key={c.id} className="border-t border-bord">
                  <td className="px-3 py-3 whitespace-nowrap text-texte-2">{dateFr(c.deposeLe)}</td>
                  <th scope="row" className="px-3 py-3 font-medium">{c.candidat}</th>
                  <td className="px-3 py-3">{c.coopteur}</td>
                  <td className="px-3 py-3">{c.intituleOffre}</td>
                  <td className="px-3 py-3">
                    <BadgeStatut statut={c.statut} definition={parametres.definitionsStatuts[c.statut]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function SousOnglets({ label, repere, liens }: { label: string; repere: string; liens: { href: string; libelle: string; icone: typeof Archive; actif: boolean }[] }) {
  return (
    <nav aria-label={label} data-tour={repere} className="flex flex-wrap gap-2">
      {liens.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={l.actif ? "page" : undefined}
          className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm ${l.actif ? "border-accent bg-surface-2 font-medium text-texte" : "border-bord text-texte-2 hover:bg-surface-2 hover:text-texte"}`}
        >
          <l.icone size={16} aria-hidden="true" />
          {l.libelle}
        </Link>
      ))}
    </nav>
  );
}
