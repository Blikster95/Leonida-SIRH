import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nomPropre } from "@/core/auth/identite";
import { PROTECTION_SOCIALE } from "../donnees/chemins";
import { CadreAdp } from "./CadreAdp";
import { GestionProtection } from "../composants/GestionProtection";
import { chercherPeriodes } from "../donnees/actionsRecherche";
import { analyserId } from "../donnees/collaborateurs";
import { exigerAccesContrats } from "../donnees/contrats";
import { lireReferentiels } from "../donnees/referentiels";
import { lireFamille, lirePeriodesProtection, lireSalarieProtection } from "../donnees/protection";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ periode?: string | string[] }> };

async function charger(params: Props["params"]) {
  await exigerAccesContrats();
  const id = analyserId((await params).id);
  if (id === null) return null;
  return lireSalarieProtection(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await charger(params);
  return { title: s ? `Protection sociale · ${s.prenom} ${nomPropre(s.nom)}` : "Salarié introuvable" };
}

/** Mutuelle et prévoyance d'un salarié, sur une période de contrat (?periode=N) ou toutes (?periode=toutes). */
export default async function ProtectionSocialePage({ params, searchParams }: Props) {
  const salarie = await charger(params);
  if (!salarie) notFound();
  const [contrats, periodes, famille, { periode: brut }, refs] = await Promise.all([
    chercherPeriodes(salarie.id_collaborateur),
    lirePeriodesProtection(salarie.id_collaborateur),
    lireFamille(salarie.id_collaborateur),
    searchParams,
    lireReferentiels(),
  ]);
  const periodeContrat = contrats.find((p) => String(p.numero) === brut) ?? null;
  return (
    <CadreAdp actif={PROTECTION_SOCIALE} id={salarie.id_collaborateur} periode={brut}>
      <GestionProtection
        key={`${salarie.id_collaborateur}-${periodeContrat?.numero ?? "toutes"}`}
        salarie={salarie}
        contrats={contrats}
        periodeContrat={periodeContrat}
        periodesInitiales={periodes}
        famille={famille}
        refs={{ mutuelle: refs.mutuelle, prevoyance: refs.prevoyance, motifsDispense: refs.motifsDispense }}
      />
    </CadreAdp>
  );
}
