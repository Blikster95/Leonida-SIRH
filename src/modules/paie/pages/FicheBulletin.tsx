import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { exigerUtilisateur } from "@/core/auth/session";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { idPositif } from "@/core/outils";
import { BOUTON_PRINCIPAL, CarteVerre, MentionPedagogique } from "../composants/commun";
import { lireBulletin } from "../donnees/bulletins";
import { ongletsPour } from "../donnees/droits";
import { lireEntreprise } from "../donnees/lecture";
import { formaterDate, resumeContrat, sectionsBulletin } from "../donnees/presentation";
import { bornesMois, formaterEuros, libelleMois } from "../donnees/types";

export const metadata: Metadata = { title: "Bulletin de paie" };

/** Bulletin détaillé (`/paie/bulletins/<id>`) : le sien, ou n'importe lequel pour les RH / Admin ; sinon 404. */
export default async function FicheBulletin({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigerUtilisateur();
  const id = idPositif((await params).id);
  const b = id && id <= 2_147_483_647 ? await lireBulletin(u, id) : null;
  if (!b) notFound();
  const entreprise = await lireEntreprise();
  const { debut, fin } = bornesMois(b);

  return (
    <div className="max-w-7xl min-w-0">
      <h1 className="mb-4 font-titre text-2xl font-semibold">Paie</h1>
      <OngletsHorizontaux onglets={ongletsPour(u)} actif="bulletins" libelle="Rubriques du module Paie" />
      <div className="max-w-4xl space-y-5 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={u.role === "RH_ADMIN" ? "/paie?onglet=bulletins" : "/paie"} className="inline-flex items-center gap-1.5 text-sm text-texte-2 hover:text-texte">
            <ArrowLeft size={16} aria-hidden="true" />
            Mes bulletins
          </Link>
          <a href={`/api/paie/bulletins/${b.id}`} download className={BOUTON_PRINCIPAL}>
            <Download size={16} aria-hidden="true" />
            Télécharger le PDF
          </a>
        </div>
        <MentionPedagogique />

        <CarteVerre className="overflow-hidden">
          <div aria-hidden="true" className="h-1 bg-(image:--degrade)" />
          <div className="space-y-6 p-4 sm:p-6">
            <header className="grid gap-6 sm:grid-cols-2">
              <div className="text-sm text-texte-2">
                <p className="font-titre text-xl font-semibold text-texte">{entreprise?.raisonSociale ?? "Leonida"}</p>
                {entreprise && (
                  <>
                    <p>{entreprise.adresse}</p>
                    <p>{entreprise.codePostal} {entreprise.ville}</p>
                    <p className="mt-2 tabular-nums">SIRET {entreprise.siret} · NAF {entreprise.codeNaf.split(" ")[0]}</p>
                  </>
                )}
                <p>{b.detail.parametres.libelle_idcc}</p>
              </div>
              <div className="text-sm text-texte-2 sm:text-right">
                <h2 className="font-titre text-xl font-semibold text-texte">Bulletin de {libelleMois(b)}</h2>
                <p>Du {formaterDate(debut)} au {formaterDate(fin)}</p>
                <p className="mt-2 font-medium text-texte">{b.prenom} {nomPropre(b.nom)}</p>
                <p>Matricule {b.matricule}</p>
                <p>{b.poste}, {service(b.codeService).libelle}</p>
                <p>{resumeContrat(b.detail)}</p>
                <p>Ancienneté depuis le {formaterDate(b.detail.contrat.ancienneteDepuis)}</p>
              </div>
            </header>

            {sectionsBulletin(b).map((s) => {
              const net = s.total.libelle === "Net à payer";
              return (
                <section key={s.titre} className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <caption className="pb-2 text-left font-titre text-base font-semibold">{s.titre}</caption>
                    <thead className="sr-only">
                      <tr>
                        <th scope="col">Ligne</th>
                        <th scope="col">Calcul</th>
                        <th scope="col">Montant</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.lignes.map((l) => (
                        <tr key={l.libelle} className="border-t border-bord">
                          <th scope="row" className="py-2 pr-3 text-left font-normal">{l.libelle}</th>
                          <td className="py-2 pr-3 text-texte-2">{l.calcul}</td>
                          <td className="py-2 text-right whitespace-nowrap tabular-nums">{formaterEuros(l.montant)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className={net ? "degrade-action text-base text-white" : "bg-surface-2"}>
                        <th scope="row" colSpan={2} className="rounded-l-lg px-3 py-2.5 text-left font-semibold">{s.total.libelle}</th>
                        <td className="rounded-r-lg px-3 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums">{formaterEuros(s.total.montant)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </section>
              );
            })}
            <p className="text-xs text-texte-2">Document sans valeur légale{b.valideeLe && `, paie validée le ${b.valideeLe}`}.</p>
          </div>
        </CarteVerre>
      </div>
    </div>
  );
}
