"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import { libelleMois } from "../../donnees/calendrier";
import type { Majoration } from "../../donnees/majorations";
import type { LigneRecapitulatif } from "../../donnees/recapitulatif";
import { formaterNombre } from "../../donnees/types";
import { creerDocument, txt } from "../pdf/miseEnPage";
import type { FamilleRepartition } from "./Repartition";

const n = (x: number) => (x > 0 ? txt(formaterNombre(x)) : "-");

/**
 * « Exporter PDF » du récapitulatif mensuel : synthèse des volumes du mois et du périmètre sélectionnés,
 * puis tableau complet des collaborateurs (CP, RTT / JDR, maladie, autres absences, télétravail,
 * heures sup par taux de majoration) avec ligne de totaux. A4 paysage, généré dans le navigateur.
 */
export function ExportPdf({
  lignes,
  majorations,
  familles,
  mois,
  perimetre,
  auteur,
}: {
  lignes: LigneRecapitulatif[];
  majorations: Majoration[];
  familles: FamilleRepartition[];
  mois: string;
  /** « Mon équipe · Service : Ventes »… */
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

      const somme = (cle: keyof LigneRecapitulatif) => lignes.reduce((t, l) => t + (l[cle] as number), 0);
      const majorees = majorations.map((m) => ({ ...m, libelle: `${txt(formaterNombre(m.taux))} %`, total: lignes.reduce((t, l) => t + l.majorees[m.cle], 0) }));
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
          ...majorees.map((m) => [`Heures supplémentaires à ${m.libelle}`, `${n(m.total)} h`, ""]),
          ...(majorees.length ? [] : [["Heures supplémentaires", `${n(somme("heuresSup"))} h`, ""]]),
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
            ...majorees.map((m) => `HS ${m.libelle} (h)`),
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
          ...majorees.map((m) => n(l.majorees[m.cle])),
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
            ...majorees.map((m) => n(m.total)),
            n(somme("heuresSup")),
          ],
        ],
        showFoot: "lastPage",
        columnStyles: Object.fromEntries(
          Array.from({ length: 7 + majorees.length }, (_, i) => [i + 3, { halign: "right" as const, cellWidth: 19 }]),
        ),
        headStyles: { halign: "center" },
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
