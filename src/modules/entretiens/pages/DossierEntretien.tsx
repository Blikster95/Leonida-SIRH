import type { Metadata } from "next";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Lock } from "lucide-react";
import { nomPropre, service } from "@/core/auth/identite";
import { idPositif } from "@/core/outils";
import { AcquitterLecture } from "../composants/AcquitterLecture";
import { BadgeStatut, CARTE } from "../composants/commun";
import { Evolution } from "../composants/Evolution";
import { ExportPdf } from "../composants/ExportPdf";
import { FormulaireEntretien } from "../composants/FormulaireEntretien";
import { entretiensMigres, lireAcces } from "../donnees/droits";
import { lireDossier } from "../donnees/lecture";
import { formaterDate, lienDossier, TYPES_CAMPAGNE, type Dossier } from "../donnees/types";

export const metadata: Metadata = { title: "Entretien" };

const RETOURS = {
  COLLABORATEUR: { onglet: "mes-entretiens", libelle: "Mes entretiens" },
  EVALUATEUR: { onglet: "equipe", libelle: "Mon équipe" },
  LECTEUR: { onglet: "campagnes", libelle: "Campagnes" },
} as const;

/**
 * Dossier d'entretien `/entretiens/[id]` : réservé au collaborateur, à son évaluateur et à RH_ADMIN (`lireDossier`).
 * Dossier inconnu ou interdit : même renvoi vers `/entretiens`, sans révéler lequel des deux.
 */
export default async function DossierEntretien({ params }: { params: Promise<{ id: string }> }) {
  const { utilisateur } = await lireAcces();
  const id = idPositif((await params).id);
  const d = id !== null && (await entretiensMigres()) ? await lireDossier(id) : null;
  if (!d) redirect("/entretiens");
  const retour = RETOURS[d.role];

  return (
    <div className="max-w-6xl space-y-5">
      <AcquitterLecture lien={lienDossier(d.id)} />
      <div>
        <Link href={`/entretiens?onglet=${retour.onglet}`} className="mb-3 inline-flex items-center gap-1.5 text-sm text-texte-2 hover:text-texte">
          <ArrowLeft size={16} aria-hidden="true" />
          {retour.libelle}
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-titre text-2xl font-semibold break-words">{d.collaborateur}</h1>
            <p className="text-sm text-texte-2">
              {d.poste} · {service(d.service).libelle}
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <BadgeStatut statut={d.statut} />
              <span>{d.campagne}</span>
              <span className="text-texte-2">
                {TYPES_CAMPAGNE[d.type]} · du {formaterDate(d.debut)} au {formaterDate(d.cloture)}
              </span>
            </p>
            <p className="mt-1 text-sm text-texte-2">{d.evaluateur ? `Évaluateur : ${d.evaluateur}` : "Aucun évaluateur désigné"}</p>
          </div>
          {d.statut === "SIGNE" && <ExportPdf dossier={d} auteur={`${utilisateur.prenom} ${nomPropre(utilisateur.nom)}`} />}
        </div>
      </div>
      <Etape dossier={d} />
      <FormulaireEntretien dossier={d} />
      <Evolution dossier={d.id} type={d.type} mappingSur10={d.mappingSur10} />
    </div>
  );
}

/** Où en est l'entretien : verrouillage, clôture, ou état des deux validations. */
function Etape({ dossier: d }: { dossier: Dossier }) {
  const bloc = `${CARTE} flex items-start gap-2 p-4 text-sm`;
  if (d.statut !== "SIGNE" && d.statutCampagne !== "OUVERTE")
    return (
      <p className={bloc}>
        <Lock size={18} aria-hidden="true" className="shrink-0 text-texte-2" />
        Campagne clôturée avant la signature : cet entretien est en lecture seule.
      </p>
    );
  if (d.statut !== "SOUMIS" && d.statut !== "SIGNE") return null;
  return (
    <div className={`${CARTE} p-4`}>
      {d.statut === "SIGNE" && (
        <p className="mb-3 flex items-center gap-2 text-sm font-medium">
          <Lock size={16} aria-hidden="true" className="text-[#2ec48f]" />
          Entretien signé électroniquement et verrouillé
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        <Validation titre="Collaborateur" fait={d.vuLe && `Vu et pris connaissance le ${d.vuLe}`} attente="Prise de connaissance en attente" />
        <Validation titre="Évaluateur" fait={d.finaliseLe && `Finalisé le ${d.finaliseLe}`} attente="Finalisation en attente" />
      </ul>
    </div>
  );
}

function Validation({ titre, fait, attente }: { titre: string; fait: string | null; attente: string }) {
  const Icone = fait ? CheckCircle2 : Clock;
  return (
    <li className="flex items-start gap-2 text-sm">
      <Icone size={18} aria-hidden="true" className={`mt-0.5 shrink-0 ${fait ? "text-[#2ec48f]" : "text-alerte"}`} />
      <span>
        <span className="block font-medium">{titre}</span>
        <span className="text-texte-2">{fait ?? attente}</span>
      </span>
    </li>
  );
}
