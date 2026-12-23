import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  FileText,
  Gift,
  Hourglass,
  Inbox,
  Megaphone,
  Plus,
  UserPlus,
  Timer,
  Trophy,
  UsersRound,
  XCircle,
} from "lucide-react";
import { service, SERVICES } from "@/core/auth/identite";
import { exporterDemandes, exporterIndicateurs, exporterProcessus } from "../../donnees/actionsExports";
import { lireCandidaturesRh, lireFiltresCandidatures } from "../../donnees/candidatures";
import { lireDemande, lireDemandesRh, lireFiltresDemandes, lireManagersDemandes, lireProcessus } from "../../donnees/demandes";
import { lireEquipe, type AccesRecrutement } from "../../donnees/droits";
import { tracerConsultation } from "../../donnees/historique";
import { lienProduction, lienSalarie, type ParamsRecrutement } from "../../donnees/liens";
import { lireParametresPilotage } from "../../donnees/parametresPilotage";
import { lireFiltresTableau, lireIndicateursPilotage } from "../../donnees/tableauBord";
import { LIBELLES_STATUT_CANDIDATURE, LIBELLES_STATUT_OFFRE, STATUTS_OFFRE, type Parametres } from "../../donnees/types";
import { LIBELLES_PRIORITE, LIBELLES_SOURCE, LIBELLES_STATUT_DEMANDE, PRIORITES, STATUTS_DEMANDE } from "../../donnees/typesPilotage";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP } from "../production/FormAction";
import { ActionsDemande } from "./ActionsDemande";
import { DetailDemande } from "./DetailDemande";
import { PiecesJointesObjet } from "./PiecesJointesObjet";
import { ExportCsv } from "./ExportCsv";
import { BadgeDemande, BadgeOffre, BadgePriorite, BadgeRetard, Carte, dateFr, Vide } from "./Statuts";
import { idPositif } from "@/core/outils";

const nomMembre = (m: { prenom: string; nom: string }) => `${m.prenom} ${m.nom.charAt(0)}${m.nom.slice(1).toLowerCase()}`;

function Kpi({ libelle, valeur, icone: Icone, href }: { libelle: string; valeur: number | string; icone: typeof Inbox; href?: string }) {
  const contenu = (
    <>
      <dt className="flex items-center gap-1.5 text-xs text-texte-2">
        <Icone size={14} aria-hidden="true" />
        {libelle}
      </dt>
      <dd className="mt-1 font-titre text-2xl font-semibold">{valeur}</dd>
    </>
  );
  return href ? (
    <Link href={href} className="block rounded-2xl border border-bord bg-surface p-4 hover:bg-surface-2">
      <dl>{contenu}</dl>
    </Link>
  ) : (
    <dl className="rounded-2xl border border-bord bg-surface p-4">{contenu}</dl>
  );
}

