"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import { libelleMois } from "../../donnees/calendrier";
import { NOTE_HYPOTHESES, type HypothesesIdcc } from "../../donnees/idcc1513";
import { formaterNombre } from "../../donnees/types";
import { creerDocument, txt } from "../pdf/miseEnPage";
import type { LigneRecap } from "./ExportCsv";
import type { FamilleRepartition } from "./Repartition";

const n = (x: number) => (x > 0 ? txt(formaterNombre(x)) : "-");

/**
 * « Exporter PDF » du récapitulatif mensuel : synthèse des volumes du mois et du périmètre sélectionnés,
 * puis tableau complet des collaborateurs (CP, RTT / JDR, maladie, autres absences, télétravail,
 * heures sup 25 % / 50 %) avec ligne de totaux. A4 paysage, généré dans le navigateur.
 */
export function ExportPdf({
  lignes,
  familles,
  mois,
  perimetre,
  auteur,
}: {
  lignes: LigneRecap[];
  familles: FamilleRepartition[];
  mois: string;
  /** « Toute l'entreprise · Service : Ventes », « Mon équipe · Tous les services »… */
  perimetre: string;
  auteur: string;
}) {
  const [enCours, setEnCours] = useState(false);

  const exporter = async () => {
    setEnCours(true);
    try {
      const libelle = libelleMois(mois).replace(/^./, (c) => c.toUpperCase());
      const g = await creerDocument({
        titre: `Récapitulatif mensuel des variables - ${libelle}`,
        sousTitre: `Périmètre : ${perimetre} · demandes validées, jours ouvrés comptés dans le mois`,
        auteur,
        orientation: "landscape",
      });

      const somme = (cle: Exclude<keyof LigneRecap, "hypotheses">) => lignes.reduce((t, l) => t + (l[cle] as number), 0);
      const totalJours = familles.reduce((t, f) => t + f.jours, 0);
      const avecVariables = lignes.filter(
        (l) => l.cp + l.rtt + l.maladie + l.anr + l.autres + l.teletravail + l.heuresSup > 0,
      ).length;

      // 1. Synthèse des volumes.
      let y = g.section("Synthèse des volumes", g.y);
      y = g.tableau({
        startY: y,
        tableWidth: 150,
        head: [["Famille", "Volume", "Part"]],
        body: [
          ...familles.map((f) => [
            txt(f.libelle),
            `${n(f.jours)} j`,
            totalJours > 0 ? `${txt(formaterNombre(Math.round((f.jours / totalJours) * 1000) / 10))} %` : "-",
          ]),
          ["Heures supplémentaires à 25 %", `${n(somme("hs25"))} h`, ""],
          ["Heures supplémentaires à 50 %", `${n(somme("hs50"))} h`, ""],
        ],
        foot: [["Total des absences et télétravail", `${n(totalJours)} j`, totalJours > 0 ? "100 %" : "-"]],
        columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } },
      });
      g.doc.setFont("helvetica", "normal");
      g.doc.setFontSize(9);
      g.doc.setTextColor(83, 91, 130);
      g.doc.text(
        txt(`${avecVariables} salarié${avecVariables > 1 ? "s" : ""} sur ${lignes.length} avec des variables ce mois-ci.`),
        14,
        y - 3,
      );

      // 2. Tableau complet des collaborateurs.
      y = g.section("Détail par collaborateur", y + 6);
      y = g.tableau({
        startY: y,
        head: [
          [
            "Matricule",
            "Collaborateur",
            "Service",
            "CP (j)",
            "RTT / JDR (j)",
            "Maladie (j)",
            "Abs. non rém. (j)",
            "Autres abs. (j)",
            "Télétravail (j)",
            "HS 25 % (h)",
            "HS 50 % (h)",
            "HS total (h)",
          ],
        ],
        body: lignes.map((l) => [
          String(l.id),
          txt(`${l.nom} ${l.prenom}`),
          txt(l.service),
          n(l.cp),
          n(l.rtt),
          n(l.maladie),
          n(l.anr),
          n(l.autres),
          n(l.teletravail),
          n(l.hs25),
          n(l.hs50),
          n(l.heuresSup),
        ]),
        foot: [
          [
            "",
            `Total (${lignes.length})`,
            "",
            n(somme("cp")),
            n(somme("rtt")),
            n(somme("maladie")),
            n(somme("anr")),
            n(somme("autres")),
            n(somme("teletravail")),
            n(somme("hs25")),
            n(somme("hs50")),
            n(somme("heuresSup")),
          ],
        ],
        showFoot: "lastPage",
        columnStyles: Object.fromEntries(
          [3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => [i, { halign: "right" as const, cellWidth: 19 }]),
        ),
        headStyles: { halign: "center" },
      });

      // 3. Hypothèses IDCC 1513 : seuls les collaborateurs concernés, sans taux ni montant.
      const concernes = lignes.filter(({ hypotheses: h }) => h.dimancheFerie + h.aVerifier + h.reposCompensateur > 0);
      const total = (cle: keyof HypothesesIdcc) => n(concernes.reduce((t, l) => t + l.hypotheses[cle], 0));
      y = g.section("Hypothèses de simulation IDCC 1513", y);
      g.tableau({
        startY: y,
        head: [["Matricule", "Collaborateur", "Nuit (h)", "Dimanche / férié (h)", "Dim. / férié à vérifier (h)", "Repos compensateur pris (j)"]],
        body:
          concernes.length > 0
            ? concernes.map((l) => [
                String(l.id),
                txt(`${l.nom} ${l.prenom}`),
                "Non suivi",
                n(l.hypotheses.dimancheFerie),
                n(l.hypotheses.aVerifier),
                n(l.hypotheses.reposCompensateur),
              ])
            : [[{ content: "Aucun volume ce mois-ci. Heures de nuit : non suivies dans la GTA.", colSpan: 6 }]],
        foot: [
          ["", `Total (${concernes.length})`, "Non suivi", total("dimancheFerie"), total("aVerifier"), total("reposCompensateur")],
          [{ content: txt(NOTE_HYPOTHESES), colSpan: 6, styles: { fontStyle: "normal", fontSize: 7.5, halign: "left" } }],
        ],
        showFoot: "lastPage",
        columnStyles: Object.fromEntries([2, 3, 4, 5].map((i) => [i, { halign: "right" as const }])),
      });

      g.enregistrer(`recapitulatif-gta-${mois}.pdf`);
    } finally {
      setEnCours(false);
    }
  };

  return (
    <button
      type="button"
      onClick={exporter}
      disabled={lignes.length === 0 || enCours}
      aria-busy={enCours}
      className="inline-flex h-10 items-center gap-2 rounded-xl border border-bord-champ px-4 text-sm font-medium text-texte hover:border-accent disabled:cursor-wait disabled:opacity-50"
    >
      <FileDown size={16} aria-hidden="true" />
      {enCours ? "Génération…" : "Exporter PDF"}
    </button>
  );
}
