import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Briefcase,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Gift,
  History,
  Inbox,
  ListTodo,
  ShieldCheck,
  Trophy,
  UsersRound,
} from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { appliquerConservation } from "../../donnees/conservation";
import {
  lireCandidatures,
  lireCooptationProduction,
  lireCooptationsProduction,
  lireFiltresCooptations,
  lireIndicateurs,
} from "../../donnees/cooptations";
import { lireEquipe, type AccesRecrutement } from "../../donnees/droits";
import { LIBELLES_ACTION, lireHistorique, tracerConsultation } from "../../donnees/historique";
import { lienProduction, lienSalarie, type ParamsRecrutement } from "../../donnees/liens";
import { lireManagers, lireOffreProduction, lireOffresProduction } from "../../donnees/offres";
import {
  formaterEuros,
  LIBELLES_STATUT_CANDIDATURE,
  LIBELLES_STATUT_OFFRE,
  type CooptationProduction,
  type OffreProduction,
  type Parametres,
} from "../../donnees/types";
import { BadgeStatut, Etiquette } from "../BadgeStatut";
import { Onglets } from "../EnTete";
import { InfoBulle } from "../Prime";
import { ActionsCooptation, BoutonCv } from "./ActionsCooptation";
import { ActionsOffre } from "./ActionsOffre";
import { ExportCooptations, FiltresCooptations } from "./OutilsListe";

const dateFr = (iso: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" }).format(new Date(iso));
const dateHeureFr = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(iso));
const nom = (p: { prenom: string; nom: string }) => `${p.prenom} ${nomPropre(p.nom)}`;
const lireId = (v?: string) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

/** Écran production (profil recrutement, pensé poste de travail) : cooptations, offres, candidatures. */
export async function EcranProduction({ acces, params, parametres }: { acces: AccesRecrutement; params: ParamsRecrutement; parametres: Parametres }) {
  // RGPD : anonymisation des cooptations dont la durée de conservation est dépassée.
  await appliquerConservation();
  const onglet = params.onglet === "offres" || params.onglet === "candidatures" ? params.onglet : "cooptations";
  const indicateurs = await lireIndicateurs(acces.idPortefeuille);

  return (
    <>
      {acces.idPortefeuille && (
        <p className="mb-3 inline-flex items-center gap-1.5 text-xs text-texte-2">
          <ShieldCheck size={14} aria-hidden="true" />
          Vous voyez votre portefeuille d’offres uniquement.
        </p>
      )}
      <Onglets
        label="Écran production"
        onglets={[
          { href: lienProduction(), libelle: "Cooptations reçues", icone: UsersRound, actif: onglet === "cooptations", compteur: indicateurs.aTraiter },
          { href: lienProduction({ onglet: "offres" }), libelle: "Offres", icone: Briefcase, actif: onglet === "offres" },
          { href: lienProduction({ onglet: "candidatures" }), libelle: "Candidatures", icone: FileText, actif: onglet === "candidatures" },
        ]}
      />
      <div className="pt-6">
        {onglet === "offres" ? (
          <OngletOffres acces={acces} idOffre={lireId(params.offre)} parametres={parametres} />
        ) : onglet === "candidatures" ? (
          <OngletCandidatures acces={acces} />
        ) : lireId(params.cooptation) ? (
          <DetailCooptation acces={acces} id={lireId(params.cooptation)!} parametres={parametres} params={params} />
        ) : (
          <ListeCooptations acces={acces} params={params} parametres={parametres} indicateurs={indicateurs} />
        )}
      </div>
    </>
  );
}

function Indicateur({ libelle, valeur, icone: Icone }: { libelle: string; valeur: number; icone: typeof Inbox }) {
  return (
    <div className="rounded-2xl border border-bord bg-surface p-4">
      <dt className="flex items-center gap-1.5 text-xs text-texte-2">
        <Icone size={14} aria-hidden="true" />
        {libelle}
      </dt>
      <dd className="mt-1 font-titre text-2xl font-semibold">{valeur}</dd>
    </div>
  );
}

