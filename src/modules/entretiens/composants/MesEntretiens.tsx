import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ArrowRight, ClipboardList } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { lireAcces } from "../donnees/droits";
import { lireMesEntretiens } from "../donnees/lecture";
import { formaterDate, lienDossier, STATUTS_CAMPAGNE, TYPES_CAMPAGNE } from "../donnees/types";
import { BadgeStatut, BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CARTE, EtatVide } from "./commun";

/** « Mes entretiens » : dossiers du collaborateur connecté, campagnes ouvertes d'abord. */
export async function MesEntretiens() {
  const [dossiers, acces] = await Promise.all([lireMesEntretiens(), lireAcces()]);
  if (dossiers.length === 0)
    return (
      <EtatVide icone={<ClipboardList size={26} aria-hidden="true" />} titre="Aucun entretien">
        Vos entretiens s&apos;afficheront ici dès l&apos;ouverture d&apos;une campagne qui vous concerne.
        {acces.campagnes && (
          <>
            {" "}
            Cet onglet ne montre que les vôtres : aucune campagne ne vous compte dans sa population. Ceux de toute l&apos;entreprise se
            suivent dans{" "}
            <Link href="/entretiens?onglet=campagnes" className="text-accent underline underline-offset-2">
              Campagnes
            </Link>
            .
          </>
        )}
      </EtatVide>
    );
  return (
    <ul className="space-y-3">
      {dossiers.map((d, i) => (
        <li key={d.id} className={`${CARTE} flex flex-wrap items-center gap-x-4 gap-y-3 p-4`}>
          <div className="min-w-56 grow basis-0">
            <p className="font-titre text-base font-semibold break-words">{d.campagne}</p>
            <p className="text-xs text-texte-2">
              {TYPES_CAMPAGNE[d.type]} · {STATUTS_CAMPAGNE[d.statutCampagne]} · clôture le {formaterDate(d.cloture)}
            </p>
            <p className="mt-1 text-sm text-texte-2">
              {d.nomEvaluateur ? `Évaluateur : ${d.prenomEvaluateur} ${nomPropre(d.nomEvaluateur)}` : "Aucun évaluateur désigné"}
            </p>
          </div>
          {d.aValider && (
            <span className="rounded-full border border-alerte/50 px-2 py-0.5 text-xs font-medium text-alerte">À compléter et valider</span>
          )}
          <BadgeStatut statut={d.statut} />
          <Link data-tour={i === 0 ? "ouvrir-entretien" : undefined} href={lienDossier(d.id)} aria-label={`Ouvrir ${d.campagne}`} className={d.aValider ? BOUTON_PRINCIPAL : `${BOUTON_SECONDAIRE} border border-bord-champ`}>
            Ouvrir
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
