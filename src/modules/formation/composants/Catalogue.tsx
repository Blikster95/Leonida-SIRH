import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { CalendarDays, Clock, LayoutGrid, List, RotateCcw, Search, SlidersHorizontal, Star } from "lucide-react";
import { filtresActifs, lireCatalogue, lireCompetences, lireFiltres, lireListes } from "../donnees/catalogue";
import type { AccesFormation } from "../donnees/droits";
import type { ParamsFormation } from "../donnees/liens";
import { DUREES, LIBELLES_MODALITE, MODALITES, TRIS, type FormationCarte } from "../donnees/types";
import { BadgeCertifiante, BadgeModuleInterne, BadgeOrigine, BadgeStatutFormation, IconeModalite } from "./Badges";
import { MemoireFiltres } from "./MemoireFiltres";
import { BOUTON, BOUTON_PRINCIPAL, CARTE, CHAMP, date, heures, LIBELLE } from "./styles";

/**
 * Catalogue (F1-01 à F1-05) : recherche texte, filtres combinables, tri, compteur, réinitialisation, filtres
 * mémorisés, affichage en cartes (mobile d'abord) ou en liste. Formulaire GET : tout reste dans l'adresse.
 */
export async function Catalogue({ acces, params }: { acces: AccesFormation; params: ParamsFormation & { reinit?: string } }) {
  const filtres = lireFiltres(params);
  const [cartes, listes, competences] = await Promise.all([lireCatalogue(acces, filtres), lireListes(), lireCompetences()]);
  const familles = [...new Set(competences.map((c) => c.famille))];
  const enListe = params.affichage === "liste";
  const nbFiltres = filtresActifs(filtres);
  const courant = new URLSearchParams(Object.entries(params).filter(([k, v]) => k !== "reinit" && k !== "visite" && typeof v === "string" && v) as [string, string][]);
  const avec = (k: string, v: string) => {
    const q = new URLSearchParams(courant);
    q.set(k, v);
    return `/formation?${q}`;
  };

  return (
    <section aria-labelledby="titre-catalogue">
      {/* Visite guidée : la mémoire du navigateur n'est ni lue, ni écrite. */}
      {params.visite !== "1" && <MemoireFiltres courant={courant.toString()} reinit={params.reinit === "1"} />}
      <h2 id="titre-catalogue" className="sr-only">
        Catalogue des formations
      </h2>
      <form role="search" action="/formation" data-tour="formation-catalogue-recherche" className={`${CARTE} mb-4 space-y-3`}>
        {enListe && <input type="hidden" name="affichage" value="liste" />}
        <div className="flex gap-2">
          <label htmlFor="q" className="sr-only">
            Rechercher une formation (titre, thème, compétence, organisme)
          </label>
          <input id="q" name="q" type="search" defaultValue={filtres.q} maxLength={80} placeholder="Titre, thème, compétence, organisme…" className={CHAMP} />
          <button type="submit" className={BOUTON_PRINCIPAL}>
            <Search size={16} aria-hidden="true" />
            <span className="max-sm:sr-only">Rechercher</span>
          </button>
        </div>
        <details open={nbFiltres > (filtres.q ? 1 : 0)} className="group">
          <summary className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm">
            <SlidersHorizontal size={16} aria-hidden="true" />
            Filtres{nbFiltres ? ` (${nbFiltres} actif${nbFiltres > 1 ? "s" : ""})` : ""}
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Choix id="theme" libelle="Thème" valeur={filtres.theme?.toString()} options={listes.THEME.map((t) => [String(t.id), t.libelle])} />
            <Choix id="modalite" libelle="Modalité" valeur={filtres.modalite ?? undefined} options={MODALITES.map((m) => [m, LIBELLES_MODALITE[m]])} />
            <Choix id="origine" libelle="Origine" valeur={filtres.origine ?? undefined} options={[["INTERNE", "Interne"], ["EXTERNE", "Externe"]]} />
            <Choix id="certifiante" libelle="Certification" valeur={filtres.certifiante ?? undefined} options={[["oui", "Certifiante"], ["non", "Non certifiante"]]} />
            <Choix id="duree" libelle="Durée" valeur={filtres.duree ?? undefined} options={Object.entries(DUREES)} />
            <Choix id="famille" libelle="Famille de compétences" valeur={filtres.famille ?? undefined} options={familles.map((f) => [f, f])} />
            <Choix id="competence" libelle="Compétence" valeur={filtres.competence ?? undefined} options={competences.map((c) => [c.competence, c.competence])} />
            <div className="flex items-end">
              <label className="inline-flex min-h-10 items-center gap-2 text-sm">
                <input type="checkbox" name="ouverte" value="1" defaultChecked={filtres.ouverte} className="size-4" />
                Session ouverte uniquement
              </label>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" className={BOUTON}>
              Appliquer les filtres
            </button>
          </div>
        </details>
        <input type="hidden" name="tri" value={filtres.tri} />
      </form>

      <div data-tour="formation-catalogue-tri" className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-texte-2">
          {cartes.length} formation{cartes.length > 1 ? "s" : ""}
          {nbFiltres ? " correspondant à votre recherche" : " au catalogue"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {nbFiltres > 0 && (
            <Link href="/formation?reinit=1" className={BOUTON}>
              <RotateCcw size={16} aria-hidden="true" />
              Réinitialiser
            </Link>
          )}
          <nav aria-label="Trier les formations" className="flex items-center gap-1 text-sm">
            <span className="text-texte-2">Trier :</span>
            {Object.entries(TRIS).map(([k, l]) => (
              <Link key={k} href={avec("tri", k)} aria-current={filtres.tri === k ? "true" : undefined} className={`rounded-lg px-2 py-1 ${filtres.tri === k ? "bg-surface-2 font-medium" : "text-texte-2 hover:text-texte"}`}>
                {l}
              </Link>
            ))}
          </nav>
          <div role="group" aria-label="Affichage" className="flex rounded-xl border border-bord-champ">
            <Link href={avec("affichage", "cartes")} aria-current={!enListe ? "true" : undefined} className={`inline-flex min-h-10 items-center gap-1 rounded-l-xl px-3 text-sm ${!enListe ? "bg-surface-2" : ""}`}>
              <LayoutGrid size={16} aria-hidden="true" />
              Cartes
            </Link>
            <Link href={avec("affichage", "liste")} aria-current={enListe ? "true" : undefined} className={`inline-flex min-h-10 items-center gap-1 rounded-r-xl px-3 text-sm ${enListe ? "bg-surface-2" : ""}`}>
              <List size={16} aria-hidden="true" />
              Liste
            </Link>
          </div>
        </div>
      </div>

      <div data-tour="formation-catalogue-resultats">
        {cartes.length === 0 ? (
          <p className={`${CARTE} text-sm text-texte-2`}>Aucune formation ne correspond. Élargissez la recherche ou réinitialisez les filtres.</p>
        ) : enListe ? (
          <ListeFormations cartes={cartes} />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cartes.map((c) => (
              <li key={c.id}>
                <CarteFormation c={c} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function Choix({ id, libelle, valeur, options }: { id: string; libelle: string; valeur: string | undefined; options: [string, string][] }) {
  return (
    <div>
      <label htmlFor={`f-${id}`} className={LIBELLE}>
        {libelle}
      </label>
      <select id={`f-${id}`} name={id} defaultValue={valeur ?? ""} className={CHAMP}>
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

export function CarteFormation({ c, gestion = false }: { c: FormationCarte; gestion?: boolean }) {
  return (
    <article className={`${CARTE} flex h-full flex-col gap-3`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs text-texte-2">{c.theme ?? "Thème à préciser"}</p>
          <h3 className="font-titre text-base font-semibold">
            <Link href={`/formation?${gestion ? "onglet=gestion&" : ""}formation=${c.id}`} className="hover:underline focus-visible:underline">
              {c.intitule}
            </Link>
          </h3>
        </div>
        {c.souhait && <Star size={18} aria-label="Dans mes souhaits" className="shrink-0 fill-current text-alerte" />}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {gestion && <BadgeStatutFormation s={c.statut} />}
        <IconeModalite m={c.modalite} />
        {c.moduleInterne ? <BadgeModuleInterne /> : <BadgeOrigine interne={c.origine === "INTERNE"} />}
        {c.certifiante && <BadgeCertifiante titre={c.certifIntitule} />}
      </div>
      {c.certifiante && c.certifIntitule && <p className="text-xs text-texte-2">Certification : {c.certifIntitule}</p>}
      <dl className="mt-auto grid grid-cols-2 gap-2 text-sm">
        <div className="flex items-center gap-1.5">
          <Clock size={16} aria-hidden="true" className="text-texte-2" />
          <dt className="sr-only">Durée</dt>
          <dd>{heures(c.dureeHeures)}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <CalendarDays size={16} aria-hidden="true" className="text-texte-2" />
          <dt className="sr-only">Prochaine session</dt>
          <dd>{c.prochaineSession ? date(c.prochaineSession) : c.modalite === "ELEARNING" ? "Accès libre" : "Pas de session"}</dd>
        </div>
      </dl>
      <p className="text-xs text-texte-2">{c.moduleInterne ? `Par ${c.auteur ?? "un expert Leonida"}` : (c.organisme ?? c.formateur ?? "")}</p>
    </article>
  );
}

function ListeFormations({ cartes }: { cartes: FormationCarte[] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-bord">
      <table className="w-full min-w-[640px] text-sm">
        <caption className="sr-only">Formations du catalogue</caption>
        <thead className="bg-surface-2 text-left">
          <tr>
            <th scope="col" className="p-3">Formation</th>
            <th scope="col" className="p-3">Modalité</th>
            <th scope="col" className="p-3">Durée</th>
            <th scope="col" className="p-3">Prochaine session</th>
            <th scope="col" className="p-3">Organisme ou auteur</th>
          </tr>
        </thead>
        <tbody>
          {cartes.map((c) => (
            <tr key={c.id} className="border-t border-bord">
              <td className="p-3">
                <Link href={`/formation?formation=${c.id}`} className="font-medium hover:underline">
                  {c.intitule}
                </Link>
                <span className="mt-1 flex flex-wrap gap-1">
                  {c.moduleInterne && <BadgeModuleInterne />}
                  {c.certifiante && <BadgeCertifiante titre={c.certifIntitule} />}
                </span>
              </td>
              <td className="p-3">
                <IconeModalite m={c.modalite} />
              </td>
              <td className="p-3">{heures(c.dureeHeures)}</td>
              <td className="p-3">{date(c.prochaineSession)}</td>
              <td className="p-3">{c.moduleInterne ? (c.auteur ?? "—") : (c.organisme ?? c.formateur ?? "—")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
