import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { aujourdhuiParis } from "@/core/outils";
import { lireEquipe } from "../donnees/lecture";
import { formaterDate, lienDossier, pluriel, STATUTS_CAMPAGNE, TYPES_CAMPAGNE, type DossierEquipe } from "../donnees/types";
import { BadgeRetard, BadgeStatut, CARTE, EtatVide } from "./commun";

/** « Mon équipe » : entretiens à évaluer et des subordonnés directs, une carte par campagne (campagnes ouvertes d'abord). */
export async function MonEquipe() {
  const dossiers = await lireEquipe();
  if (dossiers.length === 0)
    return (
      <EtatVide icone={<Users size={26} aria-hidden="true" />} titre="Aucun entretien dans votre équipe">
        Les entretiens de vos collaborateurs directs s&apos;afficheront ici dès l&apos;ouverture d&apos;une campagne.
      </EtatVide>
    );

  const aujourdhui = aujourdhuiParis();
  const premier = dossiers.find((d) => d.accessible);
  const campagnes = new Map<number, DossierEquipe[]>();
  for (const d of dossiers) campagnes.set(d.idCampagne, [...(campagnes.get(d.idCampagne) ?? []), d]);
  return (
    <div className="space-y-4">
      {[...campagnes].map(([id, liste]) => {
        const k = liste[0];
        const enRetard = k.statutCampagne === "OUVERTE" && k.cloture < aujourdhui;
        return (
          <section key={id} aria-labelledby={`campagne-${id}`} className={`${CARTE} overflow-hidden`}>
            <div className="border-b border-bord bg-surface-2/40 px-4 py-3">
              <h2 id={`campagne-${id}`} className="font-titre text-base font-semibold">{k.campagne}</h2>
              <p className="text-xs text-texte-2">
                {TYPES_CAMPAGNE[k.type]} · {STATUTS_CAMPAGNE[k.statutCampagne]} · clôture le {formaterDate(k.cloture)} ·{" "}
                {pluriel(liste.length, "entretien")}
              </p>
            </div>
            <ul className="divide-y divide-bord">
              {liste.map((d) => (
                <li key={d.id} data-tour={d === premier ? "equipe-dossier" : undefined}>
                  <Ligne dossier={d} enRetard={enRetard && d.statut !== "SIGNE"} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** Ligne cliquable vers le dossier ; simple texte si un autre évaluateur en est chargé (changement de manager). */
function Ligne({ dossier: d, enRetard }: { dossier: DossierEquipe; enRetard: boolean }) {
  const classe = "flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5";
  const contenu = (
    <>
      <span className="min-w-40 grow text-sm">
        {d.prenom} {nomPropre(d.nom)} <span className="text-xs text-texte-2">· {d.poste}</span>
        {!d.accessible && (
          <span className="block text-xs text-texte-2">
            {d.nomEvaluateur ? `Évalué par ${d.prenomEvaluateur} ${nomPropre(d.nomEvaluateur)}` : "Aucun évaluateur désigné"}
          </span>
        )}
      </span>
      {enRetard && <BadgeRetard />}
      <BadgeStatut statut={d.statut} />
    </>
  );
  if (!d.accessible) return <div className={classe}>{contenu}</div>;
  return (
    <Link href={lienDossier(d.id)} className={`${classe} hover:bg-surface-2/60`}>
      {contenu}
      <ChevronRight size={16} aria-hidden="true" className="text-texte-2" />
    </Link>
  );
}
