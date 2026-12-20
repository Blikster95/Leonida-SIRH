"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Download, X } from "lucide-react";
import { neutraliserFormule } from "@/core/outils";
import { exporterCooptations } from "../../donnees/actionsProduction";
import type { FiltresCooptations } from "../../donnees/cooptations";
import { lienProduction } from "../../donnees/liens";
import { LIBELLES_STATUT, STATUTS_COOPTATION, type LigneExport } from "../../donnees/types";
import { BOUTON_PRINCIPAL, CHAMP } from "./FormAction";

/** L1-G05 : filtres par offre, statut, période et vue (doublons, recrutements aboutis), reflétés dans l'adresse. */
export function FiltresCooptations({ filtres, offres }: { filtres: FiltresCooptations; offres: { id: number; libelle: string }[] }) {
  const router = useRouter();
  const id = useId();
  const aller = (f: Partial<FiltresCooptations>) => {
    const n = { ...filtres, ...f };
    router.push(lienProduction({ archive: n.archive, offre: n.offre, statut: n.statut, du: n.du, au: n.au, filtre: n.vue }), { scroll: false });
  };
  const actifs = [filtres.offre, filtres.statut, filtres.du, filtres.au, filtres.vue].some((v) => v !== null);
  return (
    <form role="search" aria-label="Filtrer les cooptations" onSubmit={(e) => e.preventDefault()} className="flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor={`${id}-offre`} className="mb-1 block text-xs text-texte-2">
          Offre
        </label>
        <select id={`${id}-offre`} value={filtres.offre ?? ""} onChange={(e) => aller({ offre: e.target.value ? Number(e.target.value) : null })} className={`${CHAMP} max-w-72`}>
          <option value="">Toutes les offres</option>
          {offres.map((o) => (
            <option key={o.id} value={o.id}>
              {o.libelle}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-statut`} className="mb-1 block text-xs text-texte-2">
          Statut
        </label>
        <select id={`${id}-statut`} value={filtres.statut ?? ""} onChange={(e) => aller({ statut: (e.target.value || null) as FiltresCooptations["statut"] })} className={CHAMP}>
          <option value="">Tous les statuts</option>
          {STATUTS_COOPTATION.map((s) => (
            <option key={s} value={s}>
              {LIBELLES_STATUT[s]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-du`} className="mb-1 block text-xs text-texte-2">
          Déposée du
        </label>
        <input id={`${id}-du`} type="date" value={filtres.du ?? ""} onChange={(e) => aller({ du: e.target.value || null })} className={CHAMP} />
      </div>
      <div>
        <label htmlFor={`${id}-au`} className="mb-1 block text-xs text-texte-2">
          au
        </label>
        <input id={`${id}-au`} type="date" value={filtres.au ?? ""} onChange={(e) => aller({ au: e.target.value || null })} className={CHAMP} />
      </div>
      <div>
        <label htmlFor={`${id}-vue`} className="mb-1 block text-xs text-texte-2">
          Afficher
        </label>
        <select id={`${id}-vue`} value={filtres.vue ?? ""} onChange={(e) => aller({ vue: (e.target.value || null) as FiltresCooptations["vue"] })} className={CHAMP}>
          <option value="">Toutes</option>
          <option value="doublons">Doublons signalés</option>
          <option value="recrutes">Recrutements aboutis</option>
        </select>
      </div>
      {actifs && (
        <button type="button" onClick={() => router.push(lienProduction({ archive: filtres.archive }), { scroll: false })} className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte">
          <X size={16} aria-hidden="true" />
          Effacer
        </button>
      )}
    </form>
  );
}

const ENTETES = [
  "N° cooptation",
  "Date de dépôt",
  "Réf. offre",
  "Offre",
  "Service",
  "Matricule salarié à l'origine",
  "Salarié à l'origine",
  "Personne recommandée",
  "E-mail",
  "Relation",
  "Statut",
  "N° candidature",
  "Offre éligible prime",
  "Montant de la prime (information)",
  "Date de prise de poste",
];

/** Champ CSV : guillemets si nécessaire, formules neutralisées (=, +, -, @) pour Excel. */
const champ = (v: string | number | boolean | null) => {
  let s = v === null ? "" : typeof v === "boolean" ? (v ? "Oui" : "Non") : typeof v === "number" ? String(v).replace(".", ",") : v;
  if (typeof v === "string") s = neutraliserFormule(s);
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/** L1-G10 : export Excel (CSV « ; », UTF-8 avec BOM) des cooptations filtrées (en cours et archives), sans calcul de prime. */
export function ExportCooptations({ filtres }: { filtres: FiltresCooptations }) {
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const exporter = async () => {
    setEnCours(true);
    setMessage("");
    try {
      const r = await exporterCooptations(filtres);
      if (!r.ok) return setMessage(r.erreur);
      const ligne = (l: LigneExport) =>
        [
          l.id, l.deposeLe, l.referenceOffre, l.intituleOffre, l.service, l.matriculeCoopteur, l.coopteur, l.candidat, l.emailCandidat,
          l.relation, l.statut, l.idCandidature, l.offreEligiblePrime, l.primeMontant, l.datePrisePoste,
        ].map(champ).join(";");
      const csv = "﻿" + [ENTETES.map(champ).join(";"), ...r.lignes.map(ligne)].join("\r\n") + "\r\n";
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `cooptations-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.append(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMessage(`${r.lignes.length} cooptation(s) exportée(s).`);
    } finally {
      setEnCours(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={exporter} disabled={enCours} className={BOUTON_PRINCIPAL}>
        <Download size={16} aria-hidden="true" />
        Exporter (Excel / CSV)
      </button>
      <p role="status" className="text-xs text-texte-2 empty:hidden">
        {message}
      </p>
    </div>
  );
}
