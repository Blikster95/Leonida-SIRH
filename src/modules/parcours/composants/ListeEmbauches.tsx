"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, CalendarClock, Unlink, UserX } from "lucide-react";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { annulerEmbauche, detacherCandidature, reporterArrivee, type ResultatEmbauche } from "../donnees/actions";
import type { Embauche } from "../donnees/embauches";
import { Annonce } from "./annonce";
import { Dialogue } from "./Dialogue";
import { LienActivation } from "./LienActivation";
import { CHAMP, PRINCIPAL, SECONDAIRE, dateFr } from "./styles";

type Choix = { type: "reporter" | "annuler" | "detacher"; embauche: Embauche };

/** Embauches à venir (reportables et annulables jusqu'à la veille) et arrivées récentes. */
export function ListeEmbauches({ embauches, aujourdhui, estAdmin, lienCandidature, children }: {
  embauches: Embauche[];
  aujourdhui: string;
  estAdmin: boolean;
  /** Début de l'adresse d'une candidature ; null si le compte n'ouvre pas le pilotage du Recrutement. */
  lienCandidature: string | null;
  /** Candidats à embaucher, sous l'alerte. */
  children: React.ReactNode;
}) {
  const [choix, setChoix] = useState<Choix | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const ouvrir = (c: Choix) => {
    setMessage(null);
    setChoix(c);
  };
  const sections = [
    { titre: "Arrivées à venir", vide: "Aucune arrivée prévue.", lignes: embauches.filter((e) => e.aVenir) },
    { titre: "Arrivées récentes et comptes à activer", vide: null, lignes: embauches.filter((e) => !e.aVenir) },
  ];
  const aVerifier = embauches.filter((e) => e.revenue);
  return (
    <div className="space-y-6">
      {aVerifier.length > 0 && (
        <section aria-labelledby="titre-a-verifier" className="rounded-2xl border border-alerte/50 bg-alerte/10 p-4 text-sm">
          <h3 id="titre-a-verifier" className="flex items-center gap-2 font-medium">
            <AlertTriangle size={16} aria-hidden="true" className="text-alerte" /> Candidatures modifiées après la création de la fiche ({aVerifier.length})
          </h3>
          <ul className="mt-2 space-y-1">
            {aVerifier.map(({ id, nom, aVenir, revenue: k }) => k && (
              <li key={id}>
                <strong className="font-medium">{nom}</strong> (matricule {id}) : la candidature n° {k.actuelle} a été{" "}
                {k.refusee ? `refusée le ${dateFr(k.le)}` : `rouverte, à l'étape « ${k.etape} » depuis le ${dateFr(k.le)}`}.{" "}
                {lienCandidature && <Link href={`${lienCandidature}${k.actuelle}`} className="text-accent underline underline-offset-2">Voir la candidature</Link>}
                {!aVenir && " Cette personne est déjà arrivée."}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-texte-2">Les fiches n&apos;ont pas été modifiées. Si l&apos;embauche n&apos;a plus lieu, annulez-la jusqu&apos;à la veille de l&apos;arrivée.</p>
        </section>
      )}
      <Annonce.Provider value={setMessage}>{children}</Annonce.Provider>
      <p role="status" className={message ? "sticky top-16 z-10 rounded-xl border border-bord bg-surface-2 p-3 text-sm" : "sr-only"}>{message}</p>
      {sections.map(({ titre, vide, lignes }) =>
        lignes.length === 0 && vide === null ? null : (
          <section key={titre} aria-label={titre} data-tour={vide === null ? "parcours-recentes" : "parcours-a-venir"}>
            <h3 className="mb-2 text-sm font-medium">{titre} ({lignes.length})</h3>
            {lignes.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-10 text-center text-sm text-texte-2">{vide}</p>
            ) : (
              <ul className="divide-y divide-bord rounded-2xl border border-bord bg-surface">
                {lignes.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
                    <div className="min-w-0">
                      <p className="font-medium">
                        <Link href={`/administration/contrats/${e.id}`} className="hover:underline">{e.nom}</Link>{" "}
                        <span className="text-sm font-normal text-texte-2">· matricule {e.id}</span>
                      </p>
                      <p className="text-sm text-texte-2">{e.poste} · {e.service} · {e.contrat}{e.fin && ` jusqu'au ${dateFr(e.fin)}`}</p>
                      <p className="break-all text-sm text-texte-2">{e.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-sm">
                        Arrivée le <strong className="font-medium">{dateFr(e.arrivee)}</strong>
                        {e.initiale && <span className="block text-xs text-texte-2">Initialement prévue le {dateFr(e.initiale)}</span>}
                      </p>
                      {e.modifiable && (
                        <>
                          <button type="button" className={SECONDAIRE} aria-label={`Reporter l'arrivée de ${e.nom}`} onClick={() => ouvrir({ type: "reporter", embauche: e })}>
                            <CalendarClock size={16} aria-hidden="true" /> Reporter l&apos;arrivée
                          </button>
                          <button type="button" className={`${SECONDAIRE} hover:text-erreur`} aria-label={`Annuler l'embauche de ${e.nom}`} onClick={() => ouvrir({ type: "annuler", embauche: e })}>
                            <UserX size={16} aria-hidden="true" /> Annuler l&apos;embauche
                          </button>
                        </>
                      )}
                      {e.rattachee && (
                        <button type="button" className={SECONDAIRE} aria-label={`Détacher la candidature n° ${e.rattachee} de ${e.nom}`} onClick={() => ouvrir({ type: "detacher", embauche: e })}>
                          <Unlink size={16} aria-hidden="true" /> Détacher la candidature
                        </button>
                      )}
                    </div>
                    <div className="w-full" data-tour="parcours-lien">
                      <LienActivation id={e.id} nom={e.nom} role={e.role} estAdmin={estAdmin} {...e.activation} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ),
      )}
      {choix && (
        <Modale
          key={`${choix.type}-${choix.embauche.id}`}
          {...choix}
          aujourdhui={aujourdhui}
          fermer={() => setChoix(null)}
          reussi={(m) => {
            setChoix(null);
            setMessage(m);
          }}
        />
      )}
    </div>
  );
}

const TITRES: Record<Choix["type"], (nom: string) => string> = {
  reporter: (nom) => `Reporter l'arrivée de ${nom}`,
  annuler: (nom) => `Annuler l'embauche de ${nom} ?`,
  detacher: (nom) => `Détacher la candidature de ${nom} ?`,
};

function Modale({ type, embauche, aujourdhui, fermer, reussi }: Choix & { aujourdhui: string; fermer: () => void; reussi: (message: string) => void }) {
  const [date, setDate] = useState(embauche.arrivee);
  const [fin, setFin] = useState(embauche.fin ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const valider = () => {
    if (enCours) return;
    setErreur(null);
    demarrer(async () => {
      const envoi = type === "reporter" ? reporterArrivee(embauche.id, date, fin) : type === "annuler" ? annulerEmbauche(embauche.id) : detacherCandidature(embauche.id);
      const r: ResultatEmbauche = await envoi.catch(() => ({
        ok: false,
        erreur: "Le serveur n'a pas répondu. Rechargez la page avant de recommencer.",
      }));
      if (r.ok) reussi(r.message);
      else setErreur(r.erreur);
    });
  };

  return (
    <Dialogue titre={TITRES[type](embauche.nom)} enCours={enCours} fermer={fermer}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          valider();
        }}
      >
        {type === "reporter" ? (
          <>
            <p className="text-texte-2">La fiche, le contrat (période d&apos;essai comprise) et la protection sociale changent ensemble.</p>
            <label className="block">
              <span className="mb-1 block text-xs text-texte-2">Nouvelle date d&apos;arrivée</span>
              <input type="date" required min={aujourdhui} className={CHAMP} value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            {embauche.contrat !== "CDI" && (
              <label className="block">
                <span className="mb-1 block text-xs text-texte-2">Date de fin de contrat (à ajuster si besoin)</span>
                <input type="date" min={date || undefined} className={CHAMP} value={fin} onChange={(e) => setFin(e.target.value)} />
              </label>
            )}
            {date === aujourdhui && <p className="text-xs text-texte-2">Arrivée aujourd&apos;hui : elle ne pourra plus être ni reportée ni annulée.</p>}
          </>
        ) : type === "detacher" ? (
          <p className="text-texte-2">Le candidat revient dans la liste « à embaucher ». La fiche (matricule {embauche.id}) n&apos;est pas modifiée.</p>
        ) : (
          <p className="text-texte-2">
            La fiche (matricule {embauche.id}), le contrat, la protection sociale et le dossier déjà saisi sont supprimés définitivement. Le matricule ne sera pas réutilisé.
          </p>
        )}
        {erreur && (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3">
            <AlertTriangle size={16} aria-hidden="true" className="mt-1 shrink-0 text-erreur" /> {erreur}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" autoFocus={type !== "reporter"} disabled={enCours} className={SECONDAIRE} onClick={fermer}>
            {type === "annuler" ? "Garder l'embauche" : "Fermer"}
          </button>
          <button type="submit" disabled={enCours} className={type !== "annuler" ? PRINCIPAL : `${SECONDAIRE} border-erreur/60 text-erreur`}>
            {enCours ? "Enregistrement" : type === "reporter" ? "Enregistrer les dates" : type === "detacher" ? "Détacher" : "Supprimer la fiche"}
          </button>
        </div>
      </form>
    </Dialogue>
  );
}
