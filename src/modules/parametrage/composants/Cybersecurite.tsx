import { DefilementOnglets } from "@/core/navigation/DefilementOnglets";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { Suspense } from "react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { ShieldCheck } from "lucide-react";
import { dateActivationDoubleAuth } from "@/core/auth/doubleAuth";
import type { Session } from "@/core/auth/session";
import type { FiltresJournal } from "@/core/securite";
import { exigerSecurite } from "../donnees/droitsSecurite";
import { CriseCyber } from "./CriseCyber";
import { DoubleAuth } from "./DoubleAuth";
import { JournalAudit } from "./JournalAudit";
import { Posture } from "./Posture";
import { Rgpd } from "./Rgpd";
import { TitreBloc } from "./commun";

const SOUS_ONGLETS = [
  { cle: "synthese", libelle: "Synthèse" },
  { cle: "crise", libelle: "Gestion de crise" },
  { cle: "journal", libelle: "Journal d'audit" },
  { cle: "rgpd", libelle: "RGPD" },
  { cle: "double-auth", libelle: "Double authentification" },
] as const;
type CleSousOnglet = (typeof SOUS_ONGLETS)[number]["cle"];

/** Onglet « Cybersécurité » (`?onglet=cybersecurite&sous=…`), réservé au vrai compte RH_ADMIN. */
export async function Cybersecurite({ sous, filtres, page }: { sous?: string; filtres: FiltresJournal; page?: string }) {
  const s = await exigerSecurite();
  const actif = SOUS_ONGLETS.find((o) => o.cle === sous)?.cle ?? "synthese";
  return (
    <section aria-labelledby="titre-cybersecurite">
      <TitreBloc
        id="titre-cybersecurite"
        icone={<ShieldCheck size={20} aria-hidden="true" />}
        titre="Cybersécurité"
        sousTitre="Contrôles actifs, gestion de crise, journal d'audit, RGPD et protection de votre compte."
      />
      <DefilementOnglets aria-label="Rubriques de cybersécurité" className="mb-6">
        <ul className="flex min-w-max gap-1.5">
          {SOUS_ONGLETS.map(({ cle, libelle }) => (
            <li key={cle}>
              <Link
                href={`/parametrage?onglet=cybersecurite&sous=${cle}`}
                aria-current={cle === actif ? "page" : undefined}
                scroll={false}
                className={`block rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap ${
                  cle === actif ? "border-transparent bg-(image:--degrade) font-medium text-white" : "border-bord text-texte-2 hover:bg-surface-2 hover:text-texte"
                }`}
              >
                {libelle}
              </Link>
            </li>
          ))}
        </ul>
      </DefilementOnglets>
      <Suspense key={actif} fallback={<ChargementContenu />}>
        <Rubrique actif={actif} session={s} filtres={filtres} page={page} />
      </Suspense>
    </section>
  );
}

async function Rubrique({ actif, session: s, filtres, page }: { actif: CleSousOnglet; session: Session; filtres: FiltresJournal; page?: string }) {
  if (actif === "synthese") return <Posture />;
  if (actif === "crise") return <CriseCyber />;
  if (actif === "journal") return <JournalAudit filtres={filtres} page={page} />;
  const activeLe = (await dateActivationDoubleAuth(s.reel.id))?.toISOString() ?? null;
  if (actif === "rgpd") return <Rgpd simulation={s.simulation} doubleAuth={activeLe !== null} />;
  // key : clé et messages du formulaire précédent oubliés dès que l'état change.
  return <DoubleAuth key={activeLe} activeLe={activeLe} simulation={s.simulation} />;
}
