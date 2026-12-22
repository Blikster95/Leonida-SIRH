import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nomPropre } from "@/core/auth/identite";
import { EVENEMENTS } from "../donnees/chemins";
import { CadreAdp } from "./CadreAdp";
import { SuiviEvenements } from "../composants/SuiviEvenements";
import { chercherPeriodes } from "../donnees/actionsRecherche";
import { analyserId } from "../donnees/collaborateurs";
import { exigerAccesContrats, lireSalarieContrat } from "../donnees/contrats";
import { lireEvenements } from "../donnees/evenements";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ periode?: string | string[] }> };

async function charger(params: Props["params"]) {
  await exigerAccesContrats();
  const id = analyserId((await params).id);
  return id === null ? null : lireSalarieContrat(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await charger(params);
  return { title: s ? `Événements · ${s.prenom} ${nomPropre(s.nom)}` : "Salarié introuvable" };
}

/** Événements d'absence d'un salarié sur une période (?periode=N) ou sur toutes (?periode=toutes). */
export default async function EvenementsPage({ params, searchParams }: Props) {
  const salarie = await charger(params);
  if (!salarie) notFound();
  const [periodes, evenements, { periode: brut }] = await Promise.all([
    chercherPeriodes(salarie.id_collaborateur),
    lireEvenements(salarie.id_collaborateur),
    searchParams,
  ]);
  const periode = periodes.find((p) => String(p.numero) === brut) ?? null;
  return (
    <CadreAdp actif={EVENEMENTS} id={salarie.id_collaborateur} periode={brut}>
      <SuiviEvenements
        key={`${salarie.id_collaborateur}-${periode?.numero ?? "toutes"}`}
        salarie={salarie}
        periodes={periodes}
        periode={periode}
        evenements={evenements.map((e) => ({ ...e, nb_jours: undefined }))}
      />
    </CadreAdp>
  );
}
