# Leonida SIRH

Next.js (App Router, TypeScript, Tailwind CSS) et PostgreSQL sur Supabase.

**Périmètre : la production de la paie et de la DSN est volontairement hors périmètre (externalisée).** Leonida prépare le récapitulatif mensuel des
variables, prêt à l'export (Excel, CSV et PDF), dans Vue globale > Récapitulatif mensuel.

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run db:check` | Teste la connexion (lecture seule) |
| `npm run db:migrate` | Applique (rejoue) toutes les migrations de `supabase/migrations` |
| `node scripts/migrate.mjs 0048_rgpd.sql` | Applique seulement la migration nommée |
| `npm run db:import` | Importe `BDD.xlsx` sans écraser l'existant |
| `npm run db:comptes` | Crée les comptes manquants (`-- --reinitialiser` : réapplique le mot de passe commun), sauf pour les embauches du module Parcours, activées par lien |
| `npm run db:verify` | Compare la base au fichier Excel |
| `npm run db:purger-fichiers` | Liste les fichiers Excel et CSV laissés sur le poste (`-- --confirmer` : les supprime) |
| `npm run db:rotation-cle` | Contrôle le rechiffrement du NIR et de l'IBAN avec une nouvelle clé (`-- --confirmer` : l'applique) |
| `npm run test:assistant` | Vérifie l'assistant sans base ni serveur : écrans réservés par profil, pertinence, miroirs `docs/` à jour |
| `npm run test:migrations` | Vérifie les migrations sans base ni serveur : actions d'audit identiques partout, RLS prévue pour chaque table |
| `npm run test:securite` | Tente de contourner les droits (après `npm run build`) ; crée puis efface un candidat fictif |

`BDD.xlsx` et tous les fichiers Excel ou CSV sont exclus du dépôt. Après `db:import` puis `db:verify`, les supprimer avec `db:purger-fichiers`.
Les scripts d'import ne citent que des lignes et des colonnes, jamais une valeur.

## Variables d'environnement

| Variable | Rôle | Vercel |
| --- | --- | --- |
| `DATABASE_URL` | Transaction Pooler Supabase (port 6543) | obligatoire |
| `SESSION_SECRET` | Signature des sessions, 32 caractères minimum | obligatoire |
| `ENCRYPTION_KEY` | Chiffrement du NIR et de l'IBAN, 32 octets en base64 (génération : voir `.env.example`) | obligatoire, même clé qu'en local |
| `MOT_DE_PASSE_COMMUN` | Lu uniquement par les scripts de comptes et de test | ne pas définir |
| `DEMO_LOGIN` | Connexion rapide sans code, ignorée en production (Vercel compris) | ne pas définir |

## Connexion et comptes de démonstration

Le formulaire accepte `prenom.nom` ou l'adresse complète `prenom.nom@leonida.fr`. Comptes à utiliser pour la recette :

| Profil | Identifiant | Matricule |
| --- | --- | --- |
| Administrateur RH (`RH_ADMIN`) | `maxime.durand` | 1012 |
| Manager (`MANAGER`) | `alice.garcia` | 1043 |
| Collaborateur (`COLLABORATEUR`) | `pierre.blanc` | 1044 |

Leur mot de passe est le mot de passe commun (`MOT_DE_PASSE_COMMUN` de `.env.local`), transmis hors du dépôt : il n'est jamais
écrit ici. Le bouton de connexion en un clic n'existe qu'en développement, avec `DEMO_LOGIN=true`.

- **Mot de passe** : 12 caractères au moins, avec majuscule, minuscule, chiffre et caractère spécial. La règle s'applique à la création
  (`npm run db:comptes` refuse un `MOT_DE_PASSE_COMMUN` non conforme), à l'activation et au changement (menu du profil). Les mots de passe
  déjà en place restent valables.
- **Nouvelle embauche** (module Parcours) : lien d'activation à usage unique, page publique `/activation`, ouvert à partir du premier jour.
- **Blocage** : 15 minutes après 5 échecs consécutifs.
- **Session** : fermée après 30 minutes d'inactivité, et au plus tard 8 heures après la connexion.
- **Double authentification** (`RH_ADMIN`, facultative) : table `comptes_2fa` et contrôle du code à la connexion en place
  (`src/core/auth/doubleAuth.ts`), activation dans Paramétrage > Cybersécurité. Aucun code de secours : si le téléphone est perdu, supprimer
  la ligne du compte dans `comptes_2fa`. Ne pas l'activer sur le compte 1012, que `npm run test:securite` connecte par mot de passe.
- **Mode proxy** : un `RH_ADMIN` peut tester un autre compte depuis le menu de son profil. Tout est tracé à son nom dans
  `security_audit_logs`.
- **Migration requise** : `0045_securite_sessions_proxy_2fa.sql`, à appliquer avant de déployer ce code.

## Données sensibles et en-têtes HTTP

- **NIR et IBAN** : chiffrés en base (AES-256-GCM, `src/core/securite/chiffrement.ts`). Une valeur antérieure en clair reste lisible et
  est chiffrée à sa prochaine saisie. Perdre ou changer `ENCRYPTION_KEY` rend les valeurs chiffrées illisibles : la sauvegarder.
- **Affichage** : le navigateur ne reçoit qu'un masque. « Révéler » appelle `POST /api/administration/donnees-sensibles` (service RH et
  `RH_ADMIN`), qui inscrit `SENSITIVE_FIELD_REVEAL` au journal d'audit ; la valeur est remasquée après 15 secondes.
- **Migration requise** : `0046_adp_chiffrement_nir_iban.sql`, à appliquer avant d'enregistrer un NIR ou un IBAN avec ce code.
- **En-têtes** : déclarés dans `next.config.ts` ; `Strict-Transport-Security` est ajouté par Vercel.

## Annuaire des accès (`/parametrage?onglet=acces`)

Rôle et état du compte de chaque salarié, en lecture seule. Même règle d'accès que l'onglet Cybersécurité (`exigerSecurite`) : vrai compte et compte simulé
`RH_ADMIN`. « Journal » ouvre le journal d'audit filtré sur le matricule ; « Tester » ouvre le mode proxy (`PROXY_START`), refusé pendant un test en cours.
Ni `code_hash`, ni secret de double authentification, ni salaire, NIR ou IBAN ne sont lus (`donnees/acces.ts`). Aucune migration.

## Onglet Cybersécurité (`/parametrage?onglet=cybersecurite`)

Réservé au vrai compte `RH_ADMIN`. En mode proxy, il disparaît si le compte simulé n'est pas `RH_ADMIN`.

- **Synthèse** : état réel des contrôles (constantes du code, variables du serveur, base) et en-têtes HTTP mesurés par le navigateur.
- **Gestion de crise** : fiche réflexe (contacts, délais, 4 étapes, sauvegarde 3-2-1), texte dans `CRISE_CYBER` (`donnees/fichesUtilisation.ts`), à revérifier régulièrement.
- **Journal d'audit** : `security_audit_logs`, lu sous le rôle SQL `securite_lecteur`, filtré par événement, utilisateur et dates (heure de Paris).
- **Export CSV** : `POST /api/parametrage/journal-audit`, 50 000 événements au plus, inscrit au journal (`EXPORT_AUDIT_CSV`).
- **Double authentification** : activation et désactivation de son propre compte, hors mode proxy. Migration requise : `0047_securite_actions_2fa.sql`.
- **RGPD** : durées de conservation, exceptions de l'article 17 §3, sauvegardes, export et effacement. Migration requise : `0048_rgpd.sql`.

### RGPD

- **Accès et portabilité (art. 15 et 20)** : `POST /api/rgpd/export`. Chacun exporte ses données depuis son menu de profil ; seul le vrai `RH_ADMIN` exporte
  celles d'un autre. NIR et IBAN masqués.
- **Effacement (art. 17)** : fonctions SQL `rgpd_effacer_candidat` et `rgpd_effacer_salarie` (base et fichiers joints, en une transaction). Refusé pour une
  personne recrutée, un salarié présent ou sorti depuis moins de 3 ans. Cette durée est à valider avec le DPO : certaines pièces (paie) se gardent plus longtemps.
- **Blocage connu (tables `formation_*`)** : présentes dans Supabase, absentes des migrations de ce dépôt. `formation_demandes_inscription`,
  `formation_equipe`, `formation_formations`, `formation_historique`, `formation_propositions` et `formation_supports` référencent `collaborateurs`
  sans `on delete` : un salarié qu'elles citent ne peut être ni effacé (art. 17) ni purgé. L'opération est annulée en entier, sans effacement partiel.
  À régler avec l'arrivée du module Formation : `on delete cascade` ou `set null`, ou ajout à `rgpd_supprimer_salarie`.
- **Candidats** : origine et information (art. 13 et 14) ; aucune décision finale sans la personne qui l'a validée (art. 22, trigger).
- **Journal** : `RGPD_EXPORT`, `RGPD_ERASURE`, `RGPD_PURGE`, sans nom, e-mail ni CV.
- **Accès direct** : RLS active et droits retirés à `anon` et `authenticated` sur toutes les tables ; une nouvelle table doit activer la RLS dans sa migration.
- **CSV** : toute cellule commençant par `=`, `+`, `-` ou `@` est neutralisée (`neutraliserFormule`, `@/core/outils`).

### Rotation des secrets

À faire après une fuite, au départ d'une personne qui y avait accès, ou à intervalle régulier.

**`SESSION_SECRET`** : générer une valeur aléatoire, la remplacer dans Vercel et `.env.local`, puis redéployer. Toutes les sessions se ferment. Les secrets de
double authentification en dépendent : supprimer les lignes de `comptes_2fa`, puis chacun réactive la sienne.

**`ENCRYPTION_KEY`** (jamais remplacée seule : les NIR et IBAN deviendraient illisibles) :

1. Prévenir les RH de ne plus saisir de NIR ni d'IBAN, et sauvegarder la base.
2. Générer la clé (commande dans `.env.example`) et l'ajouter à `.env.local` sous le nom `NOUVELLE_ENCRYPTION_KEY`, sans toucher à `ENCRYPTION_KEY`.
3. `npm run db:rotation-cle` (contrôle), puis `npm run db:rotation-cle -- --confirmer`.
4. Remplacer `ENCRYPTION_KEY` dans Vercel et `.env.local`, redéployer, retirer `NOUVELLE_ENCRYPTION_KEY`. Entre les étapes 3 et 4, « Révéler » échoue.
5. Révéler un NIR pour vérifier, puis garder l'ancienne clé dans un coffre tant que des sauvegardes chiffrées avec elle existent.

## Droits d'accès

La règle est appliquée dans chaque requête SQL de
`src/modules/administration-personnel/donnees/collaborateurs.ts` : RH_ADMIN voit tout,
MANAGER se voit et voit ses subordonnés directs, COLLABORATEUR ne voit que soi. Toute nouvelle
lecture ou écriture doit passer par ce fichier.

## Palette de commandes (`Ctrl + K`, `⌘ + K` sur Mac)

Pilule « Rechercher… » de la barre du haut, ou raccourci clavier, depuis toutes les pages : `src/core/navigation/PaletteCommandes.tsx`.
Les commandes sont dans `commandes.ts` (même dossier), sans lecture en base : les modules viennent de `menu.ts`, filtrés par rôle et service ;
ajouter la vue interne d'un module dans `VUES`, avec ses mots-clés. Chaque page revérifie les droits.
Sans saisie, seules les actions rapides et les pages de `PRINCIPALES` (7 au plus par rôle) s'affichent.

À vérifier en local après une modification :

1. `Ctrl + K` ouvre puis referme la palette ; `Échap` la ferme et rend le focus à l'élément précédent.
2. `↑` / `↓` bouclent et gardent l'élément actif visible ; `Entrée` ouvre la page.
3. Un clic sur le voile ferme ; un texte sélectionné dans le champ et relâché au-dehors ne ferme pas.
4. Fenêtre « Nouvelle demande » ou visite guidée ouverte : `Ctrl + K` ne fait rien.
5. Mobile (375 px) : la pilule devient une icône sans toucher les pastilles ; la palette garde 16 px de marge et tient au-dessus du clavier virtuel ;
   au doigt, la liste défile sans changer la sélection ni ouvrir de page, et toucher le voile ferme.
6. `Entrée` gardée enfoncée : la palette se ferme une fois, sans se rouvrir.
7. Recherches : « p » (Paramétrage et Planning en tête), « abs », « congés », « paie », « export », « 9box », en mode clair et sombre, avec un compte de chaque rôle.

## Module GTA (absences et congés)

Code : `src/modules/gta/`, route `/gta`. Le module lit les salariés, leur manager et leurs soldes CP et RTT dans la
table centrale `public.collaborateurs`.

### Simplification assumée : congés payés décomptés en jours ouvrés

Le Code du travail (art. L3141-3) fixe l'acquisition des congés payés à **2,5 jours ouvrables par mois** de travail
effectif, soit 30 jours ouvrables par an : du lundi au samedi, hors dimanches et jours fériés.

Leonida SIRH fait un choix volontaire et assumé : tous les compteurs (CP, RTT / JDR, CET) sont **décomptés en jours
ouvrés**, c'est-à-dire du lundi au vendredi, hors week-ends et hors jours fériés français. Les ponts et fermetures
d'entreprise saisis dans Paramétrage > GTA sont eux aussi exclus.

- Les 11 jours fériés légaux de France métropolitaine sont calculés automatiquement, y compris Pâques, l'Ascension et
  la Pentecôte (`src/modules/gta/donnees/calendrier.ts`).
- Les demi-journées comptent pour 0,5 jour.
- Les soldes `solde_cp` et `solde_rtt` de la table centrale sont lus comme des jours ouvrés, sans conversion.
  L'équivalent légal en jours ouvrés est d'environ 2,08 jours par mois, soit 25 jours par an : 5 semaines dans les deux
  modes de calcul.
- Le samedi n'est jamais décompté. La règle des jours ouvrables (un samedi compté dans une semaine de congés)
  n'est pas reproduite.
- Le solde n'est débité qu'à la validation par le manager ou par RH / Admin. Une demande en attente est seulement
  retirée du solde « disponible » affiché, pour bloquer une nouvelle demande qui dépasserait le solde.

Ce décompte en jours ouvrés est une pratique courante en entreprise. Il reste conforme au droit tant
que le salarié obtient au moins autant de jours de congé qu'avec le calcul en jours ouvrables.

### Jours de repos du forfait jours (JDR) : formule dynamique par année civile

Les JDR ne sont plus un nombre fixe. Ils sont recalculés pour chaque année civile
(`src/modules/gta/donnees/reglesRepos.ts`, `detailJdr`) :

```text
JDR = jours calendaires (365 ou 366) − samedis et dimanches − jours fériés tombant un jour ouvré
      − 25 congés payés ouvrés − forfait annuel du cycle (ex. 218 j), au moins 0
