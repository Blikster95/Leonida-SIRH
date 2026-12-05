import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nomPropre } from "@/core/auth/identite";
import { GestionContrat } from "../composants/GestionContrat";
import { analyserId } from "../donnees/collaborateurs";
import { exigerAccesContrats, lireCyclesContrat, lireLieux, lirePeriodes, lirePostes, lireSalarieContrat } from "../donnees/contrats";
import { aujourdhuiParis } from "../donnees/reglesContrat";

type Props = { params: Promise<{ id: string }> };

async function charger(params: Props["params"]) {
  await exigerAccesContrats();
  const id = analyserId((await params).id);
  return id === null ? null : lireSalarieContrat(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await charger(params);
  return { title: s ? `Contrat · ${s.prenom} ${nomPropre(s.nom)}` : "Contrat introuvable" };
}

/** Gestion contractuelle d'un salarié, en page entière (service RH et RH_ADMIN uniquement). */
export default async function ContratPage({ params }: Props) {
  const salarie = await charger(params);
  if (!salarie) notFound();
  const [periodes, postes, cycles, lieux] = await Promise.all([
    lirePeriodes(salarie.id_collaborateur),
    lirePostes(),
    lireCyclesContrat(),
    lireLieux(),
  ]);
  return (
    <GestionContrat
      key={salarie.id_collaborateur}
      salarie={salarie}
      periodesInitiales={periodes}
      postes={postes}
      cycles={cycles}
      lieux={lieux}
      aujourdhui={aujourdhuiParis()}
    />
  );
}
