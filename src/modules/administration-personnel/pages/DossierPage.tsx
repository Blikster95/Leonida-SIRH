import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DossierVue } from "../composants/DossierVue";
import { analyserId, lireDossier } from "../donnees/collaborateurs";
import { nomPropre } from "@/core/auth/identite";

type Props = { params: Promise<{ id: string }> };

async function charger(params: Props["params"]) {
  const id = analyserId((await params).id);
  return id === null ? null : lireDossier(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await charger(params);
  return { title: d ? `${d.prenom} ${nomPropre(d.nom)}` : "Dossier introuvable" };
}

export default async function DossierPage({ params }: Props) {
  const d = await charger(params);
  if (!d) notFound();
  return <DossierVue d={d} />;
}
