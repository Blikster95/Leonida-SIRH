"use client";

import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { ChevronUp, FileDown, KeyRound, LoaderCircle, Search, UserCog, UserRound, X } from "lucide-react";
import { changerMotDePasse, type EtatMotDePasse } from "@/core/auth/actions";
import { nomPropre, PROFILS, service } from "@/core/auth/identite";
import { RESUME_POLITIQUE } from "@/core/auth/politiqueMotDePasse";
import { chercherComptes, demarrerSimulation, type CompteSimulable } from "@/core/auth/simulation";
import { telechargerExportRgpd } from "@/core/securite/exportRgpd";
import { Avatar } from "./Avatar";
import { LienSurvol as Link } from "./LienSurvol";
import { MON_DOSSIER } from "./menu";
import { Pastille } from "./Pastille";

type Props = {
  prenom: string;
  nom: string;
  code: string;
  role: string;
  /** Le VRAI compte connecté est RH_ADMIN (le serveur le revérifie à chaque action). */
  proxyAutorise: boolean;
  simulation: boolean;
  /** Actions attendues dans « Mon dossier » (documents demandés ou refusés) : pastille orange. */
  aTraiter: number;
};

type Dialogue = "proxy" | "motDePasse" | "donnees";

const ENTREE = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2";

/** Profil connecté, en bas du menu latéral : au clic, « Mon dossier », mot de passe, données personnelles et mode proxy. */
export function MenuProfil({ prenom, nom, code, role, proxyAutorise, simulation, aTraiter }: Props) {
  const [ouvert, setOuvert] = useState(false);
  const [fenetre, setFenetre] = useState<Dialogue | null>(null);
  const bloc = useRef<HTMLDivElement>(null);
  const idMenu = useId();

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: PointerEvent) => !bloc.current?.contains(e.target as Node) && setOuvert(false);
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOuvert(false);
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("pointerdown", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [ouvert]);

  const ouvrir = (f: Dialogue) => {
    setOuvert(false);
    setFenetre(f);
  };

  return (
    <div ref={bloc} className="relative min-w-0 flex-1 lg:basis-full">
      {ouvert && (
        <div id={idMenu} className="absolute bottom-full left-0 z-20 mb-2 w-64 max-w-full rounded-xl border border-bord bg-surface p-1 shadow-lg">
          <Link href={MON_DOSSIER} className={ENTREE} onClick={() => setOuvert(false)}>
            <UserRound size={16} aria-hidden="true" className="shrink-0" /> <span className="flex-1">Mon dossier</span>
            <Pastille nombre={aTraiter} />
          </Link>
          {proxyAutorise && (
            <button type="button" className={ENTREE} onClick={() => ouvrir("proxy")}>
              <UserCog size={16} aria-hidden="true" className="shrink-0" /> Mode Proxy (Tester un compte)
            </button>
          )}
          {!simulation && (
            <button type="button" className={ENTREE} onClick={() => ouvrir("motDePasse")}>
              <KeyRound size={16} aria-hidden="true" className="shrink-0" /> Changer mon mot de passe
            </button>
          )}
          {!simulation && (
            <button type="button" className={ENTREE} onClick={() => ouvrir("donnees")}>
              <FileDown size={16} aria-hidden="true" className="shrink-0" /> Mes données personnelles
            </button>
          )}
        </div>
      )}
      <button
        type="button"
        aria-expanded={ouvert}
        aria-controls={idMenu}
        onClick={() => setOuvert((o) => !o)}
        className="flex w-full items-center gap-3 rounded-xl p-1 text-left hover:bg-surface-2"
      >
        <Avatar prenom={prenom} nom={nom} code={code} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {prenom} {nomPropre(nom)}
          </span>
          <span className="block truncate text-xs text-texte-2">{PROFILS[role]}</span>
        </span>
        <Pastille nombre={aTraiter} />
        <ChevronUp size={16} aria-hidden="true" className={`shrink-0 text-texte-2 transition-transform ${ouvert ? "rotate-180" : ""}`} />
      </button>
      {fenetre === "proxy" && (
        <Fenetre titre="Mode Proxy (Tester un compte)" fermer={() => setFenetre(null)}>
          <ChoixCompte />
        </Fenetre>
      )}
      {fenetre === "motDePasse" && (
        <Fenetre titre="Changer mon mot de passe" fermer={() => setFenetre(null)}>
          <FormulaireMotDePasse />
        </Fenetre>
      )}
      {fenetre === "donnees" && (
        <Fenetre titre="Mes données personnelles" fermer={() => setFenetre(null)}>
          <MesDonnees />
        </Fenetre>
      )}
    </div>
  );
}

