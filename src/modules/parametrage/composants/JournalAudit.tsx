import Form from "next/form";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { FILTRE_PROXY, LIBELLES_ACTIONS, LIBELLES_SEVERITES, type ActionSecurite, type FiltresJournal, type LigneJournal, type Severite } from "@/core/securite";
import { MOTIFS_EFFACEMENT, type MotifEffacement } from "@/core/securite/motifsEffacement";
import { dateParis, lirePageJournal, type Nommer } from "../donnees/journalSecurite";
import { CarteVerre } from "./CarteVerre";
import { ExportJournal } from "./ExportJournal";
import { Pagination } from "./Pagination";
import { BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CHAMP } from "./commun";

const SEVERITES: Record<Severite, string> = {
  info: "border-bord bg-surface-2",
  warning: "border-orange-400/60 bg-orange-400/15",
  critical: "border-erreur/60 bg-erreur/10",
};
const CHAMPS_REVELES: Record<string, string> = { numero_secu: "N° de sécurité sociale", iban: "IBAN" };
const MOTIFS: Record<string, string> = {
  quitter: "quittée par l'administrateur",
  changement_de_compte: "autre compte choisi",
  deconnexion: "déconnexion",
  inactivite: "inactivité",
  duree_maximale: "durée maximale atteinte",
  compte_inconnu: "compte inconnu",
  salarie_sorti: "salarié sorti",
  avant_embauche: "pas encore embauché",
  compte_bloque: "compte déjà bloqué",
  mot_de_passe_incorrect: "mot de passe incorrect",
  code_2fa_incorrect: "code de double authentification incorrect",
  changement_mot_de_passe: "mot de passe actuel incorrect lors d'un changement",
  effacement_rgpd: "confirmation refusée pour un effacement RGPD",
  gestion_2fa: "confirmation refusée pour la double authentification",
};

const REFUS_EFFACEMENT: Record<string, string> = {
  droits: "droits insuffisants ou mode proxy",
  identite: "mot de passe ou code incorrect",
  RGPD_INTROUVABLE: "aucun dossier trouvé",
  RGPD_RECRUTE: "personne recrutée",
  RGPD_PRESENT: "salarié présent",
  RGPD_CONSERVATION: "durée de conservation en cours",
};
const PERIMETRES: Record<string, string> = { cooptations: "cooptation(s) anonymisée(s)", candidatures: "candidature(s) anonymisée(s)", salaries: "dossier(s) salarié supprimé(s)" };
const numeros = (v: unknown) => (Array.isArray(v) && v.length ? v.map((n) => `n° ${n}`).join(", ") : "aucune");

/** Phrase lisible d'un événement ; les métadonnées non prévues sont affichées telles quelles. */
function decrire(l: LigneJournal, nommer: Nommer): string {
  const m = l.metadata;
  const motif = typeof m.motif === "string" ? (MOTIFS[m.motif] ?? m.motif) : "";
  const vise = nommer(l.idRessource, l.date);
  switch (l.action) {
    case "PROXY_START":
      return `Compte testé : ${vise}`;
    case "PROXY_STOP":
      return `Fin du test : ${vise}${motif ? ` (${motif})` : ""}`;
    case "PROXY_ACTION":
      return `Action envoyée depuis ${l.idRessource ?? "une page inconnue"}`;
    case "SENSITIVE_FIELD_REVEAL":
      return `${CHAMPS_REVELES[String(m.champ)] ?? String(m.champ)} : ${vise} (matricule ${l.idRessource})`;
    case "LOGIN_FAILED":
      return `${l.idRessource ? vise : "Aucun compte"}${motif ? ` : ${motif}` : ""}`;
    case "ACCOUNT_LOCKED":
      return `${vise} : compte bloqué ${m.minutes} minutes après ${m.echecs} échecs`;
    case "EXPORT_AUDIT_CSV":
      return `${m.lignes} événement(s) exporté(s)`;
    case "RGPD_EXPORT":
      if (l.typeRessource === "compte") return `Données du matricule ${l.idRessource}, ${m.demande === "personne_concernee" ? "à la demande de la personne" : "préparées par le service RH"}`;
      return l.typeRessource === "candidat" ? `Données d'un candidat : ${m.candidatures} candidature(s), ${m.cooptations} cooptation(s)` : `Liste des ${l.typeRessource} : ${m.lignes} ligne(s)`;
    case "RGPD_ERASURE": {
      const cible = l.typeRessource === "compte" ? `Matricule ${l.idRessource}` : "Candidat";
      if (m.resultat !== "efface") return `${cible} : refusé (${REFUS_EFFACEMENT[String(m.cause)] ?? m.cause})`;
      const detail = l.typeRessource === "compte" ? "" : ` ; candidatures : ${numeros(m.candidatures)} ; cooptations : ${numeros(m.cooptations)} ; ${m.fichiers} fichier(s)`;
      return `${cible} : effacé (${MOTIFS_EFFACEMENT[m.motif as MotifEffacement] ?? m.motif})${detail}`;
    }
    case "RGPD_PURGE":
      return `Fin de conservation : ${Object.entries(m).filter(([, n]) => n).map(([k, n]) => `${n} ${PERIMETRES[k] ?? k}`).join(", ")}`;
    case "LOGIN_SUCCESS":
      return m.demo ? "Connexion de démonstration" : m.double_auth ? "Avec double authentification" : "Mot de passe seul";
    default:
      return Object.entries(m).map(([k, v]) => `${k} : ${typeof v === "object" ? JSON.stringify(v) : v}`).join(", ") || "—";
  }
}

