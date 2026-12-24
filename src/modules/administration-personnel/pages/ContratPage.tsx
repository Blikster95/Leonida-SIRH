import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nomPropre } from "@/core/auth/identite";
import { CONTRATS } from "../donnees/chemins";
import { CadreAdp } from "./CadreAdp";
import { GestionContrat } from "../composants/aLaDemande";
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
import { lireReferentiels } from "../donnees/referentiels";
import { aujourdhuiParis } from "@/core/outils";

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
 * `?periode=N` (recherche commune) : ouverture sur la période n° N ; sinon (ou « toutes ») sur la dernière.
 */
export default async function ContratPage({ params, searchParams }: Props) {
  const salarie = await charger(params);
  if (!salarie) notFound();
  const lecturePeriodes = lirePeriodes(salarie.id_collaborateur);
  const [periodes, postes, cycles, lieux, rattachables, equipe, { periode }, { services }] = await Promise.all([
    lecturePeriodes,
    lirePostes(),
    lireCyclesContrat(),
    lireLieux(),
    lecturePeriodes.then(lireRattachables),
    lireEquipe(salarie.id_collaborateur),
    searchParams,
    lireReferentiels(),
  ]);
  const numero = typeof periode === "string" && /^[1-9]\d{0,2}$/.test(periode) ? Number(periode) : undefined;
  return (
    <CadreAdp actif={CONTRATS} id={salarie.id_collaborateur} periode={periode}>
      <GestionContrat
        key={`${salarie.id_collaborateur}-${numero ?? "derniere"}`}
        salarie={salarie}
        periodesInitiales={periodes}
        postes={postes}
        services={services}
        cycles={cycles}
        lieux={lieux}
        rattachables={rattachables}
        equipe={equipe}
        aujourdhui={aujourdhuiParis()}
        periodeInitiale={numero}
      />
    </CadreAdp>
  );
}
