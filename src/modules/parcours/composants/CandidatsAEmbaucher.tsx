import { UserCheck } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import type { CandidatRetenu } from "@/workflows/embauche";
import { RattacherFiche } from "./RattacherFiche";
import { SECONDAIRE, dateFr } from "./styles";

/** Candidats « Recrutement finalisé » qui n'ont pas encore de fiche salarié. */
export function CandidatsAEmbaucher({ candidats }: { candidats: CandidatRetenu[] }) {
  return (
    <section aria-labelledby="titre-candidats" data-tour="parcours-candidats">
      <h3 id="titre-candidats" className="mb-2 text-sm font-medium">Candidats retenus à embaucher ({candidats.length})</h3>
      {candidats.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-6 text-center text-sm text-texte-2">
          Aucun recrutement finalisé en attente de fiche salarié.
        </p>
      ) : (
        <ul className="divide-y divide-bord rounded-2xl border border-bord bg-surface">
          {candidats.map((k) => {
            const nom = `${k.prenom} ${nomPropre(k.nom)}`;
            return (
              <li key={k.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="font-medium">
                    {nom} <span className="text-sm font-normal text-texte-2">· candidature n° {k.id}{k.cooptation && ", cooptation"}</span>
                  </p>
                  <p className="text-sm text-texte-2">
                    {k.offre ? [k.offre.intitule, k.offre.codeService, k.offre.typeContrat, k.offre.lieu].filter(Boolean).join(" · ") : "Candidature spontanée"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm">{k.datePrisePoste ? <>Prise de poste le <strong className="font-medium">{dateFr(k.datePrisePoste)}</strong></> : "Prise de poste à définir"}</p>
                  {k.offre?.typeContrat === "Freelance" ? (
                    <p className="text-sm text-texte-2">Freelance : pas de fiche salarié</p>
                  ) : (
                    <>
                      <LienSurvol href={`/parcours?vue=nouvelle&candidature=${k.id}`} aria-label={`Préparer l'embauche de ${nom}`} className={SECONDAIRE}>
                        <UserCheck size={16} aria-hidden="true" /> Préparer l&apos;embauche
                      </LienSurvol>
                      <RattacherFiche candidature={k.id} nom={nom} />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
