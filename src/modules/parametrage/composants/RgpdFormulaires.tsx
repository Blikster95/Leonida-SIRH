"use client";

import { startTransition, useActionState, useId, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FileDown, Trash2 } from "lucide-react";
import { telechargerExportRgpd } from "@/core/securite/exportRgpd";
import { MOTIFS_EFFACEMENT } from "@/core/securite/motifsEffacement";
import { effacerRgpd, examinerEffacementRgpd, type EtatExamen } from "../donnees/actionsRgpd";
import type { EtatAction } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";
import { BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CHAMP, Retour } from "./commun";

const TITRE = "flex items-center gap-2 font-titre text-base font-semibold";
type TypePersonne = "CANDIDAT" | "SALARIE";

/** Choix de la personne : candidat par e-mail, salarié par matricule. */
function ChoixPersonne({ type, changer }: { type: TypePersonne; changer: (t: TypePersonne) => void }) {
  const uid = useId();
  return (
    <>
      <fieldset className="flex flex-wrap gap-4 text-sm">
        <legend className="sr-only">Type de personne</legend>
        {(["CANDIDAT", "SALARIE"] as const).map((t) => (
          <label key={t} className="inline-flex min-h-10 items-center gap-2">
            <input type="radio" name="type" value={t} checked={type === t} onChange={() => changer(t)} className="size-4" />
            {t === "CANDIDAT" ? "Candidat" : "Salarié"}
          </label>
        ))}
      </fieldset>
      {type === "CANDIDAT" ? (
        <label key="email" htmlFor={`${uid}-email`} className="block text-sm">
          Adresse e-mail du candidat
          <input id={`${uid}-email`} name="email" type="email" required maxLength={254} autoComplete="off" className={`${CHAMP} mt-1`} />
        </label>
      ) : (
        <label key="matricule" htmlFor={`${uid}-matricule`} className="block text-sm">
          Matricule du salarié
          <input id={`${uid}-matricule`} name="matricule" inputMode="numeric" pattern="[0-9]{1,9}" required autoComplete="off" className={`${CHAMP} mt-1`} />
        </label>
      )}
    </>
  );
}

/** Droit d'accès et à la portabilité (art. 15 et 20), préparé pour une personne qui en fait la demande. */
export function ExportRgpdFormulaire() {
  const router = useRouter();
  const [type, setType] = useState<TypePersonne>("CANDIDAT");
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();
  const exporter = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const format = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "json" ? "json" : "pdf";
    demarrer(async () => {
      const erreur = await telechargerExportRgpd(type === "CANDIDAT" ? { type, email: String(f.get("email")) } : { type, matricule: Number(f.get("matricule")) }, format);
      setEtat(erreur ? { ok: false, erreur } : { ok: true, message: "Fichier téléchargé. Relisez les rubriques signalées avant de le remettre.", jeton: Date.now() });
      if (!erreur) router.refresh();
    });
  };
  return (
    <CarteVerre as="section" data-tour="param-cyber-rgpd-export" aria-labelledby="rgpd-export" className="scroll-mt-20 p-5">
      <h3 id="rgpd-export" className={TITRE}>
        <FileDown size={18} aria-hidden="true" />
        Exporter les données d&apos;une personne
      </h3>
      <p className="mt-1 text-sm text-texte-2">
        Articles 15 et 20. Vérifiez d&apos;abord l&apos;identité du demandeur. Un salarié peut aussi exporter ses propres données depuis son menu de profil.
      </p>
      <form onSubmit={exporter} className="mt-3 space-y-3">
        <ChoixPersonne type={type} changer={setType} />
        <Retour etat={etat} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" value="pdf" disabled={enCours} className={BOUTON_PRINCIPAL}>
            {enCours ? "Préparation…" : "PDF (à lire)"}
          </button>
          <button type="submit" value="json" disabled={enCours} className={BOUTON_SECONDAIRE}>
            JSON (à réutiliser)
          </button>
        </div>
      </form>
      <p className="mt-3 text-xs text-texte-2">
        N° de sécurité sociale et IBAN masqués, fichiers listés sans être joints. Les appréciations internes portent la mention « à relire avant remise ».
      </p>
    </CarteVerre>
  );
}

