"use client";

import { useState, useTransition } from "react";
import { Lock } from "lucide-react";
import { cloturerCampagne } from "../donnees/actions";
import { pluriel, type EtatAction } from "../donnees/types";
import { BoutonConfirme } from "./BoutonConfirme";
import { Retour } from "./commun";

/** Clôture d'une campagne ouverte (RH_ADMIN), après confirmation du nombre de dossiers qui resteront non signés. */
export function BoutonCloturer({ campagne, nom, restants }: { campagne: number; nom: string; restants: number }) {
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();
  return (
    <div className="flex flex-col items-end gap-2">
      <BoutonConfirme
        secondaire
        icone={<Lock size={16} aria-hidden="true" />}
        libelle={enCours ? "Clôture…" : "Clôturer la campagne"}
        question={`Clôturer « ${nom} » ? ${
          restants > 0
            ? `${pluriel(restants, "dossier non signé ne pourra plus être modifié ni signé", "dossiers non signés ne pourront plus être modifiés ni signés")}. `
            : ""
        }Une campagne clôturée ne peut pas être rouverte.`}
        confirmer="Clôturer"
        enCours={enCours}
        onConfirmer={() => demarrer(async () => setEtat(await cloturerCampagne(campagne)))}
      />
      <Retour etat={etat} />
    </div>
  );
}
