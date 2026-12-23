import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { Mail } from "lucide-react";
import { lireBoiteReception } from "./donnees";
import { LienEchangesLateral } from "./LienEchangesLateral";
import { PastillesAlertes } from "./PastillesAlertes";
import { estMail } from "./types";

export const CHEMIN_ECHANGES = "/mes-echanges";

const libelleNonLus = (n: number) => `${n} non lu${n > 1 ? "s" : ""}`;

/**
 * Centre de la barre supérieure : pastilles des notifications de modules et icône boîte mail.
 * Les mails de collègues ne passent jamais par les pastilles : seul le point rouge de l'icône les signale.
 */
export async function BarreAlertes({ idUtilisateur }: { idUtilisateur: number }) {
  const reception = await lireBoiteReception(idUtilisateur);
  // Bulle : notifications de module non lues uniquement. Une fois ouverte (donc lue), elle n'y figure plus
  // mais reste consultable dans « Mes échanges ».
  const notifications = reception.filter((a) => !estMail(a) && !a.lu);
  const mailsNonLus = reception.filter((a) => estMail(a) && !a.lu).length;
  return (
    <div data-tour="alertes-messagerie" className="flex items-center gap-1 sm:gap-2">
      <PastillesAlertes alertes={notifications} />
      <Link
        href={CHEMIN_ECHANGES}
        aria-label={`Mes échanges : ${mailsNonLus ? `${mailsNonLus} mail${mailsNonLus > 1 ? "s" : ""} non lu${mailsNonLus > 1 ? "s" : ""}` : "aucun mail non lu"}`}
        title="Mes échanges"
        className="relative grid size-8 place-items-center rounded-lg border border-bord bg-surface text-texte-2 hover:bg-surface-2 hover:text-texte"
      >
        <Mail size={17} aria-hidden="true" />
        {mailsNonLus > 0 && (
          <span aria-hidden="true" className="absolute -top-1 -right-1 size-2.5 rounded-full bg-red-500 ring-2 ring-fond" />
        )}
      </Link>
    </div>
  );
}

/**
 * Barre latérale : lien « Mes échanges », nombre de mails non lus et, à part (jamais additionnée), la pastille orange
 * des réponses du service RH non lues sur ses tickets.
 */
export async function EchangesLateral({ idUtilisateur, ticketsNonLus = 0 }: { idUtilisateur: number; ticketsNonLus?: number }) {
  const mailsNonLus = (await lireBoiteReception(idUtilisateur)).filter((a) => estMail(a) && !a.lu).length;
  return <LienEchangesLateral href={CHEMIN_ECHANGES} nonLus={libelleNonLus(mailsNonLus)} aucun={mailsNonLus === 0} ticketsNonLus={ticketsNonLus} />;
}
