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
  /** Appelé après une création ou une annulation, quand l'écran ne relit pas `lien` lui-même. */
  change?: (lien: Props["lien"]) => void;
};

const PANNE = { ok: false as const, erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer." };

/** État du compte d'un salarié embauché, et lien avec lequel il choisit son mot de passe. Le lien n'est montré qu'une fois. */
export function LienActivation({ id, nom, role, compte, lien, estAdmin, change }: Props) {
  const [cree, setCree] = useState<{ adresse: string; jusquAu: string } | null>(null);
  const [copie, setCopie] = useState<"" | "ok" | "echec">("");
  const [aConfirmer, setAConfirmer] = useState(false);
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const autorise = estAdmin || role === "COLLABORATEUR";

  /** Lien encore utilisable : le remplacer le bloque, d'où la confirmation. */
  const valable = lien !== null && !lien.expire;

  const creer = () =>
    demarrer(async () => {
      setErreur(null);
      setMessage("");
      setCopie("");
      const r = await creerActivation(id).catch(() => PANNE);
      setAConfirmer(false);
      if (r.ok) {
        setCree({ adresse: `${window.location.origin}/activation#${r.jeton}`, jusquAu: r.jusquAu });
        change?.({ jusquAu: r.jusquAu, expire: false });
      } else setErreur(r.erreur);
    });
  const annuler = () =>
    demarrer(async () => {
      setErreur(null);
      setMessage("");
      const r = await annulerActivation(id).catch(() => PANNE);
      if (r.ok) {
        setMessage(r.message);
        change?.(null);
      } else setErreur(r.erreur);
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
          <button type="button" disabled={enCours} className={SECONDAIRE} aria-label={`${valable ? "Remplacer" : "Créer"} le lien d'activation de ${nom}`} onClick={valable ? () => setAConfirmer(true) : creer}>
            <KeyRound size={16} aria-hidden="true" /> {valable ? "Remplacer le lien" : lien ? "Créer un nouveau lien" : "Créer le lien d'activation"}
          </button>
          {valable && (
            <button type="button" disabled={enCours} className={`${SECONDAIRE} hover:text-erreur`} aria-label={`Annuler le lien d'activation de ${nom}`} onClick={annuler}>
              <Link2Off size={16} aria-hidden="true" /> Annuler le lien
            </button>
          )}
        </>
      )}
      <p role="status" className={message ? "w-full text-sm" : "sr-only"}>{message}</p>
      {erreur && <p role="alert" className="w-full text-sm text-erreur">{erreur}</p>}
      {aConfirmer && (
        <Dialogue titre={`Remplacer le lien de ${nom} ?`} enCours={enCours} fermer={() => setAConfirmer(false)}>
          <p className="text-texte-2">
            Le lien déjà remis cessera aussitôt de fonctionner. Rien n&apos;est envoyé automatiquement : copiez le nouveau lien et remettez-le vous-même à {nom}.
          </p>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" autoFocus disabled={enCours} className={SECONDAIRE} onClick={() => setAConfirmer(false)}>Garder le lien actuel</button>
            <button type="button" disabled={enCours} className={PRINCIPAL} onClick={creer}>{enCours ? "Création" : "Remplacer le lien"}</button>
          </div>
        </Dialogue>
      )}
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
