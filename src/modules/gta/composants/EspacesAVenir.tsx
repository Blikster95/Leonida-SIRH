import { CalendarCog, ClipboardCheck, Clock, ListChecks, Scale, UsersRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CarteVerre } from "./CarteVerre";

/** Onglet Manager / RH : réservé au Lot 2. */
export function EspaceExpert() {
  return (
    <EspaceAVenir
      lot="Lot 2"
      titre="Espace Expert (Manager / RH)"
      description="Traitement des demandes de l'équipe et suivi des absences."
      fonctions={[
        { icone: ClipboardCheck, texte: "Valider ou refuser les demandes en attente, avec motif de refus" },
        { icone: Scale, texte: "Déduire les soldes CP et RTT à la validation" },
        { icone: UsersRound, texte: "Planning des absences de l'équipe" },
      ]}
    />
  );
}

/** Onglet Paramétrage : réservé au Lot 3. */
export function EspaceParametrage() {
  return (
    <EspaceAVenir
      lot="Lot 3"
      titre="Espace Paramétrage"
      description="Règles de gestion des temps de l'entreprise."
      fonctions={[
        { icone: CalendarCog, texte: "Calendrier des jours fériés et des jours de fermeture" },
        { icone: ListChecks, texte: "Types de demandes et circuits de validation" },
        { icone: Clock, texte: "Règles d'acquisition des congés, des RTT et des heures de récupération" },
      ]}
    />
  );
}

function EspaceAVenir({
  lot,
  titre,
  description,
  fonctions,
}: {
  lot: string;
  titre: string;
  description: string;
  fonctions: { icone: LucideIcon; texte: string }[];
}) {
  return (
    <CarteVerre className="max-w-2xl p-6">
      <span className="inline-block rounded-full border border-bord bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-texte-2">
        Prévu au {lot}
      </span>
      <h2 className="mt-3 font-titre text-xl font-semibold">{titre}</h2>
      <p className="mt-1 text-sm text-texte-2">{description}</p>
      <ul className="mt-5 space-y-3">
        {fonctions.map(({ icone: Icone, texte }) => (
          <li key={texte} className="flex items-start gap-3 text-sm">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-accent">
              <Icone size={16} aria-hidden="true" />
            </span>
            <span className="pt-1.5">{texte}</span>
          </li>
        ))}
      </ul>
    </CarteVerre>
  );
}