```

| Année | Calendaires | Week-ends | Fériés ouvrés | CP | Forfait | JDR |
| --- | --- | --- | --- | --- | --- | --- |
| 2026 | 365 | 104 | 9 | 25 | 218 | **9** |
| 2027 | 365 | 104 | 7 | 25 | 218 | **11** |

- **Sources** : fériés de `public.gta_jours_feries`, hors ponts et fermetures de l'employeur (année absente de la table :
  fériés légaux calculés) ; forfait de `gta_cycles_travail.jours_forfait_annuel` (218 si vide).
- **Prorata** : entrée ou changement de cycle en cours d'année, en jours sur 365 ou 366, arrondi au demi-jour supérieur.
- **Limite** : formule valable pour un forfait temps plein.
- **Effet immédiat** : modifier le forfait annuel ou un jour férié recalcule les JDR de l'année en cours. Les soldes repris à
  la mise en service (`gta_compteurs_repos.reprise`) ne sont jamais recalculés.
- `rtt_annuels` ne sert plus qu'aux cycles horaires : la GTA l'ignore pour un forfait jours.

### Horaires collectifs (migration `0040_gta_horaires_collectifs.sql`)

Chaque cycle horaire porte un horaire de début et de fin, une pause déjeuner et une plage fixe facultative, affichés au
salarié dans l'Espace Utilisateur et dans Infos utiles. C'est un rappel : il ne modifie ni les compteurs ni les demandes.
Le cycle 39H affiche 08h30 – 17h18 avec 60 min de pause, soit 39 h par semaine (migration 0041).

### Paramétrage de la GTA (`/parametrage?onglet=gta`, RH / Admin)

Le module GTA n'a plus d'onglet de paramétrage : `/gta?onglet=parametrage` redirige vers `/parametrage?onglet=gta` (RH / Admin) ou
`/gta` (autres profils). L'onglet « GTA » du module Paramétrage a 3 sous-onglets :

- **Cycles & Horaires collectifs** : heures, RTT, activation, horaire, pause, plage fixe et forfait annuel, avec le détail des JDR de l'année.
- **Majorations heures sup** (`gta_regles_majoration`).
- **Jours fériés & ponts** (`gta_jours_feries`).

Chaque modification est inscrite dans l'onglet « Historique ». Un module n'en important pas un autre, la formule des JDR et les
fériés légaux sont repris dans `src/modules/parametrage/donnees/calendrier.ts` : toute évolution se fait aussi dans la GTA.

### Demande d'annulation d'une absence validée (migration `0041_gta_annulations_et_parametrage.sql`)

Le salarié clique sur une demande validée (planning ou « Mes demandes »), indique un motif facultatif et demande l'annulation.
Son manager et les RH / Admin sont notifiés et décident dans « Validations » : Espace Manager pour l'équipe directe, Espace Expert pour le reste de l'entreprise.

- La demande reste `VALIDEE` jusqu'à la décision ; chaque demande d'annulation est une ligne de `public.gta_annulations`, jamais effacée.
- **Acceptée** : demande `ANNULEE` et compteur recrédité dans la même transaction (CP, RTT / JDR, récupération, CET). Pour des heures
  supplémentaires, la récupération créditée est retirée ; l'annulation est impossible si elle a déjà été utilisée.
- **Refusée** : demande toujours `VALIDEE`, compteur inchangé, trace dans l'historique.
- Des RTT ou JDR rendus à une année dont la validité est dépassée restent perdus ; le message de décision l'indique.

**Annulation partielle** (migration `0042_gta_annulations_partielles.sql`) : sur une demande de plusieurs jours ouvrés, le salarié choisit
« Toute la demande » ou « Certains jours seulement ». Les jours choisis sont dans `gta_annulations.jours_cibles` (`null` = totale).

- Acceptée : seuls les jours retirés sont recrédités (0,5 pour une demi-journée). Un jour en bordure raccourcit la demande ; un jour au
  milieu la découpe : la demande d'origine garde la première période et l'historique, chaque autre période devient une demande `VALIDEE`.
- Tous les jours cochés : l'annulation est totale. Les heures supplémentaires s'annulent toujours en entier.
- Si les dates ou les jours fermés ont changé depuis la demande, l'acceptation est bloquée : elle est à refuser, puis à redemander.
- Calcul : `src/modules/gta/donnees/annulation.ts`.

### Repères IDCC 1513

L'IDCC 1513 (brochure 3247) vise les eaux embouteillées, les boissons rafraîchissantes sans alcool et la bière, pas tout l'agroalimentaire.
Son application à Leonida (NAF 1089Z) est à confirmer d'après l'activité principale réelle. **Infos utiles est la source de référence** : périmètre,
code NAF, production et transport externalisé, pauses et congés pendant un arrêt maladie. L'Espace Utilisateur n'affiche aucun de ces repères,
pour garder les compteurs et le planning en haut de page.

- **Loi > CCN** : rappel des congés acquis pendant un arrêt maladie (art. L3141-5 et L3141-5-1), complet dans
  Infos utiles et sur une ligne au-dessus de la file de validation. La GTA ne calcule pas ces droits, les RH
  régularisent le solde.
- **Pauses** : rappel dans Infos utiles (20 min dès 6 h, horaire ininterrompu), sans effet sur le décompte en jours ouvrés.

### Visite guidée et fiches d'utilisation

Le bouton « Visite guidée » de chaque onglet met en surbrillance, étape par étape, les blocs de la page (attributs `data-tour`).
Les étapes dépendent du profil : compteurs affichés, forfait jours, manager ou RH / Admin (`construireVisite`). Clavier : `←`, `→`, `Échap`.
Les textes viennent de `src/modules/gta/donnees/fichesUtilisation.ts`, base de connaissances de l'assistant. Son miroir lisible est
`docs/FICHES_UTILISATION_GTA.md`.

### Transfert automatique vers le CET (Espace Utilisateur, Lot 1)

Dans « Mes compteurs », la carte « Compte épargne-temps (CET) » affiche le solde CET, les jours CET demandés, le suivi
`Transféré en {année} : x / 10 j` et le bouton **« Transférer vers mon CET »**. Une modale récapitule le calcul exact
(`X j RTT + Y j CP (5e semaine) = +Z j vers votre CET`) et les compteurs avant → après, puis **Confirmer le transfert**.

- **Accès** : carte et bouton masqués pour les stagiaires et les freelances ; bouton grisé, avec sa raison, avant 1 an
  d'ancienneté (`date_anciennete`, sinon `date_embauche`) ou quand rien n'est transférable ; actif dès 0,5 j.
- **Calcul** (`src/modules/gta/donnees/reglesCet.ts`, `calculerTransfertCet`), demandes en attente déduites :
  1. 100 % des RTT (cycle 39h) ou des JDR (forfait jours) restants, y compris le reliquat RTT d'un salarié passé à 35h ;
  2. puis la 5e semaine de CP : la part des CP au-delà de 20 jours ouvrés conservés, 5 j au plus par année civile
     (art. L. 3151-2 du Code du travail : congés au-delà de 24 jours ouvrables) ;
  3. plafond global de 10 j transférés par année civile, RTT / JDR prioritaires (perdus au 31/12) ;
  4. chaque part arrondie à la demi-journée inférieure ; 1 j transféré = 1 j crédité au CET.
- **Sécurité** (`src/modules/gta/donnees/actionsCet.ts`, `transfererVersCet`) : salarié connecté uniquement, une seule
  transaction sous verrous, recalcul en base et refus si le total diffère de celui affiché ; débit de `solde_cp`,
  `solde_rtt` et des tranches RTT / JDR (`debiterRepos`), crédit de `gta_compteurs_cet`.
- **Traçabilité** (migration `0030_gta_transfert_cet.sql`) : historique dans `public.gta_transferts_cet` (jours RTT, JDR,
  CP, CET avant / après) ; un trigger `before insert` recontrôle les plafonds annuels (10 j, dont 5 j de CP).
- **Notification** : alerte **verte** « Transfert CET : +Z j » dans « Mes échanges », avec le détail et le cumul annuel.
- Les espaces Manager et Expert ne sont pas modifiés : les transferts n'apparaissent pas encore dans leurs exports ni leurs régularisations.

### Espace Manager (`/gta?onglet=manager`) et Espace Expert (`/gta?onglet=expert`)

Validations et Planning d'équipe dans les deux espaces, sur des périmètres distincts :

- **Espace Manager** (managers et RH / Admin) : les subordonnés directs du compte connecté, avec « Soldes & régularisations ».
- **Espace Expert, « Backup RH »** (RH / Admin) : « Hors mon équipe » par défaut, salariés sans manager compris, ou « Toute l'entreprise »
  (`&perimetre=entreprise`), avec « Soldes & régularisations ».

Les variables du mois et leurs exports sont dans Vue globale > Récapitulatif mensuel : toute l'entreprise pour les RH, équipe directe pour un manager.

Une demande ou une annulation à traiter se clique dans la semaine ou le planning : une modale permet de décider sur place. Les heures
supplémentaires, absentes du planning, se traitent dans la file « Validations ».

En haut de chaque espace, quelle que soit la rubrique :

- **Qui est absent cette semaine ?** Absences et télétravail validés ou en attente, du lundi au vendredi, par
  demi-journée. Le week-end, l'encart montre la semaine suivante.
- **Soldes moyens CP et RTT** du périmètre, hors stagiaires et freelances. La moyenne RTT ne porte que sur les
  salariés qui ont des droits RTT / JDR.

La rubrique « Soldes & régularisations » corrige un solde avec un motif, montre les dernières régularisations et mène au récapitulatif mensuel.

### Récapitulatif mensuel des variables (`/vue-globale?onglet=recapitulatif`, service RH, RH / Admin et managers d'une équipe)

- **Calcul unique** : `lireRecapitulatifMensuel` (`src/modules/gta/donnees/recapitulatif.ts`), utilisé par la Vue globale,
  par `src/workflows/variables-mensuelles.ts` : toute l'entreprise pour les RH, subordonnés directs seulement pour un manager. Salariés sous contrat au moins un jour du mois, partis depuis compris, hors freelances.
- **Heures sup par taux** : seuils lus dans l'intitulé des tranches de `gta_regles_majoration` (« De la 36e à la 43e heure »). Des tranches
  illisibles, à trou ou qui se chevauchent ne sont pas devinées : la ventilation disparaît et un message l'explique.
- **Exports** Excel, CSV et PDF limités aux cases cochées, tracés `EXPORT_MONTHLY_VARIABLES` (migration `0065`, à appliquer avant de déployer
  le code : sans elle, tout export du récapitulatif est refusé).

## Module Entretiens & Performance (`/entretiens`)

Onglets selon le profil : Mes entretiens, Mon équipe, puis Campagnes et 9-box & Talents pour les RH / Admin.
Fonctionnement détaillé : `docs/FICHES_UTILISATION_ENTRETIENS.md`.

- **Campagnes > Entretiens restant à signer** (`composants/RestantsASigner.tsx`) : une ligne par évaluateur, avec le nombre de dossiers par
  statut et « Relancer ». Les dossiers se déplient ; seuls ceux à assigner le sont d'emblée. Les filtres ne changent pas la relance, qui
  porte toujours sur tous les dossiers non signés de l'évaluateur.
- **Convention collective** : aucune règle conventionnelle n'est codée dans ce module. Les entretiens de parcours professionnel suivent le
  Code du travail (art. L6315-1), avec des délais réglables dans le Paramétrage. L'application de l'IDCC 1513 à Leonida reste à confirmer.
