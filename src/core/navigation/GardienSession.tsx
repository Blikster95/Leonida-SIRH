"use client";

import { useEffect } from "react";

const CLE_FIN = "leonida-fin-session";
const CLE_IDENTITE = "leonida-identite";
const EVENEMENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"];
/** Au plus un signalement par minute, envoyé au début puis à la fin de chaque minute active. */
const PAUSE_MS = 60_000;

/**
 * Signale au serveur l'activité réelle de l'utilisateur et quitte la page quand la session a expiré. Le serveur reste
 * seul juge : il refuse de lui-même toute requête au-delà du délai. La fin prévue est partagée entre les onglets.
 * `reste` : secondes avant expiration au chargement ; `identite` : compte réel et compte simulé affichés.
 */
export function GardienSession({ reste, identite }: { reste: number; identite: string }) {
  useEffect(() => {
    localStorage.setItem(CLE_FIN, String(Date.now() + reste * 1000));
    let dernierEnvoi = 0;
    let envoiPrevu: number | undefined;
    const expiree = () => Date.now() > Number(localStorage.getItem(CLE_FIN));
    // Chargement complet voulu : il vide les pages gardées en mémoire par le navigateur.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    const quitter = () => window.location.assign("/session-expiree");
    const verifier = () => {
      if (expiree()) quitter();
    };
    const envoyer = async () => {
      envoiPrevu = undefined;
      dernierEnvoi = Date.now();
      try {
        const r = await fetch("/api/session/activite", { method: "POST" });
        if (r.status === 401) quitter();
        else if (r.ok) localStorage.setItem(CLE_FIN, String(Date.now() + (await r.json()).reste * 1000));
      } catch {
        // Réseau coupé : nouvel essai à la prochaine activité.
      }
    };
    const actif = () => {
      if (envoiPrevu !== undefined) return;
      if (expiree()) return quitter();
      envoiPrevu = window.setTimeout(envoyer, Math.max(0, dernierEnvoi + PAUSE_MS - Date.now()));
    };
    for (const e of EVENEMENTS) window.addEventListener(e, actif, { passive: true });
    document.addEventListener("visibilitychange", verifier);
    const minuterie = window.setInterval(verifier, 10_000);
    return () => {
      for (const e of EVENEMENTS) window.removeEventListener(e, actif);
      document.removeEventListener("visibilitychange", verifier);
      window.clearInterval(minuterie);
      window.clearTimeout(envoiPrevu);
    };
  }, [reste]);

  // Simulation commencée ou quittée dans un autre onglet : celui-ci se recharge pour ne pas agir sous une identité périmée.
  useEffect(() => {
    localStorage.setItem(CLE_IDENTITE, identite);
    const changement = (e: StorageEvent) => {
      if (e.key === CLE_IDENTITE && e.newValue !== identite) window.location.reload();
    };
    window.addEventListener("storage", changement);
    return () => window.removeEventListener("storage", changement);
  }, [identite]);

  return null;
}
