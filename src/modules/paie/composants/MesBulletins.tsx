import { BookOpenText, Download, FileText } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import type { Utilisateur } from "@/core/auth/session";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { idPositif } from "@/core/outils";
import { lireBulletins, lireChoixFiltres, MAX_BULLETINS } from "../donnees/bulletins";
import { paieMigree } from "../donnees/lecture";
import { cleMois, formaterEuros, libelleMois } from "../donnees/types";
import { AVenir } from "./AVenir";
import { BOUTON, CarteVerre, CHAMP } from "./commun";

const TOUS = "tous";

/** « Mes bulletins » : ses propres bulletins validés ; RH / Admin : filtre par salarié et par période (rôle revérifié à la lecture). */
export async function MesBulletins({ u, salarie, mois }: { u: Utilisateur; salarie?: string; mois?: string }) {
  if (!(await paieMigree())) return <p className="text-sm text-texte-2">Module Paie non initialisé.</p>;
  const rh = u.role === "RH_ADMIN";
  const choix = rh ? await lireChoixFiltres() : null;
  const periode = choix?.periodes.find((p) => cleMois(p) === mois) ?? null;
  const matricule = !rh ? u.id : salarie === TOUS ? null : (idPositif(salarie) ?? u.id);
  const { bulletins, tronque } = await lireBulletins({ matricule, periode });
  const lesMiens = matricule === u.id;

  return (
    <div className="space-y-5">
      {choix && (
        <CarteVerre tour="paie-bulletins-filtres" className="p-4">
          <form action="/paie" className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="onglet" value="bulletins" />
            <label className="text-xs font-medium text-texte-2">
              Salarié
              <select key={matricule ?? TOUS} name="salarie" defaultValue={lesMiens ? "" : (matricule ?? TOUS)} className={`${CHAMP} mt-1 block max-w-72`}>
                <option value="">Mes bulletins</option>
                <option value={TOUS}>Tous les salariés</option>
                {choix.salaries
                  .filter((s) => s.matricule !== u.id)
                  .map((s) => (
                    <option key={s.matricule} value={s.matricule}>
                      {nomPropre(s.nom)} {s.prenom} ({s.matricule})
                    </option>
                  ))}
              </select>
            </label>
            <label className="text-xs font-medium text-texte-2">
              Période validée
              <select key={periode ? cleMois(periode) : ""} name="mois" defaultValue={periode ? cleMois(periode) : ""} className={`${CHAMP} mt-1 block`}>
                <option value="">Toutes</option>
                {choix.periodes.map((p) => (
                  <option key={cleMois(p)} value={cleMois(p)}>
                    {libelleMois(p)}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={BOUTON}>Afficher</button>
          </form>
        </CarteVerre>
      )}

      {bulletins.length === 0 ? (
        <AVenir
          tour="paie-bulletins"
          icone={BookOpenText}
          titre="Aucun bulletin"
          texte={
            lesMiens && !periode
              ? "Vos bulletins de paie s'afficheront ici, mois par mois, une fois la paie validée par les ressources humaines."
              : "Aucun bulletin validé ne correspond à ce choix."
          }
        />
      ) : (
        <ul data-tour="paie-bulletins" className="grid gap-3 lg:grid-cols-2">
          {bulletins.map((b) => {
            const titre = libelleMois(b);
            const nom = `${b.prenom} ${nomPropre(b.nom)}`;
            return (
              <li key={b.id}>
                <CarteVerre className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <h2 className="font-titre text-base font-semibold first-letter:uppercase">{titre}</h2>
                    {!lesMiens && <p className="text-sm">{nom} <span className="text-texte-2 tabular-nums">({b.matricule})</span></p>}
                    <p className="text-sm text-texte-2 tabular-nums">
                      Net à payer <span className="font-semibold text-texte">{formaterEuros(b.netAPayer)}</span> · Brut {formaterEuros(b.brutTotal)}
                    </p>
                  </div>
                  <div data-tour="paie-bulletin-actions" className="flex gap-2">
                    <Link href={`/paie/bulletins/${b.id}`} aria-label={`Voir le bulletin de ${titre}, ${nom}`} className={BOUTON}>
                      <FileText size={16} aria-hidden="true" />
                      Voir
                    </Link>
                    <a href={`/api/paie/bulletins/${b.id}`} download aria-label={`Télécharger le PDF de ${titre}, ${nom}`} className={BOUTON}>
                      <Download size={16} aria-hidden="true" />
                      PDF
                    </a>
                  </div>
                </CarteVerre>
              </li>
            );
          })}
        </ul>
      )}
      {tronque && <p className="text-sm text-texte-2">Seuls les {MAX_BULLETINS} premiers bulletins sont affichés : choisissez un salarié ou une période.</p>}
    </div>
  );
}
