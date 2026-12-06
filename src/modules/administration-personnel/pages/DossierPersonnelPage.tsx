import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nomPropre } from "@/core/auth/identite";
import { GestionDossier } from "../composants/GestionDossier";
import { analyserId } from "../donnees/collaborateurs";
import { exigerAccesContrats } from "../donnees/contrats";
import { lireDossier, purgerDossiersExpires } from "../donnees/dossiers";
import { aujourdhuiParis } from "../donnees/reglesContrat";

type Props = { params: Promise<{ id: string }> };

async function charger(params: Props["params"]) {
  await exigerAccesContrats();
  const id = analyserId((await params).id);
  if (id === null) return null;
  // Un dossier arrivé au terme de sa rétention de 3 ans n'est plus consultable.
  await purgerDossiersExpires();
  return lireDossier(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await charger(params);
  return { title: d ? `Dossier personnel · ${d.valeurs.prenom} ${nomPropre(d.valeurs.nom)}` : "Dossier introuvable" };
}

/** Dossier personnel unique d'un salarié, en page entière (service RH et RH_ADMIN uniquement). */
export default async function DossierPersonnelPage({ params }: Props) {
  const dossier = await charger(params);
  if (!dossier) notFound();
  return (
    <GestionDossier
      key={dossier.salarie.id_collaborateur}
      salarie={dossier.salarie}
      valeursInitiales={dossier.valeurs}
      personnesInitiales={dossier.personnes}
      aujourdhui={aujourdhuiParis()}
    />
  );
}
