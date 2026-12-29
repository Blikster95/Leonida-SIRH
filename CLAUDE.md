# Règle impérative

> Architecture modulaire stricte : Chaque onglet/module est isolé dans `src/modules/<nom-du-module>/`. À chaque nouveau prompt, interviens UNIQUEMENT dans le ou les dossiers de modules explicitement mentionnés par l'utilisateur. Ne modifie jamais les autres dossiers de modules existants, sauf pour enregistrer l'entrée du menu ou un workflow explicite. Ne fais JAMAIS de git push automatique : attends toujours la validation locale de l'utilisateur.

> Journalisation des prompts : À chaque nouvelle demande ou modification fonctionnelle de l'utilisateur, ajoute automatiquement à la fin de `HISTORIQUE_PROMPTS.md` la date, le titre court de la demande, le prompt exact tel qu'il a été envoyé, et un résumé en 2 lignes des fichiers ou fonctionnalités modifiés.

> Mise à jour des visites guidées et fiches d'utilisation : À chaque ajout, suppression ou modification d'un module, d'un onglet, d'un droit d'accès ou d'une fonctionnalité visible, mets automatiquement à jour les fichiers `fichesUtilisation*.ts` concernés (module modifié et `src/core/home/fichesUtilisationSirh.ts` si le changement impacte la navigation, les droits ou le périmètre global) ainsi que leurs miroirs Markdown dans `docs/FICHES_UTILISATION_*.md`.

> Maintenance des visites guidées : Tout ajout, renommage ou retrait d'onglet, d'écran, d'action clé ou de règle métier sur un module disposant d'une visite guidée doit mettre à jour dans le même lot ses repères `data-tour`, son fichier `fichesUtilisation.ts` et son miroir `docs/FICHES_UTILISATION_*.md`. (Les petits correctifs internes ou visuels ne nécessitent pas de mise à jour.)

> Registre des visites guidées : À chaque ajout, modification ou suppression d'un module avec visite guidée (nom, adresse, rôles), mets à jour `src/core/visiteGuidee/registre.ts` et le `fichesUtilisation.ts` du module. La dernière étape de la visite de l'accueil se construit seule à partir de ce registre. Défilement fluide, retour à l'onglet et à la position de départ : toujours par `src/core/visiteGuidee/defilement.ts` (un onglet s'ouvre par `remonterPuis`, l'écran de départ est rouvert avec `visite=1`).

Ce fichier est versionné : remplacer tout mot de passe, chaîne de connexion ou clé présent dans un prompt par `[MASQUÉ]`.

## Structure

- `src/core/` : socle commun uniquement (`db`, `auth`, `navigation`, `home`, `alertes`, `outils`, `securite`, `visiteGuidee`, `assistant`). Ne dépend d'aucun module.
  Helpers partagés : `enTransaction` (`@/core/db`, begin / commit / rollback / release) et, dans `@/core/outils`
  (purs, serveur et client), `aujourdhuiParis`, `idPositif`, `DATE_ISO`. Les réutiliser plutôt que les recopier dans un module.
- `src/modules/<nom>/` : un module hermétique par onglet. Il n'importe que lui-même, `src/core/` et `src/workflows/`.
  Son `index.ts` est sa seule porte d'entrée.
- `src/workflows/` : flux explicites reliant deux modules, via leurs `index.ts`.
- `src/app/` : routes imposées par Next.js, réduites à des réexports. Aucune logique ici.

`npm run lint` échoue si un import viole ces règles (`eslint-cloisonnement.mjs`).

## Ajouter un module

1. Créer `src/modules/<nom>/` avec son `index.ts`.
2. Créer la route dans `src/app/(app)/<route>/`, qui réexporte depuis `@/modules/<nom>`.
3. Ajouter l'entrée du menu dans `src/core/navigation/menu.ts`.
4. Vérifier l'identité et le rôle (`@/core/auth/session`) dans chaque lecture et écriture du module.

## Modules

