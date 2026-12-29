import { redirect } from "next/navigation";
import { DocumentsSalarie, FileDocumentsSalaries, SuiviDemandesDocuments } from "../composants/aLaDemande";
import { exigerAccesContrats, listerSalariesRecherche } from "../donnees/contrats";
import { lireDemandesSalarie, lireSuiviDemandes } from "../donnees/demandes";
import { FILTRES_DEMANDES, type FiltreDemandes } from "../donnees/reglesDemandes";
import { expirationDisponible, lireDocuments, lireFileDocuments } from "../donnees/documents";
import { lireReferentiels } from "../donnees/referentiels";
import { FILE_DOCUMENTS, lienDemandeRh, lienDocumentRh } from "../donnees/reglesDocuments";
import { acquitterNotifications } from "@/core/alertes/actions";
import { lireLiensNonLus } from "@/core/navigation/pastilles";
import { nomPropre } from "@/core/auth/identite";
import { aujourdhuiParis, idPositif } from "@/core/outils";
import { RechercheDocuments } from "../composants/RechercheDocuments";
import type { SalarieRecherche } from "../composants/RechercheSalarie";
import { formaterDateCourte } from "../donnees/formats";
import { reunirDocuments } from "../donnees/suiviSalarie";
import { AcquitterLecture } from "../composants/AcquitterLecture";

type Params = { onglet?: string; page?: string; perimetre?: string; demandes?: string; pd?: string; document?: string; demande?: string; salarie?: string; visite?: string };
type Props = { searchParams: Promise<Params> };

/**
 * « Suivi document » de la brique Communication (service RH et RH_ADMIN) : file de validation des justificatifs des
 * salariés dont l'utilisateur est RH référent ou RRH référent. RH_ADMIN peut élargir à « Tous » (`?perimetre=tous`).
 * `?salarie=<matricule>` (barre de recherche) : tous les documents de ce salarié, à la place des files.
 * `?visite=1` (visite guidée de la Communication) : même affichage, sans marquer de notification comme lue ni déplier de fichier.
 */
export async function SuiviDocuments({ searchParams }: Props) {
  const u = await exigerAccesContrats();
  const p = await searchParams;
  const salarie = idPositif(p.salarie);
  if (salarie) return <DocumentsDuSalarie matricule={salarie} connecte={u.id} />;
  const onglet = p.onglet === "termine" ? "TERMINE" : "EN_ATTENTE";
  const tous = u.role === "RH_ADMIN" && p.perimetre === "tous";
  const page = Number.parseInt(p.page ?? "1", 10);
  const filtre: FiltreDemandes = FILTRES_DEMANDES.find((x) => x.cle === p.demandes)?.cle ?? "deposees";
  const pageDemandes = Number.parseInt(p.pd ?? "1", 10);
  // Ouverture depuis une notification (`?document=` / `?demande=`) : élément déplié et notification lue. Les anciennes
  // notifications sans élément précis (lien « /communication/documents » seul) sont lues dès l'ouverture de la page.
  const visite = p.visite === "1";
  const idDocument = visite ? null : idPositif(p.document);
  const idDemande = visite ? null : idPositif(p.demande);
  const liens = [FILE_DOCUMENTS, ...(idDocument ? [lienDocumentRh(idDocument)] : []), ...(idDemande ? [lienDemandeRh(idDemande)] : [])];
  const [file, suivi, refs, salaries, nonLus] = await Promise.all([
    lireFileDocuments(u, onglet, Number.isSafeInteger(page) ? page : 1, tous),
    lireSuiviDemandes(u, filtre, Number.isSafeInteger(pageDemandes) ? pageDemandes : 1, tous),
    lireReferentiels(),
    listerSalariesRecherche(),
    lireLiensNonLus(u.id),
  ]);
  return (
    <>
      {!visite && nonLus.some((l) => liens.includes(l)) && <AcquitterLecture action={acquitterNotifications.bind(null, liens)} />}
      <RechercheDocuments salaries={salaries} />
      <SuiviDemandesDocuments
        key={String(tous)}
        nonLus={nonLus}
        ouvrir={idDemande}
        suivi={suivi}
        admin={u.role === "RH_ADMIN"}
        filtre={filtre}
        tous={tous}
        idConnecte={u.id}
        types={refs.documents}
        salaries={salaries}
      />
      <h2 className="font-titre text-lg font-semibold">Justificatifs déposés spontanément</h2>
      <p className="mb-4 text-sm text-texte-2">
        Pièces déposées par les salariés dont vous êtes RH référent ou RRH référent sur le contrat en vigueur.
      </p>
      <FileDocumentsSalaries
        key={`${onglet}-${tous}-${file.page}`}
        nonLus={nonLus}
        ouvrir={idDocument}
        file={file}
        types={refs.documents}
        onglet={onglet}
        tous={tous}
        admin={u.role === "RH_ADMIN"}
        idConnecte={u.id}
      />
    </>
  );
}

/** Documents d'un salarié choisi dans la recherche, déposés ou demandés, par statut. */
async function DocumentsDuSalarie({ matricule, connecte }: { matricule: number; connecte: number }) {
  const [salaries, documents, demandes, refs, expiration] = await Promise.all([
    listerSalariesRecherche(),
    lireDocuments(matricule),
    lireDemandesSalarie(matricule),
    lireReferentiels(),
    expirationDisponible(),
  ]);
  const s: SalarieRecherche | undefined = salaries.find((x) => x.id_collaborateur === matricule);
  return (
    <>
      <RechercheDocuments salaries={salaries} />
      {!s ? (
        <p className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-12 text-center text-sm text-texte-2">Salarié introuvable : choisissez-le dans la recherche.</p>
      ) : (
        <DocumentsSalarie
          key={matricule}
          nom={`${s.prenom} ${nomPropre(s.nom)}`}
          sousTitre={`Matricule ${matricule}${s.date_sortie ? ` · sorti le ${formaterDateCourte(s.date_sortie)}` : ""}`}
          elements={reunirDocuments(documents, demandes)}
          types={refs.documents}
          aujourdhui={aujourdhuiParis()}
          propre={matricule === connecte}
          present={!s.date_sortie}
          expirationDisponible={expiration}
        />
      )}
    </>
  );
}

/** Ancienne adresse « /administration/documents-salaries » : même file, dans Communication (filtres conservés). */
export async function VersDocumentsSalaries({ searchParams }: Props) {
  const p = await searchParams;
  const q = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => typeof e[1] === "string"));
  redirect(q.size ? `${FILE_DOCUMENTS}?${q}` : FILE_DOCUMENTS);
}
