"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, LogOut } from "lucide-react";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import type { SalarieSortant } from "@/workflows/sortie";
import { enregistrerSortie } from "../donnees/actionsSortie";
import { MOTIFS_SORTIE, correspondSalarie, estMotifSortie, motifPossible, ouvrePreavis } from "../donnees/reglesSortie";
import { Dialogue } from "./Dialogue";
import { CHAMP, PRINCIPAL, SECONDAIRE, dateFr } from "./styles";

/** Bouton « Effectuer une fin de contrat » et son formulaire. */
export function SortieFinContrat({ salaries, aujourdhui }: { salaries: SalarieSortant[]; aujourdhui: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [reussite, setReussite] = useState<{ message: string; fin: string } | null>(null);
  return (
    <>
      <button
        type="button"
        data-tour="parcours-sortie-bouton"
        className={PRINCIPAL}
        onClick={() => {
          setReussite(null);
          setOuvert(true);
        }}
      >
        <LogOut size={16} aria-hidden="true" /> Effectuer une fin de contrat
      </button>
      <p role="status" className={reussite ? "mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-bord bg-surface-2 p-3 text-sm" : "sr-only"}>
        {reussite && (
          <>
            <CheckCircle2 size={16} aria-hidden="true" className="shrink-0 text-succes" /> {reussite.message}
            <LienSurvol href={`/parcours?onglet=sortie&sous=en-cours&annee=${reussite.fin.slice(0, 4)}`} className="text-accent underline underline-offset-2">Voir les sorties en cours</LienSurvol>
          </>
        )}
      </p>
      {ouvert && (
        <Formulaire
          salaries={salaries}
          aujourdhui={aujourdhui}
          fermer={() => setOuvert(false)}
          reussi={(r) => {
            setOuvert(false);
            setReussite(r);
          }}
        />
      )}
    </>
  );
}

function Formulaire({ salaries, aujourdhui, fermer, reussi }: {
  salaries: SalarieSortant[];
  aujourdhui: string;
  fermer: () => void;
  reussi: (r: { message: string; fin: string }) => void;
}) {
  const [saisie, setSaisie] = useState("");
  const [choisi, setChoisi] = useState<SalarieSortant | null>(null);
  const [motif, setMotif] = useState("");
  const [fin, setFin] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  // Rien n'est listé tant que rien n'est saisi ; ensuite, toutes les correspondances.
  const recherche = saisie.trim() !== "";
  const trouves = recherche ? salaries.filter((s) => correspondSalarie(s, saisie)) : [];
  const choisir = (s: SalarieSortant) => {
    setChoisi(s);
    if (estMotifSortie(motif) && !motifPossible(motif, s.fin)) setMotif("");
  };

  return (
    <Dialogue titre="Effectuer une fin de contrat" enCours={enCours} fermer={fermer}>
      <form
        className="space-y-4"
        data-saisie-en-cours=""
        onSubmit={(e) => {
          e.preventDefault();
          if (enCours) return;
          if (!choisi) return setErreur("Choisissez un salarié.");
          setErreur(null);
          demarrer(async () => {
            const r = await enregistrerSortie({ salarie: choisi.id, motif, fin }).catch(() => ({ ok: false as const, erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer." }));
            if (r.ok) reussi({ message: r.message, fin });
            else setErreur(r.erreur);
          });
        }}
      >
        {choisi ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-bord bg-surface-2 p-3">
            <Salarie s={choisi} />
            <button type="button" autoFocus disabled={enCours} className={SECONDAIRE} onClick={() => setChoisi(null)}>Changer</button>
          </div>
        ) : (
          <>
            <label className="block">
              <span className="mb-1 block text-xs text-texte-2">Salarié : nom, prénom ou matricule</span>
              <input type="search" autoFocus maxLength={80} autoComplete="off" className={CHAMP} value={saisie} onChange={(e) => setSaisie(e.target.value)}
                // Entrée choisit l'unique résultat au lieu d'envoyer un formulaire incomplet.
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  if (trouves.length === 1) choisir(trouves[0]);
                }}
              />
            </label>
            <div>
              <p role="status" className={recherche ? "mb-1 text-xs text-texte-2" : "sr-only"}>
                {!recherche ? "" : trouves.length === 0 ? "Aucun salarié trouvé." : `${trouves.length} salarié${trouves.length > 1 ? "s" : ""}`}
              </p>
              {trouves.length > 0 && <ul className="mb-2 max-h-64 space-y-2 overflow-y-auto overscroll-contain rounded-xl border border-bord p-2">
                {trouves.map((s) => (
                  <li key={s.id}>
                    <button type="button" className="w-full rounded-xl border border-bord p-3 text-left hover:bg-surface-2" onClick={() => choisir(s)}><Salarie s={s} /></button>
                  </li>
                ))}
              </ul>}
              <p className="text-xs text-texte-2">
                Absents de la liste : les salariés déjà sortis ou qui ont déjà une date de sortie (sauf CDD et alternance), et ceux sans contrat enregistré.
              </p>
            </div>
          </>
        )}
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Motif de sortie</span>
          <select required className={CHAMP} value={motif} onChange={(e) => setMotif(e.target.value)}>
            <option value="" disabled>Choisir un motif</option>
            {Object.entries(MOTIFS_SORTIE).map(([cle, libelle]) => estMotifSortie(cle) && motifPossible(cle, choisi?.fin ?? null) && <option key={cle} value={cle}>{libelle}</option>)}
          </select>
          {!choisi?.fin && <span className="mt-1 block text-xs text-texte-2">« Rupture anticipée » n&apos;est proposée que si le contrat a déjà une date de fin prévue.</span>}
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-texte-2">Date de fin de contrat (dernier jour)</span>
          <input type="date" required min={choisi?.debut} className={CHAMP} value={fin} onChange={(e) => setFin(e.target.value)} />
        </label>
        {choisi?.fin && <p className="text-texte-2">Fin prévue au contrat : {dateFr(choisi.fin)}. La nouvelle date doit être plus tôt ; l&apos;ancienne est rétablie si la sortie est annulée.</p>}
        {fin && fin < aujourdhui ? (
          <p className="flex items-start gap-2 rounded-xl border border-alerte/50 bg-alerte/10 p-3">
            <AlertTriangle size={16} aria-hidden="true" className="mt-1 shrink-0 text-alerte" /> Cette date est passée : l&apos;accès du salarié est fermé aussitôt, et la sortie ne pourra pas être annulée ici.
          </p>
        ) : (
          fin && estMotifSortie(motif) && ouvrePreavis(motif) && <p className="text-texte-2">« Préavis en cours » sera posé dans la GTA du {dateFr(aujourdhui)} au {dateFr(fin)}.</p>
        )}
        {erreur && <p role="alert" className="rounded-xl border border-erreur/50 bg-erreur/10 p-3">{erreur}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" disabled={enCours} className={SECONDAIRE} onClick={fermer}>Fermer</button>
          <button type="submit" disabled={enCours || !choisi} className={PRINCIPAL}>{enCours ? "Enregistrement" : "Enregistrer la sortie"}</button>
        </div>
      </form>
    </Dialogue>
  );
}

const Salarie = ({ s }: { s: SalarieSortant }) => (
  <span className="min-w-0">
    <span className="font-medium">{s.nom}</span> · matricule {s.id}
    <span className="block text-texte-2">{s.poste} · {s.service} · {s.contrat}{s.fin && ` jusqu'au ${dateFr(s.fin)}`}</span>
  </span>
);