/** L1-G05 / L1-G08 / L1-G09 : liste filtrable des cooptations reçues. */
async function ListeCooptations({
  acces,
  params,
  parametres,
  indicateurs,
}: {
  acces: AccesRecrutement;
  params: ParamsRecrutement;
  parametres: Parametres;
  indicateurs: { total: number; aTraiter: number; transformees: number; recrutees: number; archivees: number };
}) {
  const filtres = lireFiltresCooptations(params);
  const [lignes, offres] = await Promise.all([
    lireCooptationsProduction(filtres, acces.idPortefeuille, parametres.retentionMois),
    lireOffresProduction(acces.idPortefeuille),
  ]);
  const retour = { archive: filtres.archive, offre: filtres.offre, statut: filtres.statut, du: filtres.du, au: filtres.au, filtre: filtres.vue };
  const enCours = indicateurs.total - indicateurs.archivees;

  return (
    <section aria-labelledby="titre-cooptations" className="space-y-5">
      <h2 id="titre-cooptations" className="sr-only">
        Cooptations reçues
      </h2>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicateur libelle="Cooptations reçues" valeur={indicateurs.total} icone={Inbox} />
        <Indicateur libelle="À traiter (Reçues)" valeur={indicateurs.aTraiter} icone={AlertTriangle} />
        <Indicateur libelle="Transformées en candidature" valeur={indicateurs.transformees} icone={FileText} />
        <Indicateur libelle="Retenues (recrutement abouti)" valeur={indicateurs.recrutees} icone={Trophy} />
      </dl>
      {/* Recette C-09 / C-10 : les cooptations traitées (Retenue, Non retenue, Recrutement clôturé) quittent la liste en cours. */}
      <nav aria-label="En cours ou archives" className="flex flex-wrap gap-2">
        {[
          { archive: false, libelle: `En cours (${enCours})`, icone: ListTodo },
          { archive: true, libelle: `Archives (${indicateurs.archivees})`, icone: Archive },
        ].map((t) => {
          const actif = !filtres.statut && filtres.archive === t.archive;
          return (
            <Link
              key={t.libelle}
              href={lienProduction({ ...retour, statut: null, archive: t.archive })}
              aria-current={actif ? "page" : undefined}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm ${actif ? "border-accent bg-surface-2 font-medium text-texte" : "border-bord text-texte-2 hover:bg-surface-2 hover:text-texte"}`}
            >
              <t.icone size={16} aria-hidden="true" />
              {t.libelle}
            </Link>
          );
        })}
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <FiltresCooptations filtres={filtres} offres={offres.map((o) => ({ id: o.id, libelle: `${o.reference} · ${o.intitule}` }))} />
        <ExportCooptations filtres={filtres} />
      </div>
      <p role="status" className="text-sm text-texte-2">
        {lignes.length === 0 ? "Aucune cooptation ne correspond." : `${lignes.length} cooptation(s)${filtres.statut ? "" : filtres.archive ? " archivée(s)" : " en cours"}`}
      </p>
      {lignes.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-bord">
          <table className="w-full min-w-[960px] text-left text-sm">
            <caption className="sr-only">Cooptations reçues, de la plus récente à la plus ancienne</caption>
            <thead className="bg-surface text-xs text-texte-2">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-medium">Date</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Personne recommandée</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Salarié à l’origine</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Offre</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Relation</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Motivation</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Statut</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Signalements</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((c) => (
                <tr key={c.id} className="border-t border-bord align-top hover:bg-surface/60">
                  <td className="px-3 py-3 whitespace-nowrap text-texte-2">{dateFr(c.deposeLe)}</td>
                  <th scope="row" className="px-3 py-3 font-medium">
                    <Link href={lienProduction({ ...retour, cooptation: c.id })} className="text-accent underline-offset-2 hover:underline">
                      {c.candidat.prenom} {c.candidat.nom}
                    </Link>
                  </th>
                  <td className="px-3 py-3">
                    {nom(c.coopteur)}
                    <span className="block text-xs text-texte-2">{service(c.coopteur.codeService).libelle}</span>
                  </td>
                  <td className="px-3 py-3">
                    {c.intituleOffre}
                    {!c.offreVisible && <span className="block text-xs text-texte-2">Plus ouverte à la cooptation</span>}
                  </td>
                  <td className="px-3 py-3 text-texte-2">{c.relation}{c.relationPrecision && <span className="block text-xs">{c.relationPrecision}</span>}</td>
                  <td className="max-w-64 px-3 py-3 text-texte-2">
                    <span className="line-clamp-2">{c.motivation}</span>
                  </td>
                  <td className="px-3 py-3">
                    <BadgeStatut statut={c.statut} definition={parametres.definitionsStatuts[c.statut]} />
                  </td>
                  <td className="px-3 py-3">
                    <Signalements c={c} />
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

function Signalements({ c }: { c: CooptationProduction }) {
  return (
    <div className="flex flex-col items-start gap-1">
      {c.dejaCandidat && <Etiquette icone={AlertTriangle} ton="alerte">Déjà candidate</Etiquette>}
      {c.dejaCoopte && <Etiquette icone={AlertTriangle} ton="alerte">Déjà recommandée</Etiquette>}
      {c.idCandidature && <Etiquette icone={FileText} ton="accent">Candidature n° {c.idCandidature}</Etiquette>}
    </div>
  );
}

/** Fiche d'une cooptation (consultation tracée) avec son traitement et son historique. */
async function DetailCooptation({ acces, id, parametres, params }: { acces: AccesRecrutement; id: number; parametres: Parametres; params: ParamsRecrutement }) {
  const c = await lireCooptationProduction(id, acces.idPortefeuille, parametres.retentionMois);
  const filtres = lireFiltresCooptations(params);
  const retour = (
    <Link
      href={lienProduction({ archive: filtres.archive, offre: filtres.offre, statut: filtres.statut, du: filtres.du, au: filtres.au, filtre: filtres.vue })}
      className="mb-4 inline-flex h-10 items-center gap-1.5 text-sm text-texte-2 hover:text-texte"
    >
      <ArrowLeft size={16} aria-hidden="true" />
      Toutes les cooptations
    </Link>
  );
  if (!c)
    return (
      <div>
        {retour}
        <p role="status" className="rounded-2xl border border-dashed border-bord p-8 text-center text-sm text-texte-2">
          Cooptation introuvable ou hors de votre portefeuille.
        </p>
      </div>
    );
  // Traçabilité des consultations sensibles (EB § 7).
  await tracerConsultation(id, acces.utilisateur.id);
  const historique = await lireHistorique("COOPTATION", id);

  return (
    <div>
      {retour}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <article aria-labelledby="titre-cooptation" className="space-y-5 rounded-2xl border border-bord bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-texte-2">Cooptation n° {c.id} · déposée le {dateHeureFr(c.deposeLe)}</p>
              <h2 id="titre-cooptation" className="font-titre text-xl font-semibold">
                {c.candidat.prenom} {c.candidat.nom}
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <BadgeStatut statut={c.statut} definition={parametres.definitionsStatuts[c.statut]} />
            </div>
          </div>

          {(c.dejaCandidat || c.dejaCoopte) && (
            <div role="alert" className="flex gap-2 rounded-xl border border-alerte/70 p-3 text-sm text-alerte">
              <AlertTriangle size={18} aria-hidden="true" className="shrink-0" />
              <p>
                Doublon : cette personne est {[c.dejaCandidat && "déjà candidate", c.dejaCoopte && "déjà recommandée"].filter(Boolean).join(" et ")} sur cette offre
                (même e-mail ou mêmes prénom et nom).
              </p>
            </div>
          )}
          {c.anonymisee && (
            <p className="rounded-xl border border-bord p-3 text-sm text-texte-2">Données anonymisées : durée de conservation dépassée.</p>
          )}

          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <Info terme="Offre">
              {c.referenceOffre} · {c.intituleOffre}
              <Link href={lienProduction({ onglet: "offres", offre: c.idOffre })} className="ml-1 text-accent underline underline-offset-2">
                voir l’offre
              </Link>
            </Info>
            <Info terme="Salarié à l’origine">
              {nom(c.coopteur)} ({service(c.coopteur.codeService).libelle})
            </Info>
            <Info terme="E-mail">
              <a href={`mailto:${c.candidat.email}`} className="text-accent underline underline-offset-2">
                {c.candidat.email}
              </a>
            </Info>
            <Info terme="Téléphone">{c.candidat.telephone ?? "—"}</Info>
            <Info terme="LinkedIn">
              {c.candidat.linkedin ? (
                <a href={c.candidat.linkedin} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-accent underline underline-offset-2">
                  Profil LinkedIn <ExternalLink size={14} aria-hidden="true" />
                  <span className="sr-only">(nouvel onglet)</span>
                </a>
              ) : (
                "—"
              )}
            </Info>
            <Info terme="Relation">{c.relationPrecision ? `${c.relation} : ${c.relationPrecision}` : c.relation}</Info>
            <Info terme="Motivation" large>
              <span className="whitespace-pre-line">{c.motivation}</span>
            </Info>
            <Info terme="Commentaire" large>
              <span className="whitespace-pre-line">{c.commentaire || "—"}</span>
            </Info>
            <Info terme="Candidature liée">{c.idCandidature ? `n° ${c.idCandidature} (onglet Candidatures)` : "Pas encore transformée"}</Info>
            <Info terme="Prime (information)">
              <span className="inline-flex items-center gap-1.5">
                <Gift size={14} aria-hidden="true" />
                {c.primeMontant ? `${formaterEuros(c.primeMontant)} pour le salarié et ${formaterEuros(c.primeMontant)} pour la personne cooptée` : "Offre non éligible"}
                {c.datePrisePoste && `, prise de poste le ${dateFr(c.datePrisePoste)}`}
                {c.primeMontant && <InfoBulle texte={parametres.primeMention} />}
              </span>
            </Info>
            {c.messageCoopteur && (
              <Info terme={`Message de décision envoyé au salarié${c.messageEnvoyeLe ? ` le ${dateHeureFr(c.messageEnvoyeLe)}` : ""}`} large>
                <span className="whitespace-pre-line">{c.messageCoopteur}</span>
              </Info>
            )}
            {c.motifRefus && (
              <Info terme="Motif (confidentiel)" large>
                {c.motifRefus}
              </Info>
            )}
            <Info terme="RGPD" large>
              Information de la personne {c.informationAttestee ? "attestée par le salarié" : "non attestée"} · conservation jusqu’au {dateFr(c.conserverJusquau)}{" "}
              ({parametres.retentionMois} mois après le dernier contact)
            </Info>
          </dl>
          {c.aUnCv && <BoutonCv idCooptation={c.id} />}
        </article>

        <div className="space-y-6">
          {!c.anonymisee && (
            <section aria-label="Traitement" className="rounded-2xl border border-bord bg-surface p-5">
              <ActionsCooptation key={c.id} idCooptation={c.id} statut={c.statut} idCandidature={c.idCandidature} evaluation={c.evaluation} />
            </section>
          )}
          <section aria-labelledby="titre-historique" className="rounded-2xl border border-bord bg-surface p-5">
            <h3 id="titre-historique" className="mb-3 flex items-center gap-2 text-sm font-medium">
              <History size={16} aria-hidden="true" />
              Historique
            </h3>
            <ol className="space-y-3 text-sm">
              {historique.map((h) => (
                <li key={h.id} className="border-l-2 border-bord pl-3">
                  <p className="font-medium">{LIBELLES_ACTION[h.action] ?? h.action}</p>
                  {(h.ancienneValeur || h.nouvelleValeur) && (
                    <p className="text-texte-2">
                      {h.ancienneValeur ?? "—"} → {h.nouvelleValeur ?? "—"}
                    </p>
                  )}
                  {h.commentaire && <p className="text-texte-2">« {h.commentaire} »</p>}
                  <p className="text-xs text-texte-2">
                    {h.auteur} · {dateHeureFr(h.creeLe)}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}

function Info({ terme, large = false, children }: { terme: string; large?: boolean; children: React.ReactNode }) {
  return (
    <div className={large ? "sm:col-span-2" : ""}>
      <dt className="text-xs text-texte-2">{terme}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

/** Socle de l'onglet Offres (Lot 2) : ouverture / retrait de la cooptation et statut, depuis l'offre. */
async function OngletOffres({ acces, idOffre, parametres }: { acces: AccesRecrutement; idOffre: number | null; parametres: Parametres }) {
  const [offres, equipe, managers] = await Promise.all([lireOffresProduction(acces.idPortefeuille), lireEquipe(), lireManagers()]);
  const choisie = idOffre ? await lireOffreProduction(idOffre, acces.idPortefeuille) : null;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section aria-labelledby="titre-offres">
        <h2 id="titre-offres" className="mb-3 text-sm font-medium">
          Offres ({offres.length})
        </h2>
        <ul className="space-y-2">
          {offres.map((o) => (
            <li key={o.id}>
              <Link
                href={lienProduction({ onglet: "offres", offre: o.id })}
                aria-current={o.id === idOffre ? "true" : undefined}
                className={`block rounded-2xl border p-4 hover:bg-surface-2 ${o.id === idOffre ? "border-accent bg-surface-2" : "border-bord bg-surface"}`}
              >
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{o.intitule}</span>
                  <span className="text-xs text-texte-2">{o.reference}</span>
                </span>
                <span className="mt-2 flex flex-wrap gap-1.5">
                  <EtiquettesOffre o={o} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Détail de l’offre" className="xl:sticky xl:top-16 xl:self-start">
        {choisie ? (
          <div className="space-y-5 rounded-2xl border border-bord bg-surface p-5">
            <div>
              <p className="text-xs text-texte-2">
                {choisie.reference} · {service(choisie.codeService).libelle} · {choisie.lieu} · {choisie.typeContrat}
              </p>
              <h2 className="font-titre text-xl font-semibold">{choisie.intitule}</h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <EtiquettesOffre o={choisie} />
              </div>
              <p className="mt-3 text-sm text-texte-2">
                Chargé de recrutement : {choisie.nomCharge ?? "non affectée"} · Manager du poste : {choisie.nomManager ?? "aucun"}
                {choisie.posteManager && " · Poste de manager"} · Prime de cooptation :{" "}
                {choisie.primeMontant ? `${formaterEuros(choisie.primeMontant)} pour le salarié et ${formaterEuros(choisie.primeMontant)} pour la personne cooptée` : "non éligible"}
                {choisie.primeMontant && <InfoBulle texte={parametres.primeMention} className="ml-1 align-middle" />}
              </p>
              <div className="mt-3 flex flex-wrap gap-3 text-sm">
                {/* L2-N04 : depuis une offre, lien vers ses cooptations. */}
                <Link href={lienProduction({ offre: choisie.id })} className="text-accent underline underline-offset-2">
                  Voir ses {choisie.nbCooptations} cooptation(s)
                </Link>
                {choisie.visibleSalaries && (
                  <Link href={lienSalarie({ offre: choisie.id })} className="text-accent underline underline-offset-2">
                    Voir dans l’écran salarié
                  </Link>
                )}
              </div>
            </div>
            <ActionsOffre
              key={choisie.id}
              idOffre={choisie.id}
              statut={choisie.statut}
              ouverte={choisie.ouverteCooptation}
              debut={choisie.cooptationDebut}
              fin={choisie.cooptationFin}
              idCharge={choisie.idCharge}
              idManager={choisie.idManager}
              posteManager={choisie.posteManager}
              managers={managers}
              equipe={equipe.map((m) => ({ id: m.id, nom: nom(m) }))}
              peutAffecter={acces.role === "RESPONSABLE"}
            />
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-bord p-8 text-center text-sm text-texte-2">
            Choisissez une offre pour l’ouvrir ou la retirer de la cooptation.
          </p>
        )}
      </section>
    </div>
  );
}

function EtiquettesOffre({ o }: { o: OffreProduction }) {
  return (
    <>
      <Etiquette ton="neutre">{LIBELLES_STATUT_OFFRE[o.statut]}</Etiquette>
      {o.visibleSalaries ? (
        <Etiquette icone={Eye} ton="succes">Ouverte à la cooptation</Etiquette>
      ) : o.ouverteCooptation ? (
        <Etiquette icone={EyeOff} ton="alerte">Ouverte, hors période</Etiquette>
      ) : (
        <Etiquette icone={EyeOff}>Non ouverte</Etiquette>
      )}
      {o.nbATraiter > 0 && <Etiquette icone={Inbox} ton="accent">{o.nbATraiter} à traiter</Etiquette>}
    </>
  );
}

/** Socle de l'onglet Candidatures (Lot 2) : le lien vers la cooptation et le salarié à l'origine est conservé. */
async function OngletCandidatures({ acces }: { acces: AccesRecrutement }) {
  const lignes = await lireCandidatures(acces.idPortefeuille);
  return (
    <section aria-labelledby="titre-candidatures">
      <h2 id="titre-candidatures" className="mb-1 text-sm font-medium">
        Candidatures ({lignes.length})
      </h2>
      <p className="mb-4 text-xs text-texte-2">Socle minimal en attendant l’onglet Candidatures du Lot 2.</p>
      <div className="overflow-x-auto rounded-2xl border border-bord">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-surface text-xs text-texte-2">
            <tr>
              <th scope="col" className="px-3 py-2.5 font-medium">N°</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Candidat</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Offre</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Source</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Statut</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Créée le</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((d) => (
              <tr key={d.id} className="border-t border-bord">
                <td className="px-3 py-3 text-texte-2">{d.id}</td>
                <th scope="row" className="px-3 py-3 font-medium">{d.candidat}</th>
                <td className="px-3 py-3">
                  {d.intituleOffre} <span className="text-xs text-texte-2">({d.referenceOffre})</span>
                </td>
                <td className="px-3 py-3">
                  {d.idCooptation ? (
                    <Link href={lienProduction({ cooptation: d.idCooptation })} className="text-accent underline underline-offset-2">
                      Cooptation de {d.coopteur}
                    </Link>
                  ) : (
                    <span className="text-texte-2">{d.source === "DIRECTE" ? "Candidature directe" : d.source}</span>
                  )}
                </td>
                <td className="px-3 py-3">{LIBELLES_STATUT_CANDIDATURE[d.statut]}</td>
                <td className="px-3 py-3 text-texte-2">{dateFr(d.creeLe)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