/** Accueil du profil recrutement (L2-N01) : éléments à traiter et accès rapides vers chaque onglet. */
export async function AccueilRh({ acces, indicateursCooptation }: { acces: AccesRecrutement; indicateursCooptation: { aTraiter: number } }) {
  const vide = lireFiltresDemandes({});
  const [demandes, processus, attente] = await Promise.all([
    lireDemandesRh(vide, acces),
    lireProcessus({ idCharge: acces.idPortefeuille }),
    lireCandidaturesRh(lireFiltresCandidatures({ filtre: "attente" }), acces),
  ]);
  const aTraiter = demandes.filter((d) => ["SOUMISE", "EN_ATTENTE_VALIDATION", "ANALYSE_RH"].includes(d.statut));
  const bloques = processus.filter((p) => p.enRetard);
  const sansOffre = processus.filter((p) => !p.idOffre);

  return (
    <div className="space-y-6">
      {/* Recette Lot 2 (évolution C) : actions prioritaires en un clic depuis la vue d'ensemble. */}
      <nav aria-label="Actions rapides" data-tour="recrutement-ensemble-actions" className="flex flex-wrap gap-2">
        <Link href={lienSalarie({ onglet: "besoin", nouvelle: true })} className={BOUTON_PRINCIPAL}>
          <Plus size={16} aria-hidden="true" />
          Créer une demande
        </Link>
        <Link href={lienProduction({ onglet: "offres", nouvelle: true })} className={BOUTON}>
          <Briefcase size={16} aria-hidden="true" />
          Créer une offre
        </Link>
        <Link href={lienProduction({ onglet: "candidatures", nouvelle: true })} className={BOUTON}>
          <UserPlus size={16} aria-hidden="true" />
          Saisir une candidature
        </Link>
      </nav>
      <div data-tour="recrutement-ensemble-compteurs" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi libelle="Demandes à traiter" valeur={aTraiter.length} icone={ClipboardList} href={lienProduction({ onglet: "demandes" })} />
        <Kpi libelle="Processus bloqués ou en retard" valeur={bloques.length} icone={AlertTriangle} href={lienProduction({ onglet: "demandes", filtre: "retard" })} />
        <Kpi libelle="Offres à créer" valeur={sansOffre.length} icone={Briefcase} href={lienProduction({ onglet: "offres" })} />
        <Kpi libelle="Candidatures en attente" valeur={attente.length} icone={Hourglass} href={lienProduction({ onglet: "candidatures", filtre: "attente" })} />
        <Kpi libelle="Cooptations à traiter" valeur={indicateursCooptation.aTraiter} icone={UsersRound} href={lienProduction({ onglet: "cooptations" })} />
      </div>

      <div data-tour="recrutement-ensemble-urgences" className="grid gap-6 xl:grid-cols-2">
        <Carte titre="Demandes qui attendent une action" id="titre-accueil-demandes">
          {aTraiter.length === 0 ? (
            <p className="text-sm text-texte-2">Aucune demande à traiter.</p>
          ) : (
            <ul className="space-y-2">
              {aTraiter.slice(0, 8).map((d) => (
                <li key={d.id}>
                  <Link href={lienProduction({ onglet: "demandes", demande: d.id })} className="block rounded-xl border border-bord p-3 hover:bg-surface-2">
                    <span className="font-medium">{d.intitule}</span>
                    <span className="block text-xs text-texte-2">
                      {d.reference} · {service(d.codeService).libelle} · {d.managerEquipe}
                    </span>
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      <BadgeDemande statut={d.statut} />
                      <BadgePriorite priorite={d.priorite} />
                      {d.enRetard && <BadgeRetard jours={d.joursSansAction} />}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Carte>
        <Carte titre="Processus bloqués ou en retard" id="titre-accueil-bloques">
          {bloques.length === 0 ? (
            <p className="text-sm text-texte-2">Aucun processus bloqué.</p>
          ) : (
            <ul className="space-y-2">
              {bloques.slice(0, 8).map((p) => (
                <li key={p.cle}>
                  <Link
                    href={p.idOffre ? lienProduction({ onglet: "candidatures", offre: p.idOffre }) : lienProduction({ onglet: "demandes", demande: p.idDemande })}
                    className="block rounded-xl border border-bord p-3 hover:bg-surface-2"
                  >
                    <span className="font-medium">{p.intitule}</span>
                    <span className="block text-xs text-texte-2">
                      {p.etape} · prochaine action : {p.prochaineAction}
                    </span>
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      <BadgeOffre statut={p.statutOffre} />
                      <BadgeRetard jours={p.joursSansAction} bloque />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Carte>
      </div>
    </div>
  );
}

/** Onglet Demandes et processus (L2-D01 à D05). */
export async function OngletDemandes({ acces, params }: { acces: AccesRecrutement; params: ParamsRecrutement }) {
  const idDemande = idPositif(params.demande);
  const p = await lireParametresPilotage();
  if (idDemande) {
    const [d, equipe] = await Promise.all([lireDemande(idDemande, acces, true), lireEquipe()]);
    const retour = (
      <Link href={lienProduction({ onglet: "demandes" })} className="mb-4 inline-flex h-10 items-center gap-1.5 text-sm text-texte-2 hover:text-texte">
        <ArrowLeft size={16} aria-hidden="true" />
        Toutes les demandes
      </Link>
    );
    if (!d)
      return (
        <div>
          {retour}
          <Vide>Demande introuvable ou hors de votre portefeuille.</Vide>
        </div>
      );
    await tracerConsultation(d.id, acces.utilisateur.id, "DEMANDE");
    return (
      <div>
        {retour}
        {params.retour === "envoyee" && (
          <p role="status" className="mb-4 flex items-start gap-2 rounded-xl border border-[#2EC48F]/70 p-3 text-sm">
            <CheckCircle2 size={18} aria-hidden="true" className="shrink-0 text-[#7be0b9] [[data-theme=clair]_&]:text-[#146c4c]" />
            Demande {d.reference} enregistrée et envoyée : vous pouvez la traiter ci-dessous.
          </p>
        )}
        <DetailDemande
          d={d}
          rh
          pieces={<PiecesJointesObjet objet="DEMANDE" id={d.id} acces={acces} />}
          actions={
            <Carte repere="recrutement-demande-traitement" titre="Traitement" id="titre-traitement-demande">
              <ActionsDemande
                key={`${d.id}-${d.statut}`}
                id={d.id}
                statut={d.statut}
                propre={d.idDemandeur === acces.utilisateur.id}
                idCharge={d.idCharge}
                equipe={equipe.map((m) => ({ id: m.id, nom: nomMembre(m) }))}
                circuitResponsable={p.circuitValidation === "RESPONSABLE_RH"}
                estResponsable={acces.role === "RESPONSABLE"}
              />
              {d.statut === "VALIDEE" && d.offres.length === 0 && (
                <Link href={lienProduction({ onglet: "offres", demande: d.id, nouvelle: true })} className="mt-4 inline-flex text-sm text-accent underline underline-offset-2">
                  Créer l’offre préremplie depuis cette demande
                </Link>
              )}
            </Carte>
          }
        />
      </div>
    );
  }

  const vue = params.affichage === "processus" ? "processus" : "demandes";
  const filtres = lireFiltresDemandes(params);
  const filtreRetard = params.filtre === "retard";
  const [demandes, managers, processus] = await Promise.all([
    lireDemandesRh(filtres, acces),
    lireManagersDemandes(),
    vue === "processus" || filtreRetard ? lireProcessus({ idCharge: acces.idPortefeuille }) : Promise.resolve([]),
  ]);
  const lignesDemandes = filtreRetard ? demandes.filter((d) => d.enRetard) : demandes;
  const lignesProcessus = filtreRetard ? processus.filter((x) => x.enRetard) : processus;

  return (
    <section aria-labelledby="titre-demandes-rh" className="space-y-4">
      <h2 id="titre-demandes-rh" className="sr-only">
        Demandes et processus
      </h2>
      <nav aria-label="Demandes ou processus" data-tour="recrutement-demandes-vues" className="flex flex-wrap gap-2">
        {[
          { v: "demandes", l: "Demandes des managers", i: ClipboardList },
          { v: "processus", l: "Processus en cours", i: Briefcase },
        ].map((t) => (
          <Link
            key={t.v}
            href={lienProduction({ onglet: "demandes", affichage: t.v === "processus" ? "processus" : null, filtre: filtreRetard ? "retard" : null })}
            aria-current={vue === t.v ? "page" : undefined}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm ${vue === t.v ? "border-accent bg-surface-2 font-medium" : "border-bord text-texte-2 hover:bg-surface-2"}`}
          >
            <t.i size={16} aria-hidden="true" />
            {t.l}
          </Link>
        ))}
        <Link
          href={lienProduction({ onglet: "demandes", affichage: vue === "processus" ? "processus" : null, filtre: filtreRetard ? null : "retard" })}
          aria-pressed={filtreRetard}
          className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm ${filtreRetard ? "border-alerte bg-surface-2 text-alerte" : "border-bord text-texte-2 hover:bg-surface-2"}`}
        >
          <AlertTriangle size={16} aria-hidden="true" />
          Bloqués ou en retard seulement
        </Link>
        <Link href={lienSalarie({ onglet: "besoin", nouvelle: true })} className={`${BOUTON_PRINCIPAL} ml-auto`}>
          <Plus size={16} aria-hidden="true" />
          Créer une demande
        </Link>
      </nav>
      <p className="text-xs text-texte-2">
        Seuils paramétrables : demande non traitée depuis {p.seuilDemandeJours} jours, processus sans action depuis {p.seuilProcessusJours} jours.
      </p>

      {vue === "demandes" ? (
        <>
          <div data-tour="recrutement-demandes-filtres" className="flex flex-wrap items-end justify-between gap-3">
            <form action="/recrutement" className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="vue" value="production" />
              <input type="hidden" name="onglet" value="demandes" />
              {filtreRetard && <input type="hidden" name="filtre" value="retard" />}
              <Filtre id="f-service" libelle="Service" name="service" valeur={filtres.service} options={Object.keys(SERVICES).map((c) => [c, service(c).libelle])} />
              <Filtre id="f-manager" libelle="Manager" name="manager" valeur={filtres.manager} options={managers.map((m) => [String(m.id), m.nom])} />
              <Filtre id="f-statut" libelle="Statut" name="statut" valeur={filtres.statut} options={STATUTS_DEMANDE.filter((s) => s !== "BROUILLON").map((s) => [s, LIBELLES_STATUT_DEMANDE[s]])} />
              <Filtre id="f-priorite" libelle="Priorité" name="priorite" valeur={filtres.priorite} options={PRIORITES.map((s) => [s, LIBELLES_PRIORITE[s]])} />
              <div>
                <label htmlFor="f-du" className="mb-1 block text-xs text-texte-2">
                  Du
                </label>
                <input id="f-du" name="du" type="date" defaultValue={filtres.du ?? ""} className={CHAMP} />
              </div>
              <div>
                <label htmlFor="f-au" className="mb-1 block text-xs text-texte-2">
                  Au
                </label>
                <input id="f-au" name="au" type="date" defaultValue={filtres.au ?? ""} className={CHAMP} />
              </div>
              <button type="submit" className={BOUTON}>
                Filtrer
              </button>
            </form>
            <ExportCsv exporter={exporterDemandes.bind(null, { service: filtres.service ?? undefined, manager: filtres.manager ? String(filtres.manager) : undefined, statut: filtres.statut ?? undefined, priorite: filtres.priorite ?? undefined, du: filtres.du ?? undefined, au: filtres.au ?? undefined })} fichier="demandes-recrutement" />
          </div>
          <p role="status" className="text-sm text-texte-2">
            {lignesDemandes.length} demande(s)
          </p>
          {lignesDemandes.length === 0 ? (
            <Vide>Aucune demande ne correspond.</Vide>
          ) : (
            <div data-tour="recrutement-demandes-liste" className="overflow-x-auto rounded-2xl border border-bord">
              <table className="w-full min-w-[980px] text-left text-sm">
                <caption className="sr-only">Demandes de recrutement, à traiter d’abord</caption>
                <thead className="bg-surface text-xs text-texte-2">
                  <tr>
                    {["Poste", "Service", "Manager", "Statut", "Priorité", "Chargé", "Créée le", "Ancienneté"].map((h) => (
                      <th key={h} scope="col" className="px-3 py-2.5 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lignesDemandes.map((d) => (
                    <tr key={d.id} className="border-t border-bord align-top hover:bg-surface/60">
                      <th scope="row" className="px-3 py-3 font-medium">
                        <Link href={lienProduction({ onglet: "demandes", demande: d.id })} className="text-accent underline-offset-2 hover:underline">
                          {d.intitule}
                        </Link>
                        <span className="block text-xs font-normal text-texte-2">{d.reference}</span>
                      </th>
                      <td className="px-3 py-3">{service(d.codeService).libelle}</td>
                      <td className="px-3 py-3">{d.managerEquipe}</td>
                      <td className="px-3 py-3">
                        <BadgeDemande statut={d.statut} />
                      </td>
                      <td className="px-3 py-3">
                        <BadgePriorite priorite={d.priorite} />
                      </td>
                      <td className="px-3 py-3">{d.charge ?? <span className="text-texte-2">Non affecté</span>}</td>
                      <td className="px-3 py-3 whitespace-nowrap text-texte-2">{dateFr(d.creeLe)}</td>
                      <td className="px-3 py-3">{d.enRetard ? <BadgeRetard jours={d.joursSansAction} /> : <span className="text-texte-2">{d.joursSansAction} j</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex justify-end">
            <ExportCsv exporter={exporterProcessus} fichier="processus-recrutement" />
          </div>
          <p role="status" className="text-sm text-texte-2">
            {lignesProcessus.length} processus
          </p>
          {lignesProcessus.length === 0 ? (
            <Vide>Aucun processus ne correspond.</Vide>
          ) : (
            <div data-tour="recrutement-processus-liste" className="overflow-x-auto rounded-2xl border border-bord">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <caption className="sr-only">Processus de recrutement en cours</caption>
                <thead className="bg-surface text-xs text-texte-2">
                  <tr>
                    {["Poste", "Service", "Manager", "Chargé", "Offre", "Étape", "Candidatures", "Urgence", "Ancienneté", "Prochaine action"].map((h) => (
                      <th key={h} scope="col" className="px-3 py-2.5 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lignesProcessus.map((x) => (
                    <tr key={x.cle} className="border-t border-bord align-top hover:bg-surface/60">
                      <th scope="row" className="px-3 py-3 font-medium">
                        <Link
                          href={x.idOffre ? lienProduction({ onglet: "offres", offre: x.idOffre }) : lienProduction({ onglet: "demandes", demande: x.idDemande })}
                          className="text-accent underline-offset-2 hover:underline"
                        >
                          {x.intitule}
                        </Link>
                        <span className="block text-xs font-normal text-texte-2">{[x.referenceDemande, x.referenceOffre].filter(Boolean).join(" · ")}</span>
                      </th>
                      <td className="px-3 py-3">{service(x.codeService).libelle}</td>
                      <td className="px-3 py-3">{x.manager ?? "—"}</td>
                      <td className="px-3 py-3">{x.charge ?? <span className="text-texte-2">Non affecté</span>}</td>
                      <td className="px-3 py-3">
                        <BadgeOffre statut={x.statutOffre} />
                      </td>
                      <td className="px-3 py-3">{x.etape}</td>
                      <td className="px-3 py-3">
                        {x.idOffre ? (
                          <Link href={lienProduction({ onglet: "candidatures", offre: x.idOffre })} className="text-accent underline underline-offset-2">
                            {x.nbCandidatures}
                          </Link>
                        ) : (
                          0
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <BadgePriorite priorite={x.priorite} />
                      </td>
                      <td className="px-3 py-3">{x.enRetard ? <BadgeRetard jours={x.joursSansAction} bloque /> : <span className="text-texte-2">{x.joursSansAction} j</span>}</td>
                      <td className="px-3 py-3 text-texte-2">{x.prochaineAction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Filtre({ id, libelle, name, valeur, options }: { id: string; libelle: string; name: string; valeur: string | number | null; options: [string, string][] }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-texte-2">
        {libelle}
      </label>
      <select id={id} name={name} defaultValue={valeur ?? ""} className={CHAMP}>
        <option value="">Tous</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Barre horizontale accessible : la valeur est toujours écrite, la barre n'est qu'un repère visuel. */
function Barre({ libelle, valeur, max }: { libelle: string; valeur: number; max: number }) {
  return (
    <li className="grid grid-cols-[minmax(0,10rem)_1fr_3rem] items-center gap-3 text-sm">
      <span className="truncate">{libelle}</span>
      <span aria-hidden="true" className="h-2.5 rounded-full bg-surface-2">
        <span className="block h-full rounded-full bg-(image:--degrade)" style={{ width: `${max ? Math.round((valeur / max) * 100) : 0}%` }} />
      </span>
      <span className="text-right font-medium tabular-nums">{valeur}</span>
    </li>
  );
}

/** Onglet Tableau de bord (L2-T01 à T03). */
export async function OngletTableau({ acces, params }: { acces: AccesRecrutement; params: ParamsRecrutement; parametres: Parametres }) {
  const f = lireFiltresTableau(params, acces);
  const [i, equipe] = await Promise.all([lireIndicateursPilotage(f), lireEquipe()]);
  const maxSource = Math.max(...Object.values(i.parSource), 1);
  const maxEtape = Math.max(...Object.values(i.parEtape), 1);
  const maxService = Math.max(...i.parService.map((s) => s.candidatures), 1);
  const vision = acces.idPortefeuille ? "Portefeuille" : f.charge ? `Portefeuille de ${equipe.find((m) => m.id === f.charge)?.prenom ?? "…"}` : "Vision consolidée";

  return (
    <section aria-labelledby="titre-tableau" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titre-tableau" className="font-titre text-lg font-semibold">
          Tableau de bord · {vision}
        </h2>
        <ExportCsv
          exporter={exporterIndicateurs.bind(null, { du: f.du ?? undefined, au: f.au ?? undefined, service: f.service ?? undefined, charge: f.charge ? String(f.charge) : undefined, statut: f.statut ?? undefined })}
          fichier="indicateurs-recrutement"
          libelle="Exporter les indicateurs"
        />
      </div>
      <form action="/recrutement" data-tour="recrutement-indicateurs-filtres" className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="vue" value="production" />
        <input type="hidden" name="onglet" value="tableau" />
        <div>
          <label htmlFor="t-du" className="mb-1 block text-xs text-texte-2">
            Du
          </label>
          <input id="t-du" name="du" type="date" defaultValue={f.du ?? ""} className={CHAMP} />
        </div>
        <div>
          <label htmlFor="t-au" className="mb-1 block text-xs text-texte-2">
            Au
          </label>
          <input id="t-au" name="au" type="date" defaultValue={f.au ?? ""} className={CHAMP} />
        </div>
        <Filtre id="t-service" libelle="Service" name="service" valeur={f.service} options={Object.keys(SERVICES).map((c) => [c, service(c).libelle])} />
        {acces.idPortefeuille ? null : (
          <Filtre id="t-charge" libelle="Chargé de recrutement" name="charge" valeur={f.charge} options={equipe.map((m) => [String(m.id), nomMembre(m)])} />
        )}
        <Filtre id="t-statut" libelle="Statut de l’offre" name="statut" valeur={f.statut} options={STATUTS_OFFRE.map((s) => [s, LIBELLES_STATUT_OFFRE[s]])} />
        <button type="submit" className={BOUTON}>
          Appliquer
        </button>
      </form>

      <div data-tour="recrutement-indicateurs-chiffres" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi libelle="Demandes" valeur={i.demandes} icone={ClipboardList} />
        <Kpi libelle="En attente de validation" valeur={i.demandesEnAttente} icone={Hourglass} />
        <Kpi libelle="Postes ouverts" valeur={i.postesOuverts} icone={Briefcase} />
        <Kpi libelle="Offres publiées" valeur={i.offresPubliees} icone={Megaphone} />
        <Kpi libelle="Candidatures reçues" valeur={i.candidatures} icone={FileText} />
        <Kpi libelle="Recrutements finalisés" valeur={i.finalises} icone={CheckCircle2} />
        <Kpi libelle="Recrutements abandonnés" valeur={i.abandonnes} icone={XCircle} />
        <Kpi libelle="Délai moyen de recrutement" valeur={i.delaiMoyenJours === null ? "—" : `${i.delaiMoyenJours} j`} icone={Timer} />
        <Kpi libelle="Cooptations reçues (Lot 1)" valeur={i.cooptations} icone={Gift} />
        <Kpi libelle="Recrutements issus de la cooptation" valeur={i.recrutementsCooptation} icone={Trophy} />
      </div>

      <div data-tour="recrutement-indicateurs-repartitions" className="grid gap-6 xl:grid-cols-2">
        <Carte titre="Candidatures par source" id="titre-par-source">
          <ul className="space-y-2">
            {Object.entries(i.parSource).map(([s, n]) => (
              <Barre key={s} libelle={LIBELLES_SOURCE[s as keyof typeof LIBELLES_SOURCE]} valeur={n} max={maxSource} />
            ))}
          </ul>
        </Carte>
        <Carte titre="Candidatures par étape" id="titre-par-etape">
          <ul className="space-y-2">
            {Object.entries(i.parEtape).map(([s, n]) => (
              <Barre key={s} libelle={LIBELLES_STATUT_CANDIDATURE[s as keyof typeof LIBELLES_STATUT_CANDIDATURE]} valeur={n} max={maxEtape} />
            ))}
          </ul>
        </Carte>
        <Carte titre="Répartition par service" id="titre-par-service">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Offres, candidatures et recrutements finalisés par service</caption>
            <thead className="text-xs text-texte-2">
              <tr>
                <th scope="col" className="py-1.5 font-medium">Service</th>
                <th scope="col" className="py-1.5 text-right font-medium">Offres</th>
                <th scope="col" className="py-1.5 text-right font-medium">Candidatures</th>
                <th scope="col" className="py-1.5 text-right font-medium">Finalisés</th>
              </tr>
            </thead>
            <tbody>
              {i.parService.map((s) => (
                <tr key={s.code} className="border-t border-bord">
                  <th scope="row" className="py-2 font-normal">
                    <span className="inline-flex items-center gap-2">
                      <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: service(s.code).couleur }} />
                      {service(s.code).libelle}
                    </span>
                    <span aria-hidden="true" className="mt-1 block h-1.5 rounded-full bg-surface-2">
                      <span className="block h-full rounded-full bg-(image:--degrade)" style={{ width: `${Math.round((s.candidatures / maxService) * 100)}%` }} />
                    </span>
                  </th>
                  <td className="py-2 text-right tabular-nums">{s.offres}</td>
                  <td className="py-2 text-right tabular-nums">{s.candidatures}</td>
                  <td className="py-2 text-right tabular-nums">{s.finalises}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Carte>
        <Carte titre="Répartition par type de contrat" id="titre-par-contrat">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Offres et candidatures par type de contrat</caption>
            <thead className="text-xs text-texte-2">
              <tr>
                <th scope="col" className="py-1.5 font-medium">Contrat</th>
                <th scope="col" className="py-1.5 text-right font-medium">Offres</th>
                <th scope="col" className="py-1.5 text-right font-medium">Candidatures</th>
              </tr>
            </thead>
            <tbody>
              {i.parContrat.map((c) => (
                <tr key={c.contrat} className="border-t border-bord">
                  <th scope="row" className="py-2 font-normal">
                    {c.contrat}
                  </th>
                  <td className="py-2 text-right tabular-nums">{c.offres}</td>
                  <td className="py-2 text-right tabular-nums">{c.candidatures}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Carte>
      </div>
      <p className="text-xs text-texte-2">
        Délai moyen : jours entre l’envoi de la demande (ou la création de l’offre) et la finalisation du recrutement. Abandonnés : offres clôturées sans recrutement finalisé.
      </p>
    </section>
  );
}
