"use client";

import { useActionState, useEffect, useState } from "react";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import { activerCompte, verifierLien, type EtatActivation } from "@/core/auth/actions";
import type { EtatLien } from "@/core/auth/activation";
import { LONGUEUR_MAX, LONGUEUR_MIN, RESUME_POLITIQUE } from "@/core/auth/politiqueMotDePasse";
import { LienSurvol } from "@/core/navigation/LienSurvol";

const champ = "mt-1 h-11 w-full rounded-xl border border-bord-champ bg-fond px-3 text-sm text-texte";
const bouton = "flex h-11 w-full items-center justify-center rounded-xl text-sm font-medium text-white disabled:opacity-60";
const fond = { background: "linear-gradient(90deg, #3b5ccd, #6647c1)" };

const REFUS: Record<"INVALIDE" | "UTILISE" | "REMPLACE" | "EXPIRE" | "PANNE", string> = {
  INVALIDE: "Ce lien n'est pas valide. Vérifiez qu'il a été copié en entier, ou demandez-en un nouveau au service RH.",
  UTILISE: "Ce lien a déjà servi : votre compte est activé. Connectez-vous avec le mot de passe que vous avez choisi.",
  REMPLACE: "Ce lien a été remplacé ou annulé. Utilisez le dernier lien reçu, ou demandez-en un nouveau au service RH.",
  EXPIRE: "Ce lien a expiré. Demandez-en un nouveau au service RH.",
  PANNE: "Le lien n'a pas pu être vérifié. Rechargez la page.",
};

type Etat = EtatLien | { etat: "PANNE" };

/** Le jeton est lu après le « # » de l'adresse : il n'apparaît dans aucun journal de serveur. */
export function FormulaireActivation() {
  const [jeton, setJeton] = useState("");
  const [lien, setLien] = useState<Etat | null>(null);
  const [etat, action, enCours] = useActionState<EtatActivation, FormData>(activerCompte, {});

  useEffect(() => {
    let demande = 0;
    const verifier = () => {
      const n = ++demande;
      const lu = window.location.hash.slice(1);
      setLien(null);
      setJeton(lu);
      verifierLien(lu)
        .catch(() => ({ etat: "PANNE" as const }))
        .then((r) => {
          if (n === demande) setLien(r);
        });
    };
    verifier();
    // Second lien collé dans le même onglet : la page n'est pas rechargée.
    window.addEventListener("hashchange", verifier);
    return () => {
      demande = -1;
      window.removeEventListener("hashchange", verifier);
    };
  }, []);

  if (etat.ok) {
    return (
      <div className="mt-4 space-y-5 text-sm">
        <p role="status" className="flex items-start gap-2">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <span>
            Votre compte est activé. Votre identifiant : <strong className="break-all font-medium">{etat.ok.identifiant}</strong>.
          </span>
        </p>
        <LienSurvol href="/" className={bouton} style={fond}>Se connecter</LienSurvol>
      </div>
    );
  }

  const vu = etat.refus ?? lien;
  if (!vu) return <p role="status" className="mt-4 text-sm text-texte-2">Vérification du lien…</p>;
  if (vu.etat !== "OK") {
    return (
      <div className="mt-4 space-y-5 text-sm">
        <p role="alert" className="flex items-start gap-2">
          <TriangleAlert size={18} className="mt-0.5 shrink-0 text-alerte" aria-hidden="true" />
          {vu.etat === "TROP_TOT"
            ? `Votre compte pourra être activé à partir du ${vu.le.split("-").reverse().join("/")}, votre premier jour. Gardez ce lien et revenez ce jour-là.`
            : REFUS[vu.etat]}
        </p>
        {vu.etat === "UTILISE" && <LienSurvol href="/" className={bouton} style={fond}>Se connecter</LienSurvol>}
      </div>
    );
  }

  return (
    <form action={action} className="mt-1 space-y-4">
      <p className="mb-6 text-sm text-texte-2">
        Bonjour {vu.prenom}, choisissez votre mot de passe. Votre identifiant : <strong className="break-all font-medium text-texte">{vu.identifiant}</strong>.
      </p>
      <input type="hidden" name="jeton" value={jeton} />
      {/* Permet au gestionnaire de mots de passe d'associer le bon identifiant. */}
      <input type="text" name="identifiant" autoComplete="username" value={vu.identifiant} readOnly hidden />
      <label className="block text-sm">
        Mot de passe
        <input name="nouveau" type="password" required minLength={LONGUEUR_MIN} maxLength={LONGUEUR_MAX} autoComplete="new-password" aria-describedby="aide-mot-de-passe" className={champ} />
      </label>
      <p id="aide-mot-de-passe" className="text-xs text-texte-2">{RESUME_POLITIQUE}</p>
      <label className="block text-sm">
        Confirmer le mot de passe
        <input name="confirmation" type="password" required maxLength={LONGUEUR_MAX} autoComplete="new-password" className={champ} />
      </label>
      {etat.erreur && (
        <p role="alert" className="flex items-start gap-2 text-sm text-erreur">
          <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {etat.erreur}
        </p>
      )}
      <button type="submit" disabled={enCours} className={bouton} style={fond}>
        {enCours ? "Activation…" : "Activer mon compte"}
      </button>
    </form>
  );
}
