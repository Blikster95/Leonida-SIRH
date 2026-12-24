import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { FileSignature, TriangleAlert } from "lucide-react";
import { nomPropre, PROFILS, service } from "@/core/auth/identite";
import { Avatar } from "@/core/navigation/Avatar";
import { BadgeContrat, BadgeService } from "./Badges";
import { CycleTravail } from "./CycleTravail";
import { Remuneration } from "./Remuneration";
import { ANNUAIRE } from "../donnees/chemins";
import { formaterDate, formaterJours } from "../donnees/formats";
import { ancienneteDecimale, libelleAge } from "../donnees/reglesContrat";
import type { Equipe } from "../donnees/reglesEquipe";
import type { Dossier } from "../donnees/types";
import { ModaleEquipe } from "./ModaleEquipe";
import { aujourdhuiParis } from "@/core/outils";

/** `tour` : repère de la visite guidée. */
function Section({ titre, tour, children }: { titre: string; tour?: string; children: React.ReactNode }) {
  return (
    <section data-tour={tour} className="rounded-2xl border border-bord bg-surface p-5">
      <h3 className="mb-4 font-titre text-base font-medium text-accent">{titre}</h3>
      {children}
    </section>
  );
}

function Champs({ children }: { children: React.ReactNode }) {
  return <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{children}</dl>;
}

function Champ({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-texte-2">{libelle}</dt>
      <dd className="mt-0.5 text-sm wrap-break-word">{children}</dd>
    </div>
  );
}

function Alerte({ children }: { children: React.ReactNode }) {
  return (
    <span className="mt-1 flex items-center gap-1.5 text-xs text-alerte">
      <TriangleAlert size={14} className="shrink-0" aria-hidden="true" /> {children}
    </span>
  );
}

/**
 * `lienContrat` : lien vers la gestion contractuelle, fourni seulement aux profils autorisés (service RH, RH_ADMIN).
 * `protection` : récapitulatif des couvertures actives, fourni par « Mon dossier » (undefined = non affiché).
 * `equipe` : organigramme ouvert par le bouton `libelleEquipe` (« Mon équipe » ou « Équipe »), si fourni.
 */
