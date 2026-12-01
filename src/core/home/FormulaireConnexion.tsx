"use client";

import { useActionState } from "react";
import { TriangleAlert } from "lucide-react";
import { seConnecter, type EtatConnexion } from "@/core/auth/actions";

const champ = "mt-1 h-11 w-full rounded-xl border border-bord-champ bg-fond px-3 text-sm text-texte placeholder:text-texte-2";

export function FormulaireConnexion() {
  const [etat, action, enCours] = useActionState<EtatConnexion, FormData>(seConnecter, {});
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm">
        E-mail professionnel
        <input name="email" type="email" required autoComplete="username" defaultValue={etat.email} className={champ} />
      </label>
      <label className="block text-sm">
        Mot de passe
        <input name="mot_de_passe" type="password" required autoComplete="current-password" className={champ} />
      </label>
      {etat.erreur && (
        <p role="alert" className="flex items-start gap-2 text-sm text-erreur">
          <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {etat.erreur}
        </p>
      )}
      <button
        type="submit"
        disabled={enCours}
        className="h-11 w-full rounded-xl text-sm font-medium text-white disabled:opacity-60"
        style={{ background: "linear-gradient(90deg, #3b5ccd, #6647c1)" }}
      >
        {enCours ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
