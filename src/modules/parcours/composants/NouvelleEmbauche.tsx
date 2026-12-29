"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, LoaderCircle, UserPlus, UserX } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import type { Homonyme, ListesEmbauche, SaisieEmbauche } from "@/workflows/embauche";
import { creerEmbauche, simulerEssai, suggererEmail, type EssaiSimule } from "../donnees/actions";
import type { Preremplissage } from "../donnees/preremplissage";
import { GenererContrat } from "./GenererContrat";
import { LienActivation } from "./LienActivation";
import { CHAMP, PRINCIPAL, SECONDAIRE, dateFr } from "./styles";

type Rattachable = ListesEmbauche["managers"][number];

/** Formulaire « Nouvelle embauche », vide ou prérempli depuis une candidature : fiche, premier contrat et protection sociale, créés ensemble. */
export function NouvelleEmbauche({
  listes,
  aujourdhui,
  estAdmin,
  prefill,
  indisponible,
}: {
  listes: ListesEmbauche;
  aujourdhui: string;
  estAdmin: boolean;
  prefill?: Preremplissage;
  /** Candidature demandée déjà transformée en fiche, ou plus « Recrutement finalisé ». */
  indisponible: boolean;
}) {
  const [v, setV] = useState<SaisieEmbauche>({
    nom: "",
    prenom: "",
    date_naissance: "",
    email: "",
    email_perso: "",
    telephone_perso: "",
    profil_acces: "COLLABORATEUR",
    type_contrat: "CDI",
    date_debut: "",
    date_fin: "",
    code_service: "",
    intitule_poste: "",
    categorie: "EMPLOYE",
    statut_cadre: "NON_CADRE",
    niveau_classification: listes.classifications.EMPLOYE[0],
    cycle_travail: listes.cycles[0]?.code ?? "",
    etp: "1.00",
    salaire_brut: "",
    lieu_travail: "",
    manager_id: "",
    rh_referent_id: "",
    rrh_referent_id: "",
    solde_cp: "0",
    anciennete_manuelle: "",
    protection: listes.protection.parDefaut,
    ...prefill?.valeurs,
  });
  /** L'adresse a été saisie à la main : la proposition ne l'écrase plus. */
  const [emailLibre, setEmailLibre] = useState(false);
  const [propose, setPropose] = useState(prefill?.emailPropose ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  const [homonymes, setHomonymes] = useState<Homonyme[] | null>(null);
  const [cree, setCree] = useState<{ id: number; email: string } | null>(null);
  /** Lien créé depuis l'écran de réussite, que cette page ne relit pas. */
  const [lien, setLien] = useState<{ jusquAu: string; expire: boolean } | null>(null);
  const [enCours, demarrer] = useTransition();
  const demande = useRef(0);
  /** Fin de la période d'essai, calculée par le serveur avec la règle du contrat (ADP). */
  const [essai, setEssai] = useState<EssaiSimule | null>(null);
  const { type_contrat, date_debut, date_fin, categorie } = v;
  useEffect(() => {
    let actuel = true;
    simulerEssai({ type_contrat, date_debut, date_fin, categorie })
      .then((r) => actuel && setEssai(r))
      .catch(() => actuel && setEssai(null));
    return () => {
      actuel = false;
    };
  }, [type_contrat, date_debut, date_fin, categorie]);

  const maj = (champs: Partial<SaisieEmbauche>) => {
    setErreur(null);
    setHomonymes(null);
    setV((s) => ({ ...s, ...champs }));
  };

  const majProtection = (champs: Partial<SaisieEmbauche["protection"]>) => maj({ protection: { ...v.protection, ...champs } });

  const proposer = async () => {
    const n = ++demande.current;
    if (!v.prenom.trim() || !v.nom.trim()) return setPropose("");
    const adresse = await suggererEmail(v.prenom, v.nom).catch(() => "");
    // Seule la dernière réponse compte.
    if (n === demande.current) setPropose(adresse);
  };

  const envoyer = (confirme: boolean) => {
    if (enCours) return;
    setErreur(null);
    demarrer(async () => {
      const r = await creerEmbauche({ ...v, email: emailLibre ? v.email : "" }, confirme, prefill?.candidature ?? null).catch(() => ({
        ok: false as const,
        erreur: "Le serveur n'a pas répondu. Vérifiez dans la liste des embauches si la fiche existe avant de recommencer.",
      }));
      if (r.ok) setCree(r);
      else if ("homonymes" in r) setHomonymes(r.homonymes);
      else setErreur(r.erreur);
    });
  };

  if (cree) {
    return (
      <section aria-labelledby="titre-cree" data-saisie-en-cours className="rounded-2xl border border-bord bg-surface p-6">
        <h2 id="titre-cree" className="flex items-center gap-2 font-titre text-lg font-semibold" role="status">
          <CheckCircle2 size={20} aria-hidden="true" className="text-accent" /> Embauche enregistrée : matricule {cree.id}
        </h2>
        <p className="mt-2 text-sm text-texte-2">
          {nomPropre(v.prenom)} {nomPropre(v.nom)} arrive le {dateFr(v.date_debut)}. E-mail professionnel : <strong className="font-medium text-texte">{cree.email}</strong>.
          La fiche, le contrat et la protection sociale sont créés.
        </p>
        {(v.type_contrat === "CDI" || v.type_contrat === "CDD") && <GenererContrat salarie={cree.id} cdd={v.type_contrat === "CDD"} />}
        <p className="mb-3 mt-2 text-sm text-texte-2">
          Il reste à lui remettre un lien d&apos;activation, avec lequel choisir son mot de passe. Vous pourrez aussi le créer plus tard, depuis la liste des embauches.
        </p>
        <LienActivation id={cree.id} nom={`${nomPropre(v.prenom)} ${nomPropre(v.nom)}`} role={v.profil_acces} compte={false} lien={lien} change={setLien} estAdmin={estAdmin} />
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/parcours" className={PRINCIPAL}>Voir les embauches</Link>
          <Link href={`/administration/dossiers-personnels/${cree.id}`} className={SECONDAIRE}>Compléter le dossier personnel</Link>
          <Link href={`/administration/contrats/${cree.id}`} className={SECONDAIRE}>Ouvrir le contrat</Link>
        </div>
      </section>
    );
  }

  if (indisponible) {
    return (
      <section aria-labelledby="titre-indisponible" className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-14 text-center">
        <UserX size={28} className="mx-auto mb-3 text-texte-2" aria-hidden="true" />
        <h2 id="titre-indisponible" className="font-medium">Candidature indisponible</h2>
        <p className="mt-1 text-sm text-texte-2">Elle a déjà une fiche salarié, ou elle n&apos;est plus au statut « Recrutement finalisé ».</p>
        <Link href="/parcours" className={`${SECONDAIRE} mt-5`}>Voir les embauches</Link>
      </section>
    );
  }

  const postes = listes.postes[v.code_service] ?? [];
  const duService = listes.managers.filter((m) => m.code_service === v.code_service);
  const autres = listes.managers.filter((m) => m.code_service !== v.code_service);
  const { protection: refs } = listes;
  const p = v.protection;
  const adhesions = Object.entries(refs.adhesions);
  const codes = (liste: { code: string; libelle: string }[]) => liste.map((x): [string, string] => [x.code, x.libelle]);
  const libelleService = (code: string) => listes.services.find((s) => s.code === code)?.libelle ?? code;

  return (
    <form
      data-saisie-en-cours={prefill || v.nom || v.prenom ? true : undefined}
      aria-labelledby="titre-nouvelle"
      onSubmit={(e) => {
        e.preventDefault();
        envoyer(false);
      }}
      className="space-y-5 [&_input]:scroll-my-28 [&_select]:scroll-my-28"
    >
      <div>
        <Link href="/parcours" className="inline-flex items-center gap-1 text-sm text-texte-2 hover:text-texte">
          <ArrowLeft size={16} aria-hidden="true" /> Embauches
        </Link>
        <h2 id="titre-nouvelle" className="mt-2 font-titre text-xl font-semibold">
          {prefill ? `Préparer l'embauche de ${v.prenom} ${nomPropre(v.nom)}` : "Nouvelle embauche"}
        </h2>
        <p className="mt-1 text-sm text-texte-2">
          {prefill ? `Prérempli depuis la candidature n° ${prefill.candidature} : complétez et vérifiez.` : "Hors Recrutement."} La fiche, le premier contrat et la protection sociale sont créés ensemble. Les champs marqués * sont obligatoires.
        </p>
        <p className="mt-1 text-sm text-texte-2">Valeurs proposées par défaut, à vérifier : catégorie, classification, statut, cycle et temps de travail.</p>
        {prefill && prefill.aVerifier.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 rounded-xl border border-alerte/50 bg-alerte/10 py-3 pl-8 pr-4 text-sm">
            {prefill.aVerifier.map((t) => <li key={t}>{t}</li>)}
          </ul>
        )}
      </div>

      <Bloc titre="Identité" tour="parcours-identite">
        <Champ libelle="Prénom *">
          <input required maxLength={80} autoComplete="off" className={CHAMP} value={v.prenom} onChange={(e) => maj({ prenom: e.target.value })} onBlur={proposer} />
        </Champ>
        <Champ libelle="Nom *">
          <input required maxLength={80} autoComplete="off" className={CHAMP} value={v.nom} onChange={(e) => maj({ nom: e.target.value })} onBlur={proposer} />
        </Champ>
        <Champ libelle="Date de naissance *">
          <input type="date" required max={aujourdhui} className={CHAMP} value={v.date_naissance} onChange={(e) => maj({ date_naissance: e.target.value })} />
        </Champ>
        <Champ large libelle="E-mail professionnel" aide={emailLibre ? "Laissez vide pour revenir à l'adresse proposée." : "Proposé d'après le nom, modifiable. C'est l'identifiant de connexion."}>
          <input
            type="email"
            maxLength={120}
            autoComplete="off"
            placeholder={`prenom.nom${listes.domaine}`}
            className={CHAMP}
            value={emailLibre ? v.email : propose}
            onChange={(e) => {
              setEmailLibre(e.target.value !== "");
              maj({ email: e.target.value });
            }}
          />
        </Champ>
        <Champ libelle="E-mail personnel" aide="Enregistré dans le dossier personnel.">
          <input type="email" maxLength={120} autoComplete="off" className={CHAMP} value={v.email_perso} onChange={(e) => maj({ email_perso: e.target.value })} />
        </Champ>
        <Champ libelle="Téléphone personnel">
          <input type="tel" maxLength={21} autoComplete="off" className={CHAMP} value={v.telephone_perso} onChange={(e) => maj({ telephone_perso: e.target.value })} />
        </Champ>
      </Bloc>

      <Bloc titre="Arrivée et contrat" tour="parcours-contrat">
        <Champ libelle="Type de contrat *">
          <select
            className={CHAMP}
            value={v.type_contrat}
            onChange={(e) => {
              const type_contrat = e.target.value as SaisieEmbauche["type_contrat"];
              maj({ type_contrat, date_fin: type_contrat === "CDI" ? "" : v.date_fin });
            }}
          >
            {listes.typesContrat.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Champ>
        <Champ libelle="Date d'arrivée *" aide={v.date_debut && v.date_debut <= aujourdhui ? "Arrivée déjà atteinte : l'embauche ne pourra être ni reportée ni annulée." : undefined}>
          <input type="date" required className={CHAMP} value={v.date_debut} onChange={(e) => maj({ date_debut: e.target.value })} />
        </Champ>
        <Champ libelle="Date d'ancienneté" aide={v.anciennete_manuelle ? "Reprise d'ancienneté. Videz le champ pour revenir à la date d'arrivée." : "Égale à la date d'arrivée, modifiable."}>
          <input
            type="date"
            max={v.date_debut || undefined}
            className={CHAMP}
            value={v.anciennete_manuelle || v.date_debut}
            onChange={(e) => maj({ anciennete_manuelle: e.target.value === v.date_debut ? "" : e.target.value })}
          />
        </Champ>
        {v.type_contrat !== "CDI" && (
          <Champ
            libelle="Date de fin de contrat"
            alerte={!v.date_fin}
            aide={v.date_fin ? undefined : "Aucune date de fin : à laisser vide seulement pour un contrat sans terme précis."}
          >
            <input type="date" min={v.date_debut || undefined} className={CHAMP} value={v.date_fin} onChange={(e) => maj({ date_fin: e.target.value })} />
          </Champ>
        )}
        <Champ libelle="Cycle de travail (GTA) *">
          <Liste valeur={v.cycle_travail} choix={listes.cycles.map((c) => [c.code, c.libelle])} onChange={(cycle_travail) => maj({ cycle_travail })} />
        </Champ>
        <Champ libelle="Temps de travail (ETP) *">
          <input type="number" required inputMode="decimal" step="0.01" min="0.01" max="1" className={CHAMP} value={v.etp} onChange={(e) => maj({ etp: e.target.value })} />
        </Champ>
        <Champ libelle="Salaire brut mensuel (€) *">
          <input required inputMode="decimal" placeholder="ex. 2 850,00" className={CHAMP} value={v.salaire_brut} onChange={(e) => maj({ salaire_brut: e.target.value })} />
        </Champ>
        <Champ libelle="Solde de congés payés de départ (jours)">
          <input inputMode="decimal" className={CHAMP} value={v.solde_cp} onChange={(e) => maj({ solde_cp: e.target.value })} />
        </Champ>
      </Bloc>

      <Bloc titre="Poste et rattachement" tour="parcours-poste">
        <Champ libelle="Service *">
          <Liste requis vide="Choisir un service" valeur={v.code_service} choix={listes.services.map((s) => [s.code, s.libelle === s.code ? s.code : `${s.libelle} (${s.code})`])} onChange={(code_service) => maj({ code_service, intitule_poste: "" })} />
        </Champ>
        <Champ libelle="Poste *">
          <Liste requis vide={v.code_service ? "Choisir un poste" : "Choisissez d'abord un service"} valeur={v.intitule_poste} choix={postes.map((p) => [p, p])} onChange={(intitule_poste) => maj({ intitule_poste })} />
        </Champ>
        <Champ libelle="Catégorie professionnelle *" aide={essai ? `Période d'essai : ${essai.fin ? `jusqu'au ${dateFr(essai.fin)}, ` : ""}${essai.regle}.` : undefined}>
          <Liste
            valeur={v.categorie}
            choix={Object.entries(listes.categories)}
            onChange={(c) => {
              const categorie = c as SaisieEmbauche["categorie"];
              maj({ categorie, statut_cadre: categorie === "CADRE" ? "CADRE" : "NON_CADRE", niveau_classification: listes.classifications[categorie][0] });
            }}
          />
        </Champ>
        <Champ libelle="Classification *">
          <Liste valeur={v.niveau_classification} choix={listes.classifications[v.categorie].map((c) => [c, c])} onChange={(niveau_classification) => maj({ niveau_classification })} />
        </Champ>
        <Champ libelle="Statut *">
          <Liste valeur={v.statut_cadre} choix={Object.entries(listes.statuts)} onChange={(s) => maj({ statut_cadre: s as SaisieEmbauche["statut_cadre"] })} />
        </Champ>
        <Champ libelle="Lieu de travail">
          <Liste vide="Non renseigné" valeur={v.lieu_travail} choix={listes.lieux.map((l) => [l, l])} onChange={(lieu_travail) => maj({ lieu_travail })} />
        </Champ>
        <Champ libelle="Manager">
          <select className={CHAMP} value={v.manager_id} onChange={(e) => maj({ manager_id: e.target.value })}>
            <option value="">Aucun manager</option>
            {duService.length > 0 && <Groupe titre={libelleService(v.code_service)} personnes={duService} />}
            {autres.length > 0 && <Groupe titre={duService.length ? "Autres services" : "Tous les services"} personnes={autres} />}
          </select>
        </Champ>
        <Champ libelle="RH référent">
          <Liste vide="Non renseigné" valeur={v.rh_referent_id} choix={listes.rh.map(option)} onChange={(rh_referent_id) => maj({ rh_referent_id })} />
        </Champ>
        <Champ libelle="RRH référent">
          <Liste vide="Non renseigné" valeur={v.rrh_referent_id} choix={listes.rrh.map(option)} onChange={(rrh_referent_id) => maj({ rrh_referent_id })} />
        </Champ>
        <Champ libelle="Profil d'accès *" aide={estAdmin ? undefined : "Les profils Manager et Administrateur RH sont attribués par un administrateur RH."}>
          <Liste
            valeur={v.profil_acces}
            choix={[["COLLABORATEUR", "Collaborateur"], ...(estAdmin ? ([["MANAGER", "Manager"], ["RH_ADMIN", "Administrateur RH"]] as [string, string][]) : [])]}
            onChange={(p) => maj({ profil_acces: p as SaisieEmbauche["profil_acces"] })}
          />
        </Champ>
      </Bloc>

      <Bloc titre="Protection sociale" tour="parcours-protection">
        <Ligne>
          <Champ libelle="Mutuelle *">
            <Liste valeur={p.mutuelle} choix={adhesions} onChange={(mutuelle) => majProtection({ mutuelle })} />
          </Champ>
          {p.mutuelle === "ADHERENT" ? (
            <>
              <Champ libelle="Contrat mutuelle *">
                <Liste requis vide="Choisir un contrat" valeur={p.contrat_mutuelle} choix={codes(refs.mutuelle)} onChange={(contrat_mutuelle) => majProtection({ contrat_mutuelle, option_mutuelle: "" })} />
              </Champ>
              {refs.mutuelle.find((m) => m.code === p.contrat_mutuelle)?.avec_option && (
                <Champ libelle="Option *">
                  <Liste requis vide="Choisir une option" valeur={p.option_mutuelle} choix={Object.entries(refs.options)} onChange={(option_mutuelle) => majProtection({ option_mutuelle })} />
                </Champ>
              )}
            </>
          ) : (
            <Champ libelle="Motif de non-adhésion *">
              <Liste requis vide="Choisir un motif" valeur={p.motif_dispense} choix={codes(refs.motifsDispense)} onChange={(motif_dispense) => majProtection({ motif_dispense })} />
            </Champ>
          )}
        </Ligne>
        <Ligne>
          <Champ libelle="Prévoyance *">
            <Liste valeur={p.prevoyance} choix={adhesions} onChange={(prevoyance) => majProtection({ prevoyance })} />
          </Champ>
          {p.prevoyance === "ADHERENT" && (
            <Champ libelle="Formule de prévoyance *">
              <Liste requis vide="Choisir une formule" valeur={p.formule_prevoyance} choix={codes(refs.prevoyance)} onChange={(formule_prevoyance) => majProtection({ formule_prevoyance })} />
            </Champ>
          )}
        </Ligne>
        <p className="text-xs text-texte-2 sm:col-span-2 lg:col-span-3">Couverture à partir de la date d&apos;arrivée. Les ayants droit s&apos;ajoutent ensuite dans « Protection sociale », une fois le dossier personnel complété.</p>
      </Bloc>

      {/* Toujours à l'écran : création, message de refus et homonymes à confirmer. */}
      <div className="sticky bottom-0 z-10 -mx-4 max-h-[60dvh] space-y-3 overflow-y-auto border-t border-bord bg-fond px-4 py-3">
        {erreur && (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
            <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" /> {erreur}
          </p>
        )}
        {homonymes && (
          <div role="alert" className="rounded-xl border border-alerte/50 bg-alerte/10 p-4 text-sm">
            <p className="font-medium">Cette personne existe peut-être déjà : même nom et même date de naissance. Rien n&apos;a été enregistré.</p>
            <ul className="mt-2 space-y-1">
              {homonymes.map((h) => (
                <li key={h.id}>
                  {h.prenom} {h.nom}, matricule {h.id}, {h.poste},{" "}
                  {h.sorti && h.fin ? `sorti(e) le ${dateFr(h.fin)}` : `${h.embauche > aujourdhui ? "arrivée prévue" : "en poste depuis"} le ${dateFr(h.embauche)}`}.{" "}
                  <Link href={`/administration/contrats/${h.id}`} className="text-accent underline underline-offset-2">
                    {h.sorti ? "Ajouter une période sur son ancienne fiche" : "Ouvrir sa fiche"}
                  </Link>
                </li>
              ))}
            </ul>
            {prefill && (
              <p className="mt-2">Si c&apos;est la même personne, retournez à la liste et utilisez « Rattacher à une fiche existante ».</p>
            )}
            <button type="button" disabled={enCours} onClick={() => envoyer(true)} className={`${SECONDAIRE} mt-3 bg-surface`}>
              C&apos;est une autre personne : créer la fiche
            </button>
          </div>
        )}

        <div data-tour="parcours-creer" className="flex flex-wrap gap-3">
          <button type="submit" disabled={enCours} className={PRINCIPAL}>
            {enCours ? <LoaderCircle size={16} aria-hidden="true" className="animate-spin" /> : <UserPlus size={16} aria-hidden="true" />}
            {enCours ? "Création en cours" : "Créer l'embauche"}
          </button>
          <Link href="/parcours" className={SECONDAIRE}>Abandonner</Link>
        </div>
      </div>
    </form>
  );
}

const option = (r: Rattachable): [string, string] => [String(r.id), `${r.prenom} ${nomPropre(r.nom)} · ${r.intitule_poste}`];

function Groupe({ titre, personnes }: { titre: string; personnes: Rattachable[] }) {
  return (
    <optgroup label={titre}>
      {personnes.map(option).map(([id, libelle]) => <option key={id} value={id}>{libelle}</option>)}
    </optgroup>
  );
}

function Liste({ valeur, choix, onChange, vide, requis }: { valeur: string; choix: [string, string][]; onChange: (v: string) => void; vide?: string; requis?: boolean }) {
  return (
    <select className={CHAMP} required={requis} value={valeur} onChange={(e) => onChange(e.target.value)}>
      {vide !== undefined && <option value="">{vide}</option>}
      {choix.map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
    </select>
  );
}

function Bloc({ titre, tour, children }: { titre: string; tour: string; children: React.ReactNode }) {
  return (
    <fieldset data-tour={tour} className="grid gap-x-5 gap-y-4 rounded-2xl border border-bord bg-surface p-5 sm:grid-cols-2 lg:grid-cols-3">
      <legend className="px-1 text-sm font-medium">{titre}</legend>
      {children}
    </fieldset>
  );
}

/** Champs d'un même sujet, sur leur propre ligne du bloc. */
function Ligne({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-x-5 gap-y-4 sm:col-span-2 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-3">{children}</div>;
}

function Champ({ libelle, aide, alerte, large, children }: { libelle: string; aide?: string; /** Aide à lire avant d'enregistrer. */ alerte?: boolean; large?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block min-w-0 ${large ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block text-xs text-texte-2">{libelle}</span>
      {children}
      {aide && <span className={`mt-1 block text-xs ${alerte ? "text-alerte" : "text-texte-2"}`}>{aide}</span>}
    </label>
  );
}