export function DossierVue({
  d,
  lienContrat,
  protection,
  equipe,
  libelleEquipe = "Équipe",
}: {
  d: Dossier;
  lienContrat?: string;
  protection?: { mutuelle: string; prevoyance: string } | null;
  equipe?: Equipe | null;
  libelleEquipe?: string;
}) {
  const taux = Math.round(d.taux_temps_travail * 100);
  const aujourdhui = aujourdhuiParis();
  // Même calcul que l'onglet « Contrat » : date d'ancienneté prioritaire (manuelle, sinon embauche).
  const anciennete = ancienneteDecimale(d.date_anciennete, aujourdhui);
  const finDepassee = d.date_fin_contrat !== null && d.date_fin_contrat < aujourdhui;

  return (
    <article className="space-y-4 p-4 sm:p-6">
      <header data-tour="mon-dossier-fiche" className="flex items-start gap-4 pr-12 pb-2">
        <Avatar prenom={d.prenom} nom={d.nom} code={d.code_service} grand />
        <div className="min-w-0">
          <h2 className="font-titre text-xl font-semibold">{d.prenom} {nomPropre(d.nom)}</h2>
          <p className="text-sm text-texte-2">{d.intitule_poste}</p>
          <p className="mt-1 text-sm font-medium text-texte">Ancienneté : {anciennete}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <BadgeService code={d.code_service} />
            <BadgeContrat type={d.type_contrat} />
          </div>
          {(lienContrat || equipe) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {lienContrat && (
                <Link
                  href={lienContrat}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-accent/60 px-3 text-sm font-medium text-accent hover:bg-accent/10"
                >
                  <FileSignature size={16} aria-hidden="true" /> Accéder au dossier contrat du salarié
                </Link>
              )}
              {equipe && <ModaleEquipe equipe={equipe} libelle={libelleEquipe} />}
            </div>
          )}
        </div>
      </header>

      <Section titre="Identité">
        <Champs>
          <Champ libelle="Nom">{d.nom}</Champ>
          <Champ libelle="Prénom">{d.prenom}</Champ>
          <Champ libelle="Date de naissance">
            {formaterDate(d.date_naissance)} <span className="text-texte-2">{libelleAge(d.date_naissance, aujourdhui)}</span>
          </Champ>
          <Champ libelle="Matricule">{d.id_collaborateur}</Champ>
          <Champ libelle="Adresse e-mail">
            <a href={`mailto:${d.email}`} className="text-accent hover:underline">{d.email}</a>
          </Champ>
          {protection !== undefined && (
            <>
              <Champ libelle="Mutuelle">{protection?.mutuelle ?? "Aucune adhésion en cours"}</Champ>
              <Champ libelle="Prévoyance">{protection?.prevoyance ?? "Aucune adhésion en cours"}</Champ>
            </>
          )}
        </Champs>
      </Section>

      <Section titre="Contrat et poste">
        <Champs>
          <Champ libelle="Type de contrat">{d.type_contrat}</Champ>
          <Champ libelle="Date d’embauche">{formaterDate(d.date_embauche)}</Champ>
          <Champ libelle="Date d’ancienneté">
            {formaterDate(d.date_anciennete)}
            <span className="block text-xs text-texte-2">Ancienneté : {anciennete}</span>
          </Champ>
          <Champ libelle="Date de sortie">
            {d.date_fin_contrat ? formaterDate(d.date_fin_contrat) : "Non renseignée"}
            {finDepassee && <Alerte>Date dépassée</Alerte>}
          </Champ>
          <Champ libelle="Service">{service(d.code_service).libelle} ({d.code_service})</Champ>
          <Champ libelle="Lieu de travail">{d.lieu_travail ?? "Non renseigné"}</Champ>
          <Champ libelle="Intitulé du poste">{d.intitule_poste}</Champ>
          <Champ libelle="Classification">{d.niveau_classification}</Champ>
          <Champ libelle="Statut">{d.statut_cadre === "CADRE" ? "Cadre" : d.statut_cadre === "NON_CADRE" ? "Non-cadre" : "Non renseigné"}</Champ>
        </Champs>
      </Section>

      <Section titre="Rémunération" tour="mon-dossier-remuneration">
        {/* key : le salaire révélé ne doit jamais suivre vers un autre dossier. */}
        <Remuneration key={d.id_collaborateur} id={d.id_collaborateur} />
      </Section>

      <Section titre="Temps de travail et soldes" tour="mon-dossier-soldes">
        <div className="mb-5">
          <div className="mb-2 flex justify-between text-sm">
            <span>{taux === 100 ? "Temps plein" : "Temps partiel"}</span>
            <span className="font-medium tabular-nums">{taux} %</span>
          </div>
          <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full" style={{ width: `${taux}%`, background: "var(--degrade)" }} />
          </div>
        </div>
        <div className="mb-5">
          <CycleTravail d={d} />
        </div>
        <dl className="grid grid-cols-2 gap-4">
          <div>
            <dt className="text-xs text-texte-2">Solde congés payés</dt>
            <dd className="font-titre text-2xl font-medium tabular-nums">{formaterJours(d.solde_cp)}</dd>
          </div>
          <div>
            <dt className="text-xs text-texte-2">Solde RTT</dt>
            <dd className="font-titre text-2xl font-medium tabular-nums">{formaterJours(d.solde_rtt)}</dd>
          </div>
        </dl>
      </Section>

      <Section titre="Manager et accès">
        <Champs>
          <Champ libelle="Manager rattaché">
            {d.id_manager === null ? (
              "Aucun manager rattaché"
            ) : d.id_manager === d.id_collaborateur ? (
              <>
                {d.prenom} {nomPropre(d.nom)}
                <Alerte>Rattaché à soi-même, à vérifier</Alerte>
              </>
            ) : !d.manager_accessible ? (
              <>{d.manager_prenom} {nomPropre(d.manager_nom ?? "")}</>
            ) : (
              <>
                <Link href={`${ANNUAIRE}/${d.id_manager}`} scroll={false} className="text-accent hover:underline">
                  {d.manager_prenom} {nomPropre(d.manager_nom ?? "")}
                </Link>
              </>
            )}
          </Champ>
          <Champ libelle="Profil d’accès">
            {PROFILS[d.profil_acces] ?? d.profil_acces}
            <span className="block text-xs text-texte-2">{d.profil_acces}</span>
          </Champ>
        </Champs>
      </Section>

      <Section titre="Formation et compétences">
        <Champs>
          <Champ libelle="Niveau de formation">{d.niveau_formation ?? "Non renseigné"}</Champ>
        </Champs>
        <ul aria-label="Compétences clés" className="mt-4 flex flex-wrap gap-2">
          {d.competences_cles.map((c) => (
            <li key={c} className="rounded-full border border-bord bg-surface-2 px-3 py-1 text-xs">{c}</li>
          ))}
        </ul>
      </Section>
    </article>
  );
}
