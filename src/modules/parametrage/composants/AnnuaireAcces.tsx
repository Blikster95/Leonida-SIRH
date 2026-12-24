import Form from "next/form";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { KeyRound, ScrollText } from "lucide-react";
import { lireAnnuaireAcces } from "../donnees/acces";
import { ECARTS, ETATS_COMPTE, LIBELLES_ROLE, type EtatCompte, type FiltresAcces } from "../donnees/typesAcces";
import { CarteVerre } from "./CarteVerre";
import { Pagination } from "./Pagination";
import { TesterCompte } from "./TesterCompte";
import { BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CHAMP, TitreBloc } from "./commun";

const HEURE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", timeStyle: "short" });
const BADGE = "inline-block rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap";
const COULEURS: Record<EtatCompte, string> = {
  ACTIF: "border-[#2ee6a6]/50 bg-[#2ee6a6]/10",
  BLOQUE: "border-erreur/60 bg-erreur/10",
  SANS_COMPTE: "border-orange-400/60 bg-orange-400/15",
  SORTI: "border-bord bg-surface-2 text-texte-2",
};
/** Événements du compte (auteur ou visé) dans le journal d'audit : le matricule est un filtre exact. */
const lienJournal = (id: number) => `/parametrage?${new URLSearchParams({ onglet: "cybersecurite", sous: "journal", utilisateur: String(id) })}`;

function Liste({ nom, libelle, valeur, tous, choix }: { nom: string; libelle: string; valeur?: string; tous: string; choix: [string, string][] }) {
  return (
    <label className="block text-xs text-texte-2">
      {libelle}
      <select name={nom} defaultValue={choix.some(([cle]) => cle === valeur) ? valeur : ""} className={`${CHAMP} mt-1`}>
        <option value="">{tous}</option>
        {choix.map(([cle, texte]) => (
          <option key={cle} value={cle}>{texte}</option>
        ))}
      </select>
    </label>
  );
}

/** Onglet « Annuaire des accès » (`?onglet=acces`), en lecture seule : qui a accès au SIRH, avec quel rôle et dans quel état. */
export async function AnnuaireAcces({ filtres, page }: { filtres: FiltresAcces; page?: string }) {
  const d = await lireAnnuaireAcces(filtres, page);
  const actifs = Object.fromEntries(Object.entries(filtres).filter((e): e is [string, string] => Boolean(e[1])));
  const lien = (n: number) => `/parametrage?${new URLSearchParams({ onglet: "acces", ...actifs, ...(n > 1 && { page: String(n) }) })}`;
  return (
    <section aria-labelledby="titre-acces">
      <TitreBloc
        id="titre-acces"
        icone={<KeyRound size={20} aria-hidden="true" />}
        titre="Annuaire des accès"
        sousTitre="Rôle et état du compte de chaque salarié. « Tester » ouvre l'application avec les droits du compte : vos actions seront réelles, faites à son nom, et tracées au vôtre."
      />
      {/* key : les champs reprennent les filtres de l'URL quand on les efface. */}
      <Form data-tour="param-acces-filtres" key={JSON.stringify(actifs)} action="/parametrage" scroll={false} className="mb-4 grid scroll-mt-20 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <input type="hidden" name="onglet" value="acces" />
        <label className="block text-xs text-texte-2">
          Salarié
          <input name="q" type="search" maxLength={100} defaultValue={filtres.q ?? ""} placeholder="Nom, e-mail ou matricule" className={`${CHAMP} mt-1`} />
        </label>
        <Liste nom="role" libelle="Rôle" valeur={filtres.role} tous="Tous" choix={Object.entries(LIBELLES_ROLE)} />
        <Liste nom="service" libelle="Service" valeur={filtres.service} tous="Tous" choix={d.services.map((s) => [s.code, s.libelle])} />
        <Liste nom="etat" libelle="État du compte" valeur={filtres.etat} tous="Tous" choix={Object.entries(ETATS_COMPTE)} />
        <Liste nom="double_auth" libelle="Double authentification" valeur={filtres.double_auth} tous="Toutes" choix={[["oui", "Active"], ["non", "Inactive"]]} />
        <Liste nom="ecart" libelle="Écart de rôle" valeur={filtres.ecart} tous="Avec ou sans écart" choix={[["TOUS", "Tous les écarts"], ...Object.entries(ECARTS)]} />
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-3">
          <button type="submit" className={BOUTON_PRINCIPAL}>Filtrer</button>
          {Object.keys(actifs).length > 0 && (
            <Link href="/parametrage?onglet=acces" scroll={false} className={BOUTON_SECONDAIRE}>Effacer les filtres</Link>
          )}
        </div>
      </Form>
      <CarteVerre data-tour="param-acces-liste" className="scroll-mt-20 overflow-x-auto">
        <table className="w-full min-w-[60rem] text-left text-sm">
          <caption className="sr-only">Comptes des salariés, par ordre alphabétique</caption>
          <thead>
            <tr className="border-b border-bord text-xs text-texte-2">
              {["Salarié", "Service", "Manager", "Rôle", "Compte", "Double auth.", "Actions"].map((t) => (
                <th key={t} scope="col" className="px-4 py-2.5 font-medium">{t}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-bord align-top">
            {d.comptes.map((c) => {
              const nom = `${c.prenom} ${c.nom}`;
              return (
                <tr key={c.id}>
                  <th scope="row" className="px-4 py-2.5 font-normal">
                    <span className="font-medium">{nom}</span>
                    <span className="block text-xs text-texte-2">{c.email} · {c.id}</span>
                  </th>
                  <td className="px-4 py-2.5">{c.service}</td>
                  <td className="px-4 py-2.5">{c.manager ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    {LIBELLES_ROLE[c.role]}
                    {c.ecart && (
                      <div className="mt-1">
                        <span className={`${BADGE} border-orange-400/60 bg-orange-400/15`}>
                          {ECARTS[c.ecart]}
                          {c.equipe > 0 && ` (${c.equipe} salarié${c.equipe > 1 ? "s" : ""})`}
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`${BADGE} ${COULEURS[c.etat]}`}>{ETATS_COMPTE[c.etat]}</span>
                    {c.bloqueJusqua && <span className="mt-1 block text-xs text-texte-2">jusqu&apos;à {HEURE.format(c.bloqueJusqua)}</span>}
                  </td>
                  <td className="px-4 py-2.5">{c.doubleAuth ? "Active" : c.role === "RH_ADMIN" ? "Inactive" : "—"}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={lienJournal(c.id)}
                        aria-label={`Voir les événements de ${nom} dans le journal d'audit`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-bord px-2.5 text-xs text-texte-2 hover:border-bord-champ hover:text-texte"
                      >
                        <ScrollText size={14} aria-hidden="true" />
                        Journal
                      </Link>
                      {!d.simulation && c.id !== d.moi && (c.etat === "ACTIF" || c.etat === "BLOQUE") && <TesterCompte id={c.id} nom={nom} />}
                    </div>
                  </td>
                </tr>
              );
            })}
            {d.comptes.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-texte-2">Aucun compte ne correspond à ces filtres.</td>
              </tr>
            )}
          </tbody>
        </table>
      </CarteVerre>
      <Pagination page={d.page} pages={d.pages} total={d.total} unite={["salarié", "salariés"]} lien={lien} />
    </section>
  );
}
