import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DossierVue } from "../composants/DossierVue";
import { exigerUtilisateur } from "@/core/auth/session";
import { lireDossier } from "../donnees/collaborateurs";

export const metadata: Metadata = { title: "Mon dossier" };

export default async function MonDossierPage() {
  const u = await exigerUtilisateur();
  const d = await lireDossier(u.id);
  if (!d) notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-2 font-titre text-2xl font-semibold">Mon dossier</h1>
      <DossierVue d={d} />
    </div>
  );
}
