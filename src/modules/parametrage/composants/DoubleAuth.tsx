"use client";

import { useActionState } from "react";
import { activer2fa, desactiver2fa, preparer2fa, type EtatPreparation } from "../donnees/actionsSecurite";
import type { EtatAction } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";
import { BOUTON_PRINCIPAL, CHAMP, Retour } from "./commun";

const MotDePasse = () => (
  <label className="block text-sm">
    Votre mot de passe
    <input name="mot_de_passe" type="password" required autoComplete="current-password" className={`${CHAMP} mt-1`} />
  </label>
);
const Code = () => (
  <label className="block text-sm">
    Code à 6 chiffres
    <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required className={`${CHAMP} mt-1 tabular-nums`} />
  </label>
);

/** Double authentification (facultative) du compte RH / Admin connecté : activation en 2 étapes, ou désactivation. */
export function DoubleAuth({ activeLe, simulation }: { activeLe: string | null; simulation: boolean }) {
  const [preparation, preparer, prepare] = useActionState<EtatPreparation, FormData>(preparer2fa, {});
  const [activation, activer, active] = useActionState<EtatAction, FormData>(activer2fa, null);
  const [desactivation, desactiver, desactive] = useActionState<EtatAction, FormData>(desactiver2fa, null);
  const secret = preparation.uri ? new URL(preparation.uri).searchParams.get("secret") : null;

  if (simulation)
    return <CarteVerre data-tour="param-cyber-double-auth" className="scroll-mt-20 p-5 text-sm text-texte-2">Quittez le mode proxy pour gérer la double authentification de votre compte.</CarteVerre>;

  return (
    <CarteVerre data-tour="param-cyber-double-auth" className="scroll-mt-20 max-w-xl space-y-4 p-5">
      <div>
        <h3 className="font-medium">{activeLe ? "Double authentification active" : "Protéger votre compte avec un code à usage unique"}</h3>
        <p className="mt-1 text-sm text-texte-2">
          {activeLe
            ? `Active depuis le ${new Date(activeLe).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}. Un code de votre application est demandé à chaque connexion.`
            : "Facultatif. À chaque connexion, un code de votre application d'authentification (Google Authenticator, Microsoft Authenticator, 1Password…) sera demandé en plus du mot de passe."}
        </p>
      </div>

      {activeLe ? (
        <form action={desactiver} className="space-y-3">
          <MotDePasse />
          <Code />
          <Retour etat={desactivation} />
          <button type="submit" disabled={desactive} className="inline-flex h-10 items-center rounded-xl border border-erreur/60 px-5 text-sm hover:bg-erreur/10 disabled:opacity-50">
            {desactive ? "Désactivation…" : "Désactiver"}
          </button>
        </form>
      ) : secret ? (
        <form action={activer} className="space-y-3">
          <p className="text-sm">
            1. Dans votre application, choisissez « Saisir une clé de configuration », avec le type « Basé sur l&apos;heure », et copiez cette clé :
          </p>
          <p className="rounded-lg border border-bord bg-fond px-3 py-2 font-mono text-sm break-all select-all" aria-label="Clé de configuration">
            {secret.match(/.{1,4}/g)?.join(" ")}
          </p>
          <p className="text-sm">
            Sur l&apos;appareil où l&apos;application est installée, vous pouvez aussi{" "}
            <a href={preparation.uri} className="text-accent underline">l&apos;ouvrir directement</a>.
          </p>
          <p className="text-sm">2. Saisissez le code affiché pour terminer. La clé ne sera plus montrée ensuite.</p>
          <Code />
          <Retour etat={activation} />
          <button type="submit" disabled={active} className={BOUTON_PRINCIPAL}>{active ? "Activation…" : "Activer"}</button>
        </form>
      ) : (
        <form action={preparer} className="space-y-3">
          <MotDePasse />
          {preparation.erreur && <p role="alert" className="text-sm text-erreur">{preparation.erreur}</p>}
          <button type="submit" disabled={prepare} className={BOUTON_PRINCIPAL}>{prepare ? "Préparation…" : "Commencer l'activation"}</button>
        </form>
      )}
      <p className="text-xs text-texte-2">
        Téléphone perdu : il n&apos;y a pas de code de secours. Seule une personne ayant accès à la base peut alors retirer la double authentification.
      </p>
    </CarteVerre>
  );
}
