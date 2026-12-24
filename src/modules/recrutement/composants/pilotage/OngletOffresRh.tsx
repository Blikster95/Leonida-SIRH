import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ArrowRight, Eye, EyeOff, FilePlus2, History, Link2, ShieldAlert } from "lucide-react";
import { service, SERVICES } from "@/core/auth/identite";
import { lireEquipe, type AccesRecrutement } from "../../donnees/droits";
import { LIBELLES_ACTION, lireHistorique } from "../../donnees/historique";
import { lienProduction, lienSalarie, type ParamsRecrutement } from "../../donnees/liens";
import { lireDemandesSansOffre, lireManagers, lireOffreFiche, lireOffresFiches, lireReferentielCompetences } from "../../donnees/offres";
import { LIBELLES_STATUT_OFFRE, STATUTS_OFFRE, type StatutOffre } from "../../donnees/types";
import { Etiquette } from "../BadgeStatut";
import { ActionsOffre } from "../production/ActionsOffre";
import { BOUTON_PRINCIPAL } from "../production/FormAction";
import { CreerOffre, CycleOffre, FicheOffre } from "./ActionsOffreRh";
import { PiecesJointesObjet } from "./PiecesJointesObjet";
import { BadgeOffre, Carte, dateFr, dateHeureFr, Vide } from "./Statuts";
import { idPositif } from "@/core/outils";