/** Effacement (art. 17) en deux temps : aperçu sans suppression, puis confirmation avec motif et mot de passe. */
export function EffacementRgpd({ doubleAuth }: { doubleAuth: boolean }) {
  // Une nouvelle clé repart d'un formulaire vide après un effacement ou un abandon.
  const [tour, setTour] = useState(0);
  const [dernier, setDernier] = useState<EtatAction>(null);
  const recommencer = (resultat: EtatAction) => {
    setDernier(resultat);
    setTour((t) => t + 1);
  };
  return (
    <CarteVerre as="section" data-tour="param-cyber-rgpd-effacement" aria-labelledby="rgpd-effacement" className="scroll-mt-20 p-5">
      <h3 id="rgpd-effacement" className={TITRE}>
        <Trash2 size={18} aria-hidden="true" />
        Effacer les données d&apos;une personne
      </h3>
      <p className="mt-1 mb-3 text-sm text-texte-2">Article 17. Suppression définitive de la base et des fichiers joints. Rien n&apos;est supprimé avant la confirmation.</p>
      <Etapes key={tour} doubleAuth={doubleAuth} dernier={dernier} recommencer={recommencer} />
    </CarteVerre>
  );
}

function Etapes({ doubleAuth, dernier, recommencer }: { doubleAuth: boolean; dernier: EtatAction; recommencer: (r: EtatAction) => void }) {
  const [type, setType] = useState<TypePersonne>("CANDIDAT");
  const [examen, examiner, examine] = useActionState<EtatExamen, FormData>(examinerEffacementRgpd, null);
  const [etat, effacer, efface] = useActionState<EtatAction, FormData>(async (avant, f) => {
    const r = await effacerRgpd(avant, f);
    if (r?.ok) recommencer(r);
    return r;
  }, null);
  // Envoi manuel : en cas de refus, la saisie n'est pas vidée.
  const envoyer = (action: (f: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    startTransition(() => action(f));
  };

  if (!examen || "erreur" in examen)
    return (
      <form onSubmit={envoyer(examiner)} className="space-y-3">
        <ChoixPersonne type={type} changer={setType} />
        <Retour etat={examen ? { ok: false, erreur: examen.erreur } : dernier} />
        <button type="submit" disabled={examine} className={BOUTON_PRINCIPAL}>
          {examine ? "Recherche…" : "Rechercher les données"}
        </button>
      </form>
    );

  const { cible, apercu } = examen;
  return (
    <form onSubmit={envoyer(effacer)} className="space-y-3 text-sm">
      <input type="hidden" name="type" value={cible.type} />
      {cible.type === "CANDIDAT" ? <input type="hidden" name="email" value={cible.email} /> : <input type="hidden" name="matricule" value={cible.matricule} />}
      <p className="rounded-xl border border-erreur/60 bg-erreur/10 px-3 py-2">
        {cible.type === "CANDIDAT" ? (
          <>
            <strong className="break-all">{cible.email}</strong> : {apercu.candidatures} candidature(s), {apercu.cooptations} cooptation(s) et {apercu.fichiers} fichier(s),
            avec entretiens, commentaires, historique et notifications. Les dossiers liés sous une autre adresse sont compris.
          </>
        ) : (
          <>
            <strong>{apercu.salarie}</strong> (matricule {cible.matricule}) : toute la fiche, les contrats, absences, entretiens, tickets, messages et {apercu.fichiers}{" "}
            document(s).
          </>
        )}
      </p>
      <label className="block">
        Motif
        <select name="motif" required defaultValue="" className={`${CHAMP} mt-1`}>
          <option value="" disabled>
            Choisir…
          </option>
          {Object.entries(MOTIFS_EFFACEMENT).map(([cle, libelle]) => (
            <option key={cle} value={cle}>
              {libelle}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-start gap-2">
        <input type="checkbox" name="exceptions" required className="mt-1 size-4" />
        <span>J&apos;ai vérifié l&apos;identité du demandeur et les exceptions de l&apos;article 17 §3 : aucune ne s&apos;applique.</span>
      </label>
      <label className="block">
        Saisissez EFFACER
        <input name="confirmation" required pattern="\s*EFFACER\s*" autoComplete="off" className={`${CHAMP} mt-1`} />
      </label>
      <label className="block">
        Votre mot de passe
        <input name="mot_de_passe" type="password" required autoComplete="current-password" className={`${CHAMP} mt-1`} />
      </label>
      {doubleAuth && (
        <label className="block">
          Code à 6 chiffres
          <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required className={`${CHAMP} mt-1 tabular-nums`} />
        </label>
      )}
      <Retour etat={etat} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={efface} className="inline-flex h-10 items-center rounded-xl border border-erreur/60 px-5 hover:bg-erreur/10 disabled:opacity-50">
          {efface ? "Effacement…" : "Effacer définitivement"}
        </button>
        <button type="button" disabled={efface} onClick={() => recommencer(null)} className={BOUTON_SECONDAIRE}>
          Annuler
        </button>
      </div>
    </form>
  );
}
