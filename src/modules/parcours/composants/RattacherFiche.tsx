"use client";

import { useContext, useEffect, useState, useTransition } from "react";
import { AlertTriangle, Link2 } from "lucide-react";
import { chercherFiches, rattacherCandidature } from "../donnees/actions";
import type { FicheProposee } from "../donnees/rattachement";
import { Annonce } from "./annonce";
import { Dialogue } from "./Dialogue";
import { CHAMP, PRINCIPAL, SECONDAIRE, dateFr } from "./styles";

/** « Rattacher à une fiche existante » : candidat dont la fiche a été créée, ou reprise, sans passer par « Préparer l'embauche ». */
export function RattacherFiche({ candidature, nom }: { candidature: number; nom: string }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button type="button" className={SECONDAIRE} aria-label={`Rattacher ${nom} à une fiche existante`} onClick={() => setOuvert(true)}>
        <Link2 size={16} aria-hidden="true" /> Rattacher à une fiche existante
      </button>
      {ouvert && <Choix candidature={candidature} nom={nom} fermer={() => setOuvert(false)} />}
    </>
  );
}

function Choix({ candidature, nom, fermer }: { candidature: number; nom: string; fermer: () => void }) {
  const annoncer = useContext(Annonce);
  const [saisie, setSaisie] = useState("");
  const [fiches, setFiches] = useState<FicheProposee[] | null>(null);
  const [choisie, setChoisie] = useState<number | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  // Sans saisie : fiches au même nom. Seule la réponse à la dernière saisie est affichée.
  useEffect(() => {
    let actuel = true;
    const t = setTimeout(
      () =>
        chercherFiches(candidature, saisie).then(
          (r) => {
            if (!actuel) return;
            setFiches(r);
            setChoisie((c) => (r.some((f) => f.id === c) ? c : null));
          },
          () => actuel && setErreur("La recherche n'a pas répondu. Réessayez."),
        ),
      saisie ? 250 : 0,
    );
    return () => {
      actuel = false;
      clearTimeout(t);
    };
  }, [candidature, saisie]);

  const fiche = fiches?.find((f) => f.id === choisie);
  return (
    <Dialogue titre={`Rattacher ${nom} à une fiche existante`} enCours={enCours} fermer={fermer}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!fiche || enCours) return;
          setErreur(null);
          demarrer(async () => {
            const r = await rattacherCandidature(candidature, fiche.id).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer." }));
            if (r.ok) {
              annoncer(r.message);
              fermer();
            } else setErreur(r.erreur);
          });
        }}
      >
        <p className="text-texte-2">La candidature n° {candidature} quitte la liste « à embaucher ». La fiche et son contrat ne sont pas modifiés.</p>
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Nom ou matricule du salarié</span>
          <input type="search" autoFocus maxLength={80} autoComplete="off" className={CHAMP} value={saisie} onChange={(e) => setSaisie(e.target.value)} />
        </label>
        <fieldset className="max-h-64 space-y-2 overflow-y-auto">
          <legend className="mb-1 text-xs text-texte-2">{saisie ? "Résultats (10 au plus)" : "Fiches au même nom"}</legend>
          {fiches === null ? (
            <p role="status">Recherche…</p>
          ) : fiches.length === 0 ? (
            <p role="status">{saisie ? "Aucune fiche trouvée." : "Aucune fiche au même nom : cherchez par nom ou matricule."}</p>
          ) : (
            fiches.map((f) => (
              <label key={f.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-bord p-3 hover:bg-surface-2">
                <input type="radio" name="fiche" className="mt-1.5" checked={choisie === f.id} onChange={() => setChoisie(f.id)} />
                <span>
                  <span className="font-medium">{f.nom}</span> · matricule {f.id}
                  <span className="block text-texte-2">
                    {f.poste} · {f.service} · {f.sortie ? `sorti(e) le ${dateFr(f.sortie)}` : `arrivée le ${dateFr(f.arrivee)}`}
                  </span>
                </span>
              </label>
            ))
          )}
        </fieldset>
        {fiche && !fiche.memeNom && (
          <p className="flex items-start gap-2 rounded-xl border border-alerte/50 bg-alerte/10 p-3">
            <AlertTriangle size={16} aria-hidden="true" className="mt-1 shrink-0 text-alerte" /> Le nom de cette fiche est différent de celui du candidat : vérifiez qu&apos;il s&apos;agit de la même personne.
          </p>
        )}
        {fiche?.sortie && (
          <p className="flex items-start gap-2 rounded-xl border border-alerte/50 bg-alerte/10 p-3">
            <AlertTriangle size={16} aria-hidden="true" className="mt-1 shrink-0 text-alerte" /> Ce salarié est sorti : ajoutez aussi sa nouvelle période dans ses contrats.
          </p>
        )}
        {erreur && <p role="alert" className="rounded-xl border border-erreur/50 bg-erreur/10 p-3">{erreur}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" disabled={enCours} className={SECONDAIRE} onClick={fermer}>Fermer</button>
          <button type="submit" disabled={!fiche || enCours} className={PRINCIPAL}>{enCours ? "Enregistrement" : "Rattacher"}</button>
        </div>
      </form>
    </Dialogue>
  );
}