| Module | Dossier | Route | Entrée de menu |
| --- | --- | --- | --- |
| Administration du personnel (ADP) | `src/modules/administration-personnel/` | `/administration/...` | entrée unique (`href`) dans `menu.ts` ; ses 4 onglets horizontaux y sont aussi déclarés (`onglets`), affichés par `CadreAdp` ; service RH et `RH_ADMIN` |
| Recrutement | `src/modules/recrutement/` | `/recrutement` | entrée unique (`href`) dans `menu.ts` |
| GTA | `src/modules/gta/` | `/gta` | entrée unique (`href`) dans `menu.ts` |
| Formation | `src/modules/formation/` | `/formation` | entrée unique (`href`) dans `menu.ts` ; sous-onglets en paramètres (`?onglet=`), voir `src/modules/formation/README.md` |
| Paramétrage (réservé `RH_ADMIN`) | `src/modules/parametrage/` | `/parametrage` | entrée unique (`href`) dans `menu.ts`, rôle `RH_ADMIN` |
| Communication (service RH et `RH_ADMIN`) | `src/modules/communication/` | `/communication/tickets`, `/communication/documents` | entrée unique (`href`) dans `menu.ts`, rôle `RH_ADMIN` + service `RH` |
| Vue globale (service RH et `RH_ADMIN` ; directeurs : tableau de bord ; managers d'une équipe : récapitulatif et tableau de bord de leur équipe directe) | `src/modules/vue-globale/` | `/vue-globale` (Import / Export, `?onglet=recapitulatif`, `?onglet=tableau`) | entrée unique (`href`) dans `menu.ts`, rôle `RH_ADMIN` + services `RH` et Direction + `equipe` (manager d'une équipe) ; visite guidée (`donnees/fichesUtilisation.ts`) sur les onglets du compte ; les repères `data-tour` de l'import et de l'export sont dans les composants de l'ADP ; droits de l'assistant : `vue-globale:tableau`, `tableau-equipe`, `recapitulatif-equipe` (`droitsFiches`) |
| Parcours (service RH et `RH_ADMIN`) | `src/modules/parcours/` | `/parcours` (Embauche, `?onglet=sortie`, `?onglet=integration`) | entrée unique (`href`) dans `menu.ts`, rôle `RH_ADMIN` + service `RH` ; « Embauche » (`?vue=nouvelle` : création) écrit la fiche par `src/workflows/embauche.ts` ; « Sortie » : `composants/Sortie*.tsx` (`&sous=en-cours` ou `sortis`, `&annee=`, `&mois=`) ; « Intégration » : `composants/Integration*.tsx` (`&salarie=<matricule>` : fiche) ; `/parcours/entretiens` : page du manager direct ; visite guidée (`donnees/fichesUtilisation.ts`) sur les écrans d'Embauche, de Sortie et sur la liste d'Intégration, qui n'écrivent rien à l'ouverture ; dans une fiche ouverte à d'autres profils, le nommer « module « Parcours » » (mot courant ailleurs, `acces.ts`) |