function Fenetre({ titre, fermer, children }: { titre: string; fermer: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitre = useId();
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitre}
      onCancel={fermer}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl border border-bord bg-surface p-5 text-texte backdrop:bg-black/60"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2 id={idTitre} className="font-titre text-base font-medium">
          {titre}
        </h2>
        <button type="button" onClick={fermer} aria-label="Fermer" className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-surface-2">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

/** Droit d'accès et à la portabilité (RGPD, art. 15 et 20) : chacun n'exporte que ses propres données. */
function MesDonnees() {
  const [message, setMessage] = useState<{ erreur: boolean; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();
  const exporter = (format: "json" | "pdf") =>
    demarrer(async () => {
      const erreur = await telechargerExportRgpd({ type: "MOI" }, format);
      setMessage(erreur ? { erreur: true, texte: erreur } : { erreur: false, texte: "Fichier téléchargé. Gardez-le en lieu sûr : il contient vos données personnelles." });
    });
  return (
    <div className="space-y-3 text-sm">
      <p>Téléchargez une copie des données que l&apos;application conserve sur vous : dossier, contrats, absences, entretiens, tickets et messages.</p>
      <p className="text-xs text-texte-2">
        Le numéro de sécurité sociale et l&apos;IBAN y sont masqués : demandez-les au service RH. Pour rectifier ou effacer une donnée, ouvrez un
        ticket RH. Chaque export est inscrit au journal d&apos;audit.
      </p>
      <div className="flex flex-wrap gap-2">
        {(["pdf", "json"] as const).map((f) => (
          <button key={f} type="button" disabled={enCours} onClick={() => exporter(f)} className="inline-flex h-10 items-center gap-2 rounded-xl border border-bord px-4 hover:bg-surface-2 disabled:opacity-60">
            {f === "pdf" ? "PDF (à lire)" : "JSON (à réutiliser)"}
          </button>
        ))}
        {enCours && <LoaderCircle size={16} aria-label="Préparation" className="animate-spin self-center text-accent" />}
      </div>
      {message && (
        <p role={message.erreur ? "alert" : "status"} className={message.erreur ? "text-erreur" : ""}>
          {message.texte}
        </p>
      )}
    </div>
  );
}

function ChoixCompte() {
  const [saisie, setSaisie] = useState("");
  const [comptes, setComptes] = useState<CompteSimulable[] | null>(null);
  const [erreur, setErreur] = useState("");
  const [enCours, demarrer] = useTransition();
  const idSaisie = useId();

  useEffect(() => {
    let annule = false;
    const minuterie = setTimeout(async () => {
      const r = await chercherComptes(saisie);
      if (!annule) setComptes(r);
    }, 200);
    return () => {
      annule = true;
      clearTimeout(minuterie);
    };
  }, [saisie]);

  const simuler = (id: number) =>
    demarrer(async () => {
      const r = await demarrerSimulation(id);
      if (r?.erreur) setErreur(r.erreur);
    });

  return (
    <>
      <p className="text-xs text-texte-2">
        Vous utiliserez l&apos;application avec les droits du compte choisi. Vos actions seront réelles, faites à son nom, et tracées au vôtre
        dans le journal d&apos;audit.
      </p>
      <label htmlFor={idSaisie} className="mt-3 block text-sm">
        Nom, e-mail, matricule, service ou rôle
      </label>
      <div className="mt-1 flex h-10 items-center gap-2 rounded-xl border border-bord-champ bg-fond px-3">
        <Search size={16} aria-hidden="true" className="text-texte-2" />
        <input
          id={idSaisie}
          type="search"
          autoComplete="off"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          placeholder="Ex. Blanc, 1044, MANAGER…"
          className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-texte-2"
        />
        {enCours && <LoaderCircle size={16} aria-label="Chargement" className="animate-spin text-accent" />}
      </div>
      {erreur && (
        <p role="alert" className="mt-2 text-sm text-erreur">
          {erreur}
        </p>
      )}
      {comptes?.length === 0 && <p className="mt-3 text-sm text-texte-2">Aucun compte trouvé.</p>}
      {!!comptes?.length && (
        <ul aria-label="Comptes" className="mt-3 max-h-80 divide-y divide-bord overflow-y-auto rounded-xl border border-bord">
          {comptes.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                disabled={enCours}
                onClick={() => simuler(c.id)}
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-surface-2 disabled:opacity-60"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm">
                    {c.prenom} {nomPropre(c.nom)}
                  </span>
                  <span className="block truncate text-xs text-texte-2">
                    {service(c.service).libelle} · matricule {c.id}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-texte-2">{PROFILS[c.role]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const CHAMPS = [
  ["actuel", "Mot de passe actuel", "current-password"],
  ["nouveau", "Nouveau mot de passe", "new-password"],
  ["confirmation", "Confirmer le nouveau mot de passe", "new-password"],
];

function FormulaireMotDePasse() {
  const [etat, action, enCours] = useActionState<EtatMotDePasse, FormData>(changerMotDePasse, {});
  if (etat.ok) {
    return (
      <p role="status" className="text-sm">
        Mot de passe modifié. Vos autres sessions ont été fermées.
      </p>
    );
  }
  return (
    <form action={action} className="space-y-3">
      <p className="text-xs text-texte-2">{RESUME_POLITIQUE}</p>
      {CHAMPS.map(([nom, libelle, auto]) => (
        <label key={nom} className="block text-sm">
          {libelle}
          <input name={nom} type="password" required autoComplete={auto} className="mt-1 h-10 w-full rounded-xl border border-bord-champ bg-fond px-3 text-sm" />
        </label>
      ))}
      {etat.erreur && (
        <p role="alert" className="text-sm text-erreur">
          {etat.erreur}
        </p>
      )}
      <button
        type="submit"
        disabled={enCours}
        className="h-10 w-full rounded-xl text-sm font-medium text-white disabled:opacity-60"
        style={{ background: "linear-gradient(90deg, #3b5ccd, #6647c1)" }}
      >
        {enCours ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}
