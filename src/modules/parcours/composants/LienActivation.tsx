"use client";

import { useState, useTransition } from "react";
import { Check, Copy, KeyRound, Link2Off } from "lucide-react";
import type { Role } from "@/core/auth/session";
import { annulerActivation, creerActivation } from "../donnees/actions";
import { Dialogue } from "./Dialogue";
import { CHAMP, PRINCIPAL, SECONDAIRE, dateFr } from "./styles";

type Props = {
  id: number;
  nom: string;
  role: Role;
  /** Le salarié a déjà un compte de connexion. */
  compte: boolean;
  lien: { jusquAu: string; expire: boolean } | null;
  estAdmin: boolean;
};

const PANNE = { ok: false as const, erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer." };

/** État du compte d'un salarié embauché, et lien avec lequel il choisit son mot de passe. Le lien n'est montré qu'une fois. */
export function LienActivation({ id, nom, role, compte, lien, estAdmin }: Props) {
  const [cree, setCree] = useState<{ adresse: string; jusquAu: string } | null>(null);
  const [copie, setCopie] = useState<"" | "ok" | "echec">("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const autorise = estAdmin || role === "COLLABORATEUR";

  const creer = () =>
    demarrer(async () => {
      setErreur(null);
      setCopie("");
      const r = await creerActivation(id).catch(() => PANNE);
      if (r.ok) setCree({ adresse: `${window.location.origin}/activation#${r.jeton}`, jusquAu: r.jusquAu });
      else setErreur(r.erreur);
    });
  const annuler = () =>
    demarrer(async () => {
      setErreur(null);
      const r = await annulerActivation(id).catch(() => PANNE);
      if (!r.ok) setErreur(r.erreur);
    });

  if (compte) return <p className="text-sm text-texte-2">Compte de connexion existant</p>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-sm text-texte-2">
        {!lien ? "Compte non activé" : lien.expire ? `Lien expiré depuis le ${dateFr(lien.jusquAu)}` : `Lien d'activation valable jusqu'au ${dateFr(lien.jusquAu)}`}
        {!autorise && ". Lien géré par un administrateur RH."}
      </p>
      {autorise && (
        <>
          <button type="button" disabled={enCours} className={SECONDAIRE} aria-label={`${lien ? "Renvoyer" : "Créer"} le lien d'activation de ${nom}`} onClick={creer}>
            <KeyRound size={16} aria-hidden="true" /> {lien ? "Renvoyer un lien" : "Créer le lien d'activation"}
          </button>
          {lien && !lien.expire && (
            <button type="button" disabled={enCours} className={`${SECONDAIRE} hover:text-erreur`} aria-label={`Annuler le lien d'activation de ${nom}`} onClick={annuler}>
              <Link2Off size={16} aria-hidden="true" /> Annuler le lien
            </button>
          )}
        </>
      )}
      {erreur && <p role="alert" className="w-full text-sm text-erreur">{erreur}</p>}
      {cree && (
        <Dialogue titre={`Lien d'activation de ${nom}`} fermer={() => setCree(null)}>
          <p className="text-texte-2">
            Remettez ce lien à {nom}, et à personne d&apos;autre : il permet de choisir le mot de passe du compte. Il fonctionne une seule fois, à partir du premier jour et jusqu&apos;au{" "}
            <strong className="font-medium text-texte">{dateFr(cree.jusquAu)}</strong>. Tout lien précédent est annulé.
          </p>
          <label className="block">
            <span className="mb-1 block text-xs text-texte-2">Lien (affiché une seule fois)</span>
            <input readOnly className={CHAMP} value={cree.adresse} onFocus={(e) => e.target.select()} />
          </label>
          <p role="status" className="text-xs text-texte-2">
            {copie === "ok" ? "Lien copié." : copie === "echec" ? "Copie impossible : sélectionnez le lien et copiez-le vous-même." : ""}
          </p>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" className={SECONDAIRE} onClick={() => setCree(null)}>Fermer</button>
            <button
              type="button"
              autoFocus
              className={PRINCIPAL}
              onClick={() => navigator.clipboard.writeText(cree.adresse).then(() => setCopie("ok"), () => setCopie("echec"))}
            >
              {copie === "ok" ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} Copier le lien
            </button>
          </div>
        </Dialogue>
      )}
    </div>
  );
}