Communication (Suivi ticket, Suivi document) et Vue globale (Import en masse, Export) affichent des sections dont
les tables et Server Actions restent dans l'ADP (`adp_tickets`, `adp_documents`), via `src/workflows/briques-adp.ts`.
Le salarié ouvre et suit ses tickets dans « Mes échanges > Mes tickets » (`/mes-echanges/tickets`, page servie par l'ADP ; `?nouveau=demande` : formulaire ouvert),
« Nouvelle demande » de Communication (« Suivi ticket » seulement) ouvre le même formulaire sur place (`ModaleNouveauTicket`, par `NouvelleDemande` de `briques-adp.ts`),
et « Mon dossier » a 3 sous-onglets : Informations, Mes documents (`?onglet=documents`, en 3 vues `&vue=` : Synthèse par défaut, `demandes`, `depots`) et Mon espace (`?onglet=espace`, servi par Parcours, `src/workflows/mon-espace.ts`). Barre de sous-onglets
horizontale partagée : `OngletsHorizontaux` (`@/core/navigation/OngletsHorizontaux`). Les anciennes adresses
`/administration/tickets`, `/documents-salaries` et `/import-export` redirigent (notifications déjà envoyées).

« Mon dossier » (menu du profil, tous) et « Annuaire » (barre supérieure, `MANAGER` et `RH_ADMIN`) sont servis par l'ADP mais hors de ses onglets ;
adresses inchangées. ADP : la sélection du salarié vit dans l'adresse (`/administration/<onglet>/<matricule>?periode=N`), reprise par chaque onglet ;
visites guidées (ADP, Annuaire, Mon dossier) alimentées par `donnees/fichesUtilisation.ts`, en lecture seule : elles n'ouvrent jamais « Dossier personnel »
(écran de données personnelles, qui planifie la purge des dossiers échus) et `AcquitterLecture` n'acquitte rien pendant une visite ;
date d'embauche sans coupure et date de fin du récapitulatif : `emploiContinu` (`donnees/emploiContinu.ts`), à partir des périodes de contrat.

Recherche globale (Ctrl + K) : pages et mots-clés dans `src/core/navigation/commandes.ts` (`VUES`), à compléter avec tout nouvel onglet. Droits calculés en base par un module
(Formation, Recrutement) : `droitsRecherche` du module, transmis par `src/workflows/droits-recherche.ts` (`GET /api/recherche/droits`) à l'ouverture de la palette.

Formation, visite guidée : fiches et étapes dans `donnees/fichesUtilisation.ts`, écran affiché et droits dans `donnees/ecran.ts` (à tenir à jour avec toute nouvelle vue).
Un écran ouvert par la visite porte `visite=1` : ni automatisme, ni mémoire de filtres. Un écran qui appelle `tracerConsultation` a une fiche `adresse: null` : la visite ne l'ouvre jamais.
Recrutement : mêmes règles et mêmes fichiers ; `visite=1` y suspend la purge RGPD de l'écran de pilotage (`planifierConservation`), et `donnees/ecran.ts` décide aussi de l'onglet affiché.
Communication : mêmes règles et mêmes fichiers ; ses repères `data-tour` sont dans les composants de l'ADP affichés par `briques-adp.ts`. `visite=1` y suspend
l'acquittement des notifications (`SuiviDocuments`) ; le détail d'un ticket, qui en acquitte à l'ouverture, n'est jamais ouvert par la visite.

Import et export en masse : colonnes déclarées dans `src/modules/administration-personnel/donnees/configImportMasse.ts` (`CHAMPS_IMPORT`). Ajouter une colonne =
ajouter une entrée ; cases, matrice, contrôle, enregistrement et export en découlent. Donnée sensible : `sensible: true` (export en clair, tracé
`SENSITIVE_FIELD_REVEAL`, refusé sans trace). Une catégorie ajoutée à `CATEGORIES_IMPORT`
apparaît d'elle-même dans le filtre d'affichage (`FiltreCategories`, `@/core/navigation`, partagé avec le tableau de bord RH). Aucune case cochée à l'ouverture, hors clé obligatoire : matricule à l'import, « Identité » à l'export (`IDENTITE_EXPORT` : matricule, nom, prénom, ajoutés aussi par le serveur). Export sans salarié choisi :
les présents de la période (`presentsEntre`, `actionsExportMasse.ts`) dont chaque case cochée est renseignée (« Sortie » : date dans la période), données actuelles. Colonne « Sortie » (`sortie: true`) : écrite et lue par Parcours (`enregistrerSortieDans`, motif `LICENCIEMENT`, par
`src/workflows/sortie-masse.ts`, toujours en `import()`) ; contrôle à blanc `controlerFinsContrat` ; 2 colonnes à l'export (`export`). Fichiers Excel mis en forme : `telechargerClasseur` (`composants/classeurExcel.ts`, `exceljs`).

Tableau de bord RH (`/vue-globale?onglet=tableau`, `src/modules/vue-globale/`) : tous les filtres vivent dans l'adresse (`indicateur`, `graphique`, `service`,
`contrat`, `categorie`, `site`, `du`, `au`), validés par `resoudreFiltres` (`donnees/filtres.ts`) ; écran et exports passent par `lireTableauBord`. Nouvel indicateur :
`INDICATEURS` (`filtres.ts`) et `calculer` (`calculs.ts`, `vide` : message sans données). Sorties : `sortiesEntre`, d'après les dates de contrat, sans motif. Aucun salaire n'y est lu.
Accès aux onglets : `lireAccesVueGlobale` (`donnees/droits.ts`), seule règle, relue par chaque lecture et export ; elle donne le périmètre (`equipe` null : toute l'entreprise ; sinon les
subordonnés directs du compte connecté, jamais un identifiant venu du navigateur). Manager d'une équipe : `estManagerEquipe` (`@/core/auth/equipe`, profil `MANAGER` et au moins un subordonné direct
en poste), aussi pour le menu, la recherche (`equipe: true`) et le registre des visites. Import et Export : RH seulement. Tableau d'un manager : thèmes `themesDe` et indicateurs `indicateursDe` restreints (ni âge,
ni recrutement, formation, entretiens) ; un nouvel indicateur n'y entre que s'il se limite à l'équipe.
Exports tracés `EXPORT_DASHBOARD` (migration 0059), refusés sans trace. Bouton Excel d'une autre brique : `BoutonClasseur` (`briques-adp.ts`).
PDF : image PNG du graphique affiché, aux couleurs du thème clair (`composants/imageGraphique.ts`) ; un nouveau graphique garde le balisage `figure` / `figcaption` / `data-legende`.
Excel : graphique natif lié aux cellules (`Feuille.graphique`, `graphiqueExcel.ts` de l'ADP : OOXML ajouté au fichier d'`exceljs`, qui n'en crée pas) ; feuilles, formules et choix
du graphique dans `donnees/classeur.ts`, d'après `source` (répartition) et `calcul` (colonne déduite) de `calculs.ts`.
Indicateurs par thème : catalogue `THEMES` (`donnees/themes.ts`), catégories affichées et cases dans l'adresse (`themes`, `kpi` ; absent = tout, `aucun` = rien ; sans « Effectifs », l'analyse et ses exports sont masqués), absents des exports. Les thèmes autres que
« Effectifs » viennent de `src/workflows/indicateurs-globaux.ts` : une fonction `lireIndicateurs*` par module, exportée par son `index.ts`, qui commence par `verifierAccesIndicateursRh`
(`@/core/auth/indicateurs`, règle unique d'accès au tableau de bord) et ne renvoie que des totaux de toute l'entreprise : ni nom, ni filtre par service (un arrêt maladie désignerait une
personne), ni donnée de la 9-box. Seule la GTA accepte un `equipe` (absences de l'équipe directe du manager connecté). Module en erreur : son thème s'affiche « indisponible », sans bloquer la page. Nouvel indicateur : `THEMES`, puis `FORMATS` (`donnees/kpis.ts`).

Récapitulatif mensuel (`/vue-globale?onglet=recapitulatif`, service RH et `RH_ADMIN` ; manager : équipe directe) : calcul et tables dans la GTA (`lireRecapitulatifMensuel(mois, equipe)`, seule source ;
la GTA n'affiche plus ce tableau, elle y mène par un bouton), par `src/workflows/variables-mensuelles.ts` ; la Vue globale ne lit aucune table `gta_*`. Mois et cases dans l'adresse (`mois`, `services`, `colonnes` ; liste absente = tout,
`aucun` = rien) : `donnees/selectionRecapitulatif.ts`. Nouvelle colonne : `COLONNES`. Seuils des heures sup lus dans l'intitulé des tranches du Paramétrage (`majorations.ts` de la GTA), jamais
en dur. Exports tracés `EXPORT_MONTHLY_VARIABLES` (migration 0065), refusés sans trace.

Embauche (Parcours, migration 0060) : `creerEmbauche` crée fiche, premier contrat, protection sociale et suivi (`parcours_embauches`) dans une seule transaction. Matricule :
toujours `parcours_prochain_matricule()`, jamais `max + 1`. Date d'arrivée d'un futur salarié : la déplacer par `deplacerArrivee` (`donnees/embauche.ts` de l'ADP).
Candidature retenue (`lireCandidatsRetenus`, `verrouillerCandidatRetenu`, `src/modules/recrutement/donnees/embauches.ts`, en lecture seule) : une seule fiche, y compris après une fusion ;
refusée ou rouverte ensuite, elle est signalée dans Embauche, sans toucher à la fiche.
Fiche créée ou reprise sans la candidature : `rattacherCandidature` / `detacherCandidature` (`rattache_le`).
Compte d'une embauche (migration 0061, `src/core/auth/activation.ts`) : seulement par lien d'activation à usage unique (`/activation#<jeton>`, page publique ; empreinte seule en base, jeton jamais
journalisé). Lien d'un `MANAGER` ou d'un `RH_ADMIN` : `RH_ADMIN` seul. `npm run db:comptes` exclut toute fiche de `parcours_embauches`.
Annulation avant l'arrivée : `parcours_annuler_embauche`, pas `rgpd_supprimer_salarie`, qui toucherait aussi un homonyme ; tracée `EMPLOYEE_HIRE_CANCELLED` (migration 0062) dans la même transaction, sans nom. Contrôle d'un contrat : `ecriturePeriode.ts` de l'ADP.

Sortie (Parcours, migration 0063) : `enregistrerSortie` / `annulerSortie` (`donnees/actionsSortie.ts`) écrivent ensemble, par `src/workflows/sortie.ts`, la date de fin du contrat et de la fiche
(`donnees/sortie.ts` de l'ADP), le « Préavis en cours » de la GTA (type `PREAVIS`, `donnees/preavis.ts`), le suivi `parcours_sorties` et la trace `EMPLOYEE_EXIT_*` (sans nom ni motif).
La date en vigueur est toujours celle du contrat (`lireFinsContrat`, avenants compris) ; `date_fin_saisie` n'est qu'une trace. « Effective » se calcule, ne s'enregistre pas.
`PREAVIS` est une présence : à exclure de tout compte d'absences ; compatible avec toute demande, jamais proposé au salarié, jamais transmis à ses collègues. Nouveau type GTA : la liste SQL est aussi dans la 0018, rejouée.

Intégration (Parcours, migration `0064_parcours_integration.sql`, distincte de `0064_retrait_paie.sql`) : règles pures dans `donnees/reglesIntegration.ts` (`ELEMENTS`, `entretiensAttendus`), lectures dans `donnees/integration.ts`, écritures dans
`donnees/actionsIntegration.ts` (RH ; manager direct : `exigerManagerDirect` ; salarié : sa seule checklist, jamais un identifiant du navigateur). La fin d'essai fait foi dans le contrat (`essai.ts` de l'ADP, `lireEssais`, `renouvelerFinEssai` : CDI seul, une fois).
Durée d'essai selon le contrat : `finEssaiPrevue` (`reglesContrat.ts` de l'ADP), seule règle, reportée au jour ouvré suivant par `lireReport` (`finEssai.ts`, calendrier de la GTA par `src/workflows/jours-ouvres.ts`, en `import()`) ; côté navigateur, par une action serveur. Entretiens : jamais pour un CDD ; `programmerDans` dans la transaction, `prevenirManagers` après ; ouvrir un écran n'en crée aucun. Sans la migration, `integrationMigree` les ignore et l'embauche reste possible.
Rendez-vous de « Mon planning » (GTA) : lus par `src/workflows/rendez-vous-planning.ts` (en `import()`), jamais des `gta_demandes` ; non montrés aux collègues. Le déclencheur de la 0064 efface les alertes d'une fiche supprimée d'après leur lien : garder `lienIntegration` et `lienEntretien` identiques.

Contrats et avenants en PDF (migration `0065_documents_contractuels.sql`, distincte de `0065_audit_recapitulatif_mensuel.sql`) : modèles Word, variables et PDF dans `src/modules/parametrage/donnees/modeles/`
(`variables.ts` : seule liste des variables, lue par l'écran, le contrôle à l'import et la fusion ; `pdf.ts` : conversion en JavaScript pur, sans LibreOffice, ce qu'elle ne sait pas rendre est refusé à l'import).
Documents générés et signature dans l'ADP (`donnees/contractuels.ts`, `actionsContractuels.ts`, table `documents_generes`), par `src/workflows/documents-contractuels.ts` (toujours en `import()`) ; affichés par Parcours
(`src/workflows/suivi-signature.ts`). Seulement CDI, CDD et avenant `CYCLE` ; jamais pour soi ; NIR et IBAN n'y figurent jamais. Reçu : copié dans `adp_documents` (`CONTRAT_TRAVAIL`, `AVENANT_CONTRAT`), puis figé.
Certificat de travail (migration `0066_certificats_travail.sql`) : quand et pour quel motif dans Parcours (`donnees/certificats.ts` : `certifierSalarie` après une sortie ou son annulation, `traiterCertificats` rejouable), contenu et dépôt dans l'ADP
(`donnees/certificat.ts`, statut `DEPOSE`, sans signature à suivre), par `src/workflows/certificat-travail.ts`. Rien n'y lit la session. Terme d'un CDD ou d'une alternance à J-7 : `GET /api/cron/certificats-travail` (`vercel.json`, `CRON_SECRET`, `?simulation=1`),
ou à l'affichage de Parcours. Portabilité : `ouvrePortabilite` (`reglesSortie.ts` : jamais en cas de démission, retraite ou décès), ni sans mutuelle ni prévoyance ; balises `{{si_portabilite}}` / `{{fin_portabilite}}` du modèle, exigées à l'import (`word.ts`). Toute requête sur la signature exclut ce type.
`/communication/documents?salarie=<matricule>` : documents d'un salarié par statut (`suiviSalarie.ts`), `relancerDocument`, date d'expiration (`adp_documents.date_expiration`, lue par `to_jsonb` : null avant la migration).

Demandes de documents (migration `0037_adp_demandes_documents.sql`) : le RH demande un document depuis
« Communication > Suivi document », le salarié répond (fichier ≤ 10 Mo et / ou texte) depuis « Mon dossier > Mes documents ».
Le fichier est un `adp_documents` lié (`id_document`), stocké en base par morceaux comme les autres justificatifs.
Pastilles orange « action attendue » (migration 0039) : source unique = les notifications du bandeau du haut.
Une alerte créée avec `pastille: true` (`creerAlerte`) allume, tant qu'elle n'est pas lue, la pastille du chemin de son `lien`
(`lirePastillesMenu`, `@/core/navigation/pastilles` ; une entrée additionne ses sous-chemins). Le vert ne compte jamais.
Liens précis : `/communication/tickets/<id>`, `/mes-echanges/tickets/<id>` (pastille à part du compteur de mails),
`/communication/documents?document=<id>` / `?demande=<id>`, `/administration/mon-dossier?onglet=documents&demande=<id>` / `&document=<id>`.
Mise en valeur d'un élément non lu (fond et barre orange) : toujours `miseEnValeur(nonLu)` (`PastilleOrange.tsx`), jamais selon le statut.
Acquittement : ouverture de l'élément (`acquitterNotifications`, pour soi) ou traitement (`acquitterPourTous`, réponse,
clôture, validation, refus). Un RH ne voit jamais son propre ticket dans Communication > Suivi ticket.

## Assistant (`src/core/assistant/`)

- Bouton de la barre supérieure et `POST /api/assistant` (`src/workflows/assistant.ts`). Moteur local, sans LLM ni service extérieur : il cite mot pour mot
  les fiches `fichesUtilisation*.ts`, réunies dans `src/workflows/assistant-fiches.ts` (`CORPUS`), ou répond qu'il n'a pas l'information. Aucune lecture de donnée salarié, aucune écriture.
- Droits : compte EFFECTIF, relu en base à chaque question (`droitsFiches` de chaque module). Filtre en deux temps (`acces.ts`) : la fiche
  (rôle, service, droit), puis chaque phrase qui nomme un écran fermé au compte.
- Nouveau module, onglet ou droit : exporter ses fiches (et `droitsFiches` s'il calcule des droits en base) depuis son `index.ts`, l'ajouter à `assistant-fiches.ts`,
  puis lancer `npm run test:assistant` (cloisonnement par profil, pertinence, miroirs `docs/` à jour), en y ajoutant les noms d'écrans réservés.

## Base de données universelle (`employees`)

- La base Supabase est commune aux 3 modules (Administration du personnel, Recrutement, GTA).
- La table centrale des salariés, appelée `employees` dans les spécifications, est en base `public.collaborateurs`.
  Correspondance des colonnes : `employee_id` = `id_collaborateur`, `manager_id` = `id_manager`,
  service = `code_service`, date d'entrée = `date_embauche`.
- Tous les modules lisent l'identité, le service, le manager et la date d'entrée depuis cette table centrale,
  sans jamais dupliquer ces informations ailleurs.
- Chaque développeur crée librement ses propres tables métier dans son module (migrations dans `supabase/migrations/`),
  reliées à la table centrale uniquement par une clé étrangère vers `public.collaborateurs (id_collaborateur)`.
- Tout salarié ajouté dans la table centrale (depuis l'ADP ou par conversion d'un candidat recruté) doit être
  pris en compte automatiquement par la GTA : la GTA lit toujours la liste des salariés depuis la table centrale,
  jamais depuis une copie.

## Navigation autonome

- `src/core/navigation/menu.ts` ne contient qu'une entrée principale par module (un `href`), sans menu déroulant.
- Chaque module gère ses propres sous-onglets internes dans son dossier `src/modules/<module>/`, sans modifier `src/core/`.
  Les routes de ces sous-onglets se créent sous `src/app/(app)/<route-du-module>/` et réexportent depuis le `index.ts` du module.

## Squelettes et liens

- Toute nouvelle page a son `loading.tsx` (`@/core/navigation/Chargement`), jamais au-dessus d'une route de simple redirection
  (`/administration`, `/communication`) : la redirection HTTP deviendrait un squelette. Un `loading.tsx` ne couvre pas le layout de son dossier.
- Sous-onglet en paramètre (`?onglet=`, `?vue=`, `?sous=`) : contenu dans `<Suspense key={onglet} fallback={<ChargementContenu />}>`, lectures dans un
  composant enfant. Contrôle des droits, titre et barre d'onglets restent hors du Suspense (focus conservé) ; filtre et page ne sont pas dans la clé.
- Liens internes : `LienSurvol` (`@/core/navigation/LienSurvol`), jamais `next/link` directement. Visites guidées : `enChargement` et
  `finirSiQuittee` (`defilement.ts`) leur font attendre la fin du squelette (`data-chargement`).
- ADP : les pages importent les gros composants interactifs depuis `composants/aLaDemande.tsx` (`next/dynamic`), jamais directement : son `index.ts` réunit
  toutes ses pages, un import direct alourdirait chaque route qui passe par lui. Garder le rendu serveur (pas de `ssr: false`), que lisent les visites guidées.

## Conventions d'affichage

- Squelette d'un module : `ChargementModule` (`@/core/navigation/ChargementModule`), qui garde le vrai titre et les vrais onglets. Tout onglet ajouté ou renommé
  se reporte dans le `Chargement*.tsx` du module ; ne jamais y montrer un onglet réservé à un rôle que le squelette ne connaît pas.
- Barre d'onglets : toujours dans `DefilementOnglets` (`@/core/navigation/DefilementOnglets`), qui gère le débordement et ramène l'onglet actif à l'écran.
- Tableau long : classe `tableau-fige` (`globals.css`) sur son conteneur défilant ; l'en-tête reste visible.
- Bulle des visites guidées : placement uniquement par `src/core/visiteGuidee/placement.ts`.
- Bouton principal et élément sélectionné à texte blanc : `degrade-action` (bleu → violet ; `has-checked:bg-(image:--degrade-action)`), jamais `--degrade`, dont le jaune rend le blanc illisible.
  Statuts : `text-succes` et `text-alerte`, lisibles dans les deux thèmes, pas les couleurs Tailwind. Ombre d'une carte : `shadow-carte`.
- Long formulaire : bouton d'enregistrement et message de refus dans une barre `sticky bottom-0` (modèle : `Entreprise.tsx` du Paramétrage).
- Constante de style partagée : jamais exportée d'un fichier « use client » (un composant serveur n'en reçoit qu'une référence, sans style).

## Alertes multi-modules (`src/core/alertes/`)

- Table `public.alertes` (migration `0003_alertes.sql`) : une ligne par destinataire (`id_destinataire` → `id_collaborateur`),
  module d'origine (`ADP`, `GTA`, `RECRUTEMENT`), niveau (`ROUGE`, `ORANGE`, `VERT`), intitulé, lien interne,
  `genere_le`, `lu`, `deleted_at` (corbeille).
- Créer une alerte depuis un module : `import { creerAlerte } from "@/core/alertes"` (côté serveur uniquement).
  Le lien doit être un chemin interne (« /gta/... ») ; aucun module ne lit ni n'écrit la table directement.
  Champs mail (migration `0004_alertes_messages.sql`) : `corps`, `id_expediteur` (null = « Notification auto »), `ids_copie` (Cc).
- Barre supérieure : 3 pastilles (non lues par niveau) et « Mes échanges » (`/mes-echanges` : réception et corbeille).
  Bulle : intitulé sur 2 lignes de 20 caractères, sans couper de mot, terminé par `...` si trop long (`decouperIntitule`).
- La bulle ne montre que les notifications non lues. Au clic, la notification passe en lu (elle quitte la bulle et
  le compteur baisse) et l'utilisateur est redirigé directement vers son `lien` (`ouvrirNotification`), sans passer par la messagerie.
- « Mes échanges » sépare les mails (« Boîte de réception ») des notifications automatiques (onglet « Notification »,
  compteur de non lues). Clic sur une ligne : la notification s'ouvre dans le panneau de lecture et passe en lu, sans redirection ;
  seul le bouton du panneau (« Voir le ticket » / « Voir le document » / « Accéder à la demande », `libelleAction`) redirige.
  Chaque module doit donc renseigner dans `lien` une page qui existe vraiment.
- « Mes échanges » ouvre chaque message en lecture complète (Objet, De, À, Cc, date, corps), y compris en corbeille.
  Liste paginée à 10 messages par page (`?page=`), en réception comme en corbeille, avec des numéros de page
  par fenêtres de 3 (`numerosDePage` : 3 premières, 3 dernières, page active ± 1, `...` entre les sauts).
- Aucune réponse possible depuis la corbeille, même pour un message de collègue (boutons et zone de rédaction bloqués).
  « Répondre » / « Répondre à tous » sont bloqués pour une « Notification auto » ; l'envoi des réponses reste à paramétrer.
  Zone de réponse : À, Cc, Cci en badges, auto-complétion dès 3 caractères (`chercherSalaries`) sur les salariés
  en poste uniquement (condition `EN_POSTE`), prénom ou nom commençant par la saisie, sans casse ni accents.
- La corbeille est en lecture seule : aucune action ne vide ni ne supprime un élément ; purge automatique à J+30.

## Journal d'audit de sécurité (`src/core/securite/`)

- Table `public.security_audit_logs` (migration `0044_security_audit_logs.sql`), en ajout seul : un trigger refuse
  `UPDATE`, `DELETE` et `TRUNCATE`, y compris au rôle du serveur. Pas de clé étrangère vers `collaborateurs` (purge à 3 ans).
- Écrire : `import { logSecurityEvent } from "@/core/securite"` (côté serveur uniquement), jamais d'`insert` direct.
  Ne jamais y passer de mot de passe, NIR ou IBAN ; le masquage automatique n'est qu'une seconde barrière.
- Lire : `RH_ADMIN` seulement, sous le rôle SQL `securite_lecteur` (la RLS n'arrête pas le rôle du serveur, voir la migration).
  Utiliser `lireJournal` (`@/core/securite`), avec l'identifiant du VRAI compte. Écran et export CSV : `src/modules/parametrage/`
  (`droitsSecurite.ts` : vrai compte ET compte simulé `RH_ADMIN`).
- Nouvelle action : l'ajouter dans `types.ts` (avec son libellé) et dans la contrainte SQL, par une nouvelle migration. La migration 0045
  repose cette contrainte à chaque rejeu : y ajouter aussi la nouvelle action.
- Codes `PAYROLL_*` (module Paie retiré, migration 0064) : à garder dans `types.ts` et la contrainte SQL, le journal étant en ajout seul ; masqués du filtre de l'écran.
- Utilisateur connecté : écrire avec `journaliserAction` (`@/core/auth/session`), qui remplit toujours le vrai compte (`actor_user_id`)
  et le compte simulé (`effective_user_id`).

## Données sensibles chiffrées (NIR, IBAN)

- `encryptSensitive` / `decryptSensitive` (`@/core/securite`, serveur uniquement, clé `ENCRYPTION_KEY`). Colonnes `numero_secu` et `iban` de
  `adp_dossiers_personnels` (migration 0046) : toujours chiffrer en écriture ; une valeur ancienne en clair reste lisible.
- Ne jamais envoyer ces valeurs au navigateur avec une page : `lireDossier` renvoie `MASQUE_SENSIBLE`, qui signifie « inchangé » à l'enregistrement.
  Seule la route `POST /api/administration/donnees-sensibles` (`revelation.ts`) déchiffre, après contrôle des droits et trace `SENSITIVE_FIELD_REVEAL`.

## RGPD (migration 0048)

- Effacement : uniquement par `rgpd_effacer_candidat` / `rgpd_effacer_salarie`. Une nouvelle table contenant des données de personne : FK avec
  `on delete cascade` (sinon compléter `rgpd_supprimer_salarie`), RLS activée dans sa migration, et ajout à l'export (`src/core/securite/portabilite.ts`). `npm run test:migrations` (sans base) signale toute table sans RLS.
- Formation (migration 0058) : le déclencheur `rgpd_effacer_formation` nettoie avant la suppression et garde les formations terminées sans identité
  (`id_collaborateur` null, « Ancien salarié » à l'écran) : lire ces lignes en `left join`, jamais en `join`, sur `collaborateurs`.
- Purges automatiques : passer par `purgerEtTracer` (`@/core/securite`), après la réponse et une fois par jour et par instance
  (`apresReponseUneFoisParJour`, `@/core/outils/quotidien`). Une page n'attend donc jamais une purge : toute lecture nominative (dossier salarié
  dans l'ADP, candidature, cooptation) exclut elle-même les données échues avec `salarieConserve`, `candidatureConservee` ou `cooptationConservee`
  (`@/core/securite`). Dans `after()`, ne lire ni session ni en-têtes. Export CSV : `neutraliserFormule` (`@/core/outils`) sur chaque cellule de texte.
- Décision finale sur une candidature : renseigner `decision_validee_par`, sinon la base refuse (art. 22).

## Sessions et mode proxy (`src/core/auth/`)

- `exigerUtilisateur` / `utilisateurCourant` renvoient le compte EFFECTIF (simulé en mode proxy) : c'est ce que les modules utilisent.
  `sessionCourante` donne aussi le compte réel ; ne s'en servir que pour l'authentification, le proxy et l'audit.
- Simulation tenue en base (`securite_simulations`, migration 0045), rattachée à l'identifiant de session signé. Toute action envoyée
  pendant une simulation est tracée (`PROXY_ACTION`), sinon refusée.
- Inactivité de 30 min : seul `GardienSession` prolonge la session (`POST /api/session/activite`), sur activité réelle. Un rafraîchissement
  automatique ne la prolonge pas. Une session expirée passe par `/session-expiree` (`LOGOUT_IDLE`).
- Salarié en poste (embauche atteinte, pas encore sorti) : `EN_POSTE`, ou `enPoste("m")` pour un autre alias (`@/core/auth/session`), pour l'accès, les
  effectifs et les listes de personnes ; faux entre deux contrats (retour d'un ancien salarié). `debutEmploi("c")` : début de l'emploi le plus récent. `PRESENT` reste vrai pour un futur salarié : le réserver à « pas encore sorti ».

## Règle spécifique au module GTA : accès par rôle

- Droits calculés dans `src/modules/gta/donnees/droits.ts` (`lireAcces`, `exigerEncadrant`), relus en base :
  Collaborateur → Espace Utilisateur ; Manager (`MANAGER` ou au moins un subordonné présent via `id_manager`) → + Espace Manager ;
  `RH_ADMIN` → + Espace Manager et Espace Expert. Onglet interdit dans l'URL → redirection vers `/gta` ; un manager sur `?onglet=expert`
  (anciens liens) → `?onglet=manager`.
- Espace Manager (`?onglet=manager`) : subordonnés directs (`id_manager`) seulement, `RH_ADMIN` compris. Espace Expert (`?onglet=expert`, « Backup RH ») :
  hors équipe directe par défaut, ou toute l'entreprise (`&perimetre=entreprise`) ; `vue=variables` est « Soldes & régularisations » dans les deux espaces. Même composant `EspaceEncadrant`, lectures bornées par `Perimetre` (`donnees/expert.ts`).
- Demande de la file cliquable dans la semaine et le planning : `BoutonTraiter`, dans `DemandesATraiter` ; mêmes Server Actions que la file.
  Chaque Server Action revérifie le rôle et le périmètre côté serveur.

@AGENTS.md
