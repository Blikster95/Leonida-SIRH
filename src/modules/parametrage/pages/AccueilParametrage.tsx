import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { AnnuaireAcces } from "../composants/AnnuaireAcces";
import { Cybersecurite } from "../composants/Cybersecurite";
import { Entreprise } from "../composants/Entreprise";
import { Entretiens } from "../composants/Entretiens";
import { Gta } from "../composants/Gta";
import { Historique } from "../composants/Historique";
import { ModelesDocuments } from "../composants/ModelesDocuments";
import { ONGLETS, Onglets, SOUS_TITRE, TITRE, type CleOnglet } from "../composants/Onglets";
import { Organisation } from "../composants/Organisation";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { exigerRhAdmin } from "../donnees/droits";
import { sessionSecurite } from "../donnees/droitsSecurite";
import { construireVisite } from "../donnees/fichesUtilisation";
import { lireHistorique } from "../donnees/historique";
import { lireEntreprise } from "../donnees/lecture";
import { SOUS_ONGLETS_ADP, type SousOngletAdp } from "../donnees/typesAdp";
import { SOUS_ONGLETS_ENTRETIENS, type SousOngletEntretiens } from "../donnees/typesEntretiens";
import { SOUS_ONGLETS_GTA, type SousOngletGta } from "../donnees/typesGta";

export const metadata: Metadata = { title: "Paramétrage" };

/**
 * Accueil du module Paramétrage, réservé aux RH / Admin (tout autre profil est renvoyé vers `/accueil`).
 * 8 onglets internes : `?onglet=entreprise` (par défaut), `?onglet=gta` (sous-onglet `&sous=` : cycles par défaut,
 * `&annee=` pour les jours fériés), `?onglet=organisation` (Administration du personnel, sous-onglet `&sous=` :
 * services par défaut), `?onglet=entretiens` (`&sous=` : compétences par défaut), `?onglet=document` (modèles Word), `?onglet=acces` (filtres `&q=`,
 * `&role=`, `&service=`, `&etat=`, `&double_auth=`, `&ecart=`, `&page=`), `?onglet=cybersecurite` (`&sous=` : synthèse
 * par défaut ; journal d'audit filtré par `&action=`, `&utilisateur=`, `&du=`, `&au=`, `&page=`) et `?onglet=historique` (journal, filtres `&section=`,
 * `&q=`, `&page=`). L'ancienne adresse `?onglet=cycles` redirige vers l'onglet GTA.
 */
export default async function AccueilParametrage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await exigerRhAdmin();
  // Paramètre répété dans l'URL (`?q=a&q=b`) : seul le premier compte.
  const p: Record<string, string | undefined> = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const { onglet: demande, sous: sousDemande, annee, section = "", q = "", page } = p;
  if (demande === "cycles") redirect("/parametrage?onglet=gta&sous=cycles");
  const sousGta: SousOngletGta = SOUS_ONGLETS_GTA.find((o) => o.cle === sousDemande)?.cle ?? "cycles";
  const sous: SousOngletAdp = SOUS_ONGLETS_ADP.find((o) => o.cle === sousDemande)?.cle ?? "services";
  const sousEntretiens: SousOngletEntretiens = SOUS_ONGLETS_ENTRETIENS.find((o) => o.cle === sousDemande)?.cle ?? "competences";
  const onglet: CleOnglet = ONGLETS.find((o) => o.cle === demande)?.cle ?? "entreprise";
  // Cybersécurité et Annuaire des accès ont leur propre règle (vrai compte et compte simulé) : la visite suit la même.
  const securite = (await sessionSecurite()) !== null;
  const accessibles = ONGLETS.map((o) => o.cle).filter((o) => (o !== "cybersecurite" && o !== "acces") || securite);
  const etapes = construireVisite(u.role, accessibles, onglet);

  return (
    <div className="max-w-6xl">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="mb-1 font-titre text-2xl font-semibold">{TITRE}</h1>
          <p className="text-sm text-texte-2">{SOUS_TITRE}</p>
        </div>
        {etapes.length > 0 && <VisiteGuidee etapes={etapes} />}
      </div>
      <Onglets actif={onglet} />
      <div className="pt-6">
        {/* Clé : changer d'onglet affiche le squelette ; changer de filtre ou de page garde l'écran en place. */}
        <Suspense key={onglet} fallback={<ChargementContenu />}>
          {onglet === "entreprise" && <OngletEntreprise />}
          {onglet === "gta" && <Gta sous={sousGta} annee={annee} />}
          {onglet === "organisation" && <Organisation sous={sous} />}
          {onglet === "entretiens" && <Entretiens sous={sousEntretiens} />}
          {onglet === "document" && <ModelesDocuments />}
          {onglet === "acces" && (
            <AnnuaireAcces filtres={{ q, role: p.role, service: p.service, etat: p.etat, double_auth: p.double_auth, ecart: p.ecart }} page={page} />
          )}
          {onglet === "cybersecurite" && <Cybersecurite sous={sousDemande} filtres={{ action: p.action, utilisateur: p.utilisateur, du: p.du, au: p.au }} page={page} />}
          {onglet === "historique" && <OngletHistorique section={section} q={q} page={page} />}
        </Suspense>
      </div>
    </div>
  );
}

async function OngletHistorique({ section, q, page }: { section: string; q: string; page?: string }) {
  return <Historique donnees={await lireHistorique({ section, q, page })} section={section} q={q.slice(0, 100)} />;
}

async function OngletEntreprise() {
  const fiche = await lireEntreprise();
  if (!fiche)
    return <p className="text-sm text-texte-2">Fiche entreprise introuvable : appliquez la migration 0034 (`npm run db:migrate`).</p>;
  return <Entreprise fiche={fiche} />;
}
