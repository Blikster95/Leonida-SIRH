"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertTriangle, ChevronRight, LoaderCircle, Search } from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { chercherPeriodes, type PeriodeChoix } from "../donnees/actionsRecherche";
import { formaterDateCourte, normaliser } from "../donnees/formats";
import { aujourdhuiParis } from "@/core/outils";

export type SalarieRecherche = {
  id_collaborateur: number;
  nom: string;
  prenom: string;
  code_service: string;
  /** Date de sortie si le salarié est sorti (badge « Sorti le … »), sinon null. */
  date_sortie: string | null;
};

const champ = "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte";
const ligne = "cursor-pointer border-b border-bord last:border-b-0 hover:bg-blue-600/15 focus-visible:bg-blue-600/25 focus-visible:outline-none";

/**
 * Ouvre une adresse comme un clic sur un lien : la garde de sortie d'un formulaire non enregistré (Contrat, Dossier personnel,
 * Protection sociale) l'intercepte donc comme n'importe quel lien.
 */
function suivreLien(href: string, naviguer: (href: string) => void) {
  const a = document.createElement("a");
  a.href = href;
  a.addEventListener("click", (e) => {
    e.preventDefault();
    naviguer(href);
  });
  document.body.append(a);
  a.click();
  a.remove();
}

/**
 * Recherche commune aux 4 onglets de l'ADP, en haut du module : N° période, Matricule, Nom, Prénom.
 * Plusieurs salariés trouvés → liste à choisir ; sans N° période → liste des périodes du salarié. Le choix ouvre
 * `{base}/{matricule}?periode={n | toutes}`, sélection que tous les onglets reprennent.
 * - Salarié sorti, sans N° période demandé : sa dernière période est sélectionnée d'office.
 * - `sansPeriode` (Dossier personnel, non lié à une période) : le dossier s'ouvre toujours, sans choix de période.
 */
