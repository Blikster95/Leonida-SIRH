"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { X } from "lucide-react";
import { lienSalarie } from "../../donnees/liens";
import { TYPES_CONTRAT } from "../../donnees/types";

type Filtres = { service: string | null; contrat: string | null; lieu: string | null };

/** Filtres du catalogue (service, contrat, lieu), reflétés dans l'adresse pour être partageables. */
export function FiltresOffres({ filtres, services, lieux }: { filtres: Filtres; services: { code: string; libelle: string }[]; lieux: string[] }) {
  const router = useRouter();
  const id = useId();
  const aller = (f: Partial<Filtres>) => router.push(lienSalarie({ ...filtres, ...f }), { scroll: false });
  const actifs = !!(filtres.service || filtres.contrat || filtres.lieu);
  const select = "h-11 w-full rounded-xl border border-bord-champ bg-fond px-3 text-base sm:text-sm";

  return (
    <form role="search" aria-label="Filtrer les offres" data-tour="recrutement-catalogue-filtres" onSubmit={(e) => e.preventDefault()} className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto] sm:items-end">
      <div>
        <label htmlFor={`${id}-service`} className="mb-1.5 block text-xs text-texte-2">
          Service
        </label>
        <select id={`${id}-service`} value={filtres.service ?? ""} onChange={(e) => aller({ service: e.target.value || null })} className={select}>
          <option value="">Tous les services</option>
          {services.map((s) => (
            <option key={s.code} value={s.code}>
              {s.libelle}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-contrat`} className="mb-1.5 block text-xs text-texte-2">
          Type de contrat
        </label>
        <select id={`${id}-contrat`} value={filtres.contrat ?? ""} onChange={(e) => aller({ contrat: e.target.value || null })} className={select}>
          <option value="">Tous les contrats</option>
          {TYPES_CONTRAT.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-lieu`} className="mb-1.5 block text-xs text-texte-2">
          Lieu
        </label>
        <select id={`${id}-lieu`} value={filtres.lieu ?? ""} onChange={(e) => aller({ lieu: e.target.value || null })} className={select}>
          <option value="">Tous les lieux</option>
          {lieux.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>
      {actifs && (
        <button
          type="button"
          onClick={() => router.push(lienSalarie(), { scroll: false })}
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte"
        >
          <X size={16} aria-hidden="true" />
          Effacer les filtres
        </button>
      )}
    </form>
  );
}