export async function JournalAudit({ filtres, page }: { filtres: FiltresJournal; page?: string }) {
  const d = await lirePageJournal(filtres, page);
  const actifs = Object.fromEntries(Object.entries(filtres).filter((e): e is [string, string] => Boolean(e[1])));
  const lien = (n: number) => `/parametrage?${new URLSearchParams({ onglet: "cybersecurite", sous: "journal", ...actifs, ...(n > 1 && { page: String(n) }) })}`;
  return (
    <div>
      {/* key : les champs reprennent les filtres de l'URL quand on les efface. */}
      <Form data-tour="param-cyber-journal-filtres" key={JSON.stringify(actifs)} action="/parametrage" scroll={false} className="scroll-mt-20 mb-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.4fr_1fr_1fr]">
        <input type="hidden" name="onglet" value="cybersecurite" />
        <input type="hidden" name="sous" value="journal" />
        <label className="block text-xs text-texte-2">
          Événement
          <select name="action" defaultValue={filtres.action ?? ""} className={`${CHAMP} mt-1`}>
            <option value="">Tous</option>
            <option value={FILTRE_PROXY}>Mode proxy (tous)</option>
            {/* Module Paie retiré : ses événements restent lisibles dans le journal, sans être proposés ici. */}
            {(Object.entries(LIBELLES_ACTIONS) as [ActionSecurite, string][]).filter(([cle]) => !cle.startsWith("PAYROLL_")).map(([cle, libelle]) => (
              <option key={cle} value={cle}>{libelle}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-texte-2">
          Utilisateur (auteur ou compte visé)
          <input name="utilisateur" type="search" maxLength={100} defaultValue={filtres.utilisateur ?? ""} placeholder="Nom ou matricule" className={`${CHAMP} mt-1`} />
        </label>
        <label className="block text-xs text-texte-2">
          Du
          <input name="du" type="date" defaultValue={filtres.du ?? ""} className={`${CHAMP} mt-1`} />
        </label>
        <label className="block text-xs text-texte-2">
          Au
          <input name="au" type="date" defaultValue={filtres.au ?? ""} className={`${CHAMP} mt-1`} />
        </label>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className={BOUTON_PRINCIPAL}>Filtrer</button>
          {Object.keys(actifs).length > 0 && (
            <Link href="/parametrage?onglet=cybersecurite&sous=journal" scroll={false} className={BOUTON_SECONDAIRE}>Effacer les filtres</Link>
          )}
          <ExportJournal filtres={actifs} vide={d.total === 0} />
        </div>
      </Form>
      <CarteVerre data-tour="param-cyber-journal" className="scroll-mt-20 tableau-fige">
        <table className="w-full min-w-[56rem] text-left text-sm">
          <caption className="sr-only">Journal d&apos;audit de sécurité, du plus récent au plus ancien</caption>
          <thead>
            <tr className="border-b border-bord text-xs text-texte-2">
              {["Date (Paris)", "Événement", "Utilisateur", "Détail", "Adresse IP"].map((t) => (
                <th key={t} scope="col" className="px-4 py-2.5 font-medium">{t}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-bord align-top">
            {d.lignes.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">{dateParis(l.date)}</td>
                <td className="px-4 py-2.5">
                  <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${SEVERITES[l.severite]}`} title={`Gravité : ${LIBELLES_SEVERITES[l.severite]}`}>
                    {LIBELLES_ACTIONS[l.action]}
                    <span className="sr-only"> ({LIBELLES_SEVERITES[l.severite]})</span>
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  {l.action === "RGPD_PURGE" ? "Automatique" : d.nommer(l.acteur, l.date)}
                  {l.effectif !== l.acteur && <span className="block text-xs text-texte-2">en tant que {d.nommer(l.effectif, l.date)}</span>}
                </td>
                <td className="max-w-sm px-4 py-2.5 break-words">{decrire(l, d.nommer)}</td>
                <td className="px-4 py-2.5 whitespace-nowrap text-texte-2 tabular-nums" title={l.agent ?? undefined}>{l.ip ?? "—"}</td>
              </tr>
            ))}
            {d.lignes.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-texte-2">Aucun événement ne correspond à ces filtres.</td>
              </tr>
            )}
          </tbody>
        </table>
      </CarteVerre>
      <Pagination page={d.page} pages={d.pages} total={d.total} unite={["événement", "événements"]} lien={lien} />
    </div>
  );
}
