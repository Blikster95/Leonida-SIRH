"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import { decrirePeriode, decrireVolume, formaterDate } from "../donnees/calendrier";
import { NOTE_HYPOTHESES, type HypothesesIdcc } from "../donnees/idcc1513";
import { formaterNombre, LIBELLES_STATUT, LIBELLES_TYPE, type Demande } from "../donnees/types";
import { creerDocument, MARGE, txt } from "./pdf/miseEnPage";

/** Ligne « état des compteurs » préparée côté serveur (mêmes calculs que les jauges). */
export type CompteurReleve = {
  libelle: string;
  unite: "j" | "h";
  solde: number;
  attente: number;
  disponible: number;
  /** CP et RTT / JDR : jours consommés sur la période en cours. */
  consommes?: number;
  periode?: string;
};

export type DonneesReleve = {
  matricule: number;
  nomComplet: string;
  service: string;
  /** « 35H », « 39H », « Forfait jours »… */
  cycle: string;
  tempsTravail: string;
  dateEntree: string | null;
  compteurs: CompteurReleve[];
  /** Hypothèses de simulation IDCC 1513 du mois en cours ; null pour un stagiaire ou un freelance. */
  hypotheses: { periode: string; valeurs: HypothesesIdcc } | null;
  /** Tranches RTT / JDR : libellé, solde, validité. */
  tranches: { libelle: string; solde: number; validite: string }[];
};

const n = (x: number) => txt(formaterNombre(x));
const DEPOSE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" });

/**
 * « Télécharger mon relevé GTA (PDF) » : attestation individuelle (identité, service, cycle de travail,
 * état des compteurs, historique complet des demandes). A4 portrait, généré dans le navigateur.
 */
export function ReleveGta({ releve, demandes }: { releve: DonneesReleve; demandes: Demande[] }) {
  const [enCours, setEnCours] = useState(false);

  const telecharger = async () => {
    setEnCours(true);
    try {
      const g = await creerDocument({
        titre: "Relevé individuel GTA",
        sousTitre: "Attestation de l'état des compteurs de temps et de l'historique des demandes",
        auteur: releve.nomComplet,
      });

      // 1. Identité.
      let y = g.section("Salarié", g.y);
      y = g.tableau({
        startY: y,
        theme: "plain",
        tableWidth: 120,
        styles: { fontSize: 9.5, cellPadding: 1.4 },
        columnStyles: { 0: { fontStyle: "bold", cellWidth: 42 } },
        body: [
          ["Nom", txt(releve.nomComplet)],
          ["Matricule", String(releve.matricule)],
          ["Service", txt(releve.service)],
          ["Cycle de travail", txt(releve.cycle)],
          ["Temps de travail", txt(releve.tempsTravail)],
          ...(releve.dateEntree ? [["Date d'entrée", txt(formaterDate(releve.dateEntree, { day: "2-digit", month: "2-digit", year: "numeric" }))]] : []),
        ],
      });

      // 2. Compteurs.
      y = g.section("État actuel des compteurs", y);
      y = g.tableau({
        startY: y,
        head: [["Compteur", "Solde acquis", "En attente", "Disponible", "Consommé (période en cours)"]],
        body: releve.compteurs.map((c) => [
          txt(c.libelle),
          `${n(c.solde)} ${c.unite}`,
          `${n(c.attente)} ${c.unite}`,
          `${n(c.disponible)} ${c.unite}`,
          c.consommes === undefined ? "-" : `${n(c.consommes)} j${c.periode ? ` (${txt(c.periode)})` : ""}`,
        ]),
        columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
      });
      if (releve.tranches.length > 0) {
        y = g.tableau({
          startY: y - 4,
          tableWidth: 140,
          head: [["Détail RTT / JDR", "Solde", "Validité"]],
          body: releve.tranches.map((t) => [txt(t.libelle), `${n(t.solde)} j`, txt(t.validite)]),
          columnStyles: { 1: { halign: "right" } },
          headStyles: { fillColor: [102, 71, 193] },
        });
      }

      // 3. Hypothèses IDCC 1513, séparées des compteurs.
      if (releve.hypotheses) {
        const { periode, valeurs } = releve.hypotheses;
        y = g.section(`Hypothèses de simulation IDCC 1513 (${periode})`, y);
        y = g.tableau({
          startY: y,
          head: [["Hypothèse", "Volume du mois"]],
          body: [
            ["Heures de nuit", "Non suivi dans la GTA"],
            ["Dimanche / férié occasionnel", `${n(valeurs.dimancheFerie)} h`],
            ...(valeurs.aVerifier > 0 ? [["Dimanche / férié à vérifier (déclaration sur plusieurs jours)", `${n(valeurs.aVerifier)} h`]] : []),
            ["Option repos compensateur (jours pris)", `${n(valeurs.reposCompensateur)} j`],
          ],
          foot: [[{ content: txt(NOTE_HYPOTHESES), colSpan: 2, styles: { fontStyle: "normal", fontSize: 7.5 } }]],
          showFoot: "lastPage",
        });
      }

      // 4. Historique des demandes.
      y = g.section(`Historique des demandes (${demandes.length})`, y);
      if (demandes.length === 0) {
        g.doc.setFont("helvetica", "normal");
        g.doc.setFontSize(9.5);
        g.doc.setTextColor(83, 91, 130);
        g.doc.text("Aucune demande enregistrée.", MARGE, y + 4);
      } else {
        g.tableau({
          startY: y,
          head: [["Déposée le", "Motif", "Période", "Volume", "Statut", "Commentaire / motif de refus"]],
          body: demandes.map((d) => [
            DEPOSE.format(new Date(d.creeLe)),
            txt(LIBELLES_TYPE[d.type]),
            txt(decrirePeriode(d)),
            txt(decrireVolume(d)),
            txt(LIBELLES_STATUT[d.statut]),
            txt([d.commentaire, d.statut === "REFUSEE" ? `Refus : ${d.motifRefus || "aucun motif indiqué"}` : null].filter(Boolean).join(" - ")),
          ]),
          columnStyles: { 0: { cellWidth: 20 }, 1: { cellWidth: 36 }, 2: { cellWidth: 40 }, 3: { cellWidth: 20 }, 4: { cellWidth: 18 } },
          styles: { fontSize: 8, overflow: "linebreak" },
        });
      }

      g.enregistrer(`releve-gta-${releve.matricule}.pdf`);
    } finally {
      setEnCours(false);
    }
  };

  return (
    <button
      type="button"
      onClick={telecharger}
      disabled={enCours}
      aria-busy={enCours}
      className="inline-flex h-10 items-center gap-2 rounded-xl border border-bord-champ px-4 text-sm font-medium text-texte hover:border-accent disabled:cursor-wait disabled:opacity-60"
    >
      <FileDown size={16} aria-hidden="true" />
      {enCours ? "Génération…" : "Télécharger mon relevé GTA (PDF)"}
    </button>
  );
}