export function RechercheSalarie({
  salaries,
  base,
  sansPeriode = false,
  selection = false,
}: {
  salaries: SalarieRecherche[];
  base: string;
  sansPeriode?: boolean;
  /** Un salarié est déjà affiché : le champ ne prend pas le focus. */
  selection?: boolean;
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [saisie, setSaisie] = useState({ periode: "", matricule: "", nom: "", prenom: "" });
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultats, setResultats] = useState<SalarieRecherche[] | null>(null);
  const [choisi, setChoisi] = useState<{ salarie: SalarieRecherche; periodes: PeriodeChoix[] } | null>(null);

  const ouvrir = (id: number, periode: number | "toutes") => {
    setResultats(null);
    setChoisi(null);
    suivreLien(`${base}/${id}?periode=${periode}`, (href) => router.push(href));
  };

  const choisirSalarie = (s: SalarieRecherche) => {
    setErreur(null);
    demarrer(async () => {
      const periodes = await chercherPeriodes(s.id_collaborateur);
      const numero = Number(saisie.periode);
      const demandee = saisie.periode.trim() !== "";
      if (demandee && periodes.some((p) => p.numero === numero)) return ouvrir(s.id_collaborateur, numero);
      if (s.date_sortie && (!demandee || sansPeriode)) {
        const jour = aujourdhuiParis();
        const derniere = periodes.findLast((p) => p.date_debut <= jour) ?? periodes.at(-1);
        return ouvrir(s.id_collaborateur, derniere?.numero ?? "toutes");
      }
      if (sansPeriode) return ouvrir(s.id_collaborateur, periodes.length === 1 ? 1 : "toutes");
      if (demandee) {
        setErreur(`${s.prenom} ${nomPropre(s.nom)} n'a pas de période n° ${saisie.periode.trim()} : choisissez une période ci-dessous.`);
      } else if (periodes.length === 1) {
        // Une seule période : pas d'écran intermédiaire, la fiche s'ouvre directement sur elle.
        return ouvrir(s.id_collaborateur, periodes[0].numero);
      }
      setChoisi({ salarie: s, periodes });
    });
  };

  // Repère de la visite guidée : une recherche commencée serait perdue en changeant d'onglet.
  const commencee = resultats !== null || choisi !== null || Object.values(saisie).some((v) => v.trim() !== "");

  const rechercher = (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setChoisi(null);
    const matricule = saisie.matricule.trim();
    const nom = normaliser(saisie.nom.trim());
    const prenom = normaliser(saisie.prenom.trim());
    if (!matricule && !nom && !prenom) {
      setResultats(null);
      return setErreur("Renseignez au moins le matricule, le nom ou le prénom.");
    }
    if (saisie.periode.trim() && !/^[1-9]\d{0,2}$/.test(saisie.periode.trim())) {
      return setErreur("Le N° période doit être un nombre entier (1, 2, 3…).");
    }
    const trouves = salaries.filter(
      (s) =>
        (!matricule || String(s.id_collaborateur) === matricule) &&
        (!nom || normaliser(s.nom).startsWith(nom)) &&
        (!prenom || normaliser(s.prenom).startsWith(prenom)),
    );
    setResultats(trouves);
    if (trouves.length === 0) setErreur("Aucun salarié ne correspond à cette recherche.");
    else if (trouves.length === 1) choisirSalarie(trouves[0]);
  };

  const changer = (cle: keyof typeof saisie) => (e: React.ChangeEvent<HTMLInputElement>) => setSaisie({ ...saisie, [cle]: e.target.value });

  return (
    <section data-recherche-adp data-tour="adp-recherche" data-saisie-en-cours={commencee || undefined} aria-label="Rechercher un salarié" className="mt-4 rounded-2xl border border-bord bg-surface p-4 text-sm leading-6">
      <form onSubmit={rechercher} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[7rem_8rem_1fr_1fr_auto]">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-texte-2">N° période</span>
          <input className={champ} inputMode="numeric" value={saisie.periode} onChange={changer("periode")} placeholder="Toutes" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-texte-2">Matricule</span>
          <input className={champ} inputMode="numeric" value={saisie.matricule} onChange={changer("matricule")} autoFocus={!selection} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-texte-2">Nom</span>
          <input className={champ} value={saisie.nom} onChange={changer("nom")} autoComplete="off" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-texte-2">Prénom</span>
          <input className={champ} value={saisie.prenom} onChange={changer("prenom")} autoComplete="off" />
        </label>
        <button
          type="submit"
          disabled={enCours}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-medium text-slate-900 shadow hover:bg-slate-100 disabled:opacity-50 sm:col-span-2 lg:col-span-1"
        >
          {enCours ? <LoaderCircle size={16} aria-hidden="true" className="animate-spin" /> : <Search size={16} aria-hidden="true" />} Rechercher
        </button>
      </form>

        {erreur && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3">
            <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur}
          </p>
        )}

        {resultats && resultats.length > 1 && !choisi && (
          <Liste titre={`${resultats.length} salariés correspondent : cliquez sur la ligne souhaitée.`} colonnes={["Matricule", "Nom", "Prénom", "Service"]}>
            {resultats.map((s) => (
              <Ligne key={s.id_collaborateur} onChoisir={() => choisirSalarie(s)}>
                <td className="px-4 py-2 tabular-nums">{s.id_collaborateur}</td>
                <td className="px-3 py-2">{nomPropre(s.nom)}</td>
                <td className="px-3 py-2">
                  {s.prenom}
                  {s.date_sortie && <BadgeSorti date={s.date_sortie} />}
                </td>
                <td className="px-3 py-2">{service(s.code_service).libelle}</td>
              </Ligne>
            ))}
          </Liste>
        )}

        {choisi && (
          <Liste
            titre={`Périodes contractuelles de ${choisi.salarie.prenom} ${nomPropre(choisi.salarie.nom)} (matricule ${choisi.salarie.id_collaborateur}) :`}
            colonnes={["N° période", "Contrat", "Date de début", "Date de fin"]}
          >
            {choisi.periodes.map((p) => (
              <Ligne key={p.numero} onChoisir={() => ouvrir(choisi.salarie.id_collaborateur, p.numero)}>
                <td className="px-4 py-2 font-medium tabular-nums">{p.numero}</td>
                <td className="px-3 py-2">{p.type_contrat}</td>
                <td className="px-3 py-2 tabular-nums">{formaterDateCourte(p.date_debut)}</td>
                <td className="px-3 py-2 tabular-nums">{p.date_fin ? formaterDateCourte(p.date_fin) : "—"}</td>
              </Ligne>
            ))}
            <Ligne onChoisir={() => ouvrir(choisi.salarie.id_collaborateur, "toutes")}>
              <td colSpan={4} className="px-4 py-2 font-medium text-accent">
                {choisi.periodes.length ? "Toutes les périodes" : "Aucune période contractuelle : afficher tous ses événements"}
                <ChevronRight size={14} aria-hidden="true" className="ml-1 inline" />
              </td>
            </Ligne>
          </Liste>
        )}
    </section>
  );
}

function Liste({ titre, colonnes, children }: { titre: string; colonnes: string[]; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <p className="mb-2 font-medium">{titre}</p>
      <div className="max-h-72 overflow-y-auto rounded-xl border border-bord">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-surface">
            <tr className="border-b border-bord text-left text-xs text-texte-2">
              {colonnes.map((c, i) => (
                <th key={c} scope="col" className={`${i === 0 ? "px-4" : "px-3"} py-2 font-medium`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </section>
  );
}

function Ligne({ onChoisir, children }: { onChoisir: () => void; children: React.ReactNode }) {
  return (
    <tr
      tabIndex={0}
      className={ligne}
      onClick={onChoisir}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onChoisir())}
    >
      {children}
    </tr>
  );
}

/** Badge des salariés sortis (dossier conservé 3 ans après la sortie). */
function BadgeSorti({ date }: { date: string }) {
  return (
    <span className="ml-2 inline-block rounded-full border border-amber-500/50 bg-amber-500/15 px-2 py-px text-[11px] font-medium whitespace-nowrap text-amber-500">
      Sorti le {formaterDateCourte(date)}
    </span>
  );
}