/** Onglet Offres (L2-O01 à O03) : liste, création, fiche, cycle de vie, cooptation (Lot 1), diffusion. */
export async function OngletOffresRh({ acces, params }: { acces: AccesRecrutement; params: ParamsRecrutement }) {
  const idOffre = idPositif(params.offre);
  const statut = (STATUTS_OFFRE as readonly string[]).includes(params.statut ?? "") ? (params.statut as StatutOffre) : null;
  const nouvelle = params.nouvelle === "1";
  const [offres, demandesSansOffre, o] = await Promise.all([
    lireOffresFiches(acces.idPortefeuille, statut),
    lireDemandesSansOffre(),
    idOffre ? lireOffreFiche(idOffre, acces.idPortefeuille) : null,
  ]);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section aria-labelledby="titre-liste-offres" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titre-liste-offres" className="text-sm font-medium">
            Offres ({offres.length})
          </h2>
          <Link href={lienProduction({ onglet: "offres", nouvelle: true })} data-tour="recrutement-offres-creer" className={BOUTON_PRINCIPAL}>
            <FilePlus2 size={16} aria-hidden="true" />
            Créer une offre
          </Link>
        </div>
        <nav aria-label="Filtrer par statut" data-tour="recrutement-offres-statuts" className="flex flex-wrap gap-1.5">
          {[null, ...STATUTS_OFFRE].map((s) => (
            <Link
              key={s ?? "tous"}
              href={lienProduction({ onglet: "offres", statut: s })}
              aria-current={statut === s ? "page" : undefined}
              className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs ${statut === s ? "border-accent bg-surface-2 font-medium" : "border-bord text-texte-2 hover:bg-surface-2"}`}
            >
              {s ? LIBELLES_STATUT_OFFRE[s] : "Toutes"}
            </Link>
          ))}
        </nav>
        {demandesSansOffre.length > 0 && (
          <p className="rounded-xl border border-accent/60 p-3 text-sm">
            {demandesSansOffre.length} demande(s) validée(s) attendent leur offre.{" "}
            <Link href={lienProduction({ onglet: "offres", nouvelle: true })} className="text-accent underline underline-offset-2">
              Créer depuis une demande
            </Link>
          </p>
        )}
        <ul data-tour="recrutement-offres-liste" className="space-y-2">
          {offres.map((x) => (
            <li key={x.id}>
              <Link
                href={lienProduction({ onglet: "offres", offre: x.id, statut })}
                aria-current={x.id === idOffre ? "true" : undefined}
                className={`block rounded-2xl border p-4 hover:bg-surface-2 ${x.id === idOffre ? "border-accent bg-surface-2" : "border-bord bg-surface"}`}
              >
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{x.intitule}</span>
                  <span className="text-xs text-texte-2">{x.reference}</span>
                </span>
                <span className="block text-xs text-texte-2">
                  {service(x.codeService).libelle} · {x.typeContrat} · {x.nbCandidatures} candidature(s) · {x.charge ?? "non affectée"}
                </span>
                <span className="mt-2 flex flex-wrap gap-1.5">
                  <BadgeOffre statut={x.statut} />
                  {x.ouverteCooptation ? (
                    <Etiquette icone={Eye} ton="succes">
                      Ouverte à la cooptation
                    </Etiquette>
                  ) : (
                    <Etiquette icone={EyeOff}>Cooptation : non</Etiquette>
                  )}
                  {x.exceptionSansDemande && (
                    <Etiquette icone={ShieldAlert} ton="alerte">
                      Exception sans demande
                    </Etiquette>
                  )}
                </span>
              </Link>
            </li>
          ))}
          {offres.length === 0 && <Vide>Aucune offre.</Vide>}
        </ul>
      </section>

      <section aria-label="Détail de l’offre" className="space-y-5">
        {nouvelle ? (
          <Carte repere="recrutement-offre-creation" titre="Créer une offre" id="titre-creer-offre">
            <CreerOffre demandes={demandesSansOffre} idDemande={idPositif(params.demande)} />
          </Carte>
        ) : o ? (
          <DetailOffre acces={acces} o={o} />
        ) : idOffre ? (
          <Vide>Offre introuvable ou hors de votre portefeuille.</Vide>
        ) : (
          <Vide>Choisissez une offre, ou créez-en une depuis une demande validée.</Vide>
        )}
      </section>
    </div>
  );
}

async function DetailOffre({ acces, o }: { acces: AccesRecrutement; o: NonNullable<Awaited<ReturnType<typeof lireOffreFiche>>> }) {
  const [equipe, managers, competences, historique] = await Promise.all([lireEquipe(), lireManagers(), lireReferentielCompetences(), lireHistorique("OFFRE", o.id)]);
  const services = Object.keys(SERVICES).map((code) => ({ code, libelle: service(code).libelle }));
  return (
    <>
      <div data-tour="recrutement-offre-resume" className="rounded-2xl border border-bord bg-surface p-5">
        <p className="text-xs text-texte-2">
          {o.reference} · {service(o.codeService).libelle} · {o.lieu} · {o.typeContrat}
          {o.datePublication && ` · publiée le ${dateFr(o.datePublication)}`}
          {o.dateCloture && ` · clôture ${o.statut === "CLOTUREE" ? "le" : "prévue le"} ${dateFr(o.dateCloture)}`}
        </p>
        <h2 className="font-titre text-xl font-semibold">{o.intitule}</h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <BadgeOffre statut={o.statut} />
        </div>
        <p className="mt-3 text-sm text-texte-2">
          Chargé de recrutement : {o.charge ?? "non affecté"} · Manager du poste : {o.manager ?? "aucun"}
        </p>
        {o.exceptionSansDemande ? (
          <p className="mt-2 flex items-start gap-1.5 text-sm text-alerte">
            <ShieldAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            Exception sans demande validée{o.exceptionPar ? `, autorisée par ${o.exceptionPar}` : ""} : {o.exceptionMotif}
          </p>
        ) : null}
        {/* L2-N04 : liens directs vers la demande, les candidatures et les cooptations de l'offre. */}
        <ul className="mt-3 flex flex-wrap gap-3 text-sm">
          {o.idDemande && (
            <li>
              <Link href={lienProduction({ onglet: "demandes", demande: o.idDemande })} className="inline-flex items-center gap-1 text-accent underline underline-offset-2">
                <Link2 size={14} aria-hidden="true" />
                Demande {o.referenceDemande}
              </Link>
            </li>
          )}
          <li>
            <Link href={lienProduction({ onglet: "candidatures", offre: o.id })} className="inline-flex items-center gap-1 text-accent underline underline-offset-2">
              {o.nbCandidatures} candidature(s) <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link href={lienProduction({ onglet: "cooptations", offre: o.id })} className="inline-flex items-center gap-1 text-accent underline underline-offset-2">
              {o.nbCooptations} cooptation(s) <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </li>
          {o.ouverteCooptation && o.statut === "PUBLIEE" && (
            <li>
              <Link href={lienSalarie({ offre: o.id })} className="text-accent underline underline-offset-2">
                Voir dans l’espace salariés
              </Link>
            </li>
          )}
        </ul>
      </div>

      <Carte repere="recrutement-offre-cycle" titre="Cycle de vie" id="titre-cycle">
        <CycleOffre key={`${o.id}-${o.statut}`} idOffre={o.id} statut={o.statut} />
      </Carte>

      <Carte repere="recrutement-offre-cooptation" titre="Cooptation (Lot 1) et responsables" id="titre-cooptation-offre">
        <ActionsOffre
          key={o.id}
          idOffre={o.id}
          statut={o.statut}
          ouverte={o.ouverteCooptation}
          debut={o.cooptationDebut}
          fin={o.cooptationFin}
          idCharge={o.idCharge}
          idManager={o.idManager}
          posteManager={o.posteManager}
          managers={managers}
          equipe={equipe.map((m) => ({ id: m.id, nom: `${m.prenom} ${m.nom}` }))}
          peutAffecter
        />
      </Carte>

      <PiecesJointesObjet objet="OFFRE" id={o.id} acces={acces} titre="Pièces jointes de l’offre" />

      <Carte repere="recrutement-offre-fiche" titre="Fiche de l’offre et diffusion" id="titre-fiche-offre">
        <FicheOffre key={`${o.id}-fiche`} o={o} services={services} competences={competences} />
      </Carte>

      <Carte titre="Historique" id="titre-historique-offre">
        <ol className="space-y-3 text-sm">
          {historique.map((h) => (
            <li key={h.id} className="border-l-2 border-bord pl-3">
              <p className="flex items-center gap-1.5 font-medium">
                <History size={14} aria-hidden="true" />
                {LIBELLES_ACTION[h.action] ?? h.action}
              </p>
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
          {historique.length === 0 && <li className="text-texte-2">Aucune action enregistrée.</li>}
        </ol>
      </Carte>
    </>
  );
}
