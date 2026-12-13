import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nomPropre } from "@/core/auth/identite";
import { GestionContrat } from "../composants/GestionContrat";
import { analyserId } from "../donnees/collaborateurs";
import {
  exigerAccesContrats,
  lireCyclesContrat,
  lireLieux,
  lirePeriodes,
  lirePostes,
  lireRattachables,
  lireSalarieContrat,
} from "../donnees/contrats";
import { lireEquipe } from "../donnees/equipe";
import { aujourdhuiParis } from "../donnees/reglesContrat";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ periode?: string | string[] }> };

async function charger(params: Props["params"]) {
  await exigerAccesContrats();
  const id = analyserId((await params).id);
  return id === null ? null : lireSalarieContrat(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await charger(params);
  return { title: s ? `Contrat · ${s.prenom} ${nomPropre(s.nom)}` : "Contrat introuvable" };
}

/**
 * Gestion contractuelle d'un salarié, en page entière (service RH et RH_ADMIN uniquement).
 * `?periode=N` (modale de recherche) : ouverture sur la période n° N ; sinon (ou « toutes ») sur la dernière.
 */
export default async function ContratPage({ params, searchParams }: Props) {
  const salarie = await charger(params);
  if (!salarie) notFound();
  const periodes = await lirePeriodes(salarie.id_collaborateur);
  const [postes, cycles, lieux, rattachables, equipe, { periode }] = await Promise.all([
    lirePostes(),
    lireCyclesContrat(),
    lireLieux(),
    lireRattachables(periodes),
    lireEquipe(salarie.id_collaborateur),
    searchParams,
  ]);
  const numero = typeof periode === "string" && /^[1-9]\d{0,2}$/.test(periode) ? Number(periode) : undefined;
  return (
    <GestionContrat
      key={`${salarie.id_collaborateur}-${numero ?? "derniere"}`}
      salarie={salarie}
      periodesInitiales={periodes}
      postes={postes}
      cycles={cycles}
      lieux={lieux}
      rattachables={rattachables}
      equipe={equipe}
      aujourdhui={aujourdhuiParis()}
      periodeInitiale={numero}
    />
  );
}
