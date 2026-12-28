"use client";

import { Download } from "lucide-react";
import type { Perimetre } from "../../donnees/types";

export type LigneRecap = {
  id: number;
  nom: string;
  prenom: string;
  service: string;
  cp: number;
  rtt: number;
  maladie: number;
  anr: number;
  teletravail: number;
  heuresSup: number;
  /** Autres motifs d'absence (événements familiaux, formation, CET…), repris dans l'export PDF. */
  autres: number;
  /** Total des jours d'absence du mois (CP, RTT, maladie, non rémunérée et autres motifs), hors télétravail. */
  totalAbsences: number;
  /** Heures sup ventilées par semaine : 8 premières heures à 25 %, au-delà à 50 %. */
  hs25: number;
  hs50: number;
};

const ENTETES = [
  "Matricule",
  "Nom",
  "Prénom",
  "Service",
  "CP (j)",
  "RTT (j)",
  "Maladie (j)",
  "Absence non rémunérée (j)",
  "Télétravail (j)",
  "Heures sup (h)",
];

/** Champ CSV : guillemets si nécessaire ; formules neutralisées (=, +, -, @) pour Excel. */
const champ = (v: string | number) => {
  let s = typeof v === "number" ? String(v).replace(".", ",") : v;
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/** Périmètre rappelé dans le nom du fichier : un export partiel ne doit pas passer pour celui de l'entreprise. */
const SUFFIXES: Record<Perimetre["mode"], string> = { EQUIPE: "-mon-equipe", HORS_EQUIPE: "-hors-mon-equipe", ENTREPRISE: "" };

/** Export du récapitulatif : séparateur « ; » et décimales à virgule (Excel français), UTF-8 avec BOM. */
export function ExportCsv({
  lignes,
  mois,
  service,
  perimetre,
}: {
  lignes: LigneRecap[];
  mois: string;
  service: string | null;
  perimetre: Perimetre["mode"];
}) {
  const exporter = () => {
    const corps = lignes.map((l) =>
      [
        l.id,
        l.nom,
        l.prenom,
        l.service,
        l.cp,
        l.rtt,
        l.maladie,
        l.anr,
        l.teletravail,
        l.heuresSup,
      ]
        .map(champ)
        .join(";"),
    );
    const csv = "﻿" + [ENTETES.map(champ).join(";"), ...corps].join("\r\n") + "\r\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `variables-gta-${mois}${SUFFIXES[perimetre]}${service ? `-${service}` : ""}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <button
      type="button"
      onClick={exporter}
      disabled={lignes.length === 0}
      className="degrade-action inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white disabled:opacity-50"
    >
      <Download size={16} aria-hidden="true" />
      Exporter CSV
    </button>
  );
}
