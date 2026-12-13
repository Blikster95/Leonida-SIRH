import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DossierVue } from "../composants/DossierVue";
import { analyserId, lireDossier } from "../donnees/collaborateurs";
import { nomPropre } from "@/core/auth/identite";
import { exigerUtilisateur } from "@/core/auth/session";
import { CONTRATS } from "../donnees/chemins";
import { accesContrats } from "../donnees/contrats";
import { lireEquipe } from "../donnees/equipe";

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
  // Raccourci vers le dossier contrat : visible uniquement pour qui a accès à l'onglet « Contrat ».
  const lienContrat = accesContrats(await exigerUtilisateur()) ? `${CONTRATS}/${d.id_collaborateur}` : undefined;
  // Organigramme : mêmes droits que la fiche (RH, manager direct) ; null masque le bouton « Équipe ».
  const equipe = await lireEquipe(d.id_collaborateur);
  return <DossierVue d={d} lienContrat={lienContrat} equipe={equipe} libelleEquipe="Équipe" />;
}
