import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ArrowLeft, BookOpen, CalendarDays, Clock, Coins, FileText, Languages, MapPin, Target, UserRound, Video } from "lucide-react";
import type { AccesFormation } from "../donnees/droits";
import { lireSupportFormation } from "../donnees/actionsSalarie";
import { palier, type FormationFiche, type Session } from "../donnees/types";
import { DemandeInscription, Souhait } from "./ActionsFiche";
import { BadgeCertifiante, BadgeEtatSession, BadgeInscription, BadgeModuleInterne, BadgeOrigine, BadgeStatutFormation, IconeModalite } from "./Badges";
import { BoutonPartager } from "./Partager";
import { BoutonFichier } from "./Telechargement";
import { CARTE, date, euros, heures, taille } from "./styles";

/**
 * Fiche détaillée (F1-06) : objectifs, public, prérequis, durée, compétences visées avec niveau cible sur 10,
 * organisme ou auteur, sessions (dates, lieu ou lien, places restantes, état), supports d'un module interne
 * (lecture directe dans le SIRH), demande d'inscription, souhait et lien de partage. Le coût n'est affiché qu'aux
 * profils autorisés (F1-08).
 */
export function FicheFormation({ f, acces, retour }: { f: FormationFiche; acces: AccesFormation; retour: string }) {
  const demandeSansSession = f.mesDemandes.find((d) => d.idSession === 0);
  const sessionsAVenir = f.sessions.filter((s) => s.etat !== "TERMINEE");
  const ouvertes = f.sessions.filter((s) => s.etat === "OUVERTE" && !s.inscriptionsCloses);
  return (
    <article aria-labelledby="titre-fiche" className="space-y-4">
      <Link href={retour} className="inline-flex min-h-10 items-center gap-1 text-sm text-texte-2 hover:text-texte">
        <ArrowLeft size={16} aria-hidden="true" />
        Retour
      </Link>
      <header className={CARTE} data-tour="formation-fiche-entete">
        <p className="text-xs text-texte-2">
          {f.theme ?? "Thème à préciser"} · {f.reference}
        </p>
        <h2 id="titre-fiche" className="font-titre text-xl font-semibold">
          {f.intitule}
        </h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {f.statut !== "PUBLIEE" && <BadgeStatutFormation s={f.statut} />}
          <IconeModalite m={f.modalite} />
          {f.moduleInterne ? <BadgeModuleInterne /> : <BadgeOrigine interne={f.origine === "INTERNE"} />}
          {f.certifiante && <BadgeCertifiante titre={f.certifIntitule} />}
        </div>
        {f.statut === "ARCHIVEE" && <p className="mt-2 text-sm text-texte-2">Formation archivée : elle reste visible dans votre historique, mais n’accepte plus de demande.</p>}
        {f.statut === "SUSPENDUE" && <p className="mt-2 text-sm text-texte-2">Formation suspendue : les demandes sont momentanément fermées.</p>}
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Info icone={Clock} terme="Durée" valeur={heures(f.dureeHeures)} />
          <Info icone={Languages} terme="Langue" valeur={f.langue ?? "—"} />
          {f.modaliteDetail && <Info icone={Clock} terme="Modalité détaillée" valeur={f.modaliteDetail} />}
          <Info icone={UserRound} terme={f.moduleInterne ? "Auteur" : f.organisme ? "Organisme" : "Formateur"} valeur={f.moduleInterne ? (f.auteur ?? "—") : (f.organisme ?? f.formateur ?? "—")} />
          {f.coutParticipant !== null && <Info icone={Coins} terme="Coût par participant" valeur={euros(f.coutParticipant)} />}
        </dl>
        {f.statut === "PUBLIEE" && (
          <div className="mt-4 flex flex-wrap items-start gap-2">
            <Souhait idFormation={f.id} actif={f.souhait} />
            <BoutonPartager chemin={`/formation?formation=${f.id}`} />
          </div>
        )}
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <div data-tour="formation-fiche-contenu" className="space-y-4 lg:col-span-2">
          <Bloc titre="Description et objectifs" icone={Target} texte={f.description} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Bloc titre="Public cible" icone={UserRound} texte={f.publicCible} />
            <Bloc titre="Prérequis" icone={BookOpen} texte={f.prerequis || "Aucun."} />
          </div>
          {f.certifiante && (
            <section className={CARTE}>
              <h3 className="mb-1 font-medium">Certification</h3>
              <p className="text-sm">
                {f.certifIntitule} – {f.certifOrganisme}
                {f.certifValiditeMois ? `, valable ${f.certifValiditeMois} mois` : ""}
              </p>
            </section>
          )}
          <section className={CARTE} aria-labelledby="titre-competences">
            <h3 id="titre-competences" className="mb-2 font-medium">
              Compétences visées
            </h3>
            {f.competences.length ? (
              <ul className="flex flex-wrap gap-1.5">
                {f.competences.map((c) => (
                  <li key={c} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs">
                    {c}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-texte-2">Non précisées.</p>
            )}
            {f.niveauCible && (
              <p className="mt-2 text-sm">
                Niveau cible : <strong>{f.niveauCible}/10</strong> ({palier(f.niveauCible)})
              </p>
            )}
          </section>
          {f.supports.length > 0 && (
            <section className={CARTE} aria-labelledby="titre-supports">
              <h3 id="titre-supports" className="mb-2 font-medium">
                Contenu du module
              </h3>
              <ul className="space-y-1">
                {f.supports.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm">
                    <FileText size={16} aria-hidden="true" className="text-texte-2" />
                    <BoutonFichier charger={lireSupportFormation.bind(null, s.id)} libelle={s.nom} ouvrir compact />
                    <span className="text-xs text-texte-2">{taille(s.taille)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside data-tour="formation-fiche-sessions" className="space-y-4" aria-labelledby="titre-sessions">
          <section className={CARTE}>
            <h3 id="titre-sessions" className="mb-2 font-medium">
              Sessions
            </h3>
            {sessionsAVenir.length === 0 && <p className="text-sm text-texte-2">{f.modalite === "ELEARNING" ? "Module en accès libre, sans session." : "Aucune session programmée pour le moment."}</p>}
            <ul className="space-y-3">
              {sessionsAVenir.map((s) => (
                <LigneSession key={s.id} s={s} f={f} />
              ))}
            </ul>
          </section>
          {f.statut === "PUBLIEE" && !f.moduleInterne && (
            <section className={CARTE}>
              <h3 className="mb-1 font-medium">{ouvertes.length ? "Aucune date ne vous convient ?" : "Exprimer un besoin"}</h3>
              <p className="mb-2 text-xs text-texte-2">Votre demande est transmise à votre manager et à l’équipe formation, qui la traiteront.</p>
              {demandeSansSession ? (
                <div className="flex flex-wrap items-center gap-2">
                  <BadgeInscription s={demandeSansSession.statut} />
                </div>
              ) : (
                <DemandeInscription idFormation={f.id} idSession={null} libelle="Demander à m’inscrire" />
              )}
            </section>
          )}
          {acces.gestion && (
            <Link href={`/formation?onglet=gestion&formation=${f.id}`} className="block text-sm underline">
              Gérer cette formation
            </Link>
          )}
        </aside>
      </div>
    </article>
  );
}

function LigneSession({ s, f }: { s: Session; f: FormationFiche }) {
  const demande = f.mesDemandes.find((d) => d.idSession === s.id);
  return (
    <li className="rounded-xl border border-bord p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <CalendarDays size={16} aria-hidden="true" />
          {date(s.dateDebut)}
          {s.dateFin !== s.dateDebut && ` au ${date(s.dateFin)}`}
        </span>
        <BadgeEtatSession e={s.etat} />
      </div>
      {s.lieu && (
        <p className="mt-1 flex items-center gap-1.5 text-texte-2">
          <MapPin size={14} aria-hidden="true" />
          {s.lieu}
        </p>
      )}
      {s.lien && (
        <p className="mt-1 flex items-center gap-1.5 text-texte-2">
          <Video size={14} aria-hidden="true" />
          {demande ? (
            <a href={s.lien} target="_blank" rel="noopener noreferrer" className="underline">
              Lien de connexion
            </a>
          ) : (
            "À distance (lien communiqué après inscription)"
          )}
        </p>
      )}
      {s.etat === "ANNULEE" ? (
        <p className="mt-1 text-texte-2">Motif : {s.motifAnnulation ?? "non précisé"}</p>
      ) : (
        <p className="mt-1 text-texte-2">
          {s.placesRestantes} place{s.placesRestantes > 1 ? "s" : ""} restante{s.placesRestantes > 1 ? "s" : ""} sur {s.places}
          {s.clotureInscriptions && ` · inscriptions jusqu’au ${date(s.clotureInscriptions)}`}
        </p>
      )}
      <div className="mt-2">
        {demande ? (
          <div className="flex flex-wrap items-center gap-2">
            <BadgeInscription s={demande.statut} />
          </div>
        ) : (
          f.statut === "PUBLIEE" && s.etat === "OUVERTE" && !s.inscriptionsCloses && <DemandeInscription idFormation={f.id} idSession={s.id} libelle="Demander à m’inscrire" />
        )}
      </div>
    </li>
  );
}

function Info({ icone: Icone, terme, valeur }: { icone: typeof Clock; terme: string; valeur: string }) {
  return (
    <div className="flex items-start gap-2">
      <Icone size={16} aria-hidden="true" className="mt-0.5 text-texte-2" />
      <div>
        <dt className="text-xs text-texte-2">{terme}</dt>
        <dd>{valeur}</dd>
      </div>
    </div>
  );
}

function Bloc({ titre, icone: Icone, texte }: { titre: string; icone: typeof Clock; texte: string }) {
  return (
    <section className={CARTE}>
      <h3 className="mb-1 flex items-center gap-2 font-medium">
        <Icone size={16} aria-hidden="true" />
        {titre}
      </h3>
      <p className="text-sm whitespace-pre-line">{texte || "—"}</p>
    </section>
  );
}

