"use client";

import { useSearchParams } from "next/navigation";
import { CarteVerre } from "./CarteVerre";
import { ONGLETS, type CleOnglet } from "./Onglets";
import { VUES } from "./expert/liens";

/**
 * Squelettes de la GTA : même structure et mêmes titres que l'écran attendu, pour que la page se remplisse sans saut.
 * Les traits gris n'apparaissent qu'après un court délai : un chargement rapide ne clignote pas.
 */
const TRAIT =
  "block rounded-full bg-surface-2 opacity-100 transition-opacity delay-150 duration-300 starting:opacity-0 motion-reduce:transition-none";
const Trait = ({ className }: { className: string }) => <span aria-hidden="true" className={`${TRAIT} ${className}`} />;
const suite = (n: number) => Array.from({ length: n }, (_, i) => i);
const TITRE = "font-titre text-xl font-semibold";

function Utilisateur() {
  return (
    <div className="space-y-6">
      <div>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className={TITRE}>Mes compteurs</p>
            <Trait className="mt-2 h-3 w-56" />
          </div>
          <Trait className="h-9 w-40" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {suite(4).map((i) => (
            <CarteVerre key={i} className="space-y-3 px-4 py-3">
              <Trait className="h-3 w-24" />
              <Trait className="h-5 w-16" />
              <Trait className="h-1.5 w-full" />
              <Trait className="h-3 w-32" />
            </CarteVerre>
          ))}
        </div>
      </div>
      <div className="space-y-4">
        <p className={TITRE}>Planning</p>
        <CarteVerre className="overflow-hidden p-3">
          <div className="grid min-w-[42rem] grid-cols-7 gap-1.5">
            {suite(35).map((i) => (
              <div key={i} className={`h-24 rounded-xl border p-2 ${i % 7 >= 5 ? "border-transparent bg-fond/60" : "border-bord"}`}>
                <Trait className="h-3 w-5" />
              </div>
            ))}
          </div>
        </CarteVerre>
      </div>
    </div>
  );
}

function Lignes({ nombre }: { nombre: number }) {
  return (
    <div className="divide-y divide-bord">
      {suite(nombre).map((i) => (
        <div key={i} className="flex items-center justify-between gap-6 px-5 py-4">
          <div className="space-y-2">
            <Trait className="h-3.5 w-40" />
            <Trait className="h-3 w-56 max-w-full" />
          </div>
          <Trait className="h-8 w-24 shrink-0" />
        </div>
      ))}
    </div>
  );
}

function Expert() {
  return (
    <div className="space-y-6">
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {[5, 3].map((n) => (
          <CarteVerre key={n} className="space-y-4 p-5">
            <Trait className="h-5 w-48" />
            {suite(n).map((i) => (
              <Trait key={i} className="h-4 w-full" />
            ))}
          </CarteVerre>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {VUES.map((v) => (
          <span key={v.cle} className="inline-flex h-9 items-center rounded-full border border-bord-champ px-4 text-sm text-texte-2">
            {v.libelle}
          </span>
        ))}
      </div>
      <CarteVerre>
        <Lignes nombre={4} />
      </CarteVerre>
    </div>
  );
}

function Infos() {
  return (
    <div className="space-y-6">
      <p className={TITRE}>Infos utiles</p>
      <div className="h-11 rounded-xl border border-bord-champ bg-surface/70" />
      <CarteVerre>
        <Lignes nombre={6} />
      </CarteVerre>
    </div>
  );
}

/** Contenu d'un onglet pendant la lecture des données. `data-chargement-gta` : la visite guidée attend les blocs. */
export function ChargementOnglet({ onglet }: { onglet: CleOnglet }) {
  return (
    <div role="status" data-chargement-gta="">
      <span className="sr-only">Chargement en cours</span>
      <div aria-hidden="true">{onglet === "expert" ? <Expert /> : onglet === "infos" ? <Infos /> : <Utilisateur />}</div>
    </div>
  );
}

/** Page entière (`loading.tsx`), à l'ouverture de la GTA : en-tête réel, onglets en attente des droits. */
export function ChargementGta() {
  const demande = useSearchParams().get("onglet");
  const onglet = ONGLETS.find((o) => o.cle === demande)?.cle ?? "utilisateur";
  return (
    <div className="max-w-6xl">
      <div className="mb-5">
        <h1 className="mb-1 font-titre text-2xl font-semibold">GTA</h1>
        <p className="text-sm text-texte-2">Gestion des temps et des activités</p>
      </div>
      <div className="flex h-[41px] items-center gap-6 border-b border-bord px-3">
        <Trait className="h-3.5 w-32" />
        <Trait className="h-3.5 w-24" />
      </div>
      <div className="pt-6">
        <ChargementOnglet onglet={onglet} />
      </div>
    </div>
  );
}
