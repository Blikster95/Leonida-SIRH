# Historique des prompts — Leonida SIRH

Journal chronologique des demandes adressées à Claude sur ce projet (règle dans `CLAUDE.md`).
Les prompts sont reproduits tels qu'envoyés. Seuls les mots de passe et chaînes de connexion sont
remplacés par `[MASQUÉ]`, car ce fichier est versionné.

---

## 1. 2026-12-01 — Étape 1 : socle Next.js, import Supabase et annuaire

````text
Tu es un architecte logiciel senior. Nous allons construire progressivement le logiciel "Leonida SIRH" (application web SaaS pour gérer les ressources humaines d'une entreprise de 100 collaborateurs), destiné à être hébergé sur Vercel avec une base de données PostgreSQL sur Supabase.

Voici mes identifiants de connexion Supabase :
- Project URL : https://zumewibvdfrpuikharup.supabase.co
- Publishable key : sb_publishable_0oQcIM591gX1Xacqqi78Zw_Qew28xFT
- Direct connection string : [MASQUÉ]

Contexte et vision globale (issues de mon expression de besoin et du cadrage initial) :
- Le fichier de base de données (format Excel .xlsx / CSV) présent dans ce dossier contient les colonnes suivantes : id_collaborateur, nom, prenom, email, date_naissance, date_embauche, type_contrat (CDI/CDD/Alternance/Stage/Freelance), code_service, intitule_poste, niveau_classification, salaire_brut_mensuel, taux_temps_travail, solde_cp, solde_rtt, id_manager, profil_acces (RH_ADMIN/MANAGER/COLLABORATEUR).
- À terme, l'application aura une gestion de rôles (RH_ADMIN, MANAGER, COLLABORATEUR), la gestion des entrées/sorties, d'autres modules RH et un export Excel.
- Lis également mon fichier Word d'expression de besoin s'il est présent dans le dossier pour t'imprégner du contexte global du projet, mais ne développe PAS tout maintenant.

Périmètre STRICT de cette Étape 1 (on démarre petit à petit) :
1. Initialise un projet Next.js (App Router, TypeScript, Tailwind CSS) propre dans ce dossier, sans supprimer ni modifier mes fichiers d'origine (.xlsx / .docx).
2. Configure les variables d'environnement Supabase dans `.env.local` (en t'assurant que `.env.local` est bien listé dans `.gitignore`).
3. Crée la table `collaborateurs` sur Supabase avec les types de données adaptés à toutes les colonnes de mon fichier Excel/CSV, puis exécute un script pour importer automatiquement les 100 collaborateurs de mon fichier Excel dans Supabase.
4. Développe uniquement la première version de l'interface visuelle (moderne, claire et professionnelle, style SaaS RH) comprenant :
   - Une barre latérale de navigation propre (avec pour l'instant l'onglet actif "Annuaire & Dossiers Salariés", et l'architecture prête pour accueillir de futurs modules).
   - La page principale affichant la liste des collaborateurs depuis Supabase avec :
     * Une barre de recherche (par nom, prénom ou poste).
     * Des filtres fonctionnels par `code_service` et par `type_contrat`.
   - Une vue détaillée ("Dossier Collaborateur", sous forme de panneau latéral ou page dédiée au clic sur un salarié) permettant de consulter l'ensemble des informations du collaborateur (identité, contrat, poste, classification, rémunération, temps de travail, soldes CP/RTT, manager rattaché et profil d'accès).
5. Ne code pas encore le système de connexion/authentification ni l'édition/suppression : on se concentre uniquement sur la solidité de la base de données, l'import initial et la consultation visuelle de la liste et des dossiers.
6. Vérifie que `npm run build` compile sans aucune erreur.
````

Réponse en cours de route : « Oui, télécharger » (autorisation de télécharger le certificat CA public de Supabase).

**Résumé :** projet Next.js initialisé, table `collaborateurs` (19 colonnes) créée et 100 salariés importés via `scripts/`.
Annuaire avec recherche, filtres service / contrat et panneau « Dossier collaborateur » (salaire masqué par défaut).

---

## 2. 2026-12-01 — Liste vide sur Vercel : connexion Supabase

````text
Le site fonctionne en local, mais sur Vercel la liste des collaborateurs est vide.
Vérifie dans le code (src/lib/db.ts et src/lib/collaborateurs.ts) comment l'application se connecte à Supabase :
1. Liste-moi les noms exacts des variables d'environnement attendues dans le code.
2. Si le code utilise une connexion PostgreSQL directe (port 5432, incompatible IPv4 sur Vercel), adapte la configuration ou dis-moi d'utiliser l'URL Transaction Pooler (port 6543) de Supabase, et vérifie les politiques RLS si tu utilises le client Supabase.
````

**Résumé :** diagnostic (hôte direct Supabase en IPv6 seulement) et garde-fou dans `src/lib/db.ts` signalant une URL directe sur Vercel.
Variables attendues listées ; RLS vérifiée (aucune policy nécessaire).

---

## 3. 2026-12-01 — Pousser le correctif de connexion

````text
Oui, pousse-la
````

**Résumé :** commit et push de `src/lib/db.ts` sur `main`.
Aucune autre modification.

---

## 4. 2026-12-01 — Passage de .env.local au Transaction Pooler

````text
Mets à jour DATABASE_URL dans mon .env.local avec l'URL Transaction Pooler (:6543)
````

**Résumé :** `DATABASE_URL` de `.env.local` remplacée par l'URL du pooler (port 6543), fichier non versionné.
Connexion, import (1 900 cellules) et application locale revérifiés.

---

## 5. 2026-12-01 — Authentification, droits par rôle, onglet Administration et tris

````text
Nous passons à l'évolution de l'application Leonida SIRH : mise en place de la page d'accueil avec authentification, contrôle strict des droits d'accès par rôle, refonte du menu avec un onglet "Administration du personnel" et ajout d'options de tri avancées.

Applique rigoureusement les 4 points suivants dans le code :

### 1. Page d'accueil et écran de connexion par utilisateur
- Crée une vraie page d'accueil (`/`) faisant office d'écran de connexion pour chaque utilisateur de la base Supabase (par exemple via son email professionnel ou son `id_collaborateur` et un mot de passe / code d'accès initial, avec un bouton de connexion rapide ou un encart de démonstration listant un compte test pour chacun des 3 profils : `RH_ADMIN`, `MANAGER`, `COLLABORATEUR` pour faciliter nos tests).
- Stocke la session utilisateur de façon sécurisée côté serveur (cookie HTTPOnly signé / JWT) afin que chaque requête connaisse l'identité et le rôle exacts de la personne connectée.
- Ajoute un bouton "Déconnexion" visible dans la barre de navigation.

### 2. Sécurité des accès et audit anti-contournement (Rôle COLLABORATEUR)
- Applique la séparation des droits suivante :
  - **RH_ADMIN :** accès complet à l'onglet "Administration du personnel" et à tous les dossiers salariés.
  - **MANAGER :** accès uniquement à sa propre fiche et aux dossiers des collaborateurs dont il est le manager direct.
  - **COLLABORATEUR :** accès exclusivement à sa propre fiche personnelle. Il ne doit pas voir l'annuaire global des autres salariés.
- **Protection serveur et API :** Vérifie systématiquement l'identité et le rôle côté serveur (sur les pages et sur toutes les routes API `/api/...`). Un utilisateur connecté en `COLLABORATEUR` ne doit en aucun cas pouvoir consulter, modifier ou récupérer les données d'un autre salarié, même s'il tape l'ID ou l'URL d'un collègue dans la barre d'adresse ou s'il interroge directement l'API.
- **Audit demandé dans ta réponse :** Une fois le code mis à jour, liste toutes les failles de sécurité éventuelles qui existaient avant ou auxquelles il faut faire attention, explique chacune en termes simples et non techniques, et indique comment tu les as corrigées.

### 3. Onglet "Administration du personnel"
- Crée une barre de navigation principale (menu latéral ou en-tête) contenant un onglet **"Administration du personnel"**.
- Place l'annuaire complet des dossiers salariés à l'intérieur de cet onglet (accessible aux `RH_ADMIN` et aux `MANAGER` pour leur périmètre ; un `COLLABORATEUR` arrive directement sur son propre dossier personnel).

### 4. Options de tri de l'annuaire des salariés
Dans l'annuaire des dossiers salariés, ajoute un sélecteur de tri proposant les options suivantes :
- **Par défaut (au chargement de la page) :** Trié par **date d'entrée** (du plus ancien au plus récent ou chronologique), **en plaçant systématiquement tous les salariés ayant une date de sortie renseignée (salariés sortis) tout à la fin de la liste**.
- **Ordre alphabétique du Nom (A → Z)**
- **Ordre alphabétique inversé du Nom (Z → A)**
- **Date d'entrée** (croissant / décroissant)
- **Date de sortie** (avec mise en avant des salariés ayant une date de sortie)
````

**Résumé :** connexion avec session JWT signée, table `comptes_acces`, `src/proxy.ts`, droits appliqués dans chaque requête SQL, onglet « Administration du personnel », 7 tris.
Script `tester-securite.mjs` (11 032 vérifications) et audit de sécurité dans la réponse.

---

## 6. 2026-12-01 — Bloquer les salariés sortis

````text
Oui, bloque-les
````

**Résumé :** connexion et sessions refusées aux salariés dont la date de sortie est dépassée (`src/lib/auth/session.ts`, `connexion.ts`).
Test de sécurité étendu aux 23 sortis et aux 77 présents.

---

## 7. 2026-12-01 — Question sur les identifiants

````text
C'est quoi les identifiants du coup ?
````

**Résumé :** explication (e-mail ou matricule + code individuel dans `acces-initiaux.csv`, comptes de démonstration).
Aucun fichier modifié.

---

## 8. 2026-12-01 — Login par e-mail, mot de passe commun, architecture modulaire et tri « Par défaut »

````text
Non, tout d'abord je veux que tous les logins soit le mail professionnel, et comme mot de passe je veux que cela soit le même pour tous : [MASQUÉ]
De plus,

Réorganise le code existant du projet Leonida SIRH (qui contient déjà l'authentification, la gestion des rôles, la page d'accueil, l'onglet "Administration du personnel" et le tri) en une architecture strictement modulaire et cloisonnée, sans modifier aucune fonctionnalité ni le comportement actuel.

Applique rigoureusement cette structure :

### 1. Découpage en dossiers isolés (`src/core/` et `src/modules/`)
- **`src/core/` (socle commun) :** Range ici uniquement la connexion à Supabase (`db`), l'authentification/gestion des rôles et la protection des accès (`auth`), le menu de navigation principal et la page d'accueil (`home`).
- **`src/modules/administration-personnel/` (module existant isolé) :** Déplace ici tout le code spécifique à l'onglet "Administration du personnel" (annuaire des dossiers salariés, fiches individuelles, options de tri, composants et requêtes dédiés).
- **Futurs modules (`src/modules/<nom-du-module>/`) :** Chaque futur onglet ou module (ex: `conges`, `entretiens`, `paie`) devra être créé dans son propre sous-dossier hermétique sous `src/modules/<nom-du-module>/`.
- **Cloisonnement strict :** Un module ne doit jamais importer directement des fichiers internes d'un autre module. Les seules passerelles autorisées entre modules sont :
  1. Le socle `src/core/` (page d'accueil et menu de navigation principal).
  2. Des flux transverses explicites dans `src/workflows/` uniquement lorsqu'un processus métier relie deux modules.

### 2. Création d'un fichier de règles permanentes (`CLAUDE.md`)
Crée un fichier `CLAUDE.md` à la racine du projet contenant cette règle impérative :
> "Architecture modulaire stricte : Chaque onglet/module est isolé dans `src/modules/<nom-du-module>/`. À chaque nouveau prompt, interviens UNIQUEMENT dans le ou les dossiers de modules explicitement mentionnés par l'utilisateur. Ne modifie jamais les autres dossiers de modules existants, sauf pour enregistrer l'entrée du menu ou un workflow explicite. Ne fais JAMAIS de git push automatique : attends toujours la validation locale de l'utilisateur."

### 3. Validation locale uniquement
- Mets à jour tous les imports pour que l'application fonctionne exactement comme avant (connexion, sécurité des rôles, onglet Administration du personnel et tris).
- Vérifie que `npm run build` compile sans aucune erreur.
- Ne fais pas de `git push` : laisse-moi vérifier en local sur `localhost:3000` avant toute mise en ligne.

Dans les tris je veux que tu me renomme le "Date d'entrée, salariés sortis à la fin" en "Par défaut"
````

**Résumé :** code réparti entre `src/core/`, `src/modules/administration-personnel/` et `src/workflows/`, `CLAUDE.md` créé, cloisonnement vérifié par `eslint-cloisonnement.mjs`.
Connexion par e-mail uniquement avec mot de passe commun (`scripts/creer-comptes.mjs`), tri renommé « Par défaut ».

---

## 9. 2026-12-01 — Colonnes distinctes pour les dates d'entrée et de sortie

````text
Je veux des colonnes distinctes pour la date d'entrée et de sortie, si le salarié n'est pas sortie celle-ci doit être vide
````

**Résumé :** colonnes « Date d'entrée » et « Date de sortie » séparées dans `Annuaire.tsx`, sortie vide si non renseignée.
Affichage en fiches sur petit écran conservé.

---

## 10. 2026-12-01 — Sous-onglets, pagination, accordéon, accueil portail et thème

````text
En respectant strictement l'architecture modulaire définie dans `CLAUDE.md` (interviens uniquement dans `src/core/`, `src/app/` et dans le module `src/modules/administration-personnel/`), applique les 5 évolutions suivantes :

### 1. Découpage des onglets du module "Administration du personnel" (`src/modules/administration-personnel/`)
- Le module **Administration du personnel** ne doit plus être une page directe, mais contenir deux sous-onglets distincts :
  1. **Mon dossier :** affiche la fiche personnelle du collaborateur connecté (accessible à tous les profils : `RH_ADMIN`, `MANAGER`, `COLLABORATEUR`).
  2. **Annuaire :** reprend l'intégralité de la vue actuelle des dossiers salariés (liste, recherche, filtres, options de tri et accès aux fiches individuelles selon les droits du rôle connecté : complet pour `RH_ADMIN`, équipe pour `MANAGER`, masqué/interdit pour `COLLABORATEUR`).

### 2. Pagination de l'Annuaire (10 salariés par page)
- Dans l'onglet **Annuaire**, ajoute une pagination affichant exactement **10 salariés par page**.
- Affiche des contrôles de navigation clairs en bas de liste (Précédent, numéros de pages, Suivant, ainsi que l'indication du nombre total de salariés et de la page courante).
- La pagination doit fonctionner en parfaite cohérence avec les options de tri et de recherche (changement de tri ou recherche remet à la page 1).

### 3. Panneau latéral avec menus déroulants (`src/core/`)
- Dans la barre de navigation latérale, transforme chaque **module** (à commencer par **Administration du personnel**) en **menu déroulant (accordéon)**.
- Cliquer sur le nom d'un module ne doit jamais ouvrir de page : cela sert uniquement à déplier ou replier la liste de ses sous-onglets (**Mon dossier** et **Annuaire** pour *Administration du personnel*, en respectant les permissions du rôle connecté).

### 4. Nouvelle page d'accueil portail + Logo cliquable (`src/core/`)
- Rends le logo et le nom **"Leonida People platform"** en haut du panneau latéral cliquables : un clic redirige vers la page d'accueil connectée (`/accueil` ou `/dashboard`).
- Sur cette page d'accueil, affiche les **modules en grand format (cartes visuelles)** au centre de l'écran.
- Lorsqu'on clique sur une carte module (ex: *Administration du personnel*), une **petite bulle flottante (popover / menu contextuel)** s'ouvre directement au niveau de la carte avec la liste cliquable de ses onglets (**Mon dossier**, **Annuaire**) pour y accéder en un clic.
- *Note :* Si l'utilisateur n'est pas encore connecté, la racine `/` affiche toujours l'écran de connexion ; une fois connecté, il arrive sur cette nouvelle page d'accueil portail.

### 5. Bouton Mode Clair / Mode Sombre (`src/core/`)
- Ajoute tout en haut à droite de l'interface une **icône fusionnée d'une lune et d'un soleil** permettant de basculer instantanément toute l'application entre le **mode clair** et le **mode sombre** (avec sauvegarde du choix dans le navigateur).

### 6. Validation locale uniquement
- Vérifie que `npm run build` compile sans aucune erreur.
- Ne fais pas de `git push` : laisse-moi vérifier tout le comportement en local sur `localhost:3000` d'abord.
````

**Résumé :** sous-onglets `/administration/mon-dossier` et `/administration/annuaire`, pagination par 10, menu latéral en accordéon, accueil portail `/accueil` avec bulle, logo cliquable.
Bouton mode clair / sombre (`BoutonTheme.tsx`, `theme.ts`) ; test de sécurité adapté (14 911 vérifications).

---

## 11. 2026-12-01 — Bulle de l'accueil : grandes tuiles et croix de fermeture

````text
Pour l'accueil quand je clique sur un module, l'affichage des onglets doit se faire plus ou moins gros en rectangulaire avec les icones des onglets en grand et le nom de l'onglet au dessus de celui-ci, également je veux l'ajout d'une petite croix pour fermer la bulle interractive quand je clique sur le module d'accueil. PS : le clique dans le vide qui fait fermer l'affichage du module doit rester
````

**Résumé :** bulle refaite dans `src/core/home/CarteModule.tsx` : grandes tuiles rectangulaires (nom au-dessus, grande icône) et croix de fermeture.
Fermeture par clic dans le vide et Échap conservée.

---

## 12. 2026-12-01 — Mise en ligne de l'ensemble

````text
Je veux que tu me push tout maintenant sur git
````

**Résumé :** vérification des secrets, puis commit `f7f869e` (72 fichiers) poussé sur `main`.
Aucune modification de code.

---

## 13. 2026-12-01 — Encart de démonstration en production

````text
En respectant strictement `CLAUDE.md` (interviens uniquement dans `src/core/`), fais en sorte que l'encart de démonstration avec les comptes test cliquables sur la page de connexion s'affiche également en production sur Vercel
````

**Résumé :** l'encart de démonstration dépend désormais uniquement de `DEMO_LOGIN` (`src/core/auth/connexion.ts`, `PageAccueil.tsx`), y compris sur Vercel.
Risque signalé : accès RH_ADMIN sans mot de passe pour quiconque atteint le site.

---

## 14. 2026-12-01 — Pousser l'encart de démonstration

````text
Ok push le
````

**Résumé :** commit `9bde063` (2 fichiers de `src/core/`) poussé sur `main`.
Aucune autre modification.

---

## 15. 2026-12-02 — Journal des prompts

````text
Crée un fichier `HISTORIQUE_PROMPTS.md` à la racine du projet et ajoute la règle suivante dans `CLAUDE.md` :

> "Journalisation des prompts : À chaque nouvelle demande ou modification fonctionnelle de l'utilisateur, ajoute automatiquement à la fin de `HISTORIQUE_PROMPTS.md` la date, le titre court de la demande, le prompt exact tel qu'il a été envoyé, et un résumé en 2 lignes des fichiers ou fonctionnalités modifiés."

Initialise dès maintenant `HISTORIQUE_PROMPTS.md` en y reconstituant dans l'ordre chronologique tous les prompts et demandes que je t'ai envoyés depuis le début du projet jusqu'à aujourd'hui. Ne fais pas de `git push` automatique.
````

**Résumé :** création de `HISTORIQUE_PROMPTS.md` (15 prompts reconstitués) et ajout de la règle de journalisation dans `CLAUDE.md`.
Aucun code applicatif modifié.

---

## 16. 2026-12-02 — Installation, synchro GitHub et serveur local

````text
Installe les dépendances (npm install), fais un git pull pour vérifier la synchro GitHub, et lance le serveur local.
````

**Résumé :** `npm install` réussi ; `git pull` et `next dev` impossibles car le dossier local est incomplet (`.git` sans `objects/`/`refs/`, `src/` réduit à `proxy.ts`).
Ajout d'une configuration `leonida-dev` (`npm run dev`) dans `.claude/launch.json`. Aucun code applicatif modifié.

---

## 17. 2026-12-02 — Restauration du dépôt depuis GitHub

````text
Sauvegarde mon fichier .env.local actuel, télécharge une copie complète et propre du dépôt GitHub dans ce dossier Leonida-SIRH (remplace les fichiers manquants ou incomplets comme src/), remets .env.local en place, puis lance npm install.
````

**Résumé :** sauvegarde dans `Leonida-SIRH-sauvegarde-20261202`, puis copie du clone propre (`.git` et `src/` complets) ; `CLAUDE.md` et `.claude/launch.json` locaux, plus récents, conservés.
`.env.local` intact, `git pull` à jour avec `origin/main`, `npm install` à jour. Aucun code applicatif modifié.

---

## 18. 2026-12-02 — Entrées des modules Recrutement et GTA

````text
Mets à jour le fichier `CLAUDE.md` et prépare l'entrée des deux nouveaux modules en respectant strictement ces règles :

1. **Ne touche pas au module existant** : Le module **Administration du personnel (ADP)** existe déjà et ne doit pas être modifié.
2. **Ajout des entrées principales uniquement dans `src/core/`** : Ajoute uniquement les deux entrées principales manquantes dans le menu latéral et sur la page d'accueil :
   - **Recrutement** (`/recrutement`)
   - **GTA** (`/gta`)
   Crée uniquement une page d'accueil minimale pour chacun de ces deux modules (sans créer leurs sous-onglets ni leurs tables maintenant : chaque binôme créera ses propres sous-onglets internes à l'intérieur de `src/modules/recrutement/` et `src/modules/gta/`).
3. **Ajoute ces règles d'architecture dans `CLAUDE.md`** :
   - **Base de données universelle (`employees`)** : La base Supabase est commune aux 3 modules (Administration du personnel, Recrutement, GTA). Tous les modules doivent lire l'identité, le service, le manager (`manager_id`) et la date d'entrée depuis la table centrale `employees`, sans jamais dupliquer ces informations ailleurs. Chaque développeur créera librement ses propres tables métier dans son module en les reliant uniquement via `employee_id`. Tout salarié ajouté dans `employees` (depuis l'ADP ou par conversion d'un candidat recruté) doit être pris en compte automatiquement par la GTA.
   - **Navigation autonome** : Chaque module gère ses propres sous-onglets internes dans son dossier `src/modules/<module>/` sans modifier `src/core/`.
   - **Règle spécifique pour le module GTA (phase de développement)** : Pendant toute la création du module GTA, la vue et l'accès sont identiques pour tous les collaborateurs connectés (aucune restriction par rôle à implémenter pour l'instant). Les permissions par rôle (`COLLABORATEUR`, `MANAGER`, `RH_ADMIN`) seront définies et ajoutées uniquement une fois le module GTA finalisé.

Vérifie que le build passe sans erreur, mais ne fais pas de `git push` automatique.
````

**Résumé :** `menu.ts`, `Navigation.tsx` et `CarteModule.tsx` (core) acceptent un module à entrée unique (`href`) ; ajout de Recrutement et GTA, avec pages d'accueil minimales dans `src/modules/recrutement/` et `src/modules/gta/` et routes `/recrutement`, `/gta`.
`CLAUDE.md` : règles base universelle (`employees` = `public.collaborateurs`), navigation autonome et GTA sans rôles pendant le développement. ADP inchangé ; lint et build OK.
---

## 19. 2026-12-04 — Système d'alertes multi-modules et « Mes échanges »

````text
Crée l'architecture et l'interface préparatoire d'un système d'alertes multi-modules (prévu pour recevoir plus tard des alertes de l'ADP, de la GTA et du Recrutement), sans développer encore les pages cibles ni les règles métier qui génèrent ces alertes.

1. Architecture de données prête pour les 3 modules :

Prépare la structure de données (et la table/migration Supabase si nécessaire) capable de stocker des alertes avec : un identifiant, le module d'origine (ADP, GTA, ou Recrutement), le niveau d'urgence (rouge, orange, vert), un intitulé texte, une URL/lien cible (prévu pour rediriger plus tard vers l'élément concerné), la date et l'heure exactes de génération, un état lu / non lu, et un champ deleted_at (date/heure de suppression pour la corbeille).

Mets en place une fonction réutilisable propre pour que, plus tard, n'importe quel module puisse facilement créer une alerte.

2. Les 3 icônes d'alertes dans la barre supérieure globale (src/core/) :

Affiche en permanence sur toutes les pages du site, tout en haut au centre de la barre supérieure (sur la même ligne que le bouton mode clair/nuit, mais au milieu), 3 petites icônes / pastilles côte à côte : Rouge, Orange et Verte (avec leur compteur).

Au clic, ouvre une bulle déroulante (popover) avec ascenseur vertical (scrollable) affichant les alertes actives sous forme de petits rectangles empilés :

Format strict du texte : Pas de titre séparé, uniquement l'intitulé de l'alerte affiché sur 2 lignes maximum de 15 caractères par ligne (30 caractères max au total). Si l'intitulé dépasse 30 caractères, il est coupé net au 15e caractère de la 2e ligne (sans points de suspension ni débordement).

Affiche la date et l'heure exactes de génération de l'alerte.

Au clic sur une alerte : elle passe en lu et déclenche la redirection vers son lien cible (pour l'instant, prévoir la mécanique de navigation vers le lien prévu même si la page n'est pas encore développée).

3. Onglet compact « Mes échanges » (façon boîte mail) :

Ajoute juste à côté des 3 icônes (dans la même barre supérieure) un petit lien / onglet compact de la taille d'une icône de favoris Chrome nommé Mes échanges.

Au clic sur Mes échanges, ouvre une vue dédiée faisant office de boîte mail qui répertorie l'intégralité des alertes avec :

Deux vues / onglets internes : Boîte de réception et Corbeille.

Dans la Boîte de réception : affichage clair de toutes les alertes non supprimées avec un visuel distinct entre lu et non lu (ex. fond/texte en gras + indicateur pour non lu), la date/heure de génération, le clic vers le lien cible, et un bouton pour supprimer (envoyer à la corbeille).

Dans la Corbeille : affichage visuel uniquement des alertes supprimées. Les alertes restent conservées dans la corbeille pendant 30 jours puis sont automatiquement supprimées définitivement passé ce délai (gérer le filtrage/nettoyage automatique à J+30). Aucun bouton ni aucune action ne doit permettre de vider la corbeille ou de supprimer manuellement un élément depuis la corbeille (impossible pour tous les utilisateurs).

Ajoute 4 à 5 alertes d'exemple fictives (dont certaines dépassant 30 caractères pour tester la coupure nette au 15e caractère de la 2e ligne, ainsi qu'une alerte déjà placée dans la corbeille) pour vérifier immédiatement le rendu.
````

**Résumé :** migration `0003_alertes.sql` (table `alertes` + 5 exemples par compte, dont 1 en corbeille) et socle `src/core/alertes/` (`creerAlerte`, lecture avec purge J+30, actions lire/supprimer).
Barre supérieure : 3 pastilles avec bulle (coupure 2 × 15 caractères) et lien « Mes échanges » vers `/mes-echanges` (réception / corbeille en lecture seule) ; règles ajoutées dans `CLAUDE.md`.

---

## 20. 2026-12-04 — Découpage 2×20 et lecture façon e-mail dans « Mes échanges »

````text
pporte les deux améliorations suivantes au système d'alertes et à l'onglet « Mes échanges » dans `src/core/`, sans toucher aux dossiers des modules métier :
1. Formatage strict du texte dans la bulle déroulante des notifications (les 3 icônes) :

* Passe la limite à 20 caractères maximum par ligne sur 2 lignes maximum.
* Règle de coupure entre la ligne 1 et la ligne 2 : Un mot ne doit jamais être coupé en deux entre la 1re et la 2e ligne. Si un mot dépasse les 20 caractères de la ligne 1, il doit basculer en entier au début de la 2e ligne.
* Règle de coupure à la fin de la ligne 2 : Un mot ne doit jamais être coupé à la fin de la 2e ligne. Si l'ajout du mot suivant fait dépasser la limite des 20 caractères sur la 2e ligne, ce mot doit disparaître complètement et être remplacé par `...` à la fin de la 2e ligne (en veillant à ce que la ligne 2 avec `...` ne dépasse pas 20 caractères).

2. Ouverture des messages façon e-mail dans « Mes échanges » (Boîte de réception ET Corbeille) :

* Lorsqu'on clique sur un message dans la Boîte de réception ou dans la Corbeille, il doit s'ouvrir en vue lecture complète (panneau de lecture façon client mail) pour permettre sa consultation intégrale, y compris pour les messages situés dans la corbeille.
* L'en-tête du message ouvert doit afficher clairement les champs d'un vrai mail :
   * Objet : l'intitulé complet de l'alerte/du message.
   * Expéditeur : `Notification auto` (avec le badge du module d'origine : `ADP`, `GTA` ou `Recrutement`) pour les alertes générées automatiquement.
   * Destinataire (`À`) : le destinataire du message.
   * Copie (`Cc`) : les personnes en copie (afficher `Aucune` ou la liste des personnes en copie).
   * Date et heure exactes de réception.
   * Corps du message complet en dessous.
* Bouton « Répondre » : prévois l'interface et la mécanique d'un bouton « Répondre » (et « Répondre à tous »), mais désactive/bloque ce bouton pour tout message de type `Notification auto` avec une mention claire indiquant qu'il est impossible de répondre à une notification automatique (cela sera paramétré plus tard).
* Corbeille : les messages dans la corbeille sont donc ouvrables et consultables comme dans la boîte de réception, mais il reste strictement impossible de les supprimer définitivement ou de vider la corbeille manuellement (suppression automatique uniquement au bout de 30 jours).
* Mets à jour les données d'exemple fictives avec des textes variés (dont des mots longs et des phrases dépassant 40 caractères) pour vérifier immédiatement le découpage propre sur 2×20 caractères avec `...` ainsi que l'ouverture façon mail dans la boîte de réception et la corbeille.

Règle stricte de cloisonnement : Travaille uniquement dans `src/core/` (et `supabase/` si tu ajoutes les colonnes nécessaires). Ne modifie aucun fichier dans `src/modules/recrutement/`, `src/modules/gta/` ou `src/modules/administration-personnel/`.
````

**Résumé :** `decouperIntitule` coupe sur 2 × 20 caractères par mots avec `...` ; migration `0004_alertes_messages.sql` (corps, expéditeur, Cc, nouveaux exemples + message manager).
« Mes échanges » : panneau de lecture (Objet, De + badge module, À, Cc, date, corps) en réception et corbeille, Répondre / Répondre à tous bloqués pour les notifications auto.

---

## 21. 2026-12-04 — Bulle vers « Mes échanges » et pagination

````text
Apporte les 3 corrections suivantes au système de notifications et à l'onglet « Mes échanges » dans `src/core/`, sans toucher aux dossiers des modules métier :
1. Supprimer le bouton / lien « Ouvrir l'élément concerné » :

* Retire complètement le bouton ou lien « Ouvrir l'élément concerné » de la vue lecture des messages, aussi bien dans la Boîte de réception que dans la Corbeille.

2. Redirection au clic sur une notification de la bulle :

* Lorsqu'on clique sur une notification dans la bulle déroulante des 3 icônes (Rouge, Orange, Vert), cela doit ouvrir directement l'onglet « Mes échanges » et sélectionner/afficher immédiatement le mail correspondant à cette notification (tout en la passant à l'état `lu`), au lieu d'essayer de rediriger vers une autre page du site.

3. Pagination dans « Mes échanges » (10 mails par page) :

* Ajoute un système de pagination affichant 10 mails maximum par page dans la liste des messages (pour la Boîte de réception comme pour la Corbeille), avec des contrôles clairs en bas de liste (`Page précédente`, numéro de page / total de pages, `Page suivante`).
* Si tu peux, ajoute suffisamment d'exemples fictifs (par exemple 12 à 15 messages) pour que je puisse vérifier immédiatement le passage à la page 2.

Règle stricte de cloisonnement : Travaille uniquement dans `src/core/`. Ne modifie aucun fichier dans `src/modules/recrutement/`, `src/modules/gta/` ou `src/modules/administration-personnel/`.
````

**Résumé :** `src/core/alertes/` : lien « Ouvrir l'élément concerné » retiré, clic dans la bulle = message lu et ouvert dans « Mes échanges » (bonne page), pagination à 10 par page.
Migration `0005_alertes_exemples_pagination.sql` : 8 notifications fictives de plus par compte (15 messages au total). Aucun module modifié.

---

## 22. 2026-12-04 — Bulle des non lues et réponse À / Cc / Cci avec auto-complétion

````text
Apporte les deux évolutions suivantes au système de notifications et à l'onglet « Mes échanges » dans `src/core/`, sans toucher aux dossiers des modules métier :
1. Disparition de la notification dans la bulle après le clic :

* Lorsqu'on clique sur une notification dans la bulle déroulante des 3 icônes (Rouge, Orange, Vert), en plus d'ouvrir l'onglet « Mes échanges » directement sur le mail correspondant :
   * La notification passe à l'état `lu`.
   * Elle disparaît immédiatement de la bulle déroulante (et décrémente donc le compteur de la pastille de couleur correspondante).
   * Elle reste en revanche bien conservée et consultable dans la Boîte de réception de « Mes échanges » (en tant que message lu).

2. Champs de destinataires (`À`, `Cc`, `Cci`) et auto-complétion lors de la réponse à un message :

* Lorsqu'on clique sur « Répondre » (ou « Répondre à tous ») sur un message éligible, affiche une zone de rédaction comprenant clairement les trois lignes :
   * `À` : destinataire(s) principal(aux).
   * `Cc` : personnes en copie.
   * `Cci` : personnes en copie cachée.
* Chacune de ces trois lignes doit permettre d'ajouter et de retirer plusieurs personnes sous forme de badges/étiquettes (chips).
* Auto-complétion progressive dès le 3e caractère (salariés actifs uniquement) :
   * Seules les personnes encore présentes dans l'entreprise apparaissent dans les suggestions (exclure automatiquement tous les salariés sortis / inactifs de la table centrale `employees`, et prévoir quelques salariés actifs et sortis de démonstration si la base est vide).
   * Tant que l'utilisateur a tapé moins de 3 caractères dans un champ (`À`, `Cc` ou `Cci`), aucune suggestion ne s'affiche.
   * À partir du 3e caractère saisi, affiche une liste déroulante contenant uniquement les salariés actifs dont le prénom ou le nom commence par la chaîne tapée (insensible à la casse et aux accents), triée automatiquement par ordre alphabétique (ex. taper `Sof` propose `Sofiane...`, `Sofie...`, puis `Sofia` affine pour ne garder que `Sofiane...`, et ainsi de suite à chaque caractère ajouté).
* Rappel des règles conservées :
   * Le bouton « Répondre » reste désactivé/bloqué sur les messages de type `Notification auto`.
   * Ajoute au moins 1 ou 2 messages fictifs envoyés par un collègue (hors `Notification auto`) dans la boîte de réception pour que je puisse tester immédiatement le clic sur « Répondre » et l'auto-complétion sur `À`, `Cc` et `Cci`.

Règle stricte de cloisonnement : Travaille uniquement dans `src/core/` (en lisant la table `employees` en lecture seule pour l'auto-complétion). Ne modifie aucun fichier dans `src/modules/recrutement/`, `src/modules/gta/` ou `src/modules/administration-personnel/`.
````

**Résumé :** `src/core/alertes/` : la bulle ne montre que les non lues ; nouvelle zone de réponse `Redaction.tsx` (badges À/Cc/Cci) et recherche `recherche.ts` (salariés présents, dès 3 caractères, sans accents).
Migration `0006_alertes_message_collegue.sql` : un message fictif d'un collègue (avec un Cc) par compte. Aucun module modifié.

---

## 23. 2026-12-04 — Pagination par numéros et réponse interdite depuis la corbeille

````text
Apporte les deux corrections suivantes à l'onglet « Mes échanges » dans `src/core/`, sans toucher aux dossiers des modules métier :
1. Pagination de type « annuaire » avec fenêtres de 3 pages et points de suspension (`...`) :

* Remplace la pagination simple par une pagination cliquable par numéros de page fonctionnant par groupes de 3 pages (tout en conservant l'affichage de 10 mails maximum par page) :
   * Toujours afficher : les 3 premières pages (`1 2 3`) et les 3 dernières pages (ex. `18 19 20`), avec une fenêtre glissante de 3 pages autour de la page active (`page - 1`, `page`, `page + 1`).
   * Séparateurs `...` : Insère `...` partout où il y a un saut entre deux blocs de numéros non consécutifs.
   * Exemples de rendu attendu (sur 20 pages) :
      * En page 1 : `1 2 3 ... 18 19 20`
      * En page 6 : `1 2 3 ... 5 6 7 ... 18 19 20`
      * En page 4 : `1 2 3 4 5 ... 18 19 20` (fusion propre sans doublon ni `...` inutile quand les blocs se touchent)
      * Si le nombre total de pages est inférieur ou égal à 6, afficher simplement tous les numéros de page sans `...`.
   * Ajoute suffisamment de messages d'exemple fictifs (par exemple 65 à 75 mails) pour pouvoir tester immédiatement les sauts de pages, l'affichage `1 2 3 ... 5 6 7 ... 8 9 10` et le clic sur chaque numéro.

2. Interdiction de répondre aux mails situés dans la Corbeille :

* Lorsqu'un message est ouvert depuis la Corbeille, il reste consultable en lecture seule mais il doit être strictement impossible d'y répondre : masque ou désactive complètement les boutons « Répondre » et « Répondre à tous » (ainsi que la zone de rédaction) pour tout message consulté dans la Corbeille, même s'il s'agit d'un message d'un collègue.

Règle stricte de cloisonnement : Travaille uniquement dans `src/core/`. Ne modifie aucun fichier dans `src/modules/recrutement/`, `src/modules/gta/` ou `src/modules/administration-personnel/`.
````

**Résumé :** `src/core/alertes/` : pagination par numéros (`numerosDePage` : 3 premières, 3 dernières, page ± 1, `...`) et réponse bloquée pour tout message en corbeille.
Migration `0007_alertes_exemples_masse.sql` : 100 notifications (dont 10 en corbeille) + 1 message de collègue en corbeille pour les 3 comptes de démo. Aucun module modifié.

---

## 24. 2026-12-05 — GTA Lot 1 : demandes d'absence, jauges et onglets

````text
En respectant strictement la charte graphique Leonida (`#0C1127` Nuit Profonde, dégradé signature Bleu `#3B5CCD` → Violet `#6647C1` → Magenta `#DA4EC6` → Corail `#FE6B8F` → Ambre `#FFBD62`, polices Poppins/Inter, cartes verre dépoli) et les conventions techniques du dépôt (`db()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, requêtes SQL paramétrées `$1, $2` côté serveur uniquement), développe le Lot 1 du module GTA :

1. Migration SQL (`supabase/migrations/0008_gta_init.sql`) :
   * Crée la table `public.gta_demandes` liée à `public.collaborateurs(id_collaborateur)` avec : `id` (serial primary key), `id_collaborateur` (integer not null), `type_demande` (`'CP' | 'RTT' | 'MALADIE' | 'TELETRAVAIL' | 'HEURES_SUP' | 'ABSENCE_NON_REMUNEREE'`), `date_debut` (date), `demi_journee_debut` (`'JOURNEE' | 'APRES_MIDI'`), `date_fin` (date), `demi_journee_fin` (`'JOURNEE' | 'MATIN'`), `nb_jours_ouvres` (numeric(5,2)), `nb_heures` (numeric(5,2), nullable, pour les heures sup), `statut` (`'BROUILLON' | 'EN_ATTENTE' | 'VALIDEE' | 'REFUSEE' | 'ANNULEE'`), `commentaire` (text), `motif_refus` (text), `id_valideur` (integer, nullable), `created_at` (timestamptz default now()), `decided_at` (timestamptz, nullable).
   * Crée la table `public.gta_compteurs_recup` (`id_collaborateur` primary key references `public.collaborateurs`, `solde_heures_recup` numeric(6,2) default 0).
   * Active le RLS (`enable row level security`) et applique `revoke all` sur ces tables comme sur les autres migrations du projet.
2. Navigation interne à 3 onglets dans `src/modules/gta/` :
   * Remplace la page d'accueil vide par une navigation interne claire à 3 onglets autonomes accessibles à tout utilisateur connecté pendant la phase de build :
      1. Espace Utilisateur (actif par défaut)
      2. Espace Expert (Manager / RH) (placeholder propre prêt pour le Lot 2)
      3. Espace Paramétrage (placeholder propre prêt pour le Lot 3)
3. Contenu complet de l'onglet « Espace Utilisateur » :
   * Jauges en dégradé : lis `solde_cp`, `solde_rtt` et `taux_temps_travail` du collaborateur connecté depuis `public.collaborateurs` (ainsi que `solde_heures_recup` depuis `public.gta_compteurs_recup`) et affiche 3 jauges visuelles en dégradé signature avec le volume de jours/heures « En attente » à côté.
   * Modale « + Nouvelle demande » (Absence / Télétravail / Heures sup) :
      * Permet de choisir le type (`CP`, `RTT`, `Télétravail`, `Maladie`, `Absence non rémunérée`, `Heures supplémentaires`), la date de début, la date de fin, les options demi-journée (début après-midi / fin matin) ou le nombre d'heures pour les heures sup, et un commentaire.
      * Calcule dynamiquement en temps réel le nombre de jours ouvrés (exclusion automatique des samedis, dimanches et jours fériés légaux français 2026/2027).
      * Contrôles bloquants avant soumission : date de fin ≥ date de début, interdiction de chevauchement avec une demande `EN_ATTENTE` ou `VALIDEE`, et blocage si le solde CP ou RTT disponible (déduction faite des demandes déjà `EN_ATTENTE`) est insuffisant.
      * Enregistre la demande en statut `EN_ATTENTE` via Server Action (sans déduire le solde réel de `public.collaborateurs` tant qu'elle n'est pas validée).
   * Historique personnel : liste chronologique des demandes du collaborateur avec badges de statut normalisés (Gris Brume `BROUILLON`, Ambre `#FFBD62` `EN_ATTENTE`, Vert `#2EE6A6` `VALIDEE`, Rouge `#FF4D6D` `REFUSEE`), affichage du motif de refus si refusée, et bouton Annuler sur les demandes `EN_ATTENTE`.

Règle stricte : travaille exclusivement dans `src/modules/gta/` et crée uniquement le fichier `supabase/migrations/0008_gta_init.sql`. Ne modifie aucun fichier dans `src/core/` ni dans les dossiers des deux autres modules.
````

**Résumé :** Migration `0008_gta_init.sql` (`gta_demandes`, `gta_compteurs_recup`, contraintes, RLS). `src/modules/gta/` : 3 onglets (`/gta?onglet=`), jauges CP / RTT / récupération,
modale « Nouvelle demande » (jours ouvrés et fériés calculés en direct, contrôles refaits côté serveur sous verrou), historique avec badges et annulation. Aucun autre module ni `src/core/` modifié.

---

## 25. 2026-12-05 — GTA Lot 2 : Espace Expert (validation, planning, variables)

````text
En conservant strictement la charte graphique Leonida et les règles techniques du dépôt (`db()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, requêtes SQL paramétrées `$1, $2`, et `creerAlerte` de `@/core/alertes`), développe le Lot 2 du module GTA en remplaçant le placeholder de l'onglet Espace Expert (Manager / RH) :

1. File de validation des demandes en attente :
   * Affiche toutes les demandes au statut `EN_ATTENTE` (avec jointure sur `public.collaborateurs` pour afficher nom, prénom, service, type de demande, période, nombre de jours ouvrés / heures et commentaire).
   * Rappel phase de build : affiche l'ensemble des demandes `EN_ATTENTE` de l'entreprise (sans filtrage strict par `id_manager` pendant le développement) tout en affichant le nom du manager rattaché.
   * Action « Valider » (Server Action transactionnelle) :
      * Passe la demande au statut `VALIDEE` (`id_valideur` = id de l'utilisateur connecté, `decided_at = now()`).
      * Si `type_demande == 'CP'`, décrémente `solde_cp` de `nb_jours_ouvres` dans `public.collaborateurs` (en vérifiant que le solde reste ≥ 0).
      * Si `type_demande == 'RTT'`, décrémente `solde_rtt` de `nb_jours_ouvres` dans `public.collaborateurs`.
      * Si `type_demande == 'HEURES_SUP'`, incrémente `solde_heures_recup` de `nb_heures` dans `public.gta_compteurs_recup` (`ON CONFLICT DO UPDATE`).
      * Après le `COMMIT` de la transaction, envoie une notification via `creerAlerte` au collaborateur demandeur : `module: "GTA"`, `niveau: "VERT"`, `intitule` court (≤ 38 caractères, ex. `"Demande validée : CP"`), `lien: "/gta"`, et le détail de la période validée dans `corps`.
   * Action « Refuser » :
      * Ouvre une petite modale ou un champ exigeant un motif de refus obligatoire (bouton bloqué si vide).
      * Passe la demande au statut `REFUSEE` avec `motif_refus`, `id_valideur` et `decided_at` (sans toucher aux soldes).
      * Après le `COMMIT`, envoie une notification via `creerAlerte` au collaborateur demandeur : `module: "GTA"`, `niveau: "ROUGE"`, `intitule` court (≤ 38 caractères, ex. `"Demande refusée : CP"`), `lien: "/gta"`, et le motif de refus dans `corps`.
2. Planning mensuel d'équipe :
   * Affiche une grille calendrier mensuelle interactive (avec sélecteur de mois et filtre par `code_service`) montrant les collaborateurs présents (`PRESENT`) en lignes et les jours ouvrés du mois en colonnes, avec des pastilles colorées par type de demande `VALIDEE` ou `EN_ATTENTE` (CP, RTT, Télétravail, Maladie, Absence non rémunérée).
3. Régularisation manuelle de soldes & Récapitulatif mensuel des variables :
   * Régularisation : un panneau/modale permettant d'ajuster manuellement le `solde_cp`, `solde_rtt` (dans `public.collaborateurs`) ou `solde_heures_recup` d'un salarié avec un motif obligatoire (journalisé dans une table `public.gta_regularisations` créée dans `supabase/migrations/0009_gta_expert.sql` avec RLS et `revoke all`).
   * Récapitulatif mensuel des variables : tableau synthétique par collaborateur sur le mois sélectionné (total jours CP validés, RTT validés, Maladie, Absences non rémunérées, Télétravail, Heures sup validées) avec bouton Exporter CSV (encodage UTF-8 avec BOM pour Excel).
4. Branchement de l'alerte de soumission (dans l'Espace Utilisateur) :
   * Lorsqu'un collaborateur crée une nouvelle demande dans `actions.ts`, après le `COMMIT`, envoie une alerte via `creerAlerte` à son `id_manager` (si renseigné dans `public.collaborateurs`) : `module: "GTA"`, `niveau: "ORANGE"`, `intitule` court (≤ 38 caractères, ex. `"Demande GTA : P. Blanc"`), `lien: "/gta?onglet=expert"`, et le détail dans `corps`.

Règle stricte : travaille exclusivement dans `src/modules/gta/` et crée uniquement `supabase/migrations/0009_gta_expert.sql`. Ne modifie aucun fichier dans `src/core/` ni dans les dossiers des deux autres modules.
````

**Résumé :** Migration `0009_gta_expert.sql` (`gta_regularisations`, écart calculé, RLS). `src/modules/gta/` : Espace Expert en 3 rubriques (`vue=validation|planning|variables`, `mois=`, `service=`) :
validation / refus transactionnels avec alertes VERT / ROUGE, planning mensuel par demi-journée, récapitulatif et export CSV, régularisation journalisée ; alerte ORANGE au manager à la soumission.

---

## 26. 2026-12-05 — GTA Lot 3 : Espace Paramétrage (cycles, majorations, fériés et ponts)

````text
En conservant strictement la charte graphique Leonida et les règles techniques du dépôt (`db()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, requêtes SQL paramétrées `$1, $2`), reste sur la branche locale `gta/lot-1` et développe le Lot 3 du module GTA en remplaçant le placeholder de l'onglet Espace Paramétrage :

1. Migration SQL (`supabase/migrations/0010_gta_parametrage.sql`) :
   * Crée la table `public.gta_cycles_travail` (`id` serial primary key, `code` text unique not null, `libelle` text not null, `heures_hebdo` numeric(4,2) not null, `rtt_annuels` numeric(4,1) not null default 0, `est_forfait_jours` boolean not null default false, `actif` boolean not null default true) et insère 3 profils par défaut : `35H` (Temps plein 35h — 0 RTT), `39H` (Temps plein 39h — 10 RTT/an), `FORFAIT_JOURS` (Forfait 218 jours — 12 RTT/an).
   * Crée la table `public.gta_regles_majoration` (`id` serial primary key, `tranche` text not null, `taux_majoration` numeric(5,2) not null, `compensation` text not null default 'RECUPERATION') avec 2 tranches par défaut : `De la 36e à la 43e heure` (`25.00` %) et `À partir de la 44e heure` (`50.00` %).
   * Crée la table `public.gta_jours_feries` (`id` serial primary key, `date_ferie` date unique not null, `libelle` text not null, `est_fictif_ou_pont` boolean not null default false) pré-remplie avec les jours fériés français 2026 et 2027.
   * Active le RLS (`enable row level security`) et applique `revoke all` sur ces trois tables comme sur les migrations précédentes.
2. Interface de l'onglet « Espace Paramétrage » (`src/modules/gta/`) :
   * Bloc 1 — Cycles de travail : affichage en cartes et formulaire d'ajout/édition des régimes horaires (libellé, heures hebdomadaires, droits RTT annuels, option forfait jours).
   * Bloc 2 — Majoration des heures supplémentaires : tableau éditable des tranches de majoration (+25 %, +50 %) et du mode de compensation (Repos compensateur / Paiement).
   * Bloc 3 — Calendrier des jours fériés & ponts : liste filtrable par année (2026 / 2027) avec ajout/suppression d'un jour de fermeture ou pont employeur (et prise en compte de ces dates personnalisées dans le calcul des jours ouvrés de la modale de demande).
3. Finalisation :
   * Exécute `npm run db:migrate`, vérifie TypeScript et ESLint, et ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
   * Ne lance pas de test navigateur automatique : je vérifie l'affichage moi-même sur `localhost:3000/gta?onglet=parametrage`.

Règle stricte : travaille exclusivement dans `src/modules/gta/` et crée uniquement `supabase/migrations/0010_gta_parametrage.sql`. Ne modifie aucun fichier dans `src/core/` ni dans les dossiers des deux autres modules.
````

**Résumé :** Migration `0010_gta_parametrage.sql` (`gta_cycles_travail`, `gta_regles_majoration`, `gta_jours_feries` pré-remplis, contraintes, RLS, rejouable). `src/modules/gta/` : Espace Paramétrage en 3 blocs
(`composants/parametrage/`, `donnees/actionsParametrage.ts`, `?annee=`) ; ponts et fermetures exclus des jours ouvrés (modale, contrôle serveur, planning, variables) via `calendrier.ts`.

---

## 27. 2026-12-05 — GTA : contrôle d'accès par rôle (RBAC)

````text
En conservant strictement la charte graphique Leonida et les règles techniques du dépôt (`exigerUtilisateur()` de `@/core/auth/session`, `db()` de `@/core/db`), ajoute le contrôle d'accès par rôle (RBAC) sur l'ensemble du module `src/modules/gta/` (sans toucher à `src/core/` ni aux autres modules) :

1. Règles d'accès par rôle (basées sur le rôle de l'utilisateur connecté dans `exigerUtilisateur()` / `public.collaborateurs`) :
   * Collaborateur standard : accès uniquement à l'Espace Utilisateur (Lot 1). Les onglets « Espace Expert » et « Espace Paramétrage » sont masqués.
   * Manager (rôle Manager ou collaborateur ayant au moins un subordonné rattaché via `id_manager` en base) : accès à l'Espace Utilisateur (Lot 1) et à l'Espace Expert (Lot 2). L'onglet « Espace Paramétrage » est masqué.
   * Admin / RH : accès complet aux 3 espaces (Lots 1, 2 et 3).
2. Sécurisation côté serveur et Server Actions :
   * Sur la page `/gta`, si un utilisateur tente de forcer un onglet interdit via l'URL (`?onglet=expert` pour un collaborateur, ou `?onglet=parametrage` pour un collaborateur/manager), redirige-le automatiquement vers l'onglet autorisé par défaut (`utilisateur`).
   * Dans `actionsExpert.ts` et les actions de paramétrage, vérifie systématiquement côté serveur que l'utilisateur possède le rôle requis (`Manager`/`Admin` pour valider, refuser ou régulariser ; `Admin`/`RH` pour modifier les cycles, majorations ou jours fériés).
   * Périmètre Manager : dans l'Espace Expert, un Manager ne voit et ne traite que les demandes et le planning des collaborateurs dont il est `id_manager`, tandis qu'un Admin/RH voit l'ensemble de l'entreprise.
3. Finalisation :
   * Vérifie TypeScript et ESLint (sans lancer de test navigateur automatique), ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`, fais un commit en local sur `main`, un `git pull`, puis `git push origin main`.
````

**Résumé :** `src/modules/gta/donnees/droits.ts` (accès Collaborateur / Manager / RH_ADMIN relus en base) : onglets masqués et redirection vers `/gta` sur onglet interdit,
`exigerExpert()` / `exigerParametrage()` dans toutes les Server Actions ; Espace Expert (file, planning, variables, régularisations) limité aux subordonnés directs d'un manager.

---

## 28. 2026-12-05 — GTA : motifs d'absence en 4 catégories et justificatif

````text
Dans le cadre du projet Leonida SIRH, travaille UNIQUEMENT dans le dossier src/modules/gta/ (interdiction absolue de modifier src/core/ ou les dossiers des autres modules).

Avant toute modification, inspecte les composants existants dans src/modules/gta/ et les styles du socle (src/core/ ou tailwind.config) afin de respecter strictement l'identité visuelle « Aurore Numérique » de Leonida : thème sombre (#0C1127 / surfaces semi-transparentes avec bordures subtiles), dégradés signature (bleu électrique / cyan / violet), typographie, arrondis, boutons et badges déjà utilisés dans l'application.

Mets à jour la modale de demande d'absence de l'Espace Utilisateur (Lot 1) en conservant exactement le même style visuel, les jauges et la logique Supabase existante :
1. Remplace la liste des motifs d'absence par un sélecteur stylisé aux couleurs de la modale, structuré en 4 catégories claires :
- Compteurs & Repos : Congés Payés (CP), RTT, Congé CET, Récupération, Repos compensateur, Repos compensateur équivalent (RCE)
- Événements familiaux & Sociaux : Congé mariage du salarié, Congé mariage membre de la famille, Congé décès événement familial (2j/3j), Congé enfant malade, Absence proche aidant, Absence accord handicap
- Formation & Alternance : Contrat école (Alternants), Formation payée, Bilan de compétences
- Arrêts, Engagements & Divers : Télétravail, Arrêt de travail, Absence rémunérée, Congé sans solde, Garde nationale payée, Garde nationale non payée, Formation pompier volontaire
2. Conserve le calcul temps réel des jours ouvrés (hors week-ends et jours fériés) et l'affichage de l'impact sur les compteurs lorsque le motif débite un solde (CP, RTT, Récupération, CET).
3. Ajoute une zone de dépôt de justificatif (drag & drop ou sélection de fichier PDF, JPG, PNG, stylisée selon la charte sombre Leonida) qui s'affiche automatiquement et devient obligatoire dès que l'utilisateur sélectionne "Arrêt de travail" (et optionnelle pour les événements familiaux/formation), en enregistrant le justificatif avec la demande dans Supabase.

Ne modifie aucun autre onglet pour l'instant. Dis-moi quand c'est prêt pour que je vérifie le rendu sur localhost:3000.
````

**Résumé :** Migration `0011_gta_motifs_justificatifs.sql` (22 motifs, `gta_compteurs_cet`, `gta_justificatifs` en bytea ≤ 900 Ko) ; `donnees/types.ts` (`CATEGORIES`, `DEBITS`), `SelecteurMotif.tsx`, `DepotJustificatif.tsx`, modale et `actions.ts` (justificatif contrôlé et enregistré dans la même transaction).
Impact CP / RTT / CET / Récupération (7 h par jour) contrôlé avant soumission et débité à la validation (`actionsExpert.ts`) ; Planning et Variables de l'Espace Expert rendus compatibles avec les nouveaux motifs.

---

## 29. 2026-12-05 — GTA : justificatifs requis, consultation et remplacement

````text
Dans le cadre du projet Leonida SIRH, travaille UNIQUEMENT dans src/modules/gta/ (interdiction absolue de modifier src/core/ ou les autres modules).

Respecte strictement la charte visuelle sombre « Aurore Numérique » de Leonida déjà en place.

Complète la gestion des justificatifs que tu viens de créer sur le Lot 1 et l'Espace Expert :
1. Règles de justificatif obligatoire dans la modale « Nouvelle demande » : passe en "Justificatif requis" (obligatoire à la soumission) les motifs suivants en plus de "Arrêt de travail" : Congé mariage du salarié, Congé mariage membre de la famille, Congé décès événement familial (2j/3j), Congé enfant malade, Garde nationale payée, Garde nationale non payée et Formation pompier volontaire.
2. Consultation et remplacement du justificatif dans « Mes demandes » (Espace Utilisateur) :
   - Sur chaque demande ayant un justificatif en base (table des justificatifs), affiche un bouton/lien stylisé avec le nom du fichier permettant de l'ouvrir/prévisualiser (dans une modale ou un nouvel onglet via son contenu/URL en base).
   - Tant que la demande est au statut "En attente", ajoute un bouton « Remplacer le justificatif » permettant de téléverser un nouveau fichier (PDF, JPG, PNG ≤ 900 Ko avec recompression auto) qui met à jour le justificatif en base.
3. Consultation côté Manager / RH (Espace Expert) : dans la file de validation des demandes, affiche également le bouton permettant de visualiser le justificatif joint avant de valider ou refuser la demande.

Teste sur localhost:3000 (dépôt, ouverture du fichier, remplacement puis contrôle côté Manager) et dis-moi quand c'est prêt.
````

**Résumé :** `donnees/types.ts` (`JUSTIFICATIF_REQUIS` : 8 motifs), `donnees/fichier.ts` (contrôle partagé), `donnees/justificatifs.ts` (lecture : demandeur, manager direct ou RH ; remplacement tant que EN_ATTENTE), `SQL_JUSTIFICATIF` dans les lectures.
`composants/Justificatif.tsx` (aperçu PDF / image en modale, nouvel onglet, téléchargement ; modale de remplacement) branché dans `Historique.tsx` et `expert/FileValidation.tsx`.

---

## 30. 2026-12-05 — GTA : natures Présence / Absence et motifs favoris

````text
Dans le cadre du projet Leonida SIRH, travaille UNIQUEMENT dans src/modules/gta/ (interdiction absolue de modifier src/core/ ou les autres modules).

Respecte strictement la charte visuelle sombre « Aurore Numérique » de Leonida déjà en place.

Améliore l'ergonomie métier de la modale de demande dans l'Espace Utilisateur (Lot 1) avec deux évolutions :
1. Séparation claire entre « Présence & Activité » et « Absence » :
   - Ajoute en haut de la modale un sélecteur de nature à deux onglets/pilules : [ Présence & Activité ] et [ Absence ].
   - Sous « Présence & Activité », regroupe : Télétravail (retiré de la liste des absences) et Heures supplémentaires (en intégrant directement le formulaire de déclaration d'heures supplémentaires ici pour unifier le parcours).
   - Sous « Absence », conserve les 4 catégories existantes (Compteurs & Repos, Événements familiaux & Sociaux, Formation & Alternance, Arrêts / Engagements & Divers) sans le Télétravail.
2. Système de « Favoris » en accès rapide :
   - Permets au collaborateur d'épingler/désépingler n'importe quel motif en favori via une petite étoile (★) à côté du libellé dans le sélecteur (persistant par collaborateur, avec par défaut Télétravail, Congés Payés (CP) et RTT en favoris).
   - Affiche une barre « Mes favoris » tout en haut de la modale sous forme de badges cliquables permettant de basculer automatiquement sur la bonne nature (Présence ou Absence) et de pré-sélectionner le motif en un seul clic.

Teste sur localhost:3000 avec Pierre Blanc et dis-moi quand c'est prêt.
````

**Résumé :** Migration `0012_gta_favoris.sql` (`gta_favoris`, liste par collaborateur, défaut Télétravail / CP / RTT sans ligne) ; `donnees/types.ts` (natures, catégorie « Présence & Activité »), `donnees/favoris.ts` (`basculerFavori`), `lireFavoris`.
`SelecteurMotif.tsx` (pilules de nature, cartes Télétravail / Heures sup, étoiles ★, barre « Mes favoris ») et `NouvelleDemande.tsx` (motif retenu par nature, favoris mis à jour sans rechargement).

---

## 31. 2026-12-05 — GTA : demandes annulées masquées et suppression

````text
Dans le cadre du projet Leonida SIRH, travaille UNIQUEMENT dans src/modules/gta/ (interdiction absolue de modifier src/core/ ou les autres modules) et conserve strictement la charte graphique sombre « Aurore Numérique ».

Dans la section « Mes demandes » de l'Espace Utilisateur (Lot 1), améliore la lisibilité de l'historique :
1. Masque par défaut les demandes au statut « Annulée » et ajoute un filtre / interrupteur discret en haut de la section (« Afficher les demandes annulées (N) ») permettant de les afficher ou masquer à la demande (pour conserver la piste d'audit RH sans polluer la liste principale).
2. Ajoute également un bouton discret « Supprimer » (avec petite confirmation) uniquement sur les demandes au statut « Annulée » permettant au collaborateur de supprimer définitivement une demande annulée de la base s'il s'agissait d'une saisie par erreur.

Teste sur localhost:3000 avec Pierre Blanc et dis-moi quand c'est prêt.
````

**Résumé :** `composants/FiltreHistorique.tsx` (interrupteur « Afficher les demandes annulées (N) », masquées par défaut ; « Supprimer » avec confirmation en ligne) branché dans `Historique.tsx` (titre déplacé depuis `EspaceUtilisateur.tsx`).
`donnees/actions.ts` : `supprimerDemande` (demande ANNULEE du salarié connecté uniquement, justificatif supprimé en cascade).

---

## 32. 2026-12-05 — GTA : planning de l'Espace Utilisateur (perso et équipe)

````text
Dans le cadre du projet Leonida SIRH, travaille UNIQUEMENT dans src/modules/gta/ (interdiction absolue de modifier src/core/ ou les autres modules).

Inspecte d'abord le composant de planning déjà existant dans l'Espace Expert (src/modules/gta/.../Planning.tsx) et la gestion des jours fériés déjà configurée dans le module, afin de réutiliser exactement les mêmes codes couleurs par catégorie d'absence, la charte visuelle sombre « Aurore Numérique » et la logique des jours fériés.

Ajoute une section / vue Planning dans l'Espace Utilisateur (Lot 1) permettant à tout collaborateur de consulter son planning sur une grille mensuelle claire :
1. Double mode d'affichage via un sélecteur / onglet :
   - « Mon planning » : affiche ses propres jours travaillés selon son cycle, ses jours de télétravail, ses demandes validées, ses demandes en attente (style hachuré ou badge distinct) et les jours fériés.
   - « Planning de mon équipe » : affiche uniquement les collaborateurs rattachés au même manager (même équipe/service), avec une règle stricte de confidentialité RGPD : les motifs sensibles (Arrêt de travail / Maladie, Absence accord handicap, Congé enfant malade, Absence proche aidant) doivent s'afficher uniquement sous le libellé neutre « Absent » sans révéler la nature du motif, contrairement aux CP, RTT, Télétravail ou Contrat école.
2. Jours fériés : affiche clairement tous les jours fériés configurés dans le module GTA (avec badge/libellé du jour férié, ex. Lundi de Pâques, 1er Mai, etc.) sur les deux vues.
3. Navigation par mois (Mois précédent / Aujourd'hui / Mois suivant) et légende visuelle compacte.

Ne touche pas encore à l'onglet « Infos utiles ». Teste le rendu sur localhost:3000 avec un compte collaborateur et dis-moi quand c'est prêt.
````

**Résumé :** `composants/PlanningUtilisateur.tsx` (« Mon planning » en calendrier mensuel, « Planning de mon équipe » en grille, fériés badgés, navigation `?planning=&mois=`, légende) et `donnees/planning.ts` (même manager, motifs masqués côté serveur).
`donnees/types.ts` : liste blanche `MOTIFS_VISIBLES_EQUIPE`, « Absent » en couleur neutre ; `calendrier.ts` (`nomJourFerme`, `aujourdhui`) ; `AccueilGta.tsx` et `EspaceUtilisateur.tsx` branchés.

---

## 33. 2026-12-05 — GTA : éligibilité des motifs selon le profil (contrat, ancienneté, CET)

````text
Dans le cadre du projet Leonida SIRH, travaille UNIQUEMENT dans src/modules/gta/ (interdiction absolue de modifier src/core/ ou les autres modules) et conserve strictement la charte graphique sombre « Aurore Numérique ».

Inspecte d'abord les colonnes exactes de la table centrale des collaborateurs (type_contrat, date_entree, classification, temps_travail, etc.) ainsi que les compteurs lus par le module GTA, puis mets en place un filtrage d'éligibilité métier dans la modale « Nouvelle demande » (sélecteur de motifs + barre « Mes favoris » + validation serveur) :
1. Contrat école (Alternants) : visible UNIQUEMENT si le collaborateur connecté est en contrat d'alternance (type_contrat contenant Alternance, Apprentissage ou Professionnalisation).
2. Stagiaires (type_contrat contenant Stage / Stagiaire) : masquer les motifs incompatibles avec le statut stagiaire (RTT, Congé CET, Bilan de compétences, Heures supplémentaires).
3. Règle d'ancienneté légale (12 mois minimum calculés depuis date_entree / date_embauche) : pour le Bilan de compétences et le Congé proche aidant, si le collaborateur a moins d'un an d'ancienneté, afficher le motif désactivé avec la mention « Requiert 1 an d'ancienneté » (ou le masquer s'il est stagiaire).
4. Règle de compteur CET : si le solde CET du collaborateur est égal à 0, afficher « Congé CET » désactivé avec la mention « Solde CET à 0 j » afin d'éviter une saisie bloquée.
5. Motifs universels : conserver visibles et actifs pour tous les salariés (hors restrictions ci-dessus) les CP, Télétravail, RTT, Récupération, RCE, Arrêt de travail, événements familiaux (mariage, décès, enfant malade), engagements civiques (garde nationale, pompier volontaire), accord handicap, formation payée, absence rémunérée et congé sans solde.
6. Favoris : si un motif favori épinglé n'est pas éligible pour le profil connecté, le masquer automatiquement de la barre « Mes favoris » (et adapter les favoris par défaut : par exemple inclure « Contrat école » à la place de RTT pour un alternant).

Teste sur localhost:3000 avec un compte CDI (ex. Pierre Blanc : "Contrat école" doit être masqué) et un compte Alternant de la base (le motif "Contrat école" doit apparaître), puis dis-moi quand c'est prêt.
````

**Résumé :** nouveau `donnees/eligibilite.ts` (règles pures : contrat, 12 mois depuis `date_embauche`, solde CET, favoris par défaut selon le profil) ; `lecture.ts` (`lireProfilEligibilite`), `actions.ts` (refus serveur d'un motif non éligible), `favoris.ts` (pas d'épinglage hors profil).
`SelecteurMotif.tsx` / `NouvelleDemande.tsx` / `EspaceUtilisateur.tsx` : motifs masqués ou grisés avec leur raison, barre « Mes favoris » filtrée ; `FAVORIS_PAR_DEFAUT` retiré de `types.ts`.

---

## 34. 2026-12-05 — GTA : onglet « Infos utiles » (guide pratique RH)

````text
Dans le cadre du projet Leonida SIRH, travaille UNIQUEMENT dans src/modules/gta/ (interdiction absolue de modifier src/core/ ou les autres modules).

Inspecte d'abord la structure de navigation et les composants de src/modules/gta/ afin de respecter strictement la charte visuelle sombre « Aurore Numérique » de Leonida (surfaces sombres semi-transparentes, bordures subtiles, dégradés bleu/cyan/violet, badges et typographie existants).

Ajoute un onglet / espace « Infos utiles » dans le module GTA, accessible à TOUS les profils (Collaborateur, Manager et RH/Admin), structuré comme un guide pratique RH clair avec navigation par rubriques / accordéons et une barre de recherche rapide par mot-clé :

1. Durée du travail et plafonds légaux :
   - Durée légale : 35 heures par semaine (151,67 heures par mois).
   - Durées maximales : 10 heures par jour (sauf dérogation), 48 heures sur une semaine isolée, et 44 heures en moyenne sur une période de 12 semaines consécutives.
2. Temps de repos obligatoires :
   - Repos quotidien minimal : 11 heures consécutives entre deux journées de travail.
   - Repos hebdomadaire minimal : 35 heures consécutives (24h de repos hebdomadaire + 11h de repos quotidien), en principe le dimanche.
3. Régimes particuliers selon le statut :
   - Forfait heures et Forfait jours : décompte en jours travaillés (plafond légal de 218 jours par an), autonomie dans l'organisation de l'emploi du temps avec respect des plages fixes de joignabilité/réunion d'équipe et du droit à la déconnexion.
   - Alternants : les périodes de formation en école / CFA sont assimilées à du temps de travail effectif et intégrées dans la durée hebdomadaire de 35 heures.
   - Stagiaires : soumis aux durées maximales et aux règles de repos applicables aux salariés, sans heures supplémentaires, avec gratification obligatoire au-delà de 2 mois de présence.
   - Cadres dirigeants : exclus de la réglementation sur la durée du travail, les heures supplémentaires et les repos obligatoires (art. L3111-2 du Code du travail).
4. Règles d'acquisition et de prise des compteurs (CP, RTT, CET) :
   - Congés Payés (CP) : acquisition de 2,5 jours ouvrables par mois (2,08 jours ouvrés), prise du congé principal entre le 1er mai et le 31 octobre (au moins 12 jours ouvrables consécutifs).
   - RTT : jours de repos acquis en compensation d'une durée collective supérieure à 35h (ex. 39h), posables à la journée ou demi-journée.
   - Compte Épargne Temps (CET) : permet d'épargner des jours de repos non pris (CP au-delà de 24 jours ouvrables, RTT, repos compensateurs) pour les utiliser ultérieurement sous forme de congé rémunéré.
5. Guide récapitulatif des absences et justificatifs :
   - Tableau synthétique présentant les principales familles d'absences disponibles dans Leonida (compteurs, événements familiaux mariage/décès/enfant malade, formation/alternance, engagements civiques) avec la durée de référence et l'indication si un justificatif est obligatoire.
6. Procédure en cas d'arrêt de travail :
   - Prévenir son manager dès le premier jour d'absence et déposer obligatoirement le volet employeur de l'avis d'arrêt de travail sous 48 heures directement via le formulaire « Nouvelle demande > Absence > Arrêt de travail » (PDF, JPG ou PNG).

Vérifie uniquement la compilation TypeScript et ESLint. Pas besoin de tester dans le navigateur intégré, je vais le vérifier moi-même sur localhost:3000.
````

**Résumé :** nouveaux `donnees/infosUtiles.ts` (6 rubriques, tableau des absences, recherche sans casse ni accents) et `composants/InfosUtiles.tsx` (sommaire, accordéons, recherche, badges de justificatif lus via `justificatifPour`).
`composants/Onglets.tsx` (onglet « Infos utiles », `/gta?onglet=infos`) et `pages/AccueilGta.tsx` (onglet ouvert à tous les profils).


## 35. 2026-12-05 — ADP : cycle de travail dans le référentiel salarié

````text
Ajoute la gestion du cycle de travail dans le référentiel salarié et dans mon module Administration du personnel (`src/modules/administration-personnel/`), afin de préparer le lien avec le module GTA :
1. Base de données (`employees`) :

* Ajoute la colonne `cycle_travail` (`TEXT NOT NULL DEFAULT 'TEMPS_PLEIN_35H'`) sur la table `employees`, limitée aux 3 codes exacts paramétrés dans `gta_cycles_travail` :
   * `TEMPS_PLEIN_35H` : 35 h / semaine — 0 RTT (Alternants, Stagiaires, CDD et CDI non-cadres standards).
   * `TEMPS_PLEIN_39H` : 39 h / semaine — 10 RTT / an (CDI non-cadres en régime 39h).
   * `FORFAIT_JOURS` : plafond 218 jours / an — 12 RTT / an (Cadres, Managers et `RH_ADMIN`).
* Génère un script SQL d'initialisation pour peupler automatiquement les salariés existants :
   * Alternance ou Stage → `TEMPS_PLEIN_35H`
   * Classification Cadre ou rôles `MANAGER` / `RH_ADMIN` → `FORFAIT_JOURS`
   * Autres CDI / CDD → `TEMPS_PLEIN_35H` par défaut (et `TEMPS_PLEIN_39H` pour les services opérationnels/support hors cadres, par exemple IT / Commerce / Production s'ils existent dans la base).

2. Interface dans la fiche salarié ADP (`src/modules/administration-personnel/`) :

* Affiche et rends éditable le champ Cycle de travail dans le bloc « Temps de travail et soldes » (ou section contrat/temps de travail) de la fiche salarié ADP, avec un menu déroulant affichant des libellés clairs en français :
   * Temps plein 35h (0 RTT/an) → valeur `TEMPS_PLEIN_35H`
   * Temps plein 39h (10 RTT/an) → valeur `TEMPS_PLEIN_39H`
   * Forfait jours — 218 j (12 RTT/an) → valeur `FORFAIT_JOURS`
* Permets également de sélectionner ce cycle lors de la création ou modification d'un contrat/avenant.

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/` et `supabase/`. Ne modifie aucun fichier dans `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`, et n'écris pas directement dans la table `gta_compteurs` (le module GTA lira directement `employees.cycle_travail`).
````

**Résumé :** migration `supabase/migrations/0013_collaborateurs_cycle_travail.sql` (colonne `cycle_travail` sur `collaborateurs`, clé étrangère vers `gta_cycles_travail.code` avec les codes réels `35H` / `39H` / `FORFAIT_JOURS`, initialisation en une seule fois).
ADP : `donnees/cycles.ts`, `libellesCycles.ts`, action `modifierCycle` (RH_ADMIN), `composants/CycleTravail.tsx` et `FormulaireCycle.tsx` (menu déroulant dans « Temps de travail et soldes »), plus la lecture dans `lireDossier`.


## 36. 2026-12-05 — Mes échanges : vraie boîte mail intranet (envoi, Envoyés, pièces jointes)

````text
Finalise notre messagerie interne « Mes échanges » (`src/core/`) pour en faire une vraie boîte mail intranet opérationnelle et réorganise son accès dans l'interface globale, sans toucher aux dossiers des modules métier :
1. Réorganisation de l'interface globale (`src/core/`) :

* Déplacer le lien texte « Mes échanges » dans la barre latérale gauche : retire le texte « Mes échanges » de la barre supérieure centrale et place-le tout en bas à gauche (dans la barre latérale, juste au-dessus du trait horizontal qui précède le nom de l'utilisateur connecté). Ajoute juste en dessous de ce lien, en petit et en gras, l'indication du nombre de mails non lus (ex. `3 non lus` ou `0 non lu`).
* Icône boîte mail dans la barre supérieure centrale : à l'emplacement libéré en haut au centre (à côté des 3 pastilles d'alertes Rouge, Orange, Vert), affiche une icône de boîte mail / enveloppe :
   * Lorsqu'il y a au moins 1 mail non lu, affiche un petit point rouge en haut à droite de l'icône (sans chiffre, juste la pastille rouge).
   * Lorsqu'il n'y a aucun mail non lu, l'icône reste normale / neutre (sans point rouge ni couleur particulière).
   * Cliquer sur cette icône ouvre directement la vue « Mes échanges ».
* Séparation stricte avec les alertes : recevoir un mail interne d'un collègue ne déclenche pas de notification dans les 3 bulles d'alertes (Rouge, Orange, Vert). Les alertes restent réservées aux notifications système des modules, tandis que l'arrivée d'un mail est signalée uniquement par le point rouge sur l'icône boîte mail et le compteur sous « Mes échanges ».

2. Fonctionnement complet de la messagerie interne (« Mes échanges ») :

* Envoi réel de nouveaux messages : ajoute un bouton bien visible « Nouveau message » (en plus de « Répondre » et « Répondre à tous ») permettant à l'utilisateur connecté d'envoyer un vrai message interne stocké en base (Supabase) vers un ou plusieurs collaborateurs actifs (`À`, `Cc`, `Cci`, en réutilisant l'auto-complétion progressive dès 3 caractères triée par ordre alphabétique), avec un Objet et un Corps de message.
* Onglet « Messages envoyés » : ajoute un dossier `Envoyés` dans le menu de la boîte mail (aux côtés de `Boîte de réception` et `Corbeille`, avec la même pagination type annuaire de 10 messages par page) pour retrouver tous les messages envoyés par l'utilisateur connecté.
* Gestion des pièces jointes (limite 25 Mo, prévisualisation et téléchargement) :
   * Permets de joindre un ou plusieurs fichiers lors de la rédaction d'un nouveau message ou d'une réponse, avec une limite totale de 25 Mo par message (standard Gmail/Outlook) et un message d'erreur clair si le poids dépasse 25 Mo.
   * Stocke les fichiers via Supabase Storage (ou le mécanisme adapté du projet) et affiche les pièces jointes dans la vue lecture du mail avec :
      1. Un bouton Télécharger pour récupérer le fichier sur son ordinateur.
      2. Une prévisualisation directe intégrée dans le mail (aperçu visuel pour les PDF et les images directement dans la fenêtre de lecture ou en modale d'aperçu, sans obliger à télécharger le fichier).

3. Rappel des règles existantes à conserver intégralement :

* Conserve la pagination type annuaire (10 mails par page, fenêtres de 3 pages avec `...`), l'impossibilité de répondre aux `Notification auto` et aux messages en `Corbeille`, ainsi que la corbeille verrouillée 30 jours sans bouton de vidage manuel.
* Crée les migrations SQL nécessaires dans `supabase/` si de nouvelles tables ou colonnes sont requises (messages, destinataires `À`/`Cc`/`Cci`, pièces jointes).

Règle stricte de cloisonnement : Travaille uniquement dans `src/core/` et `supabase/`. Ne modifie aucun fichier dans `src/modules/recrutement/`, `src/modules/gta/` ou `src/modules/administration-personnel/`.
````

**Résumé :** migration `0014_messagerie_interne.sql` (`messages_envois`, pièces jointes en base par morceaux de 512 Kio, mails = lignes `alertes` sans module ni niveau) ; `messagerie.ts` (envoi réel, téléversement et lecture des pièces jointes), `donnees.ts` (Envoyés, Cci, pièces jointes).
Interface : icône boîte mail à point rouge et pastilles réservées aux notifications (`BarreAlertes.tsx`), lien latéral avec compteur (`LienEchangesLateral.tsx`, `CoquilleApplication.tsx`), « Nouveau message », dossier Envoyés et aperçu / téléchargement (`PageMesEchanges.tsx`, `Redaction.tsx`, `PiecesJointes*.tsx`).

## 37. 2026-12-05 — ADP : contrats par périodes (service RH)

````text
Développe la gestion complète des Contrats par périodes dans mon module Administration du personnel (`src/modules/administration-personnel/`), strictement réservée aux collaborateurs du service RH, selon le cahier des charges détaillé ci-dessous :
1. Accès, visibilité et sélection du salarié :

* Visibilité stricte Service RH : Ajoute l'onglet « Contrat » à la fois dans le panneau latéral du module ADP et sous forme de carte/bulle sur la page d'accueil du module ADP. Cet onglet/carte doit être strictement visible et accessible uniquement aux utilisateurs du service RH (masqué et route bloquée pour tous les autres salariés/managers).
* Recherche type annuaire : Cliquer sur « Contrat » affiche d'abord un écran de recherche identique à celui de l'annuaire, permettant de rechercher un salarié par nom de famille, prénom ou matricule.
* Ouverture en page entière : Cliquer sur un salarié ouvre une nouvelle page entière dédiée à la gestion contractuelle de ce salarié, avec un lien « Précédent » en haut permettant de revenir à l'écran de recherche de l'annuaire des contrats.

2. Champs du formulaire de période contractuelle (partie supérieure de la page) :

* Dates & Type de contrat :
   * Type de contrat : `CDI`, `CDD`, `Alternance`, `Stage`.
   * Date de début de contrat (obligatoire).
   * Date de fin de contrat : vide et désactivée/masquée si `CDI`.
   * Lien « Renouvelable » (si CDD) : petit lien cliquable affiché uniquement si le contrat est un `CDD`. Cliquer dessus propose de saisir une nouvelle date de fin, puis duplique la période actuelle en créant une nouvelle période avec la nouvelle date de fin et met à jour l'historique des périodes en bas d'écran.
   * Option « Embauche CDI » (si Stage, Alternance ou CDD) : bouton/action visible uniquement pour les contrats `Stage`, `Alternance` ou `CDD`. Cliquer dessus demande une confirmation, puis duplique la période actuelle en créant une nouvelle période passée en type `CDI` (sans date de fin), tout en conservant automatiquement la date de fin de période d'essai d'embauche initiale (pas de recalcul d'une nouvelle période d'essai).
* Poste, Service, Catégorie & Temps de travail :
   * Intitulé du service (sélection en premier) et Intitulé du poste (menu déroulant dynamique filtré selon le service sélectionné).
   * Catégorie professionnelle : `Employé`, `Technicien agent de maîtrise (TAM)`, `Cadre`.
   * Statut Cadre / Non-cadre : sélection `Cadre` / `Non-cadre`.
   * Cycle de travail (lien GTA) : menu déroulant relié aux codes réels de `gta_cycles_travail` (`35H`, `39H`, `FORFAIT_JOURS`).
   * ETP : champ numérique saisissable manuellement (ex. `1.00`, `0.80`), vide par défaut.
   * Salaire : champ saisissable manuellement (rémunération brute).
* Gestion de la période d'essai (2 champs visuels + renouvellement légal) :
   * Période d'essai prévisionnelle (automatique) : calculée automatiquement à partir de la date d'embauche selon la catégorie professionnelle :
      * `Employé` : `date_embauche + 2 mois`
      * `Technicien agent de maîtrise (TAM)` : `date_embauche + 3 mois`
      * `Cadre` : `date_embauche + 4 mois`
   * Période d'essai manuelle (validation anticipée) : case à cocher activant un champ date saisissable manuellement en cas de validation ou rupture anticipée.
   * Case « Renouvelable » (période d'essai) : lorsqu'elle est cochée, elle déclenche l'ouverture d'un champ calculant automatiquement la date de fin de période d'essai renouvelée selon les durées maximales légales du Code du travail français (renouvellement d'une durée équivalente à la période initiale, portant la durée totale maximale à : 4 mois pour un `Employé` (+2 mois), 6 mois pour un `TAM` (+3 mois), 8 mois pour un `Cadre` (+4 mois)).
* Gestion de la date d'ancienneté (2 champs + règle de priorité) :
   * Date d'ancienneté automatique : alimentée automatiquement par la date d'embauche.
   * Date d'ancienneté manuelle : saisissable manuellement, vide par défaut.
   * Règle de priorité : Si la date d'ancienneté manuelle est vide, c'est la date automatique d'embauche qui fait foi ; dès que la date manuelle est renseignée, c'est elle qui prend la priorité. Dans la fiche/dossier général du salarié, une seule date d'ancienneté est affichée, reflétant automatiquement cette règle de priorité.

3. Gestion des périodes et tableau historique en bas de page :

* Actions sur les périodes : Prévois une barre d'actions permettant de :
   * Créer une nouvelle période (ajoute une période vierge ou à dater).
   * Supprimer une période (avec confirmation).
   * Dupliquer / Copier la période : copie en mémoire tous les champs de la période actuellement affichée sans créer immédiatement de nouvelle période.
   * Coller la période : bouton grisé par défaut, qui devient actif dès que le système détecte qu'une période a été copiée, et qui colle les valeurs dans la période courante (ou crée la période avec ces valeurs).
* Tableau historique en bas de page : Affiche sous forme de tableau structuré (lignes alternées avec ligne sélectionnée mise en surbrillance bleue, inspiré d'un tableau de gestion SIRH) l'historique des périodes du salarié avec uniquement les 5 colonnes suivantes :
   1. Numéro de période (ex. `1`, `2`, `3`...)
   2. Date de début
   3. Date de fin
   4. Horaire hebdo (ex. `35`, `39` ou `Forfait jours` selon le cycle)
   5. Catégorie prof. (ex. `Employé`, `TAM`, `Cadre`)
* Cliquer sur une ligne de l'historique charge cette période dans le formulaire supérieur pour consultation ou édition.

4. Boutons Enregistrer / Annuler et protection contre la perte de saisie :

* État des boutons : Affiche les boutons « Enregistrer » (grisé et désactivé par défaut) et « Annuler ».
* Détection de modification : Dès qu'un seul champ du formulaire est modifié, le bouton « Enregistrer » devient actif (blanc et sélectionnable).
* Confirmation et écrasement : Cliquer sur « Enregistrer » demande une confirmation ; après validation, les informations écrasent la période en cours (sans créer de nouvelle période), mettent à jour l'historique en bas de page et synchronisent automatiquement le dossier du salarié dans `employees` (poste, service, type de contrat, cycle de travail, statut cadre, date d'ancienneté prioritaire).
* Modale de sortie non sauvegardée : Si des modifications non enregistrées sont en cours et que l'utilisateur clique sur un autre onglet, sur « Précédent » ou sur tout autre lien quittant la page, affiche une bulle / modale centrée au milieu de l'écran avec le texte exact :
« Vous n'avez pas enregistré vos informations, voulez-vous enregistrer vos informations avant de quitter ? » avec deux boutons : `Oui` et `Non`.
   * Si `Oui` : enregistre les données, ne quitte pas la page, et actualise l'affichage avec les informations enregistrées (bouton Enregistrer redevient grisé).
   * Si `Non` : annule les modifications non sauvegardées et exécute la navigation vers l'onglet ou le lien initialement cliqué.

5. Base de données (`supabase/`) :

* Crée les tables/migrations SQL nécessaires (ex. `employee_contract_periods` liée à `employees`) et génère des données initiales cohérentes à partir des salariés existants.

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/` et `supabase/`. Ne modifie aucun fichier dans `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`.
````

**Résumé :** migration `0015_adp_periodes_contrat.sql` (`adp_postes`, `adp_periodes_contrat`, `collaborateurs.statut_cadre` / `date_anciennete`, une période initiale par salarié), `contrats.ts` / `actionsContrats.ts` (accès RH, enregistrement, suppression, renouvellement CDD, embauche CDI, synchronisation de la table centrale).
Interface : onglet « Contrat » réservé au service RH et à RH_ADMIN (`menu.ts`, `Navigation.tsx`, `CarteModule.tsx`), recherche type annuaire, page `GestionContrat.tsx` (historique, copier/coller, période d'essai, ancienneté, modale de sortie) ; fiche salarié : date d'ancienneté et statut.


## 38. 2026-12-05 — ADP : ancienneté décimale dans l'en-tête contrat

````text
Apporte l'ajustement suivant sur la page de gestion des contrats de mon module Administration du personnel (`src/modules/administration-personnel/`) :
Affichage de l'ancienneté en chiffre décimal sous le nom du salarié (en-tête de page) :

* Sous le nom et prénom du salarié dans le titre / en-tête de la page contrat, affiche son ancienneté calculée en années sous forme de chiffre décimal avec 2 décimales (séparateur virgule, ex. `Ancienneté : 0,93 an` ou `Ancienneté : 2,45 ans`).
* Règle de calcul exacte :
   * Utilise la date d'ancienneté prioritaire (c'est-à-dire la date d'ancienneté manuelle si elle est renseignée, sinon la date d'ancienneté automatique d'embauche).
   * Calcule l'écart en jours entre cette date d'ancienneté prioritaire et la date du jour, puis divise par `365.25` (ou `365`) arrondi à 2 décimales (par exemple, pour une entrée au `01/01/2026` à la date du `05/12/2026`, cela affiche environ `0,93 an`).
   * Si la date d'ancienneté est dans le futur, affiche `0,00 an`.
   * Mets à jour ce chiffre dynamiquement dès que la date d'ancienneté manuelle ou la date d'embauche est modifiée.

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/`. Ne modifie aucun fichier dans `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`.
````

**Résumé :** `reglesContrat.ts` : `ancienneteDecimale` (jours / 365,25, 2 décimales, 0,00 si date future) et `aujourdhuiParis` ; `ContratPage.tsx` transmet la date du jour calculée côté serveur.
`GestionContrat.tsx` : ligne « Ancienneté : x,xx an(s) » sous le nom, recalculée à chaque saisie de la date d'ancienneté manuelle (sinon date d'embauche).


## 39. 2026-12-05 — ADP : ancienneté décimale dans « Mon dossier » et la fiche annuaire

````text
Applique exactement le même affichage de l'ancienneté en chiffre décimal dans l'onglet « Mon dossier » (ainsi que sur la consultation d'une fiche salarié depuis l'annuaire) dans mon module Administration du personnel (`src/modules/administration-personnel/`) :
Affichage de l'ancienneté en chiffre décimal dans « Mon dossier » :

* Sous le nom et prénom du salarié dans l'en-tête de « Mon dossier » (et dans le bloc d'ancienneté du dossier), affiche son ancienneté calculée en années sous forme de chiffre décimal avec 2 décimales (séparateur virgule, ex. `Ancienneté : 0,93 an` ou `Ancienneté : 2,45 ans`).
* Règle de calcul identique :
   * Utilise la date d'ancienneté prioritaire (la date d'ancienneté manuelle si elle est renseignée, sinon la date d'ancienneté automatique d'embauche).
   * Calcule l'écart en jours entre cette date et la date du jour, divisé par `365.25` (ou `365`) arrondi à 2 décimales (`0,00 an` si la date est dans le futur).
* Réutilise la même fonction de calcul que celle créée pour l'onglet « Contrat » afin de garantir une cohérence parfaite entre « Contrat » et « Mon dossier ».

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/`. Ne modifie aucun fichier dans `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`.
````

**Résumé :** `DossierVue.tsx` (partagé par « Mon dossier » et la fiche de l'annuaire) : ligne « Ancienneté : x,xx an(s) » sous le nom et le poste, et rappel sous « Date d'ancienneté ».
Calcul commun : `ancienneteDecimale` et `aujourdhuiParis` de `reglesContrat.ts`, identiques à l'onglet « Contrat ».


## 40. 2026-12-06 — ADP : avenants au contrat et accès contrat depuis l'annuaire

````text
Apporte les deux évolutions suivantes dans mon module Administration du personnel (`src/modules/administration-personnel/`) :
1. Action « Effectuer un avenant » sur la page Contrat du salarié :

* Emplacement du lien : Dans la barre d'actions des périodes sur la page contrat du salarié (juste à côté de « Créer une nouvelle période »), ajoute un lien/bouton « Effectuer un avenant ».
* Modale progressive étape par étape au centre de l'écran : Cliquer sur « Effectuer un avenant » ouvre une grande modale centrée au milieu de l'écran qui se dévoile progressivement étape par étape au fil des choix de l'utilisateur :
   * Étape 1 — Motif de l'avenant (liste déroulante à 6 choix) :
      1. `Changement de cycle horaire`
      2. `Changement de rémunération`
      3. `Changement de catégorie professionnelle`
      4. `Changement de poste`
      5. `Changement de service (incluant un changement de poste)`
      6. `Mobilité géographique / lieu de travail`
   * Étape 2 — Champ(s) dynamique(s) selon le motif sélectionné (apparaît dès que le motif est choisi) :
      * Si Changement de cycle horaire → menu déroulant des cycles de travail (`35H`, `39H`, `FORFAIT_JOURS`).
      * Si Changement de rémunération → champ numérique pour saisir la nouvelle rémunération brute.
      * Si Changement de catégorie professionnelle → menu déroulant (`Employé`, `Technicien agent de maîtrise (TAM)`, `Cadre`, avec mise à jour cohérente du statut Cadre / Non-cadre).
      * Si Changement de poste → menu déroulant des postes disponibles dans le service actuel du salarié.
      * Si Changement de service (incluant un changement de poste) → sélection du nouveau service en premier, déclenchant ensuite le menu déroulant du nouveau poste rattaché à ce service.
      * Si Mobilité géographique / lieu de travail → champ ou liste pour renseigner le nouveau lieu/site d'affectation.
   * Étape 3 — Date d'effet de l'avenant (apparaît dès que la nouvelle valeur est renseignée) :
      * Champ date permettant de saisir la date d'effet de l'avenant.
      * Règle de validation stricte : la date d'effet ne peut pas être antérieure à la date de début de la période contractuelle actuelle (bloquer la validation et afficher un message clair si une date antérieure est saisie). En revanche, une date future doit être autorisée (ex. avenant signé à l'avance prenant effet le 1er du mois prochain).
   * Étape 4 — Bouton « Enregistrer » (apparaît une fois la date d'effet valide renseignée) :
      * Lors de la validation :
         1. La période contractuelle en cours reçoit automatiquement une date de fin égale à `date d'effet - 1 jour` (la veille de l'avenant).
         2. Une nouvelle période contractuelle est automatiquement créée à partir de la date d'effet, en reprenant toutes les informations de la période précédente et en appliquant la modification choisie dans l'avenant (et en conservant la date de fin initiale s'il s'agissait d'un CDD, ou vide si CDI).
         3. L'historique des périodes en bas de page s'actualise immédiatement avec la nouvelle période sélectionnée, et la fiche salarié (`employees`) est synchronisée.

2. Accès direct à la page Contrat depuis l'annuaire ADP :

* Dans l'annuaire du module ADP, lorsqu'un utilisateur du service RH (ou `RH_ADMIN`) clique sur un salarié (dans sa fiche aperçu / panneau latéral ou menu d'actions), ajoute une option / bouton bien visible « Accéder au dossier contrat du salarié » (ou « Accéder au dossier du salarié ») qui redirige directement vers la page de gestion contractuelle de ce collaborateur.
* Conserve le cloisonnement : cette option n'est visible que pour les collaborateurs autorisés à accéder à l'onglet « Contrat ».

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/` et `supabase/`. Ne modifie aucun fichier dans `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`.
````

**Résumé :** migration `0016_adp_avenants.sql` (lieu de travail sur périodes et salariés, motif d'avenant, fin de période possible pour un CDI clos par avenant) ; `effectuerAvenant` dans `actionsContrats.ts` (clôture la veille, nouvelle période modifiée, suppression = annulation de l'avenant) ; synchronisation sur la période en vigueur à la date du jour.
Interface : bouton « Effectuer un avenant » et `ModaleAvenant.tsx` (4 étapes progressives), champ « Lieu de travail » ; fiche annuaire : bouton « Accéder au dossier contrat du salarié » réservé au service RH et RH_ADMIN (`DossierPage.tsx`, `DossierVue.tsx`).


## 41. 2026-12-06 — GTA : manager en tête du planning d'équipe, cycles de travail et compteurs RTT / JDR

````text
Contexte : Projet SIRH Leonida (Next.js App Router + Supabase).
RÈGLE D'OR STRICTE : Tu dois modifier UNIQUEMENT les fichiers situés dans `src/modules/gta/` (et créer une migration SQL dédiée si nécessaire). Ne touche à AUCUN fichier dans `src/core/`, `src/modules/adp/` ou `src/modules/recrutement/`. Ne lance PAS de navigateur ni de serveur pour tester toi-même (je testerai manuellement sur localhost:3000).

Avant de coder, inspecte rapidement :
1. Comment `src/modules/adp/` expose les périodes/avenants de contrat (cycles de travail `TEMPS_PLEIN_35H`, `TEMPS_PLEIN_39H`, `FORFAIT_JOURS`) et **l'ancienneté comptabilisée** d'un salarié (affichée dans Mon dossier / Contrat).
2. Comment la table/fonction des alertes globales du socle (barre du haut : Rouge / Orange / Vert) est structurée en base ou dans `src/core/`, afin d'y insérer des alertes depuis `src/modules/gta/` sans modifier `src/core/`.

Implémente ensuite les 4 évolutions suivantes dans `src/modules/gta/` :

1. **Planning d'équipe (Lot 1 — Espace Utilisateur) :**
   - Afficher le responsable hiérarchique (`manager_id` / N+1) tout en haut de la grille du planning d'équipe avec un petit badge/logo distinctif « Manager », tout en conservant le badge « vous » sur l'utilisateur connecté.

2. **Gestion dynamique des cycles de travail & compteurs RTT / JDR (synchronisée avec les périodes/avenants ADP) :**
   - **Temps plein 35h (`TEMPS_PLEIN_35H`) :** masquer complètement la carte compteur RTT/JDR dans l'Espace Utilisateur, bloquer/masquer l'option RTT/JDR dans la modale de nouvelle demande et dans la régularisation RH (Lot 2), et remettre à `0` les éventuels soldes RTT résiduels générés par erreur sur les profils 35h.
   - **Temps plein 39h (`TEMPS_PLEIN_39H` — RTT) :** acquisition mensuelle calculée le 1er jour du mois suivant, alignée sur la période des CP (`1er juin → 31 mai`) avec distinction **RTT Acquis (N-1)** et **RTT En cours (N)**. Bascule au **1er juin** avec **arrondi au demi-jour supérieur**.
   - **Validité & péremption des RTT (19 mois) :** utilisables jusqu'au **31 décembre N+1** ; tout solde RTT Acquis (N-1) non utilisé au **31/12/N+1** est automatiquement remis à `0` (perdu).
   - **Forfait jours (`FORFAIT_JOURS` — JDR) :** attribution annuelle des Jours de Repos au **1er janvier**, utilisables sur l'année civile (`1er janvier → 31 décembre`) et automatiquement remis à `0` au **31/12** s'ils ne sont pas utilisés.
   - **Proratisation automatique lors d'un changement de cycle (avenant ADP) :** calcul au prorata en jours calendaires (`base 30` sur le mois pour les RTT, ex. changement le 10 = `10/30` ou `20/30` ; `base 365` sur l'année pour les JDR) en lisant l'historique des périodes/avenants ADP afin d'éviter toute perte de droits lors d'un changement
````

**Résumé :** planning d'équipe : N+1 en tête avec badge « Manager » (`planning.ts`, `PlanningUtilisateur.tsx`) ; migration `0017_gta_compteurs_repos.sql` (tranches RTT / JDR, reprise des soldes, remise à 0 des 35h) et moteur `reglesRepos.ts` / `repos.ts` (acquisition mensuelle, bascule au 1er juin, péremption, JDR au prorata, lecture de `adp_periodes_contrat`).
Carte RTT / JDR dynamique (`Jauges.tsx`), motif RTT masqué en 35h (`eligibilite.ts`), débit FIFO des tranches à la validation et régularisation RTT / JDR bloquée en 35h (`actionsExpert.ts`, `Regularisation.tsx`, `expert.ts`).


## 42. 2026-12-06 — GTA : ancienneté ADP pour l'éligibilité et alertes globales Rouge / Orange / Vert

````text
Parfait pour les évolutions 1 et 2 ! Je valide tes 3 choix techniques (notamment le calcul exact 9/30 + 21/30 pour un avenant au 10, et la conservation des droits RTT acquis jusqu'à expiration lors d'un passage en 35H).

Voici la fin du prompt avec les évolutions **3 et 4** à implémenter dans `src/modules/gta/` (toujours sans toucher à `src/core/` ni `src/modules/administration-personnel/`) :

3. **Synchronisation de l'ancienneté (`eligibilite.ts`) :**
   - Supprimer tout calcul basé uniquement sur la date d'embauche et utiliser directement `collaborateurs.date_anciennete` (qui contient la date d'ancienneté manuelle en priorité si renseignée dans ADP, sinon la date d'embauche) pour vérifier le seuil d'1 an (CET / congé sabbatique).

4. **Branchement des alertes globales (`creerAlerte` depuis `@/core/alertes` avec `module: "GTA"`) :**
   - Déclencher une alerte réelle lors des actions GTA selon les 3 niveaux de criticité :
     - **Rouge :** arrêt de travail / accident du travail déclaré (vers le Manager N+1 et les RH) ou justificatif rejeté/manquant (vers le Collaborateur).
     - **Orange :** nouvelle demande (congé, RTT/JDR, télétravail, heures sup, etc.) en attente de validation (vers le Manager N+1).
     - **Vert :** demande validée ou refusée (vers le Collaborateur) + régularisation manuelle de solde effectuée par un RH (vers le Collaborateur).

Exécute aussi `npm run db:migrate` pour appliquer la migration `0017`, vérifie `npx tsc` et `npx eslint src/modules/gta`, puis affiche un résumé concis des fichiers modifiés (sans ouvrir de navigateur).
````

**Résumé :** éligibilité sur `collaborateurs.date_anciennete` (repli sur la date d'embauche si vide) dans `eligibilite.ts` et `lecture.ts` ; migration 0017 appliquée.
Alertes GTA (`notifications.ts`, `actions.ts`, `actionsExpert.ts`, `ActionsValidation.tsx`, `FileValidation.tsx`) : arrêt de travail en ROUGE au N+1 et aux RH_ADMIN, refus pour justificatif rejeté / manquant en ROUGE, refus en VERT (au lieu de ROUGE), régularisation de solde en VERT au salarié.


## 43. 2026-12-06 — GTA : absences validées au planning d'équipe et motif « Congé sabbatique »

````text
J'ai fait la recette complète sur localhost:3000 : les compteurs 35H/39H/FORFAIT_JOURS, le badge Manager en haut du planning et les alertes Rouge/Orange/Vert fonctionnent parfaitement. Il reste uniquement 2 ajustements à faire dans `src/modules/gta/` (sans toucher à `src/core/` ni `src/modules/administration-personnel/`) :

1. **Désynchronisation entre Planning d'équipe (Espace Utilisateur) et Planning Expert :**
   - Une demande RTT / JDR validée apparaît bien en violet sur le Planning de l'Espace Expert, mais les cases correspondantes restent vides sur le « Planning de mon équipe » dans l'Espace Utilisateur. Corrige la lecture des absences validées dans `planning.ts` / `PlanningUtilisateur.tsx` pour qu'elles s'affichent bien (masquées sous le libellé générique « Absent » pour les collègues, et visibles normalement pour l'utilisateur connecté).

2. **Motif « Congé sabbatique » + règle d'ancienneté (1 an) :**
   - Ajoute le motif **Congé sabbatique** dans la liste des absences (sans impact sur les compteurs CP/RTT) et applique la même vérification d'ancienneté (`>= 1 an` calculé uniquement à partir de `collaborateurs.date_anciennete`) que pour le Bilan de compétences et le Congé proche aidant.

Vérifie `npx tsc` et `npx eslint src/modules/gta`, puis affiche un résumé court des corrections (sans commiter et sans ouvrir de navigateur).
````

**Résumé :** planning d'équipe (`planning.ts`) : motif réel pour l'utilisateur connecté, « Absent » pour les motifs sensibles des autres ; rendu serveur vérifié (RTT validés bien présents).
Motif `CONGE_SABBATIQUE` (`types.ts`, `eligibilite.ts`, `infosUtiles.ts`) soumis à 1 an d'ancienneté, sans décompte ; migration `0018_gta_conge_sabbatique.sql` et contrainte de `0011` passée en `not valid` pour rester rejouable.


## 44. 2026-12-06 — GTA : subordonnés directs (N-1) dans « Planning de mon équipe »

````text
Parfait, je valide totalement ton arbitrage sur `date_anciennete ?? date_embauche` (ça colle exactement à la règle ADP et évite de bloquer les 97 salariés).

Avant de passer à la suite, ajoute un dernier ajustement dans `src/modules/gta/` (sans toucher à `src/core/` ni `src/modules/administration-personnel/`) :
- Dans le **« Planning de mon équipe » de l'Espace Utilisateur** (`planning.ts`), lorsque l'utilisateur connecté est manager, inclus également ses **subordonnés directs (N-1)** en plus de son manager (en haut avec le badge « Manager ») et de ses pairs — en conservant le même masquage côté serveur (« Absent ») pour les motifs sensibles des collègues et subordonnés.

Lance ensuite `npm run db:migrate` pour appliquer la migration `0018`, vérifie `npx tsc` et `npx eslint src/modules/gta`, puis affiche un résumé court (sans commiter et sans ouvrir de navigateur).
````

**Résumé :** `planning.ts` : subordonnés directs présents ajoutés (ordre : manager, soi, pairs, N-1), même masquage « Absent » côté serveur ; `PlanningUtilisateur.tsx` : badge « N-1 » et texte d'explication adapté.
Migration 0018 appliquée (contrainte des motifs avec `CONGE_SABBATIQUE`, validée).


## 45. 2026-12-06 — GTA : Infos utiles (alertes, Mes échanges, péremption RTT / JDR)

````text
Mets à jour uniquement le composant de l'onglet « Infos utiles » dans `src/modules/gta/` (sans toucher à `src/core/` ni aucun autre fichier) pour ajouter/préciser les 3 règles suivantes dans le guide collaborateur & manager :

1. **Circuit de validation & alertes automatiques :** préciser les actions qui déclenchent une notification automatique dans la barre d'alertes du haut (Orange lors du dépôt d'une demande vers le manager, Vert lors de la validation/refus ou d'une régularisation de solde vers le collaborateur, Rouge lors d'un arrêt de travail ou d'un justificatif rejeté/manquant).
2. **Quand utiliser « Mes échanges » :** préciser que la messagerie interne « Mes échanges » doit être utilisée pour toute précision contextuelle, demande de report à l'amiable ou question RH qui ne passe pas par un changement de statut automatique.
3. **Dates limites d'utilisation RTT / JDR :** préciser les règles de validité et de péremption (JDR utilisables sur l'année civile jusqu'au 31/12 et perdus ensuite ; RTT acquis utilisables pendant 19 mois jusqu'au 31/12 N+1 et perdus ensuite).

Vérifie `npx tsc` et `npx eslint src/modules/gta`, mets à jour `HISTORIQUE_PROMPTS.md`, puis affiche un résumé court (sans commiter et sans ouvrir de navigateur).
````

**Résumé :** `infosUtiles.ts` : rubriques « Circuit de validation et alertes automatiques » (Orange / Vert / Rouge) et « Quand utiliser Mes échanges », points de péremption RTT (31/12 N+1) et JDR (31/12) dans les compteurs.
`InfosUtiles.tsx` : icônes des 2 nouvelles rubriques et bouton « Ouvrir Mes échanges » ; tsc et eslint OK.

---

## 46. 2026-12-06 — Mes échanges : contacts favoris

````text
Ajoute un système de contacts favoris dans la messagerie interne « Mes échanges » (`src/core/`) afin de permettre à chaque utilisateur d'ajouter des collaborateurs en favoris et de les insérer en un clic dans les destinataires d'un message, sans toucher aux modules métier :
1. Gestion des contacts favoris (ajout et suppression) :

* Onglet / bouton « Favoris » dans « Mes échanges » : Ajoute un accès « Favoris » (dans le menu latéral de la boîte mail ou via un bouton dédié à côté de « Nouveau message ») permettant de :
   * Rechercher n'importe quel salarié actif de l'entreprise (via l'auto-complétion existante par nom, prénom, matricule ou service) et l'ajouter à ses favoris en un clic.
   * Visualiser la liste de ses contacts favoris (avec nom, prénom, poste/service) et retirer un contact de ses favoris via une icône étoile / corbeille.
* Ajout rapide depuis un mail reçu ou envoyé : Dans la vue de lecture d'un message, ajoute une petite icône étoile à côté du nom de l'expéditeur ou d'un destinataire pour l'ajouter ou le retirer directement de ses favoris.

2. Insertion rapide des favoris dans les destinataires (`À`, `Cc`, `Cci`) :

* Lors de la rédaction d'un Nouveau message ou d'une Réponse :
   * Bandeau « Favoris » au-dessus des destinataires : Affiche la liste des contacts favoris de l'utilisateur sous forme de petits badges cliquables (ex. `★ Sophie Martin`). Cliquer sur un badge ajoute immédiatement le contact dans le champ actif (`À` par défaut, ou `Cc` / `Cci` si le curseur est dedans) et le grise/masque tant qu'il est déjà sélectionné.
   * Priorité dans l'auto-complétion : Si l'utilisateur clique dans le champ `À`, `Cc` ou `Cci` (avant même de taper 3 lettres, ou en tête des résultats de recherche), affiche en premier ses contacts favoris marqués d'une étoile, suivis des autres salariés actifs.

3. Base de données (`supabase/`) :

* Crée la table SQL nécessaire (ex. `user_mail_favorites` liant l'utilisateur connecté `user_id` au salarié favori `favorite_employee_id`, avec contrainte d'unicité) et la migration correspondante dans `supabase/`.

Règle stricte de cloisonnement : Travaille uniquement dans `src/core/` et `supabase/`. Ne modifie aucun fichier dans `src/modules/recrutement/`, `src/modules/gta/` ou `src/modules/administration-personnel/`.
````

**Résumé :** migration `0019_messagerie_favoris.sql` (`messages_favoris`, clé unique utilisateur + favori) ; `favoris.ts` (lecture, recherche nom / prénom / matricule / service, ajout, retrait) ; onglet « Favoris » (`GestionFavoris.tsx`) et étoile en lecture (`EtoileFavori.tsx`, `PageMesEchanges.tsx`).
Rédaction (`Redaction.tsx`) : bandeau de badges favoris vers le champ où se trouve le curseur (À par défaut), favoris étoilés en tête de l'auto-complétion dès le clic dans le champ.

## 47. 2026-12-06 — ADP : onglet « Événement » (suivi des événements d'absence)

````text
Ajoute un nouvel onglet « Suivi des événements » dans mon module Administration du personnel (`src/modules/administration-personnel/`) pour gérer et suivre les événements d'absence (arrêts maladie, suspensions de contrat, congés, etc.) synchronisés avec la GTA, selon le fonctionnement exact ci-dessous :
1. Accès et modale de sélection au clic sur « Événement » :

* Menu : Ajoute l'onglet « Événement » dans la navigation latérale du module Administration du personnel (ainsi que sa carte d'accès sur l'accueil du module ADP, réservé au service RH / `RH_ADMIN` comme pour « Contrat »).
* Ouverture immédiate d'une modale de recherche : Dès que l'utilisateur clique sur l'onglet « Événement », une bulle / modale s'ouvre au centre de l'écran avec 4 champs :
   * `N° période`
   * `Matricule`
   * `Nom`
   * `Prénom`
* Règles de recherche et sélection :
   * La recherche s'effectue par Matricule, Nom ou Prénom.
   * Si plusieurs salariés partagent le même nom ou prénom saisi, affiche la liste ligne par ligne de tous les salariés correspondants (Matricule, Nom, Prénom, Service) pour que le gestionnaire clique sur la ligne souhaitée.
   * Si le champ « N° période » n'est pas renseigné, affiche toutes les périodes contractuelles associées à ce matricule (issues de la table des périodes de contrat créée précédemment) pour que le gestionnaire sélectionne la période voulue (ou accède à l'ensemble des périodes).

2. Écran des événements d'absence du salarié (synchronisation GTA & Planning) :

* Une fois le salarié et la période sélectionnés, affiche l'écran principal présentant sous forme de tableau (lignes structurées type SIRH) tous les événements d'absence du salarié sur cette période.
* Synchronisation automatique avec la GTA :
   * Alimente automatiquement ce tableau à partir des absences enregistrées dans la GTA et le planning du salarié (tables GTA existantes).
   * Exclusion stricte du télétravail : Le motif Télétravail ne doit jamais apparaître dans cette liste, même s'il est enregistré comme motif dans la GTA.
* Colonnes du tableau des événements :
   1. Libellé de l'absence (ex. Arrêt maladie, Congés payés, Suspension de contrat, Congé sans solde, etc.)
   2. Date de début
   3. Date de fin
   4. Modifié (une colonne contenant une petite case carrée cochée automatiquement si les dates de l'événement ont été modifiées, et vide sinon)
   5. Supprimé (une colonne contenant une petite case carrée cochée automatiquement si l'événement a été marqué comme supprimé, et vide sinon)

3. Sélection, modification, suppression et contrôle de chevauchement :

* Sélection d'une ligne et bouton « Modifier » :
   * Cliquer sur une ligne d'événement la sélectionne (surbrillance bleue) et active un bouton « Modifier ».
   * Cliquer sur « Modifier » permet soit de modifier la date de début / date de fin de l'événement (ce qui coche le carré de la colonne Modifié), soit de supprimer l'événement (ce qui le marque comme supprimé en cochant le carré de la colonne Supprimé sans faire disparaître la trace visuelle avant/après validation).
   * Tant qu'aucune modification ou suppression n'a été effectuée sur une ligne, les deux carrés (Modifié et Supprimé) restent vides.
* Contrôle bloquant de chevauchement à l'enregistrement :
   * Ajoute un bouton « Enregistrer » (et « Annuler ») en bas de l'écran.
   * Au clic sur « Enregistrer », vérifie qu'aucun événement actif (non supprimé) ne chevauche les dates d'un autre événement actif du même salarié.
   * En cas de chevauchement : bloque l'enregistrement et affiche un message d'erreur clair expliquant le conflit de dates entre les événements concernés et l'impossibilité d'enregistrer tant que le chevauchement n'est pas corrigé.
   * Si aucun chevauchement : enregistre les modifications en base (et synchronise l'impact avec la GTA / planning du salarié si applicable) et affiche une confirmation.
* Crée toute migration SQL nécessaire dans `supabase/migrations/` (en vérifiant le dernier numéro existant pour éviter tout doublon, ex. `0020_...`).

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/`, `supabase/` et la petite entrée de navigation dans `src/core/navigation/menu.ts`. Ne modifie pas les fichiers internes de `src/modules/gta/` ni `src/modules/recrutement/`.
````

**Résumé :** migration `0020_adp_suivi_evenements.sql` (trace des corrections RH) ; onglet « Événement » (`menu.ts`, RH / RH_ADMIN) avec modale de recherche (`ModaleRechercheEvenement.tsx` : N° période, matricule, nom, prénom, homonymes, choix de période).
Écran `SuiviEvenements.tsx` : absences validées de la GTA hors télétravail, cases Modifié / Supprimé, contrôle bloquant de chevauchement, synchronisation de `gta_demandes` (dates, jours ouvrés, ANNULEE) et du solde de CP (`actionsEvenements.ts`).

## 48. 2026-12-06 — ADP : modale de recherche multicritère sur l'onglet « Contrat »

````text
Problème identifié : L'onglet « Contrat » utilise encore l'écran de recherche de type annuaire au lieu de la modale de sélection multicritère (N° période / Matricule / Nom / Prénom) mise en place sur l'onglet « Événement », créant un manque d'homogénéité dans la navigation RH du module Administration du personnel.
Apporte l'ajustement suivant sur l'onglet « Contrat » dans mon module Administration du personnel (`src/modules/administration-personnel/`) :
1. Suppression de la recherche type annuaire sur « Contrat » :

* Supprime la page de recherche de type annuaire affichée à l'ouverture de l'onglet « Contrat ».

2. Remplacement par la même modale de sélection que sur l'onglet « Événement » :

* Dès que l'utilisateur clique sur l'onglet « Contrat » (dans le menu latéral ou sur la carte d'accueil ADP), ouvre immédiatement au centre de l'écran la même modale de recherche composée des 4 champs :
   * `N° période`
   * `Matricule`
   * `Nom`
   * `Prénom`
* Règles de recherche et sélection identiques :
   * La recherche s'effectue par Matricule, Nom ou Prénom.
   * Si plusieurs salariés partagent le même nom ou prénom saisi, affiche ligne par ligne tous les salariés correspondants (Matricule, Nom, Prénom, Service) pour que le gestionnaire sélectionne la personne souhaitée.
   * Si le champ « N° période » n'est pas renseigné, affiche toutes les périodes contractuelles associées à ce matricule afin de permettre au gestionnaire de sélectionner directement la période à ouvrir (ou d'ouvrir la page contrat sur la période sélectionnée).
   * Si un numéro de période précis est renseigné et correspond, ouvre directement la page entière du contrat positionnée sur cette période.
* Bouton « Précédent » / Changement de salarié : Le lien « Précédent » (ou « Changer de salarié / période ») en haut de la page contrat rouvre cette modale de recherche.
* (Conserve bien le lien direct depuis l'annuaire ADP qui ouvre directement la page contrat du salarié cliqué.)

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/`. Ne modifie aucun fichier dans `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`.
````

**Résumé :** modale commune `ModaleRechercheSalarie.tsx` / `RechercheSalarie.tsx` (ex-modale Événement, paramétrée par adresse et titre) et `actionsRecherche.ts` (`chercherPeriodes`) ; `ContratsRecherchePage.tsx` l'ouvre à la place de la liste type annuaire.
`ContratPage.tsx` lit `?periode=N` et `GestionContrat.tsx` s'ouvre sur cette période (sinon la dernière) ; « Précédent » rouvre la modale, lien direct de l'annuaire conservé (`Annuaire.tsx` simplifié).

## 49. 2026-12-06 — ADP : onglet « Dossier personnel »

````text
Ajoute un nouvel onglet « Dossier personnel » dans mon module Administration du personnel (src/modules/administration-personnel/), strictement réservé aux collaborateurs du service RH et RH_ADMIN (visible dans le menu latéral ADP et sur la page d'accueil ADP), selon les spécifications exactes ci-dessous :

1. Modale de recherche et cycle de vie (conservation 3 ans après sortie) :

Ouverture au clic sur « Dossier personnel » : Ouvre immédiatement au centre de l'écran la même modale de recherche que sur « Contrat » et « Événement », adaptée au dossier unique (recherche par Matricule, Nom ou Prénom, avec sélection ligne par ligne en cas d'homonymes).

Inclusion des salariés sortis et règle des 3 ans :

La recherche inclut à la fois les salariés actifs et les salariés sortis (avec un badge visuel Sorti le JJ/MM/AAAA pour ces derniers).

Règle de rétention et libération du matricule : Le dossier personnel d'un salarié sorti reste conservé et consultable pendant 3 ans après sa date de sortie. Passé ce délai de 3 ans (date_sortie + 3 ans), le dossier personnel est automatiquement purgé/supprimé et son matricule redevient libre pour être réattribué au prochain salarié entrant (implémente une fonction SQL ou un nettoyage automatique au chargement ainsi que dans la logique d'attribution des prochains matricules).

Dossier unique sans historique de période : Contrairement à « Contrat », ce dossier est unique par salarié (aucune période contractuelle).

2. Pré-remplissage des données existantes et champs du formulaire « Dossier personnel » :

Règle d'initialisation des données : Pour chaque salarié, remplis automatiquement toutes les informations déjà existantes dans la base de données (employees et éventuelles tables existantes : nom, prénom, mail pro, mail perso, téléphone, date de naissance, adresse, etc.). Pour toutes les informations non présentes en base, laisse les champs strictement vides (ne génère pas de fausses données fictives par défaut).

Identité & État civil :

Civilité (M., Mme)

Nom

Nom de jeune fille

Prénom

Situation familiale (Célibataire, Marié(e), Pacsé(e), Divorcé(e), Veuf(ve))

Numéro de sécurité sociale (15 chiffres, avec validation de format si renseigné)

Date de naissance

Département de naissance, Ville de naissance et Pays de naissance

Coordonnées personnelles & professionnelles :

Adresse postale perso 1

Adresse postale perso 2

Code postal et Ville

Téléphone personnel

Adresse mail perso

Adresse mail pro (affiché en lecture seule / non modifiable)

Contact d'urgence :

Nom et prénom du contact d'urgence

Lien de parenté (ex. Conjoint(e), Parent, Proche)

Numéro de téléphone d'urgence

Méthode de rémunération :

Champ Méthode de rémunération sous forme de menu déroulant avec 3 choix : Espèce, Chèque, RIB (vide par défaut si non renseigné en base).

Affichage conditionnel si RIB est sélectionné : Fait apparaître dynamiquement les champs IBAN, BIC et Nom de la banque (masqués si Espèce, Chèque ou vide est choisi).

3. Gestion des enfants / personnes à charge (bas de page type interrupteur) :

Case / bouton « Possède des enfants / personnes à charge » :

Lorsqu'on l'active ou clique pour ajouter un enfant, un mini-onglet / panneau de saisie s'ouvre permettant de renseigner le Nom, le Prénom et la Date de naissance de l'enfant/personne à charge, avec un bouton de validation.

Onglet / bouton interrupteur « Enfants / personnes à charge » :

Une fois au moins un enfant validé, un bouton/champ « Enfants / personnes à charge » apparaît juste à côté de « Possède des enfants / personnes à charge ».

Ce bouton fonctionne comme un interrupteur (toggle) : un clic affiche en bas de page (à l'emplacement habituel des périodes des autres onglets) le tableau des enfants/personnes à charge ; un second clic masque ce tableau en bas de page.

Colonnes du tableau en bas de page :

Date de naissance

Nom

Prénom

Âge (calculé automatiquement en années à partir de la date de naissance jusqu'à la date du jour)

Permets également de supprimer ou modifier une ligne d'enfant en bas de page.

4. Enregistrement, synchronisation et base de données (supabase/) :

Reprends la même ergonomie d'enregistrement que sur « Contrat » : bouton « Enregistrer » grisé par défaut qui devient actif dès qu'un champ est modifié, confirmation avant sauvegarde, et modale d'alerte en cas de tentative de sortie sans avoir enregistré (Oui / Non).

Synchronise les informations d'identité/coordonnées modifiées avec la table employees.

Crée la migration SQL nécessaire dans supabase/migrations/ (en vérifiant le dernier numéro existant pour éviter tout doublon) pour stocker les informations du dossier personnel et la table des enfants/personnes à charge (employee_dependents), ainsi que la règle de rétention de 3 ans après sortie.

Règle stricte de cloisonnement : Travaille uniquement dans src/modules/administration-personnel/, supabase/ et l'entrée de menu dans src/core/navigation/menu.ts. Ne modifie aucun fichier interne de src/modules/gta/ ni src/modules/recrutement/.
````

**Résumé :** migration `0021_adp_dossier_personnel.sql` (`adp_dossiers_personnels`, `adp_personnes_a_charge` = employee_dependents, purge `adp_purger_dossiers_expires()` à sortie + 3 ans avec suppression complète, `adp_prochain_matricule()`) ; `reglesDossier.ts`, `dossiers.ts`, `actionsDossiers.ts` (synchro nom / prénom / date de naissance vers `collaborateurs`).
`DossiersPersonnelsRecherchePage.tsx` (modale commune sans période, badge « Sorti le », prochain matricule) et `DossierPersonnelPage.tsx` / `GestionDossier.tsx` (formulaire, RIB conditionnel, enfants en bas de page, garde de sortie `gardeSortie.ts`) ; entrée « Dossier personnel » dans `menu.ts` (RH, RH_ADMIN).

## 50. 2026-12-06 — ADP : en-tête allégé de l'onglet « Dossier personnel »

````text
Problème identifié : L'en-tête de l'onglet « Dossier personnel » affiche actuellement la date d'entrée, le poste et le service sous le nom et le prénom du salarié, alors que ces informations relèvent de l'historique contractuel et sont superflues sur un dossier personnel unique.
Apporte l'ajustement suivant dans l'onglet « Dossier personnel » de mon module Administration du personnel (`src/modules/administration-personnel/`) :

* Nettoyage de l'en-tête de la fiche « Dossier personnel » :
   * Sous le Nom et Prénom tout en haut de la page « Dossier personnel », supprime l'affichage de la date d'entrée, du poste et du service.
   * Conserve uniquement le Matricule (et, le cas échéant, le badge `Sorti le JJ/MM/AAAA` si le collaborateur est sorti).
* (Ne modifie pas l'en-tête des onglets « Contrat » et « Événement », qui doivent conserver leurs informations contractuelles.)

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/`. Ne modifie aucun fichier dans `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`.
````

**Résumé :** `GestionDossier.tsx` : l'en-tête n'affiche plus que le matricule sous le nom (poste, service et date d'entrée retirés), le badge « Sorti le » est conservé.
Les en-têtes des onglets « Contrat » et « Événement » sont inchangés.

## 51. 2026-12-08 — ADP : onglet « Protection sociale » (mutuelle, prévoyance) et conjoint du dossier personnel

````text
Ajoute un nouvel onglet « Protection sociale » dans mon module Administration du personnel (`src/modules/administration-personnel/`) pour gérer la mutuelle et la prévoyance des salariés, ainsi que l'évolution associée sur « Dossier personnel » et « Mon dossier », selon les spécifications exactes ci-dessous :
1. Evolution préalable dans « Dossier personnel » (Conjoint / Partenaire de PACS) :

* Dans l'onglet « Dossier personnel », déplace le champ `Situation familiale` dans la section dédiée à la famille / état civil en bas du formulaire (juste au-dessus de la section des enfants/personnes à charge).
* Si la valeur sélectionnée pour `Situation familiale` est `Marié(e)` ou `Pacsé(e)`, fais apparaître dynamiquement un champ `Nom et prénom du conjoint / partenaire de PACS` (et stocke-le en base dans le dossier personnel). Si une autre situation est choisie, masque ce champ.

2. Accès et modale de recherche de l'onglet « Protection sociale » :

* Droits d'accès : Onglet strictement réservé aux collaborateurs du service RH et `RH_ADMIN` (visible dans la barre latérale du module ADP et sur la page d'accueil ADP).
* Modale de recherche à l'ouverture : Dès qu'on clique sur « Protection sociale », ouvre au centre de l'écran exactement la même modale multicritère que sur « Contrat » et « Événement » (`N° période` contrat, `Matricule`, `Nom`, `Prénom`).
* Rattachement à la période de contrat et continuité automatique :
   * La protection sociale est rattachée à la période contractuelle du salarié.
   * Lorsqu'un salarié change de période de contrat (renouvellement CDD, transformation CDD en CDI, avenant créant une nouvelle période), ses choix de Mutuelle et de Prévoyance en cours sont automatiquement reconduits sur la nouvelle période de contrat.

3. Structure de l'écran « Protection sociale » (2 catégories segmentées + historique propre) :

* Initialisation par défaut : Pour tous les salariés existants (et chaque nouvel entrant par défaut), initialise les deux couvertures en `Mutuelle : Adhérent — Standard` et `Prévoyance : Adhérent — Standard`.
* Champ commun en tête : `Date d'effet` de la période d'adhésion en cours.
* Catégorie 1 (en haut) : Mutuelle
   * Champ `Mutuelle` (menu déroulant) : `Adhérent` ou `Non adhérent`.
   * Si `Non adhérent` est sélectionné : Fait apparaître juste en dessous un menu déroulant `Motif de non-adhésion / dispense` avec 3 choix : `Autre couverture`, `Temps partiel`, `Suspendu`.
   * Si `Adhérent` est sélectionné : Fait apparaître juste en dessous un menu déroulant `Contrat mutuelle` avec 4 choix :
      1. `Standard`
      2. `Standard avec option`
      3. `Standard avec famille`
      4. `Standard avec option et famille`
   * Règle conditionnelle « Option » : Si `Standard avec option` ou `Standard avec option et famille` est sélectionné, affiche un menu déroulant supplémentaire `Choix de l'option` proposant `Option 1` ou `Option 2`.
   * Règle conditionnelle « Famille » : Si `Standard avec famille` ou `Standard avec option et famille` est sélectionné, affiche une sous-section `Rattachement ayants droit (Famille)` permettant d'ajouter et sélectionner via des menus déroulants :
      * Le conjoint / partenaire de PACS renseigné dans le Dossier personnel (affiché automatiquement s'il existe dans le dossier personnel).
      * Un ou plusieurs enfants / personnes à charge parmi ceux enregistrés dans le Dossier personnel du salarié (possibilité d'ajouter plusieurs lignes de menus déroulants pour rattacher chaque enfant souhaité).
* Catégorie 2 (segmentée plus bas sur la même page) : Prévoyance
   * Séparée visuellement par une ligne / section dédiée en dessous de la Mutuelle.
   * Champ `Prévoyance` (menu déroulant) : `Adhérent` ou `Non adhérent`.
   * Si `Adhérent` est sélectionné : Fait apparaître juste en dessous un menu déroulant `Formule prévoyance` proposant `Standard` ou `Avancé`.

4. Historique des périodes d'adhésion groupées en bas de page :

* En bas de l'onglet « Protection sociale », affiche un tableau d'historique des périodes propres à la protection sociale (distinctes des périodes de contrat).
* Règle de création de période groupée : Chaque modification enregistrée avec une nouvelle `Date d'effet` (qu'elle porte uniquement sur la Mutuelle, uniquement sur la Prévoyance, ou sur les deux) clôture la période d'adhésion précédente la veille de la nouvelle date d'effet et crée une nouvelle période d'adhésion groupée contenant l'état complet des deux couvertures (Mutuelle + Prévoyance), même si l'une des deux est restée identique.
* Cliquer sur une ligne de période dans l'historique en bas de page affiche en lecture seule les paramètres de cette période.

5. Affichage récapitulatif dans « Mon dossier » (vue salarié) :

* Dans l'espace personnel « Mon dossier » accessible à tous les salariés, ajoute dans le carré / bloc « Identité » le récapitulatif en lecture seule des couvertures actives du collaborateur :
   * Mutuelle : statut (ex. Adhérent — Standard avec option (Option 1), Adhérent — Standard avec famille, ou Non adhérent (Autre couverture)).
   * Prévoyance : statut (ex. Adhérent — Standard, Adhérent — Avancé, ou Non adhérent).

6. Base de données (`supabase/`) et cloisonnement :

* Crée la migration SQL nécessaire dans `supabase/migrations/` (vérifie le dernier numéro de migration existant après un éventuel `git pull` pour éviter tout doublon) pour stocker les périodes d'adhésion mutuelle/prévoyance, les ayants droit rattachés et le champ conjoint du dossier personnel, en initialisant tous les salariés actifs en Mutuelle Standard et Prévoyance Standard.
* Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/` et `supabase/`. Ne modifie aucun fichier interne de `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`.
````

**Résumé :** migration `0022_adp_protection_sociale.sql` (`conjoint_nom`, `adp_protection_periodes` groupées mutuelle + prévoyance, `adp_protection_ayants_droit`, initialisation Standard / Standard des salariés présents, déclencheur pour chaque nouvel entrant) ; `reglesProtection.ts`, `protection.ts`, `actionsProtection.ts` (correction ou nouvelle période close la veille).
`GestionProtection.tsx` et pages `ProtectionSociale*` (modale commune, champs conditionnels, ayants droit, historique en lecture seule), bloc « Famille » + conjoint dans `GestionDossier.tsx`, récapitulatif dans « Mon dossier » (`DossierVue.tsx`) ; entrée « Protection sociale » ajoutée ensuite dans `menu.ts` (RH, RH_ADMIN) après accord explicite (« Oui, ajoute-la »).

## 52. 2026-12-08 — ADP : barre d'actions « Protection sociale », ouverture directe et confirmation simplifiée

````text
Problèmes identifiés :

1. Sur l'onglet « Protection sociale », la création d'une nouvelle période d'adhésion se déclenche actuellement par simple modification de la date d'effet, au lieu de fonctionner avec la barre d'actions explicite de gestion de contrats/périodes (« Nouveau contrat », « Supprimer », « Copier », « Coller ») et un champ « Date de fin » comme sur l'onglet « Contrat ».
2. Dans la modale de recherche commune à tous les onglets ADP (« Contrat », « Événement », « Protection sociale »), lorsqu'un salarié sélectionné n'a qu'une seule période, une étape intermédiaire oblige inutilement le gestionnaire à cliquer sur « Période 1 » au lieu d'ouvrir directement sa fiche.
3. Sur l'onglet « Dossier personnel », la boîte de confirmation d'enregistrement affiche un message technique trop verbeux (« Enregistrer les modifications du dossier personnel ? Le nom, le prénom et la date de naissance seront aussi mis à jour dans la fiche du salarié. ») au lieu d'une confirmation simple.

Apporte les 3 ajustements suivants dans mon module Administration du personnel (`src/modules/administration-personnel/`) :
1. Gestion des contrats/périodes par boutons sur « Protection sociale » (comme sur « Contrat ») :

* Suppression de la création automatique au changement de date : Modifier uniquement la `Date d'effet` sur une période existante met à jour la date de cette période sans créer de nouvelle période d'adhésion.
* Ajout du champ `Date de fin` : Ajoute un champ `Date de fin` à côté de la `Date d'effet` dans le formulaire « Protection sociale » (ainsi que la colonne correspondante dans l'historique en bas de page). Ce champ peut être saisi manuellement, et est renseigné automatiquement (à la veille de la nouvelle `Date d'effet`) lorsqu'un nouveau contrat/période de protection sociale est créé.
* Barre d'actions en haut de page (identique à « Contrat ») : Ajoute en haut de la fiche « Protection sociale » les boutons d'action suivants pour gérer les périodes d'adhésion groupées (Mutuelle + Prévoyance) :
   * `Nouveau contrat` : crée une nouvelle période d'adhésion groupée (Mutuelle + Prévoyance) avec une nouvelle `Date d'effet` et clôture automatiquement la `Date de fin` de la période précédente.
   * `Supprimer le contrat` : supprime la période d'adhésion sélectionnée (avec confirmation).
   * `Copier le contrat` et `Coller le contrat` : permet de copier l'ensemble des paramètres Mutuelle + Prévoyance d'une période pour les coller sur une nouvelle période.

2. Ouverture directe dans la modale de recherche si une seule période existe (tous onglets ADP) :

* Dans la modale de recherche commune utilisée sur « Contrat », « Événement » et « Protection sociale » :
   * Lorsqu'un salarié est sélectionné dans la liste des résultats (et qu'aucun `N° période` n'était filtré), vérifie le nombre de périodes associées à ce salarié :
      * S'il ne possède qu'une seule période : ouvre immédiatement la page de l'onglet sur cette période, sans afficher l'écran intermédiaire de sélection de la période 1.
      * S'il possède plusieurs périodes : affiche la liste des périodes pour que le gestionnaire choisisse celle qu'il souhaite ouvrir.

3. Simplification du message de confirmation sur « Dossier personnel » :

* Dans l'onglet « Dossier personnel », remplace le texte de la modale de confirmation au clic sur « Enregistrer » par uniquement : `Enregistrer les modifications ?` (tout en conservant bien la synchronisation en arrière-plan vers la fiche salarié).

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/` (et `supabase/` uniquement si une colonne `date_fin` manque sur la table de protection sociale). Ne modifie aucun fichier interne de `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`.
````

**Résumé :** « Protection sociale » : barre Nouveau contrat / Supprimer / Copier / Coller, champ et colonne « Date de fin », modifier la date met à jour la période, création = précédente close la veille, contrôle des chevauchements, suppression qui rouvre la précédente (`GestionProtection.tsx`, `actionsProtection.ts`, `reglesProtection.ts`, `protection.ts` ; colonne date_fin déjà présente, aucune migration).
`ModaleRechercheSalarie.tsx` ouvre directement la fiche quand le salarié n'a qu'une période ; `GestionDossier.tsx` : confirmation réduite à « Enregistrer les modifications ? ».

## 53. 2026-12-07 — Recrutement : Lot 1 Cooptation (écran salarié, écran production, socle Lot 2)

**Auteur :** Antoine

````text
@"D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB\EB_Lot1_Cooptation.docx"

Tu agis en tant qu'architecte logiciel full-stack, expert SIRH et UI/UX designer senior. Le dépôt Git du SIRH Leonida vient d'être mis à jour (git pull). Nous allons effectuer les premiers ajouts du module Recrutement en nous appuyant sur l'EB détaillée du Lot 1 – Cooptation (v0.4), tout en préparant proprement ses liens avec le Lot 2 (Offres, Candidatures, Tableau de bord).

1. Rappel du cadrage et état des lieux Avant d'écrire le code, vérifie l'état actuel du dépôt après git pull (ce qui existe déjà dans le module Recrutement ou les briques partagées : référentiel des 100 salariés / 9 services / 63 compétences, profils collaborateur / manager / RH administrateur, design system sombre par défaut, accessibilité RGAA / WCAG 2.1 AA, centre de notifications, recherche globale). Si des éléments du Lot 2 (offres, candidatures, indicateurs) n'existent pas encore dans le dépôt, crée des modèles, interfaces, mocks ou stubs propres et extensibles afin que le Lot 1 soit immédiatement fonctionnel et connectable au Lot 2 sans réécriture lourde.
2. Périmètre de ce premier ajout (Lot 1 – Cooptation)

A. Écran salarié – Cooptation (tous les salariés : collaborateurs, managers, RH) :

* Accès et navigation (L1-01) : onglet « Cooptation » accessible à tous les salariés (y compris managers et RH), ouvert par défaut sur l'écran salarié, pensé mobile-first et conforme au design system sombre de Leonida.
* Catalogue des offres ouvertes à la cooptation (L1-02) : affichage en cartes (service, lieu, type de contrat) ; filtres par service (référentiel existant), type de contrat (CDI, CDD, Alternance, Freelance, Stage) et lieu ; mise à jour automatique dès qu'une offre est ouverte, retirée, suspendue ou clôturée.
* Fiche détaillée de l'offre (L1-03) : intitulé, service, lieu, type de contrat, missions, compétences recherchées affichées en étiquettes (référentiel des 63 compétences), et lien de partage vers l'offre.
* Formulaire de cooptation (L1-04 et L1-05) : champs pour l'offre concernée (obligatoire, parmi les offres ouvertes à la cooptation), nom et prénom du candidat (obligatoires), adresse e-mail (obligatoire, format vérifié), relation avec le candidat (obligatoire, liste normalisée configurable), motivation de la recommandation (obligatoire), commentaire (prévu dans le formulaire avec indicateur ou paramètre clair pour le point « À VALIDER » sur son caractère obligatoire) ; téléphone, profil LinkedIn et CV facultatifs (avec contraintes de format et de taille configurables). Ajoute les contrôles de saisie en temps réel, la validation avant envoi, l'interdiction de se coopter soi-même, la confirmation de dépôt et la transmission automatique à l'équipe RH.
* Suivi « Mes cooptations » (L1-06) : affichage pour chaque cooptation de l'offre, du candidat recommandé, de la date de dépôt et du statut simplifié (Reçue, Étudiée, Retenue, Recrutement clôturé). Règle stricte : n'afficher jamais d'évaluation du candidat ni de motif de refus.
* Préparation prime de cooptation (L1-08) : prévoir dès la conception dans le modèle de données l'association future d'une prime de cooptation à une offre, sans gérer le calcul ni le paiement.

B. Écran production – Gestion et suivi de la cooptation (profil recrutement / RH) :

* Bascule de contexte en 1 clic (L1-G01 et ergonomie) : bascule visible uniquement pour les profils recrutement dans l'en-tête du module (« Écran salarié ⇄ Écran production »), permettant de passer d'un écran à l'autre en un clic dans les deux sens en conservant le contexte (offre ou cooptation consultée) et sans menu inutile pour les autres profils.
* Ouverture, retrait et retrait automatique (L1-G02, L1-G03, L1-G04) : action « Ouvrir à la cooptation » (avec dates de début et de fin facultatives) faisant apparaître l'offre dans l'écran salarié ; action « Retirer de la cooptation » retirant immédiatement l'offre de l'onglet salarié tout en conservant les cooptations déjà reçues consultables et traitables ; retrait automatique de la cooptation lorsque l'offre est suspendue ou clôturée.
* Pilotage des cooptations reçues (L1-G05, L1-G06, L1-G08, L1-G09) : liste filtrable par offre, statut et période affichant collaborateur à l'origine, personne recommandée, offre, relation, motivation et date ; mise à jour des statuts (Reçue, Étudiée, Retenue, Recrutement clôturé), visible en version simplifiée côté salarié ; détection et alerte à l'équipe RH si la personne est déjà candidate ou déjà recommandée sur la même offre ; identification claire des cooptations ayant abouti à un recrutement.
* Transformation en candidature et export (L1-G07, L1-G10) : action de transformation d'une cooptation en candidature (lien vers les candidatures du Lot 2) en conservant le lien vers le collaborateur à l'origine ; export Excel/CSV des cooptations incluant les données utiles au suivi d'une future prime (offre éligible, date de prise de poste) sans calcul ni paiement.

3. Règles transverses, notifications, RGPD et points « À VALIDER »

* Affichage des statuts et accessibilité : chaque statut s'affiche toujours avec une icône et un libellé (jamais la couleur seule), listes normalisées, conformité RGAA / WCAG 2.1 AA, écran salarié mobile-first et écran production pensé poste de travail.
* Notifications : intégrer au centre de notifications existant (confirmation de dépôt et changement de statut pour le salarié ; nouvelle cooptation pour l'équipe RH), strictement limité au profil concerné.
* RGPD et traçabilité : tracer chaque action importante (auteur, date, ancienne et nouvelle valeur, commentaire), restreindre l'accès aux évaluations et motifs de refus au profil recrutement, et inclure une base configurable pour la durée de conservation des données des personnes cooptées (hypothèse par défaut : 2 ans après le dernier contact) et l'information des personnes cooptées.
* Points « À VALIDER » : rends configurables les points ouverts de l'EB (droits vision globale responsable RH vs portefeuille chargé de recrutement, liste des relations, caractère obligatoire du commentaire, format et taille du CV, durée de rétention RGPD, sens précis des statuts) avec des valeurs par défaut sûres et documente-les.

4. Livrable attendu pour ce commit / ajout
5. Résume brièvement ce que tu as trouvé dans le dépôt et comment tu organises ces premiers fichiers.
6. Implémente le code de manière propre, typée et modulaire.
7. Fournis la liste des fichiers créés ou modifiés, comment tester rapidement les parcours (salarié qui coopte et suit sa recommandation ; chargé de recrutement qui bascule, ouvre ou retire une offre, détecte un doublon, transforme en candidature et exporte), ainsi que les points à trancher lors de la validation métier.

 
*Règle d'or :* ne touche *JAMAIS* aux fichiers dans src/core/ (sidebar, header, layout, auth, alertes…) ni aux dossiers adp/ et gta/.
Tu bosses uniquement dans ton dossier src/modules/recrutement/ (et tes migrations SQL propres côté Supabase).
````

**Résumé :** migration `0023_recrutement_cooptation.sql` (paramètres « À VALIDER », équipe recrutement, socle Lot 2 offres / candidatures, cooptations, CV, historique, déclencheur de retrait automatique, anonymisation RGPD, offres de démonstration) ; couche `src/modules/recrutement/donnees/` (droits, paramètres, règles de saisie partagées, lectures, actions salarié et production, notifications via `@/core/alertes`, traçabilité).
Écrans dans `src/modules/recrutement/composants/` : en-tête avec bascule à contexte conservé, écran salarié (catalogue filtrable, fiche, partage, formulaire, « Mes cooptations ») et écran production (cooptations reçues, doublons, transformation, clôture, export CSV, onglets Offres et Candidatures) ; `PARAMETRAGE.md` documente les points à valider.

## 54. 2026-12-08 — Recrutement : corrections de la recette Lot 1 Cooptation et prime de cooptation

**Auteur :** Antoine

````text
@"D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB\Recette_Lot1_Cooptation.xlsx" Corrige les anomalies avec ce fichier de recette. Et ajoute cette évolution : Dans les offres de cooptation, affiche le montant pour le coopté et le cooptant (500€ stage, alternance et CDD, 1000€ pour un CDI et 1500€ pour un manager). Mettre une mention/point d'attention sur le fait que tant que la période d'essai n'est pas validée, l'argent n'est pas distribué. et comme d'hab : ne touche *JAMAIS* aux fichiers dans src/core/ (sidebar, header, layout, auth, alertes…) ni aux dossiers adp/ et gta/. Tu bosses uniquement dans ton dossier src/modules/recrutement/ (et tes migrations SQL propres côté Supabase).
````

**Résumé :** migration `0024_recrutement_recette_lot1.sql` (statut `NON_RETENUE` dans la liste unique, précision de relation, manager du poste et poste de manager sur l'offre, paramètres `prime_montants` / `prime_mention`, offre OFF-2026-010) ; recette : offre verrouillée dans le formulaire, relations « Autre » + « Précisez », archives en cours / terminées partout, statut caché au salarié (avis unique « traitement terminé »), onglet « Suivi de mon équipe » du manager, rafraîchissement 15 s.
Prime affichée sur les cartes, la fiche et l'écran production (montant salarié + coopté, mention période d'essai) ; `actionsProduction.ts` (statut unique, `mettreAJourOffre`), composants salarié / production, `PARAMETRAGE.md` mis à jour.

## 55. 2026-12-08 — Recrutement : rappel visuel de la prime, enregistrement unique et clôture avec message

**Auteur :** Antoine

````text
Ok toute la recette est bonne. Mais voici des évolutions à intégrer : 
Les points d’attention pour les sommes, je veux juste un petit point d’interrogation entouré à côté du montant. Et quand l’utilisateur passe sur le point d’interrogation, le message s’affiche. 
Je veux également que les montants soient plus visuels. En principe les salariés connaissent déjà les montants, il s’agit juste d’un « rappel ». Il les faut donc à droite de l’intitulé de poste. S’inspirer de la charte pour le montant, mais seulement pour lui afin qu’il ressorte. 
-	Quand le RH modifie le statut, je ne veux plus qu’un bouton « Enregistrer » plutôt que 2 aujourd’hui (un pour le statut et un autre pour l’évaluation). 
-	Sur le changement de statut (côté RH), la mention "Recrutement clôturée" doit être supprimer. Du moment où le motif est Retenue/Non-retenue, le recrutement est clôturée. Néanmoins, côté salarié, le motif doit s'afficher en "Recrutement clôturé". Un message du RH lui sera envoyé parallèlement avec la décision finale.
````

**Résumé :** nouveau composant `composants/Prime.tsx` (montant en dégradé de la charte à droite de l'intitulé, « ? » entouré avec info-bulle accessible) ; action unique `traiterCooptation` (statut + évaluation, un seul bouton) dans `actionsProduction.ts` et `ActionsCooptation.tsx`.
Migration `0025_recrutement_cloture_message.sql` : suppression du statut `CLOTUREE`, message de décision obligatoire à la clôture envoyé au salarié (« Recrutement clôturé » dans « Mes échanges » et ses archives) ; migrations Recrutement renumérotées 0023 à 0025 après `0022_adp_protection_sociale.sql`.

## 56. 2026-12-08 — Recrutement : push

**Auteur :** Antoine

````text
push
````

**Résumé :** mise à jour depuis `origin/main` (2 commits ADP), renumérotation des migrations Recrutement (0023 à 0025) et des entrées d'historique (53 à 55) pour éviter les doublons.
Commit du module `src/modules/recrutement/` et des migrations, puis push sur `origin/main`.

## 57. 2026-12-12 — GTA : recherche et filtres rapides dans « Mes demandes »

````text
Périmètre : Travaille uniquement dans `src/modules/gta/` (interdiction de toucher aux autres dossiers) en respectant le thème existant.
Besoin (Lot 1 — Historique « Mes demandes ») : Ajoute une barre compacte de recherche et filtrage rapide au-dessus de la liste des demandes :

1. Recherche instantanée par motif ou commentaire.
2. Pilules de statut cliquables (`Toutes`, `En attente`, `Validées`, `Refusées`) avec compteur dynamique (en gardant la section dépliable séparée pour les annulées).
3. Filtre par mois (liste déroulante des mois disponibles + option Tous les mois).
4. Bouton « Réinitialiser » affiché uniquement lorsqu'au moins un filtre est actif.

Validation : Vérifie uniquement la compilation TypeScript (`npx tsc --noEmit`) sans lancer de navigateur, sans capture d'écran et sans push (je teste moi-même sur `localhost:3000`).
````

**Résumé :** nouveau composant client `composants/RechercheHistorique.tsx` (recherche sans casse ni accents sur le motif, le commentaire et le motif de refus, pilules de statut avec compteurs, filtre par mois couvert par la période, « Réinitialiser »).
`Historique.tsx` fournit les lignes rendues côté serveur à cette liste ; `FiltreHistorique.tsx` partage l'état de l'interrupteur des annulées par un contexte (au lieu du masquage CSS).

## 58. 2026-12-12 — GTA : graphiques RH (répartition mensuelle et consommation CP / RTT)

````text
Périmètre : Travaille uniquement dans `src/modules/gta/` (interdiction de toucher aux autres dossiers) en respectant le thème existant.
Besoin (Graphiques RH — Section 11 du cahier des charges) : Ajoute une visualisation graphique légère (SVG pur ou bibliothèque déjà présente dans `package.json`, sans lourde dépendance) compatible mode sombre/clair :

1. Dans l'Espace Expert — Récapitulatif mensuel des variables : affiche un graphique de répartition du mois sélectionné montrant les volumes posés par grande famille (Congés Payés, RTT/JDR, Télétravail, Arrêts maladie/autres absences, Heures supplémentaires) avec légende, volume/pourcentage et infobulle au survol.
2. Dans l'Espace Utilisateur (au niveau des jauges de compteurs) : ajoute un indicateur visuel compact de consommation comparant les jours consommés vs le solde restant sur la période en cours (CP et RTT/JDR).

Validation : Vérifie uniquement `npx tsc --noEmit` et ESLint sans lancer de navigateur, sans capture d'écran et sans push (je teste moi-même sur `localhost:3000`).
````

**Résumé :** nouveaux `composants/expert/Repartition.tsx` (barre segmentée en jours par famille, légende volume / %, infobulle au survol et au focus, heures sup à part en heures) et `composants/StylesGraphiques.tsx` (palette sombre / clair validée daltonisme) ; branchement dans `expert/Variables.tsx`.
`Jauges.tsx` : indicateur « consommé / restant » sous les jauges CP et RTT / JDR (période 1er juin → 31 mai, année civile pour les JDR), données passées par `EspaceUtilisateur.tsx`. Sans nouvelle dépendance.

## 59. 2026-12-12 — GTA : exports PDF (récapitulatif mensuel et relevé individuel)

````text
C’est testé et validé sur localhost:3000 ! Commite ces 6 fichiers en local (sans push), puis réalise cette dernière évolution :
Périmètre : Travaille uniquement dans `src/modules/gta/` (installe `jspdf` + `jspdf-autotable` si aucune bibliothèque PDF n'est déjà dans `package.json`, sans toucher aux autres dossiers).
Besoin (Export PDF obligatoire — Section 11 du cahier des charges) : Ajoute deux exports PDF propres et bien mis en page (en-tête Leonida People Platform, date d'édition, auteur, tableaux lisibles) :

1. Côté Expert (Manager / RH) — Récapitulatif mensuel des variables : ajoute un bouton « Exporter PDF » juste à côté du bouton « Exporter CSV » existant, générant le récapitulatif du mois et du périmètre sélectionnés (synthèse des volumes + tableau complet des collaborateurs avec CP, RTT/JDR, maladie/absences, heures sup 25%/50% et ligne de totaux).
2. Côté Collaborateur — Espace Utilisateur : ajoute un bouton « Télécharger mon relevé GTA (PDF) » générant une attestation individuelle avec l'identité du salarié, son service, son cycle de travail (`35H`, `39H`, `Forfait jours`), l'état actuel de ses compteurs et l'historique de ses demandes.

Validation : Vérifie uniquement `npx tsc --noEmit` et ESLint sans lancer de navigateur, sans capture d'écran et sans push (je testerai le téléchargement des deux PDF sur `localhost:3000`)
````

**Résumé :** commit local des graphiques RH, puis installation de `jspdf` et `jspdf-autotable` (`package.json`, `package-lock.json`) ; mise en page commune `composants/pdf/miseEnPage.ts` (bandeau, date d'édition, auteur, pieds de page numérotés), `expert/ExportPdf.tsx` à côté de l'export CSV (synthèse + tableau, HS 25 % / 50 % ventilées par semaine).
`ReleveGta.tsx` et `donnees/lecture.ts` (`lireIdentiteReleve`) : relevé individuel (identité, service, cycle, compteurs et tranches RTT / JDR, historique) ; `Variables.tsx`, `ExportCsv.tsx` (champs `autres`, `hs25`, `hs50`), `Jauges.tsx` et `EspaceUtilisateur.tsx` adaptés.

## 60. 2026-12-12 — GTA : forfait jours sans heures supplémentaires et nettoyage des données de démo

````text
Annule la modification précédente et applique une vraie règle métier droit social à la place :

1. **Rollback complet :**
   - Remets Pierre Blanc (matricule 1044) sur son cycle d'origine (« Forfait jours (Forfait 218 jours) ») dans `collaborateurs` et `adp_periodes_contrat`, supprime la migration `0026_gta_demo_pierre_blanc.sql` et annule l'entrée n° 60 dans `HISTORIQUE_PROMPTS.md`.
   - Supprime uniquement sa demande d'heures supplémentaires du 8 déc. 2026 (incompatible avec son forfait jours) et nettoie juste le commentaire de test (« test : poser des jours alors que le 25 est un jour férié ») sur sa demande de CP du 21 au 25 déc. 2026 via une migration propre dédiée au nettoyage des données de démo.

2. **Règle métier GTA (Forfait jours = pas d'heures supplémentaires) :**
   - Dans le module GTA (`src/modules/gta/`), ajoute un contrôle d'éligibilité (UI dans le formulaire « Nouvelle demande » + validation côté serveur) qui masque ou bloque le motif « Heures supplémentaires » dès que le cycle de travail du collaborateur connecté est de type « Forfait jours » (avec un message explicatif clair : *« Les salariés en forfait jours ne sont pas soumis au régime des heures supplémentaires »*).

Validation : Lance uniquement `npx tsc --noEmit` et ESLint sans ouvrir de navigateur et sans push.
````

**Résumé :** rollback de la migration 0026 précédente (Pierre Blanc remis en `FORFAIT_JOURS`) ; nouvelle migration `0026_gta_nettoyage_demo.sql` (suppression de sa demande HS du 08/12/2026, commentaire de test vidé sur ses CP du 21 au 25/12/2026).
`donnees/eligibilite.ts` (`forfaitJours`, `RAISON_FORFAIT_JOURS`) et `donnees/lecture.ts` (`est_forfait_jours` du cycle) : motif « Heures supplémentaires » grisé avec l'explication dans la modale et refusé par `creerDemande`.

**Complément (même jour) — compteur « Récupération » masqué en forfait jours :**

````text
Dans le module GTA (`src/modules/gta/`), adapte l'affichage du compteur « Récupération » selon le cycle de travail du collaborateur :
1. Sur l'interface « Mes compteurs » (Espace Utilisateur) et dans l'export PDF « Relevé individuel GTA », masque complètement la carte et la ligne « Récupération » dès que le collaborateur est en cycle `FORFAIT_JOURS` (puisqu'il n'est pas soumis aux heures supplémentaires ni au repos compensateur en heures).
2. Conserve l'affichage normal du compteur « Récupération » pour tous les autres cycles de travail (cycles horaires), et garde la carte « Heures supplémentaires » grisée avec son message explicatif dans la modale « Nouvelle demande ».
3. Mets à jour l'entrée n° 60 dans `HISTORIQUE_PROMPTS.md`.

Validation : Lance uniquement `npx tsc --noEmit` et ESLint sans ouvrir de navigateur et sans push.
````

**Résumé :** `composants/Jauges.tsx` (prop `recuperation`) et `composants/EspaceUtilisateur.tsx` (`donneesReleve`) : carte et ligne PDF « Récupération » masquées si le cycle est un forfait jours (`profil.forfaitJours`).
Affichage inchangé pour les cycles horaires ; la carte « Heures supplémentaires » reste grisée avec son message dans la modale.

## 61. 2026-12-13 — GTA : RTT sur l'année civile, régimes particuliers et périmètre des variables de paie

````text
IMPORTANT — PÉRIMÈTRE STRICT : Ne modifie UNIQUEMENT que les fichiers appartenant au module GTA (ex. `src/components/gta/...` ou équivalent). Ne touche à aucun fichier des modules Administration du personnel (ADP / Annuaire) ni Recrutement : utilise uniquement en lecture seule les données collaborateurs déjà chargées dans le module GTA.

Applique ces 3 ajustements juridiques et d'affichage dans le module GTA :

1. **Alignement des RTT sur l'année civile (dans le module GTA) :**
   - Dans la logique des compteurs GTA (`Jauges.tsx` / calcul de période), aligne la période de référence des RTT sur l'année civile (`1er janv. au 31 déc.`), comme pour les JDR, avec expiration au `31/12` de l'année en cours (hors transfert CET).
   - Dans l'onglet `Infos utiles -> Acquisition et prise des compteurs`, remplace la carte `Date limite d'utilisation des RTT (19 mois, jusqu'au 31/12 N+1)` par la règle de l'année civile (`Année civile, jusqu'au 31/12` : les RTT sont acquis et utilisables du 1er janvier au 31 décembre de l'année en cours ; sauf placement sur le CET, les jours non posés au 31 décembre sont perdus).

2. **Mise à jour des régimes particuliers et motifs d'absence dans `Infos utiles` (module GTA) :**
   - **Carte `Stagiaires` :** précise que la gratification est obligatoire au-delà de **2 mois de présence (soit > 44 jours ou > 308 heures sur l'année d'enseignement)**, et qu'ils n'acquièrent pas de congés payés légaux (autorisations d'absence selon convention de stage).
   - **Nouvelle carte `Prestataires / Freelances` :** ajoute une 5e carte sous *Régimes particuliers selon le statut* précisant que les freelances sont des travailleurs indépendants hors salariat (pas d'acquisition de CP, RTT ni d'heures supplémentaires ; suivi uniquement déclaratif).
   - **Tableau `Guide récapitulatif des absences` :** corrige la ligne `Congé pathologique (1 an d'ancienneté requis)` -> retire la condition d'ancienneté (`Congé pathologique` : aucune ancienneté requise, sur prescription médicale).

3. **Filtrage d'affichage dans l'interface GTA (lecture seule des statuts/dates) :**
   - Pour les profils `Freelance` (et `Stage`), masque les compteurs `Congés payés` et `RTT` dans l'Espace Utilisateur GTA et désactive les motifs `CP` et `RTT` dans `SelecteurMotif.tsx`.
   - Dans `Espace Expert -> Variables & soldes` et les exports `PDF / CSV` du GTA, exclut les contrats terminés (`date_fin_contrat` antérieure au mois affiché) ainsi que les `Freelances` du périmètre des variables de paie, et précise dans le sous-titre : `Salariés actifs éligibles (hors contrats terminés et freelances)`.
````

**Résumé :** `donnees/reglesRepos.ts`, `donnees/repos.ts`, `composants/Jauges.tsx`, `composants/EspaceUtilisateur.tsx` + migration `0027_gta_rtt_annee_civile.sql` : RTT acquis et périmés sur l'année civile (expiration au 31/12) ; `donnees/infosUtiles.ts` : carte RTT, Stagiaires, nouvelle carte Prestataires / Freelances, ligne « Congé pathologique » sans ancienneté.
`donnees/eligibilite.ts` (`estFreelance`, `sansCompteursCpRtt`) : jauges et relevé CP / RTT masqués, motifs CP et RTT grisés pour Stage et Freelance ; `donnees/expert.ts` et `composants/expert/Variables.tsx` : variables, PDF et CSV limités aux salariés actifs éligibles.

## 62. 2026-12-13 — GTA : profils Freelance et Stage en suivi uniquement déclaratif

````text
IMPORTANT — PÉRIMÈTRE STRICT : Ne modifie UNIQUEMENT que les fichiers du module GTA (aucune touche aux modules ADP / Annuaire ni Recrutement).

Affine l'affichage et l'éligibilité des profils `Freelance` et `Stage` dans le module GTA pour que tout soit 100 % cohérent avec la règle « suivi uniquement déclaratif » d'Infos utiles :

1. **En-tête et jauges de `EspaceUtilisateur.tsx` (`Jauges.tsx`) :**
   - Pour un `Freelance`, remplace le sous-titre `Temps de travail : ... · Cycle : ...` par `Statut : Prestataire indépendant (Freelance)` et masque également la jauge `Récupération` (un freelance n'a ni CP, ni RTT, ni récupération d'heures supplémentaires), en affichant uniquement le message informatif sur le suivi déclaratif.
   - Pour un `Stage`, remplace le sous-titre par `Statut : Stagiaire` et masque aussi la jauge `Récupération` (pas d'heures supplémentaires légales pour les stagiaires).

2. **Motifs autorisés dans `eligibilite.ts` et `NouvelleDemande` :**
   - Pour les `Freelances`, désactive également `Récupération`, `Repos compensateur`, `RCE`, les congés salariés (événements familiaux, arrêt de travail salarié, congé sans solde/sabbatique) ainsi que la déclaration d'heures supplémentaires, avec le badge `Non applicable aux freelances`, et initialise le motif par défaut de la modale sur le premier motif autorisé (ex. `Télétravail`) au lieu de `Congés Payés (CP)`.
   - Pour les `Stagiaires`, désactive également `Récupération`, `Repos compensateur`, `RCE` et les heures supplémentaires (`Non ouvert aux stagiaires`).
````

**Résumé :** `donnees/eligibilite.ts` (`GRISES_FREELANCE`, `GRISES_STAGIAIRE`, `motifsInitiaux`) et `composants/NouvelleDemande.tsx` : motifs salariés grisés (« Non applicable aux freelances » / « Non ouvert aux stagiaires »), modale ouverte sur le premier motif autorisé (Télétravail).
`composants/EspaceUtilisateur.tsx` et `composants/Jauges.tsx` : en-tête « Statut : … », jauge et ligne PDF Récupération masquées, message de suivi déclaratif seul pour Freelance et Stage.

## 63. 2026-12-13 — GTA : état initial de la modale « Nouvelle demande » et Infos utiles repliées

````text
IMPORTANT — PÉRIMÈTRE STRICT : Ne modifie UNIQUEMENT que les fichiers du module GTA (aucune touche aux modules ADP / Annuaire ni Recrutement).

Applique ces 2 ajustements d'état initial dans l'interface GTA :

1. **Modale « Nouvelle demande » (`NouvelleDemande.tsx` / `EspaceUtilisateur.tsx`) :**
   - Sur un profil `Freelance` (`Manon Leroy`) ou `Stage` où `Congés Payés (CP)` est bloqué, la modale s'ouvre encore visuellement sur l'onglet « Absence » et « Congés Payés (CP) ».
   - Inspecte tous les `useState`, `useEffect`, fonctions de `reset` à l'ouverture de la modale ou valeurs par défaut passées depuis le parent, et force explicitement l'état initial affiché à l'écran sur l'onglet **`Présence & Activité`** (`nature = "PRESENCE"`) avec le motif **`Télétravail`** sélectionné dès qu'on ouvre la modale (y compris si `eligibilites` est résolu juste après le montage).

2. **Onglet « Infos utiles » (`InfosUtiles.tsx`) :**
   - À l'ouverture de l'onglet `Infos utiles`, démarre avec **toutes les sections repliées par défaut** (ne déplie pas automatiquement la première section « Durée du travail et plafonds légaux »), tout en conservant le sommaire cliquable à gauche et les boutons « Tout déplier » / « Tout replier ».
````

**Résumé :** `composants/NouvelleDemande.tsx` : onglet et motif initiaux dérivés des éligibilités à chaque rendu (`motifsInitiaux`), seuls les choix explicites sont mémorisés et un motif devenu non autorisé retombe sur le motif initial (Présence & Activité / Télétravail si CP est bloqué).
`composants/InfosUtiles.tsx` : toutes les rubriques repliées à l'ouverture ; sommaire, « Tout déplier » et « Tout replier » inchangés.

## 64. 2026-12-13 — GTA : message vide de « Mes demandes » selon le profil et jauges allégées

````text
IMPORTANT — PÉRIMÈTRE STRICT : Ne modifie UNIQUEMENT que les fichiers du module GTA (aucune touche aux modules ADP / Annuaire ni Recrutement).

Applique ces 2 dernières finitions UX dans le module GTA :

1. **Phrase d'état vide dans « Mes demandes » (`EspaceUtilisateur.tsx`) :**
   - Adapte dynamiquement le message d'aide selon les droits du profil connecté :
     - Si `Freelance` : `Aucune demande pour l'instant. Utilisez « Nouvelle demande » pour déclarer votre télétravail ou votre activité.`
     - Si `Forfait jours` ou `Stage` (heures supplémentaires non autorisées) : `Aucune demande pour l'instant. Utilisez « Nouvelle demande » pour poser une absence ou déclarer du télétravail.`
     - Sinon (cycles horaires avec heures supplémentaires) : `Aucune demande pour l'instant. Utilisez « Nouvelle demande » pour poser une absence, du télétravail ou des heures supplémentaires.`

2. **Allègement des cartes de compteurs (`Jauges.tsx`) :**
   - Masque la ligne `En attente : 0 j demandés` (et `0 h d'heures sup à valider`) lorsque le compteur en attente est égal à `0` — ne l'affiche que lorsqu'il y a au moins une demande en attente (`> 0`).
````

**Résumé :** `composants/EspaceUtilisateur.tsx` et `composants/Historique.tsx` (prop `aide`) : phrase de l'état vide selon le profil (freelance, heures sup non autorisées d'après l'éligibilité, ou cycle horaire).
`composants/Jauges.tsx` : ligne « En attente » affichée uniquement si le volume en attente est supérieur à 0.

## 65. 2026-12-13 — Audit de conformité du socle GTA (5.1 à 5.5), en lecture seule

````text
Fais un audit strictement en LECTURE SEULE (ne modifie aucun fichier, n'exécute aucune migration) de notre projet SIRH pour vérifier notre conformité exacte avec la grille d'évaluation du socle GTA (sections 5.1 à 5.5 du cahier des charges, noté sur 6 points).

Inspecte le code source (routes/API serveur, middleware d'authentification, module Annuaire ADP, module GTA, Espace Expert Manager/RH et README.md) et rends-moi un bilan structuré point par point avec le statut (✅ OK / ⚠️ Partiel / ❌ Manquant) et les preuves dans le code (fichiers + lignes) :

1. **5.1 Authentification & contrôles d'accès côté serveur (POINT DE VIGILANCE) :**
   - Vérifie que les rôles `RH_ADMIN`, `MANAGER` et `COLLABORATEUR` sont bien contrôlés côté serveur (API / Server Actions / routes), et pas uniquement via du masquage UI.
   - Donne-moi l'URL exacte d'une fiche collaborateur (ex. celle de Maxime Durand ou d'un collègue) que je pourrai coller dans la barre d'adresse en étant connecté en tant que `COLLABORATEUR` (Thomas Dubois `1023`) pendant la soutenance pour démontrer que l'accès est bloqué côté serveur (étape 5 du scénario de recette).

2. **5.2 Liste & fiche collaborateur (Annuaire ADP) :**
   - Vérifie la présence de : pagination, filtres (`service`, `type de contrat`, `rôle`), barre de recherche nom/prénom, calcul de l'âge et de l'ancienneté, et affichage du manager direct (`id_manager`) avec lien cliquable vers sa fiche.

3. **5.3 Gestion des absences & congés (Module GTA) :**
   - Vérifie les motifs (CP, RTT, Maladie, Absence non rémunérée, Autre), demi-journées, calcul en jours ouvrés hors week-ends et jours fériés français, déduction du solde uniquement à la validation, motif obligatoire en cas de refus, statuts (`Brouillon` / `En attente` / `Validée` / `Refusée` / `Annulée`), historique 12 mois, alerte solde insuffisant et blocage des chevauchements.
   - Vérifie si le `README.md` mentionne explicitement la « simplification assumée » du décompte des CP en jours ouvrés (vs 2,5 jours ouvrables de l'art. L3141-3 du Code du travail).

4. **5.4 Tableau de bord Manager (Espace Expert sur Nicolas Lacroix `1024`) :**
   - Vérifie précisément la présence des 4 éléments obligatoires :
     a) Vue hebdomadaire des absences de l'équipe (« qui est absent cette semaine ? »)
     b) Indicateur du nombre de jours d'absence par collaborateur sur le mois en cours
     c) Liste des demandes en attente avec boutons Valider / Refuser
     d) Solde moyen de l'équipe (CP et RTT)

5. **5.5 Scénario de recette minimal (5 étapes) :**
   - Vérifie que les 5 étapes (import CSV avec rapport, pose de 3j CP par collaborateur, visibilité manager, validation + déduction du solde, blocage URL d'une fiche collègue) fonctionnent de bout en bout sans accroc.

Termine par une liste courte et priorisée des seuls éventuels ajustements indispensables s'il manque un critère évalué (en précisant bien si c'est dans notre périmètre GTA ou dans celui de l'Annuaire ADP).
````

**Résumé :** aucun fichier modifié (audit en lecture seule, entrée journalisée après coup). Manques relevés : solde moyen et vue hebdomadaire dans l'Espace Expert, total d'absences par mois, mention README (GTA) ; filtre rôle, âge et import CSV avec rapport (Annuaire ADP).

## 66. 2026-12-13 — GTA : tableau de bord Manager (absents de la semaine, soldes moyens, total absences) et README

````text
Oui, vas-y et implémente ces 3 ajouts indispensables strictement dans le périmètre `src/modules/gta/` et `README.md` (ne touche absolument pas à `administration-personnel/` ni à l'authentification) :

1. **Tableau de bord Manager (`EspaceExpert.tsx` / `src/modules/gta/`) — Solde moyen CP et RTT de l'équipe (5.4 d) :**
   - Calcule et affiche de manière claire et lisible le **solde moyen de CP** et le **solde moyen de RTT** des membres de l'équipe visibles par le manager (et de l'effectif salarié actif éligible en vue RH Admin).

2. **Tableau de bord Manager (`EspaceExpert.tsx` / `src/modules/gta/`) — Vue hebdomadaire « Qui est absent cette semaine ? » (5.4 a) :**
   - Ajoute un encart compact en haut de l'Espace Expert affichant les absences et télétravaux validés ou en attente sur la **semaine en cours (du lundi au vendredi)** pour l'équipe du manager (avec nom du collaborateur, motif et jours/demi-journées concernés, ou un état vide propre « Aucun absent cette semaine » si tout le monde est présent).

3. **Total jours d'absence dans `Variables` (5.4 b) & `README.md` (5.3) :**
   - Dans l'onglet `Variables` de l'Espace Expert, ajoute une colonne synthétique **`Total absences (j)`** par collaborateur sur le mois sélectionné (somme des jours d'absence validés hors télétravail, incluant les autres motifs d'absence).
   - Dans `README.md`, ajoute une section claire sur le module GTA précisant explicitement la **simplification assumée** : décompte des congés payés en **jours ouvrés** (hors week-ends et jours fériés français) par rapport à l'acquisition légale de **2,5 jours ouvrables par mois** (art. L3141-3 du Code du travail).

Une fois terminé :
- Lance `npm run build` et `npm run test:securite` pour vérifier qu'il n'y a aucune erreur TypeScript/ESLint ni régression de sécurité.
- Ajoute l'entrée correspondante dans `HISTORIQUE_PROMPTS.md`.
- Ne fais pas encore de `git push`, rends-moi juste un résumé clair des modifications effectuées.
````

**Résumé :** `composants/expert/SyntheseEquipe.tsx` (nouveau, en tête d'`EspaceExpert.tsx`) : « Qui est absent cette semaine ? » (lun.–ven., demi-journées, validées ou en attente) et soldes moyens CP / RTT du périmètre ; `donnees/expert.ts` : `lireDemandesPeriode` ; `Planning.tsx` : `fond` exporté.
`composants/expert/Variables.tsx` et `ExportCsv.tsx` (type) : colonne « Total absences (j) » ; `README.md` : section GTA avec la simplification assumée (jours ouvrés vs 2,5 j ouvrables, art. L3141-3).


## 67. 2026-12-13 — ADP : rattachements Manager / RH / RRH référents, organigramme « Mon équipe » et âge

````text
Ajoute dans mon module Administration du personnel (`src/modules/administration-personnel/`) la gestion complète de l'organigramme d'équipe, l'affectation des managers / RH référents / RRH référents dans les contrats, ainsi que l'affichage systématique de l'âge calculé à côté des dates de naissance :
1. Gestion des rattachements dans l'onglet « Contrat » (`Poste, service, catégorie et temps de travail`) :

* Dans la section `Poste, service, catégorie et temps de travail` de l'onglet « Contrat », ajoute 3 champs sous forme de menus déroulants :
   1. `Manager` : liste déroulante filtrée dynamiquement selon le service du salarié, proposant uniquement les collaborateurs ayant un poste/rôle de manager dans ce service (laisser vide si le salarié n'a pas de manager, ex. direction ou top-manager).
   2. `RH référent` : liste déroulante proposant uniquement les collaborateurs du service RH ayant le poste/rôle `Gestionnaire Administration du personnel`.
   3. `RRH référent` : liste déroulante proposant uniquement les collaborateurs du service RH ayant le poste/rôle `Responsable Administration du personnel` (ou RRH).
* Initialisation en base de données (migration SQL) :
   * Crée les colonnes nécessaires sur la période de contrat (`manager_id`, `rh_referent_id`, `rrh_referent_id`) dans `supabase/migrations/` (vérifie le dernier numéro de migration existant).
   * Manager : pré-remplis automatiquement le champ `Manager` pour tous les salariés qui ont déjà un manager rattaché dans leur service en base, et laisse vide pour ceux qui n'en ont pas.
   * RH référent : répartis et assigne aléatoirement l'ensemble des salariés entre les collaborateurs RH ayant le poste `Gestionnaire Administration du personnel` (actuellement les 2 gestionnaires en base).
   * RRH référent : assigne à l'ensemble des salariés l'unique collaborateur RH ayant le poste `Responsable Administration du personnel` (RRH) en base.
* Ajoute également en haut de la fiche « Contrat » un bouton `Équipe` qui ouvre la modale d'organigramme décrite au point 2.

2. Bouton « Mon équipe » dans « Mon dossier » et « Équipe » dans l'Annuaire (Organigramme interactif) :

* Dans « Mon dossier » (vue salarié) : Ajoute un bouton `Mon équipe` dans l'espace personnel de chaque salarié.
* Dans l'Annuaire : Sur la fiche d'un salarié, juste à côté du bouton `Accéder au dossier contrat du salarié`, ajoute un bouton `Équipe` (visible pour les profils autorisés) qui ouvre exactement la même vue d'organigramme centrée sur ce salarié.
* Contenu et disposition de la vue / modale « Mon équipe » :
   * Colonne de gauche (Référents RH) : Affiche 2 cartes dédiées :
      * `RH référent` (Nom, Prénom, Poste, Service).
      * `RRH référent` (Nom, Prénom, Poste, Service).
   * Zone principale (Organigramme hiérarchique de l'équipe) :
      * En haut (niveau N+1) : le Manager du salarié (s'il en a un), relié visuellement par des traits/connecteurs hiérarchiques vers tous les membres de son équipe en dessous.
      * En dessous (niveau N) : le salarié concerné (mis en évidence) et tous les membres de son équipe (les collaborateurs rattachés au même manager / service), tous reliés au manager au-dessus d'eux.
   * Interaction « Envoyer un mail » : Cliquer sur n'importe quelle carte de l'organigramme (un collègue de l'équipe, le manager, le RH référent ou le RRH référent) ouvre une action / option `Envoyer un mail` qui redirige vers la messagerie interne (`Mes échanges`) avec le destinataire pré-rempli dans le champ `À`.

3. Affichage automatique de l'âge à côté de chaque date de naissance :

* Partout où la date de naissance d'un salarié est affichée dans le module ADP (« Mon dossier », « Dossier personnel », « Contrat », « Événement », « Protection sociale », « Annuaire », etc.), affiche automatiquement son âge calculé en temps réel juste à côté (ex. `14/05/1992 (34 ans)`), sur le même principe visuel que le calcul d'ancienneté.

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/` et `supabase/`. Ne modifie aucun fichier interne de `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`
````

**Résumé :** migration `0028_adp_rattachements_contrat.sql` (manager_id, rh_referent_id, rrh_referent_id sur la période, initialisation : manager existant, RH référents répartis au hasard, RRH unique) ; onglet Contrat : 3 menus filtrés, manager recopié dans `collaborateurs.id_manager`.
`ModaleEquipe.tsx` + `donnees/equipe.ts` : organigramme (référents RH, N+1, équipe, N-1, « Envoyer un mail ») depuis Contrat, Annuaire et « Mon dossier » ; âge `(34 ans)` après la date de naissance (Mon dossier, Annuaire, Dossier personnel).


## 68. 2026-12-13 — Messagerie : destinataire pré-rempli depuis l'organigramme d'équipe

````text
Problème identifié : Dans la modale d'organigramme d'équipe (« Mon équipe » depuis Mon dossier, ou « Équipe » depuis Contrat et Annuaire), cliquer sur l'option « Envoyer un mail » sur la carte d'un collaborateur (collègue, manager, RH référent ou RRH référent) redirige bien vers la messagerie interne (`Mes échanges`), mais le champ destinataire `À` reste vide au lieu d'être automatiquement pré-rempli avec la personne sélectionnée.
Correction à apporter dans `src/modules/administration-personnel/` :

* Lors du clic sur « Envoyer un mail » depuis une carte de l'organigramme d'équipe, transmets correctement l'identifiant / l'adresse mail et le nom du salarié sélectionné vers la vue de rédaction de la messagerie interne (`Mes échanges`) afin que le destinataire soit automatiquement ajouté et sélectionné sous forme de badge/destinataire dans le champ `À` à l'ouverture de la fenêtre de nouveau message.
* Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/`. Ne modifie aucun fichier interne de `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`.
````

Réponse à la question posée ensuite (modification hors du dossier ADP impossible) :

````text
Modifier le core
````

**Résumé :** `src/core/alertes/PageMesEchanges.tsx` lit `?a=<matricule>` d'un nouveau message et pré-remplit le badge « À » ; `recherche.ts` : `lireDestinataire`.
Seul un salarié présent est accepté (jamais soi-même) ; sinon le champ reste vide. Modification du core faite avec l'accord explicite de l'utilisateur.


## 69. 2026-12-13 — ADP : espace administratif salarié (documents justificatifs)

````text
Ajoute la fonctionnalité d'espace administratif salarié permettant le dépôt et la consultation de documents justificatifs entre l'espace collaborateur « Mon dossier » et l'onglet RH « Dossier personnel » dans mon module Administration du personnel (`src/modules/administration-personnel/`), selon les spécifications exactes ci-dessous :
1. Espace de dépôt et consultation dans « Mon dossier » (côté salarié) :

* En bas de la page « Mon dossier » de chaque salarié, ajoute une section dédiée intitulée `Mes documents administratifs`.
* Formulaire / Modale de dépôt (`+ Déposer un document`) :
   * Catégorie de document (menu déroulant obligatoire) :
      1. `Pièce d'identité`
      2. `RIB`
      3. `Attestation de Sécurité sociale`
      4. `Justificatif de domicile`
      5. `Justificatif de transport`
      6. `Autre justificatif` (si sélectionné, affiche un champ texte `Précision / Libellé`).
   * Fichier joint (`PDF`, `JPG`, `PNG`) : contrôle strict côté front et back avec une limite maximale de 10 Mo par pièce jointe (affiche un message d'erreur explicite si le fichier dépasse 10 Mo ou si le format n'est pas autorisé).
   * Message libre du salarié : ajoute un champ texte libre (`Commentaire / Message pour le service RH`, optionnel) permettant au salarié d'accompagner son dépôt d'une note explicative.
* Liste des documents déposés (côté salarié) :
   * Affiche un tableau / liste claire des documents du salarié avec :
      * Catégorie (et précision éventuelle), nom du fichier.
      * Date de dépôt (date et heure).
      * Statut sous forme de badge visuel : `En attente de vérification`, `Validé` ou `Refusé`.
      * Date de traitement : affiche la date de validation si validé, ou la date de refus + le motif du refus saisi par le RH si refusé.
      * Message laissé par le salarié lors du dépôt.
      * Actions : Consulter / Télécharger le fichier, et Supprimer (uniquement tant que le document n'est pas au statut `Validé`).

2. Consultation, dépôt et validation dans « Dossier personnel » (côté RH / `RH_ADMIN`) :

* En bas de l'onglet « Dossier personnel » (réservé au service RH et `RH_ADMIN`), ajoute une section `Documents administratifs du salarié` affichant l'ensemble des pièces du collaborateur sélectionné (et permettant également au RH de déposer directement un document pour le salarié, passé automatiquement en statut `Validé` à la date du jour).
* Pour chaque document déposé par le salarié, affiche :
   * La catégorie, le nom du fichier, la date de dépôt, et le message libre écrit par le salarié.
   * Un bouton `Consulter / Télécharger` pour ouvrir ou télécharger la pièce jointe.
   * Le statut actuel et les dates associées (date de dépôt, date de validation ou date de refus).
* Actions de traitement RH :
   * Bouton `Valider` : passe le document au statut `Validé` et enregistre automatiquement la date de validation.
   * Bouton `Refuser` : ouvre dynamiquement un champ texte libre obligatoire (`Motif du refus`) à remplir par le gestionnaire RH ; à la confirmation, passe le document au statut `Refusé`, enregistre automatiquement la date de refus et sauvegarde le motif pour que le salarié puisse le lire dans Mon dossier.

3. Stockage, base de données (`supabase/`) et cloisonnement :

* Crée la migration SQL nécessaire dans `supabase/migrations/` (vérifie le dernier numéro de migration existant) et configure le stockage des pièces jointes (Supabase Storage / bucket dédié aux documents salariés avec limite 10 Mo) pour enregistrer les métadonnées (`matricule`, `categorie`, `libelle_autre`, `nom_fichier`, `url_fichier`, `taille_octets`, `message_salarie`, `statut`, `motif_refus`, `date_depot`, `date_validation`, `date_refus`).
* Intègre la suppression de ces documents dans la règle de purge automatique 3 ans après la sortie du salarié du Dossier personnel.
* Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/` et `supabase/`. Ne modifie aucun fichier interne de `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`.
````

**Résumé :** migration `0029_adp_documents_administratifs.sql` (`adp_documents` + fichiers en base par morceaux de 512 Kio, 10 Mo max, purge à 3 ans étendue) ; `reglesDocuments.ts`, `documents.ts`, `actionsDocuments.ts` (format, taille et signature contrôlés côté serveur).
`DocumentsAdministratifs.tsx` : « Mes documents administratifs » (dépôt, suivi, suppression hors Validé) dans Mon dossier, et « Documents administratifs du salarié » (Valider, Refuser avec motif, dépôt RH validé) dans Dossier personnel.


## 70. 2026-12-13 — ADP : file « Documents salariés » par référent et notifications

````text
Ajoute dans mon module Administration du personnel (`src/modules/administration-personnel/`) une file centralisée de validation des documents salariés filtrée par référent RH/RRH ainsi que les notifications associées dans le système d'alertes du SIRH :
1. Nouvel onglet RH « Documents salariés » (ou « Demandes de documents ») dans le menu Administration du personnel :

* Accès et visibilité :
   * Ajoute l'entrée dans le menu latéral du module Administration du personnel (réservé au service RH et `RH_ADMIN` — tu peux modifier `src/core/navigation/menu.ts` uniquement pour ajouter cette entrée de menu).
   * Filtrage strict par référent : Lorsqu'un utilisateur RH ouvre cet onglet, n'affiche que les demandes des salariés pour lesquels il est renseigné comme `RH référent` ou `RRH référent` sur leur contrat actif (ainsi, un salarié qui dépose un document n'apparaît que chez son RH référent et son RRH référent ; un profil `RH_ADMIN` global garde un filtre optionnel « Tous / Mes salariés » si pertinent, mais par défaut le tri affiche ses salariés rattachés).
* Structure par onglets et liste paginée (style Annuaire) :
   * Onglet 1 : `En attente` (actif par défaut à l'ouverture de la page) :
      * Affiche sous forme de tableau/lignes avec pagination classique identique à l'Annuaire toutes les pièces justificatives au statut `En attente de vérification` des salariés dont le gestionnaire est le RH référent ou le RRH référent.
      * Chaque ligne affiche : Matricule, Nom & Prénom du salarié, Service, Catégorie du document (et précision éventuelle), Nom du fichier, Date de dépôt, Message libre du salarié, et les actions directes : `Consulter / Télécharger`, `Valider`, et `Refuser` (qui ouvre le champ texte libre obligatoire `Motif du refus`).
   * Onglet 2 : `Validé` :
      * Affiche sous la même forme de liste paginée l'historique des demandes au statut `Validé` (avec la Date de dépôt, la Date de validation et l'action `Consulter / Télécharger`).

2. Circuit de notifications colorées (Orange / Verte / Rouge) :

* Connecte le workflow de dépôt et de validation des documents au système d'alertes/notifications existant du SIRH (`src/core/alertes/`) :
   * Au dépôt d'un document par le salarié (dans « Mon dossier ») : Envoie automatiquement une notification de couleur orange (niveau avertissement / action requise) au `RH référent` ET au `RRH référent` du salarié (ex. : « Nouveau justificatif déposé par [Prénom Nom] ([Catégorie]) en attente de validation »), avec lien direct vers l'onglet de validation.
   * À l'acceptation par le RH / RRH (`Valider`) : Envoie automatiquement une notification de couleur verte (niveau succès / validation) au salarié (ex. : « Votre document [Catégorie] déposé le [Date] a été validé par le service RH »).
   * Au refus par le RH / RRH (`Refuser` avec motif) : Envoie automatiquement une notification de couleur rouge (niveau erreur / refus) au salarié (ex. : « Votre document [Catégorie] déposé le [Date] a été refusé. Motif : [Motif du refus] »).

Règle de cloisonnement : Travaille dans `src/modules/administration-personnel/` (avec autorisation explicite de toucher uniquement à `src/core/navigation/menu.ts` pour l'entrée de menu et à `src/core/alertes/` si nécessaire pour déclencher les notifications orange/verte/rouge). Ne modifie aucun fichier interne de `src/modules/gta/` ni `src/modules/recrutement/`.
````

**Résumé :** onglet « Documents salariés » (`/administration/documents-salaries`, entrée ajoutée dans `menu.ts`) : `DocumentsSalariesPage.tsx` + `FileDocumentsSalaries.tsx`, onglets En attente / Validé paginés côté serveur, filtrés par RH/RRH référent de la période en vigueur (RH_ADMIN : « Mes salariés » / « Tous »).
`actionsDocuments.ts` : alertes ADP orange (dépôt → RH et RRH référents), verte (validation) et rouge (refus + motif) au salarié via `creerAlerte` ; `src/core/alertes/` non modifié ; `fichierDocument.ts` partagé pour Consulter / Télécharger.


## 71. 2026-12-13 — ADP : aperçu intégré des documents et onglet « Terminé »

````text
Problèmes identifiés :

1. Dans l'onglet de gestion des documents salariés (et dans « Dossier personnel »), le bouton « Consulter » ouvre le fichier en dehors de l'interface au lieu d'afficher une prévisualisation intégrée directement sous la ligne / zone de validation.
2. Le second onglet s'intitule actuellement « Validé » et ne recense que les demandes acceptées, alors qu'il doit regrouper l'ensemble des demandes traitées (validées et refusées) sous l'intitulé « Terminé ».

Ajustements à apporter dans `src/modules/administration-personnel/` :
1. Prévisualisation intégrée sous la zone de validation au clic sur « Consulter » :

* Dans l'onglet RH des documents salariés (ainsi que dans la section documents de « Dossier personnel »), cliquer sur `Consulter` déplie directement en dessous de la ligne / zone de validation un encart de prévisualisation intégré (avec un bouton `Fermer l'aperçu` et un bouton `Télécharger`) :
   * Dimensionnement et défilement : L'encart a une hauteur fixe confortable (ex. `450px` à `550px`) avec une barre de défilement verticale (`overflow-y: auto`) permettant de parcourir le document entier (PDF via `<iframe>` / `<embed>` ou image `JPG`/`PNG`) sans allonger démesurément la page.

2. Renommage de l'onglet « Validé » en « Terminé » (validations + refus) :

* Renomme le deuxième onglet de la file de traitement RH `Validé` en `Terminé`.
* Affiche dans cet onglet `Terminé` (toujours sous forme de liste paginée style Annuaire) l'ensemble des demandes déjà traitées, c'est-à-dire à la fois les documents au statut `Validé` et ceux au statut `Refusé`, en précisant pour chaque ligne :
   * Le badge de statut (`Validé` ou `Refusé`).
   * La date de dépôt, la date de traitement (date de validation ou date de refus) et, en cas de refus, le motif du refus saisi par le RH.
   * L'action `Consulter` (qui ouvre également la prévisualisation défilante en dessous de la ligne).

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/`. Ne modifie aucun fichier interne de `src/modules/gta/`, `src/modules/recrutement/` ni `src/core/`.
````

**Résumé :** `ApercuDocument.tsx` : encart intégré sous la ligne (500 px, défilement vertical, PDF en `<iframe>`, image JPG/PNG, « Télécharger » et « Fermer l'aperçu »), utilisé par `FileDocumentsSalaries.tsx` et `DocumentsAdministratifs.tsx`.
Onglet « Validé » renommé « Terminé » (`?onglet=termine`, `lireFileDocuments`) : documents validés et refusés, badge de statut, dates de dépôt et de traitement, motif du refus.


## 72. 2026-12-14 — GTA : plan du transfert automatique vers le CET (Lot 1)

````text
Inspecte uniquement les fichiers du module GTA (`src/modules/gta/` et les dernières migrations dans `supabase/migrations/`) pour vérifier le stockage des compteurs (`CP`, `RTT`, `JDR`, `CET`), `eligibilite.ts` et le système de notifications du Socle.

Propose-moi ensuite un plan d'implémentation détaillé (ne modifie aucun fichier avant ma validation) pour la fonctionnalité V2 « Transfert automatique vers le CET », strictement rattachée au **LOT 1 — Espace Utilisateur** :

1. **Périmètre & UI — LOT 1 (Espace Utilisateur uniquement, aucune modification côté Espace Expert Manager/RH) :**
   - Ajoute un bouton unique en 1 clic dans la carte CET de `Mes compteurs` (`EspaceUtilisateur` / `Jauges`) intitulé « Transférer vers mon CET ».
   - **Visibilité & état grisé :**
     - Complètement masqué pour les **Stagiaires** et **Freelances**.
     - Affiché mais **grisé (`disabled`) avec explication claire** si l'ancienneté est < 1 an (`date_anciennete` avec repli sur `date_embauche`) OU si le solde transférable calculé vaut `0 j`.
     - Actif dès qu'au moins `0,5 j` est transférable.

2. **Calcul automatique côté client et validation sécurisée côté serveur :**
   - Transfère automatiquement en une fois :
     - **100 % des RTT restants** (si cycle 39h) ou **100 % des JDR restants** (si Forfait jours) — `0 j` si cycle 35h.
     - **La 5e semaine de CP** : uniquement la part excédant 20 jours ouvrés conservés, plafonnée à **5 jours max par année civile** (art. L. 3151-2 du Code du travail).
   - **Plafond annuel global :** limité à **10 jours transférés au total par année civile** vers le CET.

3. **Confirmation rapide en 1 clic :**
   - Au clic sur le bouton actif, affiche une petite modale de confirmation récapitulant le calcul exact avant/après (ex. `X j RTT + Y j CP (5e semaine) = +Z j vers votre CET`) avec boutons **Confirmer** / **Annuler**.

4. **Base de données, traçabilité & notification :**
   - Crée une migration Supabase numérotée `0030_gta_transfert_cet.sql` (après `0029`) pour tracer l'historique des transferts CET et contrôler le plafond annuel de 10 jours.
   - Déduis atomiquement les compteurs sources (`CP`, `RTT` ou `JDR`), crédite `CET` (1j = 1j) et déclenche une notification **Verte** dans « Mes échanges » confirmant le détail du transfert.

5. **Documentation :**
   - Mets à jour l'onglet `InfosUtiles.tsx` (règle d'alimentation du CET en 1 clic), `README.md` et `HISTORIQUE_PROMPTS.md`.
````

**Résumé :** Inspection seule (aucun fichier modifié) : CP dans `collaborateurs.solde_cp`, RTT / JDR dans `solde_rtt` + tranches `gta_compteurs_repos`, CET dans `gta_compteurs_cet` ; pas encore de carte CET dans `Jauges.tsx`.
Plan validé avec 3 choix : RTT / JDR avant la 5e semaine de CP sous le plafond de 10 j, arrondi à la demi-journée inférieure, reliquat RTT d'un salarié passé à 35h transférable.


## 73. 2026-12-14 — GTA : transfert CET, étape 1 (base de données et règles de calcul)

````text
Plan validé avec tes 3 choix métier (priorité RTT/JDR avant la 5e semaine CP sous le plafond de 10 j, arrondi à la demi-journée inférieure, et transfert autorisé pour un reliquat RTT d'un salarié passé à 35h).

On procède étape par étape et c'est moi qui ferai toutes les vérifications visuelles en local.

**ÉTAPE 1 uniquement (Base de données & Règles de calcul — ne modifie pas encore l'UI ni les notifications) :**
1. Crée la migration `supabase/migrations/0030_gta_transfert_cet.sql` (table `gta_transferts_cet`, index, trigger `before insert` avec verrou `pg_advisory_xact_lock` contrôlant les plafonds 10 j/an et 5 j CP/an, RLS + revoke).
2. Crée `src/modules/gta/donnees/reglesCet.ts` contenant la fonction pure `calculerTransfertCet(...)` (statuts `MASQUE`, `DESACTIVE` avec raison précise, ou `ACTIF` avec le détail `{ rtt, jdr, cp, total, cetAvant, cetApres }`).
3. Applique la migration (`npm run db:migrate`), vérifie que TypeScript et le linter passent (`npx tsc --noEmit` et `npm run lint`), puis arrête-toi et rends-moi compte.
````

**Résumé :** `0030_gta_transfert_cet.sql` : table `gta_transferts_cet` (historique, CET avant / après), index annuel, trigger `before insert` (verrou par salarié, 10 j / an dont 5 j CP), RLS + revoke.
`donnees/reglesCet.ts` : `calculerTransfertCet` pure (masqué stagiaires / freelances, ancienneté, plafonds, RTT / JDR avant CP, arrondi à la ½ j, répartition RTT / JDR selon l'ordre de péremption des tranches).


## 74. 2026-12-14 — GTA : transfert CET, étape 2 (Server Action et notification)

````text
La migration `0030_gta_transfert_cet.sql` est bien appliquée sur Supabase.

On passe maintenant à l'**ÉTAPE 2 uniquement (Server Action & Notification — ne modifie pas encore l'interface utilisateur)** :
1. Crée `src/modules/gta/donnees/actionsCet.ts` avec la Server Action sécurisée `transfererVersCet` :
   - Vérification de l'utilisateur connecté via `exigerUtilisateur()` (aucun ID salarié pris depuis le formulaire).
   - Transaction atomique : verrou salarié, `synchroniserRepos`, relecture du profil/soldes/cumul annuel et recalcul via `calculerTransfertCet` (refus si le total diffère de celui affiché).
   - Débit contrôlé de `solde_cp` et `solde_rtt` + appel à `debiterRepos`, crédit de `gta_compteurs_cet` (création de la ligne si absente), et insertion dans `gta_transferts_cet`.
2. Ajoute `alerterTransfertCet` dans `src/modules/gta/donnees/notifications.ts` (niveau `VERT`, intitulé `Transfert CET : +Z j` ≤ 38 caractères, message détaillant les jours RTT/JDR et CP transférés ainsi que le solde CET avant/après), appelée après le commit avant `revalidatePath("/gta")`.
3. Ajoute `lireCumulTransfertsCet` dans `lecture.ts` si nécessaire pour préparer l'Étape 3, puis exécute `npx tsc --noEmit` et `npm run lint`, et arrête-toi pour me rendre compte.
````

**Résumé :** `donnees/actionsCet.ts` : `transfererVersCet` (salarié connecté seul, verrous salarié / RTT-JDR / fiche / CET, recalcul et refus si le total affiché a changé, débits CP / RTT + `debiterRepos`, crédit CET, historique, erreurs de plafond du trigger relayées).
`notifications.ts` : `alerterTransfertCet` (VERT, « Transfert CET : +Z j », détail, CET avant / après, cumul annuel) ; `lecture.ts` : `lireCumulTransfertsCet`.


## 75. 2026-12-14 — GTA : transfert CET, étape 3 (interface Espace Utilisateur et documentation)

````text
Oui, je t'autorise à exécuter `npm run db:check` puis `npm run db:migrate` hors du bac à sable pour appliquer la migration `0030_gta_transfert_cet.sql` sur Supabase.

Dès que la migration est appliquée avec succès, enchaîne directement avec l'**ÉTAPE 3 (Interface Espace Utilisateur & Documentation — aucune modification côté Espace Expert Manager/RH)** :

1. **Affichage dans `EspaceUtilisateur.tsx` & `Jauges.tsx` :**
   - Récupère le cumul annuel via `lireCumulTransfertsCet` et calcule l'aperçu via `calculerTransfertCet`.
   - Ajoute la 4e carte « Compte épargne-temps (CET) » dans `Jauges.tsx` (passage propre en grille 2 × 2 quand les 4 cartes sont affichées, tout en gardant le masquage complet pour les Stagiaires et Freelances).
   - Affiche dans cette carte le solde CET actuel, les éventuels jours CET en attente, et la ligne de suivi annuel `Transféré en {année} : x / 10 j`.

2. **Bouton & Modale de confirmation (`src/modules/gta/composants/TransfertCet.tsx`) :**
   - Intègre le bouton unique « Transférer vers mon CET » directement dans la carte CET :
     - **Masqué** si statut `MASQUE`.
     - **Grisé (`disabled`)** avec la raison précise affichée juste dessous (`aria-describedby`) si statut `DESACTIVE`.
     - **Actif** si statut `ACTIF`.
   - Au clic sur le bouton actif, ouvre une modale `<dialog>` native (sur le modèle de `NouvelleDemande.tsx`) affichant :
     - Le récapitulatif exact des jours transférés (`X j RTT/JDR + Y j CP (5e semaine) = +Z j vers votre CET`).
     - L'aperçu avant → après du compteur CET ainsi que des compteurs sources impactés (CP, RTT/JDR).
     - Les boutons **Confirmer le transfert** (branché sur `transfererVersCet` via `useActionState`) et **Annuler**.

3. **Documentation :**
   - Mets à jour `src/modules/gta/donnees/infosUtiles.ts` (règles d'alimentation du CET en 1 clic, priorité RTT/JDR puis 5e semaine CP max 5 j, plafond 10 j/an, et mot-clé « transfert »).
   - Mets à jour `README.md` (section sur le transfert automatique vers le CET) et ajoute l'entrée correspondante dans `HISTORIQUE_PROMPTS.md`.

4. **Vérification technique :**
   - Exécute `npx tsc --noEmit` et `npm run lint`, puis arrête-toi sans rien commiter pour que je fasse mes vérifications visuelles sur `http://localhost:3000/gta`.
````

**Résumé :** `TransfertCet.tsx` (bouton masqué / grisé avec raison / actif, modale `<dialog>` : récapitulatif, avant → après, Confirmer / Annuler via `useActionState`) ; 4e carte CET dans `Jauges.tsx` (solde, demandés, « Transféré en {année} : x / 10 j ») alimentée par `EspaceUtilisateur.tsx`.
Documentation : `infosUtiles.ts` (alimentation du CET en 1 clic, mot-clé « transfert ») et section README ; `db:check` hors bac à sable toujours en échec (port 6543 bloqué depuis ce poste).


## 76. 2026-12-14 — GTA : transfert CET, étape 4 (tests validés, remise à zéro démo, commit)

````text
Tous les tests visuels en local sur `http://localhost:3000/gta` sont validés (Forfait jours Maxime Durand, 39h Thomas Dubois, Freelance Manon Leroy et notification Verte dans « Mes échanges »).

Exécute maintenant l'**ÉTAPE 4 finale** :

1. **Remise à zéro propre des deux transferts de test sur Supabase** (exécute le script hors du bac à sable si le port 6543 est filtré dans la sandbox) pour que les profils de démonstration soient vierges :
   - Supprime les lignes de test créées aujourd'hui dans `gta_transferts_cet` pour **Maxime Durand** et **Thomas Dubois**.
   - Restaure leurs compteurs à leur valeur exacte avant le test :
     - **Maxime Durand** : `solde_rtt` (et tranche `JDR` dans `gta_compteurs_repos`) remis à `8 j`, `solde_jours_cet` dans `gta_compteurs_cet` remis à `0 j`.
     - **Thomas Dubois** : `solde_rtt` (et tranches `RTT` dans `gta_compteurs_repos`) remis à `9,8 j` (`4,8 j` Acquis N-1 + `5 j` En cours N), `solde_jours_cet` dans `gta_compteurs_cet` remis à `0 j`.
   - Supprime uniquement les deux alertes de test « Transfert CET : +8 j » et « Transfert CET : +9,5 j » générées aujourd'hui dans la table d'alertes du Socle.

2. **Journalisation & Git :**
   - Ajoute l'entrée finale dans `HISTORIQUE_PROMPTS.md` (tests locaux validés + remise à zéro démo).
   - Vérifie `git status`, `npx tsc --noEmit` et `npm run lint`.
   - Stage uniquement les fichiers liés à cette fonctionnalité (`src/modules/gta/`, `supabase/migrations/0030_gta_transfert_cet.sql`, `README.md`, `HISTORIQUE_PROMPTS.md` — sans toucher à `.env.local`), crée un commit clair en français (`feat(gta): transfert automatique en 1 clic vers le CET et notification verte`) et exécute `git push origin main`.
````

**Résumé :** Tests locaux validés ; 0030 appliquée seule (le rejeu de `db:migrate` s'arrête sur 0023 Recrutement). Remise à zéro en base : transfert et alerte de test de Maxime Durand supprimés, JDR 2026 et `solde_rtt` à 8 j, CET à 0 j.
Thomas Dubois déjà vierge (aucun transfert ni alerte en base, RTT 4,8 + 5 = 9,8 j, CET 0 j) ; commit `feat(gta)` du module GTA, de la migration 0030, du README et de l'historique, poussé sur `main`.

## 77. 2026-12-08 — Recrutement : commit, pull et push

**Auteur :** Antoine

````text
Fais un commit en local de mes modifications, fais un git pull, puis pousse mon travail sur GitHub.
````

**Résumé :** travail déjà commité et poussé (`79a07eb`, entrée 56) ; `git pull` à jour, `main` identique à `origin/main`, aucun nouveau commit nécessaire.
Signalement d'un doublon non suivi `supabase/migrations/0024_recrutement_cloture_message.sql`, identique à `0025_recrutement_cloture_message.sql`.

## 78. 2026-12-08 — Recrutement : suppression de la migration en double

**Auteur :** Antoine

````text
Oui, supprime-le
````

**Résumé :** suppression du fichier non suivi `supabase/migrations/0024_recrutement_cloture_message.sql` (reste de l'ancienne numérotation).
Dépôt local propre, identique à `origin/main`.

## 79. 2026-12-08 — Recrutement : bilan de la session et journal

**Auteur :** Antoine

````text
Résume-moi sous forme de liste numérotée tous les prompts exacts que je t'ai envoyés durant cette session, avec pour chacun : l'objectif, le résultat obtenu ; les bugs éventuels rencontrés. et les apprentissages qu'on en retient. A partir de ça, met à jour le journal de prompt sélectionnant Antoine comme nom
````

**Résumé :** bilan numéroté de la session Recrutement (prompts, objectifs, résultats, bugs, apprentissages) donné en réponse ; auteur « Antoine » ajouté aux entrées 53 à 59 et entrées 57 à 59 créées.
Prompts de mise en route de la session, non journalisés à l'époque : clonage du dépôt, `npm install` et serveur local, périmètre « Module 2 — Recrutement (ATS) », `pull` et `git pull`.

**Apprentissages de la session (Antoine) :**

1. Cloisonnement : tout le travail tient dans `src/modules/recrutement/` et ses migrations ; quand `src/core/` limite un besoin (expéditeur d'une alerte non réglable), on contourne dans le module et on le signale, sans modifier le socle.
2. Migrations : faire un `git pull` avant de numéroter une migration, car les autres modules en ajoutent (collision 0022 avec l'ADP, renumérotation en 0023 à 0025) ; écrire des migrations rejouables et supprimer les copies laissées par une renumérotation.
3. Recette : un fichier de recette par cas (C-09, C-17, C-18, C-35 à C-38) donne des corrections précises ; un cas non reproductible (offre qui ne disparaît pas) se traite par un garde-fou (rafraîchissement 15 s et au focus) et une revérification.
4. Confidentialité : décider tôt qui voit quoi (statut visible du RH et du manager du poste, salarié limité à « En cours » / « Recrutement clôturé ») évite de reprendre les écrans et les notifications.
5. Ergonomie : un seul bouton « Enregistrer » par formulaire, des montants en simple rappel visuel, et les mentions secondaires en info-bulle accessible (survol, focus, Échap).
6. Next.js 16 / React 19 : attention aux écarts d'hydratation (`useSyncExternalStore`), aux composants remontés qui perdent leur état, et aux traces en double lors des re-rendus.
7. Outillage Windows : pas de Python, chemins relatifs sensibles au dossier courant (`.env.local`), alias PowerShell à éviter (`R`), apostrophes typographiques (’) qui font échouer les remplacements de texte.

## 80. 2026-12-09 — Recrutement : journal de prompts L3 (Excel) au nom d'Antoine

**Auteur :** Antoine

````text
@"C:\Users\ntnpe\Downloads\Journal_de_Prompts_Leonida_L3-v3.xlsx"
En reprenant tous les prompts que je t'ai envoyé, mets à jours de documents excel, en partant du principe que je Antoine.
````

**Résumé :** livrable L3 hors dépôt mis à jour : entrées JP-37 à JP-42 (Antoine, phase « S6–S7 — Module B Recrutement ») insérées à leur date dans « Journal Complet », prompts recopiés mot pour mot depuis les transcriptions.
Tableau de bord recalculé (42 entrées : Maxime 16, Naoufel 17, Antoine 9), statut de la phase Recrutement et note de volume mis à jour ; aucun fichier du code modifié.

## 81. 2026-12-09 — Recrutement : git pull

**Auteur :** Antoine

````text
Nickel merci. Maintenant gitpull
````

**Résumé :** `git pull` : déjà à jour, aucun nouveau commit sur `origin/main` (dernier commit `79a07eb`).
Aucun fichier du code modifié ; seule l'entrée d'historique reste à commiter.

## 82. 2026-12-09 — Recrutement : Lot 2 Pilotage du recrutement (EB v0.4)

**Auteur :** Antoine

````text
@"C:\Users\ntnpe\Downloads\EB_Lot2_Pilotage_recrutement.docx" Tu agis en tant qu'architecte logiciel full-stack, expert SIRH et UI/UX designer senior. Le dépôt Git du SIRH Leonida vient d'être mis à jour (git pull). Nous allons développer le module de gestion et pilotage du recrutement en nous appuyant sur l'EB détaillée du Lot 2 – Pilotage du recrutement (v0.4), en continuité avec le socle commun, les briques existantes et les liens avec le Lot 1 (Cooptation) et le futur Lot 3 (Analyse de compatibilité interne).

1. Rappel du cadrage et état des lieux Avant d'écrire le code, vérifie l'état actuel du dépôt après git pull : architecture, design system sombre par défaut, accessibilité RGAA / WCAG 2.1 AA, référentiels (100 salariés, 18 managers, 1 directeur général sans manager, 9 services, types de contrat CDI/CDD/Alternance/Freelance/Stage, 63 compétences), profils (collaborateur, manager, RH administrateur avec 4 personnes RH), centre de notifications, recherche globale, ainsi que les éléments déjà posés pour le Lot 1. Si des éléments du Lot 3 (analyse de compatibilité interne) ou des connecteurs externes (site carrière, plateformes externes) n'existent pas encore dans le dépôt, crée des interfaces, hooks ou stubs propres et extensibles afin que les liens prévus (notamment le lancement de l'analyse depuis le détail d'une demande validée ou en analyse RH avant publication d'offre, et la transformation d'une cooptation en candidature) soient prêts sans réécriture lourde.
2. Périmètre fonctionnel du Lot 2 (6 onglets et navigation)

A. Navigation et accès rapides (L2-N01 à L2-N05)

* Page d'accueil du module adaptée au profil, présentant les onglets autorisés, les actions rapides et les éléments qui attendent une action de l'utilisateur.
* Pour un manager : bouton « Créer une demande de recrutement » visible depuis tous les onglets de l'espace manager / écran salarié ; liste de ses recrutements en cours avec accès direct, en un clic, aux candidatures du poste concerné ; parcours fluide permettant de passer de la création ou du suivi d'un besoin à la consultation des candidatures d'un autre poste de son périmètre en 3 clics maximum sans repasser par l'accueil.
* Liens contextuels entre onglets pour le profil recrutement : de la demande vers l'offre liée, de l'offre vers ses candidatures et ses cooptations, de la demande vers l'analyse de compatibilité interne (Lot 3), et accès à l'écran production par la bascule de l'en-tête.
* Intégration à la recherche globale du SIRH pour retrouver demandes, offres et candidatures selon les droits de l'utilisateur.

B. Onglet Besoin – Managers et RH (L2-B01 à L2-B08)

* Bouton « Créer une demande de recrutement » et formulaire structuré : intitulé du poste, équipe ou service, lieu, type de contrat, nombre de postes, motif (Création de poste, Remplacement, Accroissement d'activité, Autre), date de prise de poste souhaitée, missions, compétences et qualifications attendues (sur le référentiel des 63 compétences), niveau d'expérience, niveau de priorité, justification, informations complémentaires.
* Gestion des brouillons (enregistrement, modification, suppression), contrôle des champs obligatoires à l'envoi et accusé de réception.
* Suivi des demandes selon les statuts : Brouillon, Soumise, En attente de validation, En cours d'analyse RH, Validée, Refusée, En attente de complément d'information.
* En cas de refus ou de demande de complément : affichage du commentaire explicatif et possibilité pour le manager de répondre et renvoyer la demande.
* Cloisonnement strict : un manager ne voit que les demandes de son périmètre hiérarchique (jamais celles d'une autre équipe) et ne valide jamais sa propre demande.

C. Onglet Mon équipe – Suivi des recrutements côté manager (L2-M01 à L2-M06)

* Tableau de bord des recrutements du périmètre du manager (approche mobile-first), filtrable par statut et par équipe.
* Affichage pour chaque recrutement : intitulé du poste, date de création du besoin, statut de la demande, statut de publication de l'offre, nombre de candidatures reçues, étape actuelle du processus, chargé de recrutement référent, niveau d'urgence, prochaine action attendue.
* Mise en évidence claire lorsque le manager doit agir (réponse à un complément, disponibilité pour un entretien, avis demandé).
* Accès direct aux candidatures des postes de son périmètre (y compris d'un autre poste que celui consulté ou créé), en respectant strictement la ligne « Voir les informations personnelles, CV et lettres de motivation » et les règles de confidentialité (commentaires internes et évaluations non visibles des managers en dehors de leurs droits). Prévoir de façon configurable les évolutions marquées À VALIDER (avis du manager sur candidatures présélectionnées / évaluation après entretien).

D. Onglet Demandes et processus – Suivi des besoins et des processus côté RH (L2-D01 à L2-D05)

* Liste de toutes les demandes émises par les managers, filtrable par service, manager, statut, priorité et date.
* Détail d'une demande avec historique complet des actions et validations (auteur, date, ancienne et nouvelle valeur, commentaire).
* Traitement d'une demande : demander un complément, valider, refuser avec motif obligatoire, affecter un chargé de recrutement, et déclencher l'analyse de compatibilité interne (Lot 3) depuis une demande validée ou en analyse RH.
* Vue des processus en cours : poste, service, manager, chargé de recrutement, état de l'offre, étape, nombre de candidatures, niveau d'urgence et ancienneté du processus.
* Mise en évidence des demandes ou processus bloqués ou en retard (demande non traitée, aucune action depuis N jours, avec seuil configurable).

E. Onglet Tableau de bord – Pilotage RH (L2-T01 à L2-T03)

* Indicateurs : demandes, demandes en attente de validation, postes ouverts, offres publiées, candidatures reçues et par source (incluant les cooptations et recrutements issus de la cooptation en lien avec le Lot 1), recrutements finalisés ou abandonnés, délai moyen de recrutement, répartition par service et par type de contrat.
* Filtres par période, service, chargé de recrutement et statut ; distinction claire entre la vision consolidée (responsable RH) et le portefeuille (chargé de recrutement), paramétrable.
* Export Excel/CSV des listes et indicateurs pour les profils RH habilités.

F. Onglet Offres – Cycle de vie et diffusion côté RH (L2-O01 à L2-O03)

* Fiche offre : intitulé, description de l'entreprise et du service, missions, compétences attendues, profil recherché, lieu, type de contrat, rémunération (si applicable), dates de publication et de clôture, chargé de recrutement référent, statut, demande liée.
* Cycle de vie : Brouillon -> Publiée -> Suspendue -> Clôturée, avec création préremplie depuis une demande validée. Toute offre sans demande validée doit être encadrée par une exception autorisée par un responsable RH et tracée.
* Option « ouverte à la cooptation » (oui / non) synchronisée avec le Lot 1, incluant le retrait automatique lorsque l'offre est suspendue ou clôturée, ainsi que les liens directs vers les candidatures et cooptations de l'offre.
* Diffusion : préparer l'espace salariés et la structure pour le site carrière / plateformes externes (sans supposer d'intégration externe existante).

G. Onglet Candidatures – Espace unique, parcours et entretiens côté RH (L2-C01 à L2-C07)

* Espace unique de toutes les candidatures, quelle que soit l'origine (site carrière, plateformes, cooptation avec conservation du lien vers le coopteur, saisie manuelle), rattachées à une offre ou spontanées.
* Détection des doublons à la création d'une candidature avec alerte non bloquante et possibilité de fusion en conservant l'historique.
* Fiche candidat : informations personnelles et coordonnées, CV, lettre de motivation (si disponible), origine, offre concernée, statut, commentaires internes (invisibles des managers), historique des échanges et des entretiens, évaluations des intervenants, ajout et consultation de documents selon les droits.
* Parcours de recrutement en colonnes avec historisation de chaque changement d'étape : Candidature reçue -> Présélection RH -> Entretien RH -> Entretien manager -> Entretien complémentaire (facultatif) -> Décision finale -> Proposition d'embauche -> Recrutement finalisé ou Candidature refusée.
* Entretiens : programmer, associer plusieurs intervenants (dont le manager), saisir le compte rendu, consulter les évaluations.
* Motif de refus obligatoire choisi dans une liste normalisée, clôture du processus et repérage des recrutements en attente d'une action.

3. Règles transverses, UX/UI, notifications, RGPD et points À VALIDER

* Statuts et accessibilité : chaque statut s'affiche toujours avec une icône et un libellé (jamais la couleur seule), listes normalisées, contrôles de saisie en temps réel, conformité RGAA / WCAG 2.1 AA, espace manager mobile-first et onglets RH pensés d'abord pour le poste de travail dans le thème sombre de Leonida.
* Notifications : intégration au centre de notifications existant (nouvelle demande, décision, complément, publication d'une offre, nouvelle candidature, changement d'étape, entretien programmé, action attendue, clôture), chacune limitée au profil et périmètre concernés.
* RGPD et traçabilité : accès selon les droits, durée de conservation des candidatures paramétrable (hypothèse par défaut : 24 mois après le dernier contact), information des candidats, traçabilité des consultations sensibles et journal d'audit pour toute action importante (auteur, date, ancienne et nouvelle valeur, commentaire).
* Points À VALIDER : rends configurables avec des valeurs par défaut sûres les points ouverts de l'EB (circuit de validation et cas du directeur général, droits vision globale vs portefeuille, rôle du manager dans les entretiens et niveau d'accès aux candidatures de son périmètre / nombre de clics, seuils de retard, suite de la compatibilité interne du Lot 3, conservation RGPD) et liste-les clairement.
* Hors périmètre initial : ne pas intégrer la gestion financière de la prime de cooptation, les contrats, la paie, l'intégration du salarié ou des connecteurs externes inexistants.

4. Livrable attendu pour ce commit / ajout
5. Résume brièvement l'état trouvé dans le dépôt après git pull et l'organisation retenue pour le Lot 2.
6. Implémente le code de manière propre, typée et modulaire.
7. Indique les fichiers créés ou modifiés, comment tester les parcours clés (manager qui crée/suit une demande, répond à un complément et consulte un recrutement de son équipe ; chargé de recrutement qui traite une demande, crée/publie une offre, gère candidatures/doublons/entretiens/refus motivé, consulte le tableau de bord et exporte), ainsi que les points À VALIDER à confirmer avec les interlocuteurs.

*Règle d'or :* ne touche *JAMAIS* aux fichiers dans src/core/ (sidebar, header, layout, auth, alertes…) ni aux dossiers adp/ et gta/.
Tu bosses uniquement dans ton dossier src/modules/recrutement/ (et tes migrations SQL propres côté Supabase).
````

**Résumé :** migration `0026_recrutement_pilotage.sql` (demandes, offres enrichies, candidatures en étapes, documents, notes, entretiens, analyses Lot 3, paramètres À VALIDER, anonymisation RGPD) et couche `donnees/` (demandes, candidatures, offres, tableau de bord, recherche, exports, notifications, périmètre hiérarchique).
Écrans `composants/pilotage/` : accueil par profil, Besoin, Mon équipe (manager, mobile), Demandes et processus, Tableau de bord, Offres, Candidatures (colonnes, doublons, entretiens, refus motivé) ; Lot 1 raccordé aux nouveaux statuts ; `PARAMETRAGE.md` complété.

## 83. 2026-12-14 — Recrutement : commit local du Lot 2

**Auteur :** Antoine

````text
Commitez les modifications de l’arbre de travail avec un message pertinent.
````

**Résumé :** commit local du Lot 2 Pilotage du recrutement (migration 0026, couche données, écrans manager et RH, documentation) ; aucun push.
Aucun fichier du code modifié par cette demande.

## 84. 2026-12-14 — Recrutement : remise en route locale et préparation de la recette du Lot 2

**Auteur :** Antoine

````text
quelques jours, tu avais généré les modifications du Lot 2 (Pilotage du recrutement) pour le SIRH Leonida dans le projet, mais je n'ai rien fait depuis et ce matin je n'arrive plus à ouvrir la version en local.

1. Diagnostic et remise en route de l'environnement local Vérifie l'état actuel du dépôt et de l'espace de travail (branche courante, fichiers modifiés ou non commités, dépendances, variables d'environnement ou fichiers de configuration nécessaires, ports et commandes de démarrage). Identifie la cause qui empêche l'ouverture en local (par exemple : serveur arrêté, port déjà utilisé, erreur de build/TypeScript/lint, dépendance manquante ou fichier incomplet dans le Lot 2), corrige ce qui bloque sans perdre les modifications du Lot 2, et indique-moi les commandes exactes à lancer dans mon terminal pour démarrer l'application en local et accéder à l'URL.
2. Vérification rapide du Lot 2 avant recette Contrôle que les ajouts du Lot 2 sont bien en place et fonctionnels sur l'application locale (navigation et onglets Besoin, Mon équipe, Demandes et processus, Tableau de bord, Offres, Candidatures, liens avec le Lot 1 Cooptation et préparation du Lot 3, design system sombre de Leonida, accessibilité, notifications et règles de droits/périmètre). Si un point incomplet ou une erreur empêche de tester l'un de ces parcours, corrige-le immédiatement.
3. Préparation de la recette en local Donne-moi :

* La procédure exacte pour lancer le serveur local et vérifier que l'application répond bien.
* Les comptes, profils ou jeux de données de test à utiliser (collaborateur, manager, chargé de recrutement / responsable RH) pour recetter les parcours clés du Lot 2 et les liens avec le Lot 1.
* Une check-list de recette courte et pratique couvrant les écrans, statuts, droits d'accès et points À VALIDER à observer pendant mes tests.

Commence par inspecter l'état du projet et de l'environnement local, répare ce qui empêche le lancement, puis donne-moi les étapes claires pour ouvrir la version locale et démarrer la recette.
````

**Résumé :** cause trouvée hors code : le Wi-Fi `universite-paris1` bloque le port 6543 (pooler Supabase), la base expirait à chaque page ; `.env.local` (non versionné) passé au port 5432 du même pooler.
Lot 2 vérifié sans correction de code (onglets des 3 profils, droits, fiche manager, Lot 3, tsc et lint propres) ; procédure de lancement, comptes de test et check-list de recette fournis.

## 85. 2026-12-14 — Recrutement : corrections de recette du Lot 2 et refonte de l'espace recruteur

**Auteur :** Antoine

Réponse à la question posée : « Mettre juste le matricule 1004 et 1012 du coup. Pas d'autres personne. »

````text
@"D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB.RCT\Recette_Lot2_Pilotage_recrutement.xlsx"

Tu agis en tant qu'architecte logiciel full-stack, expert SIRH et UI/UX designer senior sur le projet Leonida-SIRH.
Je te transmets ci-dessous mon cahier de recette complété (avec les points KO constatés) ainsi que mes recommandations d'ajustement pour le module Recrutement. Ta mission est de :

1. Analyser l'ensemble des KO et retours de recette, identifier les causes exactes et les corriger proprement.
2. Appliquer les évolutions fonctionnelles et ergonomiques détaillées ci-dessous.
3. Me donner un retour clair sur ce qui a été corrigé/modifié, les fichiers impactés et comment retester les points KO et les nouvelles fonctionnalités.
4. Mes recommandations et évolutions à appliquer

A. Pièces jointes (formulaires Manager et RH)

* Ajoute la possibilité d'insérer des pièces jointes (fiche de poste ou tout autre document utile au suivi) dans les formulaires côté Manager (notamment la demande de recrutement) et côté RH (demandes, offres, suivi/candidatures selon le contexte).
* Gère proprement l'ajout, l'affichage de la liste des fichiers joints, le téléchargement/consultation et la suppression, avec contrôle du format, de la taille et des droits d'accès (et en respectant la confidentialité envers les profils non autorisés).

B. Périmètre d'accès par matricule RH et droits équivalents

* Restreins l'accès aux écrans/espaces dédiés de gestion Cooptation, Pilotage recrutement et Analyse aux matricules RH chargés du recrutement concernés, à savoir les matricules 1004 (Recruteur), 1012 (Responsable RH) et le 3e matricule prévu (vérifie la liste exacte des matricules RH concernés dans le référentiel et mes notes).
* Ces 3 profils chargés du recrutement doivent disposer de l'ensemble des fonctionnalités de suivi et d'édition sur leur périmètre de recrutement, sans blocage artificiel entre eux.

C. Simplification de la navigation et refonte ergonomique (fin de la séparation Écran salarié / Écran production pour ces profils)

* Pour ces 3 matricules, supprime la bascule entre deux écrans distincts (« Écran salarié » et « Écran production »). Remplace cela par une seule page structurée autour de deux onglets principaux :
   1. Cooptation
   2. Pilotage recrutement
* À l'intérieur de ces deux onglets principaux, organise des sous-parties ou sous-onglets clairs et limités au strict nécessaire selon ce qui est réellement possible pour le profil.
* Corrige la sensation de dispersion actuelle (trop d'écrans et d'onglets où l'on s'y perd) : repense la mise en page dans le respect du design system sombre de Leonida et de l'accessibilité afin qu'un recruteur puisse en un coup d'œil :
   * repérer les urgences et retards / actions à traiter en priorité ;
   * consulter les KPIs clés ;
   * traiter les processus (demandes, offres, candidatures, cooptations) de manière fluide, intuitive et compréhensible en peu de clics.

D. Retrait de l'analyse de compatibilité lors du traitement d'une demande

* Lorsque le RH traite une demande de recrutement, retire l'option permettant de lancer une analyse de compatibilité depuis cet écran.
* Cette fonctionnalité appartient au Lot 3 et sera traitée comme un outil à part.

2. Cahier de recette complété et points KO [Colle ici ton cahier de recette complété, tes lignes KO et tes remarques]
3. Méthode attendue

* Commence par un résumé structuré des KO identifiés et de ta proposition d'architecture/navigation simplifiée pour les 3 matricules RH.
* Applique les corrections et les évolutions dans le code de manière propre et typée.
* Termine par la liste des fichiers modifiés, les points KO désormais résolus et les étapes rapides pour que je puisse re-tester en local.
````

**Résumé :** KO P-17 (suppression de brouillon), P-36 (service imposé par l'équipe), P-48 et P-89 (équipe recrutement limitée à 1004 et 1012) corrigés ; analyse de compatibilité retirée (migration 0031).
Pièces jointes sur demandes, offres et candidatures (`piecesJointes.ts`, `PiecesJointes.tsx`) ; espace unique Cooptation / Pilotage recrutement sans bascule (`EspaceRecruteur.tsx`).

## 86. 2026-12-14 — Recrutement : commit, synchronisation (pull --rebase), push et mise en production

**Auteur :** Antoine

````text
Tu agis en tant qu'architecte logiciel full-stack, DevOps et expert SIRH sur le projet Leonida-SIRH.
La recette du module Recrutement (Lot 1, Lot 2 et les ajustements/corrections appliqués) est validée. Je souhaite maintenant sauvegarder proprement mes modifications sur Git et les envoyer en production. Des collègues ont fait des modifications sur le dépôt depuis mon dernier point : il faut donc gérer la synchronisation (git pull puis git push) et le déploiement en production de manière sûre.

1. Vérification de l'état local et sauvegarde sécurisée avant synchronisation

* Inspecte l'état de Git (`git status`, branche courante, fichiers modifiés ou non suivis, historiques récents).
* Vérifie que les fichiers locaux sensibles ou non versionnés (comme `.env.local`) ne sont pas écrasés ni poussés par erreur.
* Si des modifications locales ne sont pas encore commitées, prépare ou réalise un commit propre et explicite avant de tirer les changements distants (ou utilise `git stash` si nécessaire pour sécuriser les changements locaux).

2. Synchronisation avec le dépôt distant (git pull) et résolution des éventuels conflits

* Récupère les modifications des collègues (`git pull --rebase` ou `git pull`, selon la convention du dépôt).
* S'il y a des conflits avec le travail des collègues, résous-les avec soin en préservant à la fois la logique métier du module Recrutement (cooptation, pilotage recrutement, droits des matricules 1004 / 1012 et 3e matricule RH, pièces jointes, navigation simplifiée, retrait de l'analyse de compatibilité du traitement de demande) et les apports des collègues.
* Lance les contrôles qualité disponibles dans le projet (typage, lint, tests, build) pour vérifier que l'ensemble reste cohérent après fusion.

3. Push Git et mise en production

* Pousse la branche mise à jour sur le dépôt distant (`git push`).
* Vérifie comment fonctionne la mise en production dans ce projet (branche de déploiement, CI/CD, plateforme d'hébergement, variables d'environnement ou migrations/données si applicables) et exécute ou guide l'envoi en production selon la procédure du dépôt.
* Confirme que la version en production est bien à jour et accessible sans erreur bloquante.

4. Compte rendu attendu

* Résume les modifications récupérées chez mes collègues et les éventuels conflits résolus.
* Indique le hash du commit poussé, la branche et l'état de la mise en production.
* Donne-moi la checklist finale de vérification post-déploiement en production et les éventuels points de vigilance (notamment si `.env.local` avait été ajusté en local avec le port 5432 alors que la production a sa propre configuration).

Commence par vérifier `git status` et la configuration de déploiement du projet avant d'exécuter la synchronisation et le push.*Règle d'or :* ne touche *JAMAIS* aux fichiers dans src/core/ (sidebar, header, layout, auth, alertes…) ni aux dossiers adp/ et gta/.
Tu bosses uniquement dans ton dossier src/modules/recrutement/ (et tes migrations SQL propres côté Supabase).
````

**Résumé :** commit des corrections de recette, `git pull --rebase` sur les 10 commits GTA / ADP des collègues (seul conflit : ce journal, entrées renumérotées 77 à 85), tsc, lint et build validés.
Push sur `main` (déploiement Vercel) ; aucun fichier hors `src/modules/recrutement/` et des migrations Recrutement modifié.


## 87. 2026-12-14 — Migrations : relance rejouable de 0023 / 0024 et audit candidat recruté → ADP / GTA

**Auteur :** Maxime

````text
Oui, tu as mon feu vert pour corriger `supabase/migrations/0023_recrutement_cooptation.sql` et `supabase/migrations/0024_recrutement_recette_lot1.sql` avec `INSERT ... SELECT ... WHERE NOT EXISTS`, puis lance `npm run db:migrate` jusqu'à la `0031`.

Ensuite, fais un audit strictement en LECTURE SEULE (sans modifier de code applicatif) sur les migrations `0026` à `0031` et `src/modules/recrutement/` pour répondre précisément à ces 4 points en vue du test post-push d'Antoine :

1. **Conversion `Recrutement finalisé` → Collaborateur (ADP) :**
   - Que se passe-t-il exactement lorsqu'une candidature passe à l'étape `Proposition d'embauche` puis `Recrutement finalisé` dans le Kanban (`src/modules/recrutement/`) ?
   - Y a-t-il une création automatique dans `public.collaborateurs` (et `adp_periodes_contrat`), un bouton dédié sur la fiche candidat, ou rien du tout ?
   - Si une création existe, quelles valeurs par défaut sont renseignées pour : `matricule`, `service`, `poste`, `type_contrat`, `date_embauche` / `date_anciennete`, `id_manager`, `cycle_travail` / `temps_travail`, `solde_cp`, `solde_rtt`, `role`, `statut` ?

2. **Compatibilité immédiate avec le module GTA :**
   - Lorsqu'un candidat recruté est créé dans `public.collaborateurs` (ou via le flux prévu par Antoine), peut-il immédiatement ouvrir `/gta` sans erreur SQL/TypeScript (`cycle_travail` NULL, `solde_cp` NULL, `adp_periodes_contrat` vide, `date_anciennete` vide) ?
   - Apparaît-il bien dans le « Planning de mon équipe » et l'Espace Expert du manager rattaché ?

3. **Cas limites repérés sur l'interface :**
   - Que se passe-t-il si on finalise une **candidature spontanée (sans offre)** ?
   - Que se passe-t-il en cas de **doublon possible** (comme la carte `Inès Lefèvre` marquée « Doublon possible » dans l'onglet Candidatures) ?
   - L'export CSV d'Antoine (qui utilise `;` en séparateur) a-t-il bien le BOM UTF-8 pour Excel ?

4. **Checklist de recette post-push pour Antoine :**
   - Donne-moi 4 ou 5 points concrets et rapides à tester sur `localhost:3000` (et à remonter à Antoine si un branchement ADP/GTA manque).
````

**Résumé :** seeds d'offres de `0023` et `0024` passés en `INSERT ... SELECT ... WHERE NOT EXISTS` (la contrainte CHECK `recrutement_offres_demande_ck` de 0026 bloquait la relance) ; `npm run db:migrate` passe de 0001 à 0031.
Audit en lecture seule (aucun code applicatif modifié) : aucune conversion candidat → `collaborateurs` n'existe (hors périmètre, futur workflow `src/workflows/`).


## 88. 2026-12-14 — ADP Lot 5 : tickets RH et notifications croisées

````text
Ajoute le module Lot 5 : Tickets RH & Notifications croisées dans mon module Administration du personnel (`src/modules/administration-personnel/`) selon les spécifications exactes ci-dessous :
1. Nouvel onglet dédié « Ticket » dans le menu Administration du personnel :

* Entrée de menu : Ajoute un onglet à part intitulé `Ticket` dans le menu latéral du module Administration du personnel (tu peux modifier `src/core/navigation/menu.ts` uniquement pour déclarer cette entrée de menu accessible aux salariés et aux profils RH / `RH_ADMIN`).
* Séparation des vues selon le rôle de l'utilisateur connecté :
   * Vue Salarié (collaborateur non-RH ou en mode espace personnel) : Affiche uniquement les tickets créés par le salarié connecté, avec un bouton `+ Nouveau ticket`.
   * Vue RH référent / RRH référent (service RH / `RH_ADMIN`) : Affiche uniquement les tickets ouverts par les salariés pour lesquels l'utilisateur connecté est renseigné comme `RH référent` ou `RRH référent` sur leur contrat actif (filtrage strict par référent identique à l'onglet Documents salariés).

2. Structure en deux sous-onglets (« Ouverts » et « Clôturés ») & liste paginée :

* Sur le même modèle visuel et ergonomique que Documents salariés et l'Annuaire (liste en lignes avec pagination classique), l'onglet `Ticket` est divisé en deux sous-onglets :
   1. `Ouverts` (actif par défaut à l'ouverture de la page) :
      * Répertorie tous les tickets actifs (statuts : `Ouvert`, `En cours`, `En attente de réponse`) du salarié (côté collaborateur) ou des salariés rattachés (côté RH référent / RRH).
      * Chaque ligne affiche : Numéro de ticket, Matricule & Nom/Prénom du salarié, Service, Catégorie, Objet, Statut (badge), Date d'ouverture, Date de dernière mise à jour.
   2. `Clôturés` :
      * Répertorie l'ensemble des tickets clôturés du salarié (côté collaborateur) ou des salariés rattachés (côté RH référent / RRH), avec la date d'ouverture, la date de clôture et l'accès en lecture seule à l'historique complet des échanges.

3. Création d'un ticket, fil de discussion et clôture :

* Création (`+ Nouveau ticket` côté salarié) :
   * Catégorie (menu déroulant obligatoire) : `Paie & Rémunération`, `Contrat & Avenant`, `Mutuelle & Prévoyance`, `Congés & Absences`, `Attestation / Document administratif`, `Autre demande`.
   * Objet (texte obligatoire), Message détaillé (texte obligatoire) et Pièce jointe optionnelle (`PDF`, `JPG`, `PNG` — 10 Mo max).
* Détail d'un ticket et fil de discussion :
   * Cliquer sur un ticket ouvre son fil de conversation chronologique complet (messages du salarié et réponses du RH référent / RRH, avec horodatage, auteur et prévisualisation/téléchargement des pièces jointes éventuelles).
   * Tant que le ticket est dans l'onglet `Ouverts`, le salarié comme le RH référent / RRH peuvent ajouter une réponse (avec pièce jointe optionnelle).
   * Bouton `Clôturer le ticket` (disponible côté RH référent / RRH et côté salarié demandeur) : passe le ticket au statut `Clôturé`, enregistre la date de clôture et le déplace automatiquement vers le sous-onglet `Clôturés`.

4. Circuit de notifications croisées (Orange / Verte) :

* Connecte le workflow des tickets au système d'alertes existant du SIRH (`src/core/alertes/`) :
   * À l'ouverture d'un ticket par le salarié : Envoie automatiquement une notification de couleur orange au `RH référent` ET au `RRH référent` du salarié (ex. : « Nouveau ticket RH ouvert par [Prénom Nom] : [Objet] »).
   * À chaque réponse apportée par le RH référent ou le RRH : Envoie automatiquement une notification de couleur verte au salarié demandeur (ex. : « Nouvelle réponse de votre service RH sur le ticket : [Objet] »).
   * À chaque réponse apportée par le salarié demandeur : Envoie automatiquement une notification de couleur verte au `RH référent` ET au `RRH référent` du salarié (ex. : « Nouvelle réponse de [Prénom Nom] sur le ticket : [Objet] »).

5. Base de données (`supabase/`) et cloisonnement :

* Crée la migration SQL nécessaire dans `supabase/migrations/` (vérifie le dernier numéro de migration existant, après `0031`) pour stocker les tickets (`id`, `numero_ticket`, `matricule_salarie`, `rh_referent_id`, `rrh_referent_id`, `categorie`, `objet`, `statut`, `date_creation`, `date_maj`, `date_cloture`) et leurs messages/pièces jointes.
* Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/` et `supabase/` (avec autorisation explicite de modifier uniquement `src/core/navigation/menu.ts` pour l'entrée de menu et `src/core/alertes/` si nécessaire pour déclencher les notifications orange/verte). Ne modifie aucun fichier interne de `src/modules/gta/` ni `src/modules/recrutement/`.
````

**Résumé :** migration `0032_adp_tickets.sql` (tickets `TK-000001`, messages, pièces jointes par morceaux, 10 Mo) ; `tickets.ts`, `actionsTickets.ts`, `reglesTickets.ts` ; onglet « Ticket » (`menu.ts`, `/administration/tickets` et `/administration/tickets/[id]`) : vues Mes tickets / Tickets de mes salariés (référents, RH_ADMIN Tous), sous-onglets Ouverts / Clôturés paginés.
`ListeTickets.tsx` (+ Nouveau ticket), `FilTicket.tsx` (fil chronologique, aperçu intégré des pièces jointes, réponse, clôture) ; alertes ADP orange (ouverture) et vertes (réponses croisées) via `creerAlerte`, `src/core/alertes/` non modifié.


## 89. 2026-12-14 — ADP tickets (libellés, couleurs, bulles) et onglet « Notification » de Mes échanges

````text
Problèmes identifiés :

1. Dans l'onglet « Ticket », le premier sous-onglet s'appelle actuellement `Ouverts` au lieu de `En cours`, et les badges de statut n'ont pas le code couleur souhaité (`Ouvert` en vert, `Clôturé` en rouge).
2. Dans le fil de discussion d'un ticket, les bulles de message manquent de contraste (texte bleu sur fond bleu peu lisible).
3. Dans la messagerie interne (« Mes échanges » / `src/core/alertes/`), les notifications automatiques sont mélangées avec les vrais e-mails dans la boîte de réception, et ne proposent pas de redirection directe vers le ticket ou le document concerné.

Ajustements à apporter :
1. Onglet « Ticket » (`src/modules/administration-personnel/`) :

* Renommage du sous-onglet : Renomme le premier sous-onglet `Ouverts` en `En cours` (actif par défaut), le second restant `Clôturés`.
* Couleurs des badges de statut :
   * Statut `Ouvert` (et statuts actifs) : badge vert bien lisible.
   * Statut `Clôturé` : badge rouge bien lisible.
* Lisibilité des bulles de dialogue dans le fil d'un ticket :
   * Corrige le contraste des bulles de conversation : utilise des fonds clairs et bien distincts entre l'expéditeur et le destinataire (ex. : bulle blanc / gris très clair avec bordure fine et texte gris anthracite foncé `#1E293B` pour un côté, et bulle bleu très pâle `#EFF6FF` ou vert très pâle `#F0FDF4` avec texte très foncé `#0F172A` pour l'autre côté), afin d'éliminer tout texte bleu sur fond bleu.

2. Nouvel onglet « Notification » dans « Mes échanges » et redirection directe (`src/core/alertes/` & `src/modules/administration-personnel/`) :

* Séparation des notifications et des mails dans `Mes échanges` (`src/core/alertes/PageMesEchanges.tsx`) :
   * Ajoute un onglet dédié intitulé `Notification` (avec compteur de notifications non lues) dans le menu/navigation de `Mes échanges`, à côté de `Boîte de réception`, `Envoyés`, etc.
   * Toutes les notifications automatiques du SIRH (dépôt/validation/refus de documents salariés, ouverture/réponse de tickets RH, etc.) doivent apparaître exclusivement dans cet onglet `Notification` (avec leur pastille de couleur orange / verte / rouge) et ne plus polluer la `Boîte de réception` des vrais messages.
* Redirection directe vers la page dédiée au clic :
   * Au clic sur une ligne dans l'onglet `Notification` (ou sur le lien d'action `Accéder à la demande` / `Voir le ticket` / `Voir le document` affiché à l'intérieur du détail de la notification) : redirige automatiquement l'utilisateur vers la page exacte concernée :
      * Vers l'onglet Documents salariés (ou Mon dossier côté salarié) pour une notification liée à un document justificatif.
      * Vers l'onglet Ticket (et idéalement en ouvrant directement le ticket concerné via paramètre URL ou sélection automatique) pour une notification liée à un ticket RH.
   * Assure-toi que toutes les notifications générées par le module Administration du personnel (documents et tickets) renseignent bien cette URL cible de redirection.

Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/` et `src/core/alertes/` (autorisation explicite de modifier `src/core/alertes/` pour l'onglet `Notification` et la redirection). Ne modifie aucun fichier interne de `src/modules/gta/` ni `src/modules/recrutement/`.
````

**Résumé :** tickets : sous-onglet « En cours », badges verts (actifs) / rouges (clôturé), bulles claires contrastées (`FilTicket.tsx`, `reglesTickets.ts`, `ListeTickets.tsx`) ; alertes de validation / refus de documents vers `Mon dossier#documents-administratifs`.
`src/core/alertes/` : onglet « Notification » (compteur non lues), boîte de réception limitée aux mails, clic = redirection (`ouvrirNotification`, libellés « Voir le ticket » / « Voir le document » / « Accéder à la demande »), détail via l'œil ; bulle des pastilles ouverte dans cet onglet.


## 90. 2026-12-14 — Liens des notifications de démonstration

````text
Oui, prépare-la
````

(Réponse à la proposition de préparer la migration corrigeant les liens des anciennes notifications de démonstration qui menaient à une page 404.)

**Résumé :** migration `0033_alertes_liens_exemples.sql` : les liens des notifications d'exemple (0004, 0005, 0007) vers des pages inexistantes (`/gta/plannings`, `/recrutement/offres`, `/administration/paie`…) pointent vers la page existante la plus proche (`/gta`, `/recrutement?onglet=offres`, `Mon dossier`…).
Les notifications « Contrat CDD arrivant à échéance » reçues par des salariés hors RH renvoient vers leur « Mon dossier » (la page Contrat leur est interdite) ; les notifications réelles des modules ne sont pas modifiées.


## 91. 2026-12-14 — Alertes : redirection depuis la bulle, lecture dans l'onglet « Notification »

````text
Problèmes identifiés :

1. Au clic sur une notification dans le panneau de l'icône des alertes (pastilles rouge / orange / verte en haut de l'interface), l'utilisateur est redirigé vers la messagerie (Mes échanges) au lieu d'aller directement sur la demande concernée (ticket ou document), et la notification n'est pas marquée comme lue.
2. Dans l'onglet `Notification` de `Mes échanges`, cliquer sur une ligne redirige immédiatement vers la page cible au lieu d'ouvrir et lire le contenu de la notification dans la messagerie (rôle actuellement assuré par une icône « œil » superflue).

Ajustements à apporter dans `src/core/alertes/` (et `src/modules/administration-personnel/` si nécessaire) :
1. Clic depuis l'icône des notifications (panneau des alertes rouge / orange / verte) :

* Lorsqu'un utilisateur clique sur une notification dans le menu déroulant de l'icône d'alertes (pastille rouge, orange ou verte) :
   1. Marque automatiquement cette notification comme lue en base de données (afin qu'elle apparaisse comme lue dans l'onglet `Notification` de Mes échanges et mette à jour le compteur de non-lus).
   2. Redirige directement l'utilisateur vers la page de la demande concernée (via son URL cible : le ticket RH concerné ou la page de gestion/consultation du document salarié), sans passer par Mes échanges.

2. Comportement dans l'onglet « Notification » de « Mes échanges » :

* Clic sur la ligne d'une notification : Ouvre simplement le panneau/aperçu de lecture de la notification dans Mes échanges (et la marque comme lue), sans déclencher de redirection automatique.
* Suppression de l'icône « œil » : Retire le bouton/icône en forme d'œil sur les lignes de l'onglet `Notification` puisqu'il devient inutile avec l'ouverture directe au clic sur la ligne.
* Conservation du bouton « Accéder à la demande » : À l'intérieur de la vue de lecture de la notification (dans Mes échanges), conserve le bouton/lien `Accéder à la demande` comme seul déclencheur de redirection vers le ticket ou le document depuis la messagerie.

Règle stricte de cloisonnement : Travaille uniquement dans `src/core/alertes/` et `src/modules/administration-personnel/`. Ne modifie aucun fichier interne de `src/modules/gta/` ni `src/modules/recrutement/`.
````

**Résumé :** `PastillesAlertes.tsx` : clic dans la bulle = notification marquée lue puis redirection directe vers son lien (`ouvrirNotification`).
`PageMesEchanges.tsx` : clic sur une ligne de l'onglet « Notification » = lecture dans le panneau (marquée lue), icône œil retirée ; le bouton du panneau reste le seul déclencheur de redirection.


## 92. 2026-12-15 — Accueil : tableau de bord personnalisé par rôle

````text
Oui, remplace `:6543/` par `:5432/` dans `DATABASE_URL` de mon `.env.local` (sans toucher aux migrations 0026 déjà appliquées), puis enchaîne directement avec la création de la nouvelle page d'accueil :

En respectant strictement la charte graphique sombre « Aurore Numérique » de Leonida (`#0C1127`, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions techniques (`db()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, requêtes SQL paramétrées `$1`), remplace la page d'accueil portail actuelle (`src/core/home/` et `src/app/(app)/accueil/page.tsx`) par un vrai **Tableau de bord d'accueil personnalisé par rôle** (`COLLABORATEUR`, `MANAGER`, `RH_ADMIN`), sans modifier aucun fichier interne de `src/modules/` :

### 1. En-tête personnalisé & Bandeau supérieur : « Mes raccourcis rapides » (personnalisable)
- **En-tête d'accueil :** salutation personnalisée (« Bonjour [Prénom] »), date du jour, badge du rôle connecté (`Collaborateur`, `Manager`, `RH / Admin`) et service.
- **Bandeau « Mes raccourcis rapides » :**
  - Affiche en ligne une sélection de 4 à 6 boutons d'accès direct en 1 clic vers les écrans clés de l'application (avec icône, libellé court et navigation directe).
  - **Raccourcis par défaut selon le rôle :**
    - `COLLABORATEUR` : `Poser un congé / TTV` (`/gta`), `Mon dossier` (`/administration/mon-dossier`), `Coopter un talent` (`/recrutement`), `Tickets RH` (`/administration/tickets`), `Mes échanges` (`/mes-echanges`).
    - `MANAGER` : `Valider les demandes GTA` (`/gta?onglet=expert`), `Planning de mon équipe` (`/gta?onglet=expert&vue=planning`), `Pilotage Recrutement` (`/recrutement`), `Mes échanges` (`/mes-echanges`).
    - `RH_ADMIN` : `Documents salariés à valider` (`/administration/documents-salaries`), `Demandes GTA en attente` (`/gta?onglet=expert`), `Recrutement` (`/recrutement`), `Tickets RH` (`/administration/tickets`), `Gérer un contrat` (`/administration/contrats`), `Annuaire` (`/administration/annuaire`).
  - **Personnalisation en 1 clic :** ajoute un bouton discret **« Personnaliser »** à droite du bandeau permettant à l'utilisateur de cocher/décocher ses raccourcis favoris parmi un catalogue des actions autorisées pour son rôle (sauvegardé dans `localStorage` par `id_collaborateur`, avec bouton « Réinitialiser par défaut »).

### 2. Grille centrale : « Mon tableau de bord » (KPI & Widgets filtrés par rôle, données réelles Supabase)
Lis les données en lecture seule depuis les tables existantes (`collaborateurs`, `gta_demandes`, `gta_compteurs_recup`, `gta_compteurs_cet`, `adp_documents`, `adp_tickets`, `recrutement_offres`, `recrutement_candidatures`, `alertes`) en gérant proprement les cas où une table serait vide :

- **Si `COLLABORATEUR` :**
  1. **Mes soldes GTA :** cartes/jauges compactes affichant `CP restants` (`solde_cp`), `RTT / JDR` (`solde_rtt`, masqué si cycle `35H`, `Stage` ou `Freelance`), `Récupération` (`solde_heures_recup`, masqué si `FORFAIT_JOURS`, `Stage` ou `Freelance`) + lien direct vers `/gta`.
  2. **Statut de mes dernières demandes :** les 3 dernières demandes GTA et/ou dépôts de documents/tickets du collaborateur avec badge de statut (`En attente`, `Validée`, `Refusée`) et date.
  3. **Mon équipe aujourd'hui :** liste compacte des collègues rattachés au même `id_manager` qui sont absents ou en télétravail aujourd'hui (`date_debut <= CURRENT_DATE <= date_fin`, statut `VALIDEE` ou `EN_ATTENTE`), **avec masquage RGPD strict** : afficher uniquement `Télétravail` ou le libellé neutre `Absent` (jamais le motif médical/sensible).

- **Si `MANAGER` :**
  1. **Demandes GTA de mon équipe à valider :** compteur cliquable des demandes `EN_ATTENTE` des collaborateurs dont il est `id_manager` + aperçu des 3 plus récentes avec lien direct vers `/gta?onglet=expert`.
  2. **Mon équipe aujourd'hui :** état des membres de son équipe ce jour (effectif présent vs absent / télétravail avec détail).
  3. **Suivi Recrutement de mon périmètre :** nombre de demandes/offres ouvertes et candidatures actives rattachées à ce manager (avec lien vers `/recrutement`), ainsi que ses propres soldes CP / RTT en encart compact.

- **Si `RH_ADMIN` :**
  1. **Effectif actif Leonida :** compteur temps réel des collaborateurs actifs (`date_sortie IS NULL OR date_sortie > CURRENT_DATE`) avec répartition rapide par type de contrat (`CDI`, `CDD`, `Alternance`, `Stage`, `Freelance`) — ainsi toute sortie enregistrée en direct met immédiatement à jour ce KPI.
  2. **Actions RH en attente (4 compteurs cliquables) :**
     - Demandes GTA en attente (`gta_demandes` `EN_ATTENTE`) → `/gta?onglet=expert`
     - Documents administratifs à vérifier (`adp_documents` en attente) → `/administration/documents-salaries`
     - Tickets RH ouverts (`adp_tickets` non clôturés) → `/administration/tickets`
     - Messages non lus dans *Mes échanges* → `/mes-echanges`
  3. **Pilotage Recrutement :** nombre d'offres publiées/ouvertes et nombre de candidatures actives en cours de traitement → `/recrutement`.

### 3. Accès rapide aux modules (bas de page compact)
- Conserve en bas de page une section compacte **« Tous les espaces SIRH »** reprenant les cartes des modules accessibles au rôle connecté (`Administration du personnel`, `GTA`, `Recrutement`, `Mes échanges`).

### 4. Vérification & Journalisation
- Vérifie `npx tsc --noEmit` et `npm run lint`.
- Ajoute l'entrée correspondante dans `HISTORIQUE_PROMPTS.md`.
- Ne lance pas de navigateur automatique et ne fais pas de `git push` avant ma vérification locale sur `http://localhost:3000/accueil`.
````

**Résumé :** `src/core/home/` : nouvelle page `PageTableauBord.tsx` (en-tête, raccourcis personnalisables `BandeauRaccourcis.tsx` / `raccourcis.ts` en `localStorage`, widgets par rôle `Widgets.tsx`, lectures SQL paramétrées en lecture seule `tableauBord.ts`) ; `PagePortail.tsx` supprimé, `CarteModule.tsx` gagne une variante compacte avec « Mes échanges ».
Effectif actif via la condition `PRESENT` (`date_fin_contrat`, la colonne `date_sortie` n'existant pas) ; équipe du jour en libellés neutres (Absent / Télétravail) ; `DATABASE_URL` locale passée sur le port 5432 (6543 bloqué sur ce réseau).


## 93. 2026-12-15 — Accueil : catalogue de raccourcis enrichi et libellé des non-lus

````text
Fais ces 3 petits ajustements sur src/core/home/ :
1. Dans raccourcis.ts, enrichis le catalogue des raccourcis autorisés pour chaque rôle (au moins 8 à 10 choix par rôle : ex. ajouter Annuaire, Organigramme, Mon planning, Mes documents pour Collaborateur ; Annuaire, Mon dossier, Coopter un talent pour Manager ; Organigramme, Mes échanges, Paramétrage GTA pour RH_ADMIN) afin que le panneau « Personnaliser » propose de vraies alternatives en plus des 5 raccourcis cochés par défaut.
2. Pour le rôle MANAGER, mets les raccourcis par défaut dans cet ordre : « Valider les demandes GTA », « Planning de mon équipe », « Pilotage Recrutement », « Mes échanges », « Annuaire ».
3. Dans le widget « Actions RH en attente », renomme le compteur « Messages non lus » en « Alertes & messages non lus » pour qu'il soit cohérent avec le compteur de la barre latérale.

Vérifie ensuite npx tsc --noEmit et npm run lint.
````

**Résumé :** `raccourcis.ts` : catalogue porté à 10 choix (Collaborateur), 13 (Manager) et 18 (RH / Admin) — Mon planning, Mes documents, Organigramme, Infos utiles GTA, Paramétrage GTA, Dossiers personnels… ; l'Annuaire n'est pas proposé au Collaborateur (la page le renvoie vers « Mon dossier »).
`BandeauRaccourcis.tsx` suit l'ordre de la sélection (défaut Manager dans l'ordre demandé, Annuaire en 5e) ; `PageTableauBord.tsx` : compteur renommé « Alertes & messages non lus ».


## 94. 2026-12-15 — Audit de nettoyage : code mort et helpers partagés (src/core, src/modules)

````text
Fais un audit de nettoyage sur src/core/ et src/modules/ : identifie et supprime les composants, fonctions utilitaires, types et imports inutilisés. Factorise les appels Supabase et helpers dupliqués entre GTA, ADP et Recrutement sans modifier aucune fonctionnalité ni règle métier. Vérifie ensuite avec npx tsc --noEmit et npm run lint.
````

**Résumé :** code mort supprimé (`compterMailsNonLus`, `LIBELLES_MODULE`, `lireDroitsRepos`, action `ajouterDocument` jamais branchée, `CandidatureResume`, types d'analyse de compatibilité, `DATE_ISO` / `Resultat` / import `TYPES_DOCUMENT` inutilisés) ; nouveaux helpers `enTransaction` (`@/core/db`) et `@/core/outils` (`aujourdhuiParis`, `idPositif`, `DATE_ISO`).
Ils remplacent 5 enrobages de transaction et une vingtaine de copies de helpers dans GTA, ADP, Recrutement et alertes (46 fichiers, −207 lignes) ; transactions à annulation anticipée et contrôles ADP stricts (`entier` sans conversion) conservés tels quels ; CLAUDE.md mis à jour.


## 95. 2026-12-15 — GTA : requêtes séquentielles sur un client de transaction (avertissement pg)

````text
J'ai vérifié les écrans sur localhost:3000, tout fonctionne nickel. Tu peux commiter et pousser ce nettoyage sur origin main. Corrige également l'avertissement pg dans src/modules/gta/donnees/actions.ts en exécutant séquentiellement les requêtes qui partagent le même client transactionnel (au lieu de Promise.all), vérifie npx tsc --noEmit et npm run lint, puis pousse ce correctif aussi.
````

**Résumé :** nettoyage commité et poussé ; `Promise.all` sur un même client de transaction remplacés par des `await` successifs (même ordre) dans `gta/donnees/actions.ts`, `actionsCet.ts` et `repos.ts` (`synchroniserRepos`, `lireRepos`).
`repos.ts` était la source de l'avertissement à l'affichage de `/gta` ; aucun changement de règle de gestion.


## 96. 2026-12-15 — Remise à niveau de l'environnement local

````text
Mets à jour mon environnement local sur ce poste pour que je puisse reprendre le développement proprement :

1. Vérifie l'état Git (`git status`), bascule sur `main` si nécessaire et récupère les derniers commits avec `git pull`.
2. Vérifie si `package.json` a changé et exécute `npm install` si besoin.
3. Applique toutes les migrations SQL en attente sur la base locale avec `npm run db:migrate`.
4. Vérifie que le fichier `.env` / `.env.local` est bien présent et configuré, puis lance le serveur local (`npm run dev`) et confirme-moi que tout tourne sans erreur sur `http://localhost:3000`.

5. Puis lance le serveur en local.
````

**Résumé :** `git pull` (41 commits, jusqu'à `5789400`) après mise de côté (`git stash`) de modifications locales obsolètes, `npm install` (jsPDF ajouté) ; aucune migration rejouée, car toutes déjà présentes en base et le script rejoue l'ensemble des fichiers.
`.env.local` repassé sur le port 5432 (6543 bloqué sur ce réseau) ; `npm run dev` vérifié sur les 15 pages et les 3 profils, sans erreur. Aucun code modifié.


## 97. 2026-12-15 — ADP : import en masse des fiches salariés

````text
Implémente une fonctionnalité d'Import en masse (mise à jour collective des fiches salariés) exclusivement dans le module Administration du personnel (`src/modules/administration-personnel/`) en respectant strictement l'architecture existante du projet.
Règle stricte de cloisonnement : Travaille uniquement dans `src/modules/administration-personnel/` (et installe `xlsx` dans `package.json` si absent). Ne modifie aucun fichier interne de `src/modules/gta/` ni `src/modules/recrutement/`.
1. Accès & Interface dans le module ADP

* Ajoute un bouton `Import en masse` (accessible uniquement aux profils RH / `RH_ADMIN`) dans la barre d'actions de l'Annuaire / Gestion des salariés de `src/modules/administration-personnel/`.
* Ouvre une modale ou une vue dédiée structurée en 3 étapes claires : 1. Télécharger la matrice $\rightarrow$ 2. Importer & Contrôler $\rightarrow$ 3. Enregistrer.

2. Téléchargement de la matrice modèle vierge (`.xlsx`)

* Génère et télécharge un fichier Excel `matrice_import_masse_adp.xlsx` comportant uniquement la ligne d'en-têtes sur la 1ʳᵉ feuille (`Donnees`) — aucune ligne de données pré-remplie.
* Inspecte le schéma réel de la table des salariés et des contrats dans le projet pour aligner les en-têtes sur les vraies colonnes existantes (ex. : `matricule` obligatoire comme clé de recherche, puis `poste`, `service`, `type_contrat`, `salaire_brut`, `temps_travail_hebdo`, `manager_matricule` ou `manager_email`, `rh_referent_email`, `rrh_referent_email`, `statut`).
* Ajoute une 2ᵉ feuille `Notice` dans le fichier `.xlsx` expliquant les règles (clé `matricule` obligatoire, laisser vide les cellules à ne pas modifier, formats attendus).

3. Règles strictes d'analyse et de mise à jour (Cœur métier)

* Périmètre : Seuls les salariés dont le `matricule` apparaît dans le fichier importé sont analysés et concernés.
* Règle d'or sur les cellules vides : Toute cellule vide (`""`, `null`, `undefined` ou uniquement des espaces) signifie « pas de changement » : la valeur actuelle en base de données doit être conservée intacte (ne jamais écraser par `0`, `null` ou chaîne vide).
* Comparaison réelle avec la base de données (Dry-Run) :
Avant toute écriture en base, une API/Server Action dédiée récupère les données actuelles des matricules présents dans le fichier et compare chaque cellule renseignée à la valeur actuelle en base.

4. Tableau de prévisualisation et contrôle visuel ligne par ligne
Affiche un tableau récapitulatif complet de toutes les lignes du fichier importé avec 3 états visuels distincts :

1. Ligne verte (Valide avec modification) : Le `matricule` existe en base, toutes les cellules renseignées sont valides, et au moins une valeur diffère de la base actuelle. Affiche clairement le détail Avant $\rightarrow$ Après pour les champs modifiés.
2. Ligne neutre / grise avec badge d'information (Aucun changement) : Le `matricule` existe en base, aucune erreur de format, mais toutes les valeurs renseignées sont déjà identiques aux valeurs actuelles en base (ex. réimport du même fichier). Affiche explicitement l'information : « Aucun changement détecté (données déjà à jour) » — cette ligne ne sera pas réécrite inutilement.
3. Ligne avec case(s) rouge(s) (Erreur bloquante) :
   * Surligne en rouge la cellule précise en erreur avec un message explicite directement visible ou au survol (ex. `matricule` vide ou introuvable en base, `salaire_brut` ou `temps_travail_hebdo` non numérique, email de référent/manager introuvable, valeur d'enum invalide, ou ligne ne contenant aucune donnée à modifier hors matricule).
   * Blocage de l'enregistrement : Tant qu'au moins une case rouge est présente dans le fichier importé (ou s'il n'y a aucune ligne verte à modifier), le bouton `Enregistrer les modifications` reste désactivé avec un bandeau explicatif du nombre d'erreurs à corriger.

5. Enregistrement sécurisé

* Lorsque 0 erreur n'est présente et qu'au moins une ligne verte comporte des modifications, le clic sur `Enregistrer les modifications (X salarié(s))` applique uniquement les mises à jour sur les lignes vertes (en ne mettant à jour que les colonnes non vides ayant réellement changé), affiche un message de confirmation avec le bilan (X mis à jour, Y inchangés) et rafraîchit la liste des salariés.
````

**Résumé :** ADP : bouton « Import en masse » dans l'Annuaire (service RH et RH_ADMIN), modale 3 étapes `ImportMasse.tsx`, matrice Donnees + Notice générée avec `xlsx` 0.20.3 (CDN officiel SheetJS) ; colonnes alignées sur la période de contrat en vigueur (`cycle_travail` + `etp` au lieu de `temps_travail_hebdo`, `statut_cadre` au lieu de `statut`).
`actionsImportMasse.ts` : contrôle à blanc cellule par cellule (vert / gris / rouge), puis enregistrement transactionnel réanalysé, limité aux colonnes changées, avec synchronisation de la table centrale ; `reglesImportMasse.ts` : colonnes et types partagés.


## 98. 2026-12-15 — ADP : onglet Import / Export et import partiel

````text
Ajuste la fonctionnalité d'import en masse dans le module Administration du personnel (`src/modules/administration-personnel/`) selon les évolutions suivantes (en restant strictement cloisonné dans `src/modules/administration-personnel/`) :
1. Création d'un nouvel onglet dédié « Import / Export » dans le module ADP

* Retire le bouton `Import en masse` de l'onglet Annuaire (pour garder l'Annuaire épuré).
* Crée un nouvel onglet principal dans la barre de navigation du module ADP nommé `Import / Export` (visible uniquement pour les profils RH / `RH_ADMIN`, à côté des onglets existants comme Annuaire, Documents salariés, Ticket, etc.).
* Structure cet onglet `Import / Export` en deux sous-sections ou onglets internes clairs :
   1. `Import en masse` (actif par défaut, reprenant l'interface de téléchargement de la matrice vierge `matrice_import_masse_adp.xlsx` + dépôt/prévisualisation du fichier).
   2. `Export de données` (onglet préparé avec un écran propre « Bientôt disponible — Exports PDF/Excel » pour accueillir les futurs exports).

2. Nouveau comportement en cas d'erreurs (Cases rouges) : Import partiel autorisé + Récapitulatif des erreurs

* Déblocage de l'enregistrement partiel : Contrairement au blocage total précédent, si le fichier contient à la fois des lignes valides (vertes avec modifications) et des lignes comportant une ou plusieurs cases rouges (erreurs), le bouton `Enregistrer les modifications valides (X salarié(s))` reste actif dès qu'il y a au moins 1 ligne verte à mettre à jour.
* Ce qui se passe au clic sur « Enregistrer » :
   1. Les lignes vertes sont enregistrées en base de données (en conservant la règle : cellule vide = pas de modification).
   2. Les lignes grises (inchangées) sont ignorées proprement sans écriture inutile.
   3. Les lignes en erreur (cases rouges) ne sont pas enregistrées en base.
* Écran / Panneau de récapitulatif post-import :
   * Juste après l'enregistrement, affiche un bilan clair et détaillé :
      * ✅ X salarié(s) mis à jour avec succès
      * ⚪ Y salarié(s) inchangé(s)
      * ❌ Z ligne(s) rejetée(s) en erreur (avec la liste précise : numéro de ligne dans le fichier Excel, matricule concerné, colonne et motif exact de l'erreur).
   * Ajoute deux boutons d'action pratiques dans ce récapitulatif :
      * `Importer un fichier corrigé` (permet de recharger immédiatement le fichier Excel après correction des lignes en erreur sans recharger la page).
      * (Bonus pratique) `Télécharger les lignes en erreur (.xlsx)` : génère un fichier Excel reprenant uniquement les lignes rejetées avec leurs en-têtes d'origine + une colonne `Erreur_a_corriger` pour que l'utilisateur puisse les corriger rapidement et les réimporter.
````

**Résumé :** Nouvel onglet ADP « Import / Export » (`ImportExportPage.tsx`, route `/administration/import-export`, entrée `menu.ts` service RH / RH_ADMIN) avec sous-onglets Import en masse et Export (« Bientôt disponible ») ; bouton retiré de l'Annuaire.
Import partiel (`enregistrerImport` : lignes vertes écrites, erreurs rejetées et détaillées) ; `ImportMasse.tsx` : bilan ✅/⚪/❌, « Importer un fichier corrigé », « Télécharger les lignes en erreur (.xlsx) » avec `Erreur_a_corriger`.


## 99. 2026-12-15 — Synchronisation Git avec le nettoyage de l'équipe

````text
Synchronise proprement mon dépôt Git local avec le nettoyage que mon collègue vient de pousser sur `main`, sans perdre mes modifications de l'onglet Import / Export dans `src/modules/administration-personnel/` et sans réintroduire les fichiers que mon collègue a supprimés :

1. Vérifie `git status`, mets de côté ou commite uniquement mes fichiers modifiés pour l'import en masse (`src/modules/administration-personnel/` et `package.json` / `package-lock.json`).
2. Exécute `git fetch origin` et `git pull --rebase origin main` pour récupérer le nettoyage de mon collègue en base.
3. S'il y a un conflit Git (notamment sur `package.json` ou les migrations/types partagés), résous-le en conservant tout le nettoyage de mon collègue tout en gardant ma librairie `xlsx` et mon nouvel onglet `Import / Export` intact.
4. Lance `npm install` si `package.json` a bougé, vérifie que l'application compile sans erreur, puis confirme-moi que je peux exécuter `git push`.
````

**Résumé :** commit local de l'import en masse rebasé sur le nettoyage (`0eb2995`, `2f13ccc`) ; seul conflit dans ce journal, résolu en gardant les entrées 94-95 de l'équipe et en renumérotant les miennes (96 à 98).
`enregistrerImport` passe sur le helper partagé `enTransaction` (`@/core/db`) ; `npm install`, `tsc`, `lint` et `next build` vérifiés.


## 100. 2026-12-15 — Paramétrage : nouveau module transverse (Entreprise, Cycles de travail, Organisation & ADP)

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés bleu/violet, cartes verre dépoli, compatible mode clair/sombre) et les conventions techniques du dépôt (`db()` de `@/core/db`, `enTransaction`, `exigerUtilisateur()` de `@/core/auth/session`, requêtes SQL paramétrées `$1, $2`), crée le nouveau module transverse **Paramétrage** (`src/modules/parametrage/`) et déplace-y la gestion des cycles de travail depuis le module GTA.

### 1. Périmètre d'intervention et sécurité d'accès
- **Fichiers autorisés :** `src/modules/parametrage/` (nouveau dossier), `src/app/(app)/parametrage/` (nouvelle route), `src/core/navigation/menu.ts` (ajout de l'entrée de menu `Paramétrage` réservée à `RH_ADMIN`), `src/modules/gta/` (uniquement pour retirer la section Cycles de travail de son onglet Paramétrage), `supabase/migrations/` et `HISTORIQUE_PROMPTS.md`.
- **Interdiction absolue :** ne touche pas à `src/modules/administration-personnel/` ni à `src/modules/recrutement/`, et **ne supprime ni ne renomme la table SQL `public.gta_cycles_travail`** (car `collaborateurs.cycle_travail` et `adp_periodes_contrat` ont des clés étrangères qui pointent dessus).
- **Contrôle d'accès strict (`RH_ADMIN` uniquement) :** l'entrée de menu `Paramétrage`, la page `/parametrage` (avec redirection automatique vers `/accueil` si le rôle n'est pas `RH_ADMIN`) et toutes les Server Actions du module doivent vérifier côté serveur que l'utilisateur connecté est `RH_ADMIN`.

### 2. Migration SQL (`supabase/migrations/`)
Vérifie le dernier numéro de migration existant (après `0033_...`) et crée une migration rejouable créant la table `public.parametrage_entreprise` :
- Colonnes : `id` (`integer primary key default 1 check (id = 1)`), `raison_sociale` (`text not null`), `secteur_activite` (`text not null`), `code_naf` (`text not null`), `convention_collective` (`text not null`), `siren` (`varchar(9) not null`), `siret` (`varchar(14) not null`), `forme_juridique` (`text not null`), `adresse_siege` (`text not null`), `code_postal` (`varchar(10) not null`), `ville` (`text not null`), `effectif_cible_pme` (`text not null`), `updated_at` (`timestamptz not null default now()`).
- Active le RLS (`enable row level security`) et applique `revoke all` comme sur les autres migrations du projet.
- Pré-remplis la ligne unique (`id = 1`, `ON CONFLICT (id) DO NOTHING`) pour typer **Leonida** en PME du secteur **agroalimentaire** :
  - `raison_sociale` : `'Leonida SAS'`
  - `secteur_activite` : `'Industrie et distribution agroalimentaire'`
  - `code_naf` : `'1089Z — Fabrication d''autres produits alimentaires n.c.a.'`
  - `convention_collective` : `'IDCC 1513 — Activités de production des eaux embouteillées, boissons rafraîchissantes et bières / Agroalimentaire'`
  - `siren` : `'894512370'`
  - `siret` : `'89451237000018'`
  - `forme_juridique` : `'SAS (Société par Actions Simplifiée)'`
  - `adresse_siege` : `'14 Allée des Terroirs, Zone Agro-Logistique'`
  - `code_postal` : `'69007'`
  - `ville` : `'Lyon'`
  - `effectif_cible_pme` : `'PME multi-services (30 à 250 salariés)'`

### 3. Structure du module `src/modules/parametrage/` (3 sous-onglets `/parametrage?onglet=...`)
Inspecte d'abord `src/modules/gta/composants/parametrage/` et `src/modules/gta/donnees/actionsParametrage.ts` pour reprendre exactement le fonctionnement et le style existants des cycles de travail :

1. **Onglet 1 — Entreprise (`?onglet=entreprise`, actif par défaut) :**
   - Affiche la fiche d'identité légale et sectorielle de l'entreprise (Raison sociale, Forme juridique, Secteur d'activité, Code NAF, Convention collective, SIREN, SIRET, Adresse du siège, Code postal, Ville, Typologie PME).
   - Formulaire éditable réservé aux `RH_ADMIN` avec contrôles côté client et serveur (SIREN = 9 chiffres exacts, SIRET = 14 chiffres commençant par le SIREN, champs obligatoires non vides) et message de confirmation à l'enregistrement.

2. **Onglet 2 — Cycles de travail (`?onglet=cycles`) :**
   - Déplace ici l'intégralité de la gestion des cycles de travail depuis `src/modules/gta/` (liste des profils horaires `35H`, `39H`, `FORFAIT_JOURS` et éventuels cycles personnalisés type équipes postées agroalimentaires, création et édition du libellé, heures hebdomadaires, droits RTT annuels et option forfait jours) en lisant/écrivant dans `public.gta_cycles_travail` et en revalidant `/parametrage` et `/gta` après modification.
   - Ajoute un encart discret indiquant que ces cycles s'appliquent automatiquement aux contrats ADP et aux compteurs GTA.

3. **Onglet 3 — Organisation & ADP (`?onglet=organisation`, placeholder évolutif) :**
   - Affiche une vue préparatoire propre et cohérente avec la charte Leonida annonçant les futurs sous-modules de paramétrage transversal (création/gestion des services, référentiel des postes, rattachement des équipes et règles de paie), sans logique métier complexe pour l'instant.

### 4. Nettoyage dans `src/modules/gta/`
- Dans l'onglet `Espace Paramétrage` de `src/modules/gta/`, retire le bloc « Cycles de travail » (et les actions/composants associés devenus inutiles dans `gta/`), tout en conservant intacts les blocs **Majoration des heures supplémentaires** et **Calendrier des jours fériés & ponts**.
- Ajoute un petit lien discret en haut de l'Espace Paramétrage GTA : *« Les cycles de travail (35h, 39h, forfait jours) se gèrent désormais dans le module Paramétrage »* pointant vers `/parametrage?onglet=cycles`.

### 5. Vérification & Journalisation
- Applique la migration SQL (`npm run db:migrate`), vérifie `npx tsc --noEmit` et `npm run lint`.
- Ajoute l'entrée correspondante dans `HISTORIQUE_PROMPTS.md`.
- Ne lance pas de navigateur automatique et ne fais pas de `git push` avant ma vérification visuelle sur `http://localhost:3000/parametrage`.
````

**Résumé :** nouveau module `src/modules/parametrage/` (route `/parametrage`, entrée de menu RH_ADMIN, `exigerRhAdmin` → `/accueil` sur la page et chaque action) avec 3 onglets : fiche Entreprise éditable (table `parametrage_entreprise`, migration `0034`, contrôles SIREN / SIRET client et serveur), Cycles de travail (sur `gta_cycles_travail`, revalide `/parametrage` et `/gta`), Organisation & ADP (vue préparatoire).
GTA : bloc Cycles, action `enregistrerCycle`, lecture et types associés retirés de l'Espace Paramétrage, remplacés par un lien vers `/parametrage?onglet=cycles` ; Majorations et Jours fériés inchangés.


## 101. 2026-12-15 — Paramétrage : CLAUDE.md, commit et push

````text
C'est vérifié sur localhost:3000, tout fonctionne parfaitement ! Mets à jour le tableau des modules dans CLAUDE.md pour y ajouter src/modules/parametrage/ (réservé RH_ADMIN), puis fais un git commit, git pull et git push origin main.
````

**Résumé :** `CLAUDE.md` : ligne Paramétrage (`src/modules/parametrage/`, route `/parametrage`, entrée de menu réservée à `RH_ADMIN`) ajoutée au tableau des modules.
Module Paramétrage (entrées 100 et 101) commité, mis à jour depuis origin puis poussé sur `origin main`.


## 102. 2026-12-15 — Paramétrage : référentiels de l'Administration du personnel

````text
Implémente le Paramétrage de l'Administration du Personnel dans le module Paramétrage existant (accessible uniquement à l'administrateur RH) en respectant exactement l'interface en onglets horizontaux actuelle, puis raccorde les référentiels aux formulaires de src/modules/administration-personnel/.
Règles strictes de cloisonnement et de périmètre :
* Ne touche pas aux onglets Entreprise et Cycles de travail (ni aux paramètres GTA, Recrutement ou règles légales fixes Cadre/Non-cadre, durées de période d'essai, types de contrats légaux).
* Utilise systématiquement un principe de désactivation (actif = true/false, soft-delete) plutôt qu'une suppression physique : un élément désactivé disparaît des menus déroulants de création/édition, mais reste intact sur les fiches salariés existantes.
1. Structure UI & Navigation en onglets horizontaux (même page)
* Dans la barre d'onglets principale de Paramétrage (Entreprise | Cycles de travail | Organisation & ADP), renomme l'onglet Organisation & ADP en Administration du personnel en conservant exactement le même style visuel (thème sombre, icône, soulignement dégradé actif).
* À l'intérieur de cet onglet Administration du personnel, affiche sur la même page (sans menu latéral gauche ni menu déroulant) une barre de sous-onglets horizontale permettant de basculer instantanément entre les 6 catégories de paramétrage ADP : 1. Services 2. Postes 3. Sites 4. Types de documents 5. Catégories de tickets 6. Mutuelle & Prévoyance
2. Contenu fonctionnel de chaque sous-onglet (CRUD + activation/désactivation)
Inspecte d'abord le schéma SQL et les composants existants de src/modules/administration-personnel/ pour réutiliser les tables existantes ou créer une migration SQL propre (pré-remplie avec les valeurs déjà utilisées dans l'application pour ne rien casser) :
1. Services : Ajouter, renommer et activer/désactiver les services / départements de l'entreprise.
2. Postes : Ajouter, renommer, rattacher à un service actif et activer/désactiver les intitulés de postes.
3. Sites : Ajouter, renommer (avec ville/adresse courte optionnelle) et activer/désactiver les sites / établissements.
4. Types de documents (Mon dossier) : Ajouter, modifier et activer/désactiver les types de pièces justificatives demandées aux salariés, avec une case/switch Obligatoire (oui/non).
5. Catégories de tickets (Ticket) : Ajouter, renommer et activer/désactiver les thèmes disponibles lors de la création d'un ticket RH.
6. Mutuelle & Prévoyance (Protection sociale) : Gérer (ajouter, modifier, activer/désactiver) les organismes / régimes de Mutuelle. Gérer (ajouter, modifier, activer/désactiver) les organismes / régimes de Prévoyance. Gérer (ajouter, modifier, activer/désactiver) les motifs associés (dispense d'adhésion, modification ou résiliation).
3. Branchement dynamique sur le module ADP
* Remplace les listes codées en dur dans src/modules/administration-personnel/ par la lecture dynamique des éléments actifs de ces référentiels :
   * Création / Édition fiche salarié : menus déroulants Service, Poste (associé au service), Site.
   * Documents salariés (Mon dossier) : liste des types de pièces justificatives attendues et badge Obligatoire.
   * Onglet Ticket : menu déroulant Catégorie à l'ouverture d'un ticket.
   * Onglet Protection sociale : sélection des régimes Mutuelle / Prévoyance et motifs configurés.
````

**Résumé :** Paramétrage : onglet renommé « Administration du personnel » avec 6 sous-onglets (`Organisation.tsx`, `Referentiel.tsx`, `actionsAdp.ts`, `typesAdp.ts`, `lireDonneesAdp`) ; ajout, renommage, activation et désactivation sans suppression ; migration `0035_parametrage_adp.sql` (tables `param_adp_*`, `adp_postes.actif`, CHECK remplacés par des clés étrangères, pré-remplie avec les valeurs existantes).
ADP : `lireReferentiels` (repli sur les anciennes listes tant que la migration 0035 n'est pas appliquée) branché sur le contrat et l'avenant (Service, Poste, Site), l'import en masse, les documents (pièces attendues et badge Obligatoire), les tickets et la protection sociale ; un élément désactivé reste accepté s'il est inchangé sur la fiche.


## 103. 2026-12-15 — Application de la migration 0035

````text
Oui, applique 0035
````

**Résumé :** seule la migration `supabase/migrations/0035_parametrage_adp.sql` a été appliquée à la base partagée, en une transaction (pas de `db:migrate` complet).
Contrôle : 9 services, 51 postes actifs, 1 site, 6 types de documents, 6 catégories de tickets, 4 régimes de mutuelle, 2 de prévoyance, 3 motifs ; Paramétrage et ADP lisent désormais les référentiels.


## 104. 2026-12-15 — Paramétrage : unicité, pagination et onglet Historique

````text
Apporte les ajustements suivants au module Paramétrage et aux référentiels Administration du personnel :
1. Contrôles d'unicité et édition du `Code` (Services & tous les référentiels)

* Services — Modification du `Code` autorisée : Permets de modifier le champ `Code` d'un service existant lors de l'édition (en plus de son libellé). Si le `Code` saisi est déjà attribué à un autre service (comparaison insensible à la casse et aux espaces superflus), bloque l'enregistrement et affiche un message d'erreur explicite (ex. : « Ce code est déjà utilisé par un autre service »).
* Blocage des libellés en doublon sur l'ensemble des sous-onglets ADP (Services, Postes, Sites, Types de documents, Catégories de tickets, Mutuelle & Prévoyance) :
   * Lors de la création ou de la modification d'un élément, vérifie que le libellé n'existe pas déjà dans le même référentiel (insensible à la casse / accents ou espaces superflus, en excluant l'élément lui-même en cas de modification).
   * Si le libellé existe déjà, bloque la validation et affiche un message d'erreur clair sous le champ.
* Onglet `Sites` : Conserve-le exactement tel quel pour le moment.

2. Pagination dans chaque sous-onglet de « Administration du personnel »

* Ajoute une pagination propre (ex. 8 ou 10 éléments par page, avec boutons Précédent / Suivant, numéro de page et compteur total) dans chacun des 6 sous-onglets (Services, Postes, Sites, Types de documents, Catégories de tickets, Mutuelle & Prévoyance) afin d'éviter le défilement vertical lors de la gestion des listes.
* Lorsqu'on clique sur Modifier un élément sur la page $N$, conserve la page courante (ou ouvre l'édition en ligne / modale compacte sans obliger à remonter tout en haut de la page).

3. Nouvel onglet principal « Historique » dans le module Paramétrage

* Dans la barre d'onglets principale de Paramétrage (`Entreprise` | `Cycles de travail` | `Administration du personnel`), ajoute un 4ᵉ onglet principal nommé `Historique` (avec icône horloge/journal, dans le même style visuel).
* Base de données (Audit Log) : Crée une table dédiée (ex. `parametrage_historique`) enregistrant automatiquement chaque action effectuée dans le module Paramétrage :
   * `created_at` (date et heure précise),
   * `utilisateur_id` et `utilisateur_nom` (prénom + nom de l'utilisateur connecté qui a fait l'action),
   * `section` (ex. Entreprise, Cycles de travail, Services, Postes, Sites, Types de documents, Catégories de tickets, Mutuelle & Prévoyance),
   * `action` (`AJOUT`, `MODIFICATION`, `DESACTIVATION`, `REACTIVATION`, `SUPPRESSION`),
   * `message` lisible généré automatiquement au format exact :
      * Exemples : « 15/12/2026 à 17:15 — Julien Martin a ajouté un service intitulé "Logistique" (code : LOG) », « 15/12/2026 à 17:18 — Julien Martin a modifié le poste "Développeur" en "Développeur Fullstack" », « 15/12/2026 à 17:20 — Julien Martin a désactivé le libellé "Ancien motif" dans Mutuelle & Prévoyance ».
* Interface de l'onglet `Historique` :
   * Affiche le journal antéchronologique (du plus récent au plus ancien) paginé, avec un filtre par section/onglet et une barre de recherche rapide.
   * Branche le journal sur toutes les opérations de création, modification et activation/désactivation du module Paramétrage (en priorité sur tous les sous-onglets d'Administration du personnel, ainsi que sur Entreprise et Cycles de travail si leurs mutations existent).
````

**Résumé :** Référentiels ADP : libellés uniques sans casse, accents ni espaces (contrôle immédiat sous le champ et contrôle serveur), code de service modifiable (unicité, report sur salariés, contrats, postes et recrutement, code RH bloqué), pagination à 8 éléments avec modification en ligne (`Referentiel.tsx`, `Pagination.tsx`, `actionsAdp.ts`).
Onglet « Historique » (`Historique.tsx`, `FiltresHistorique.tsx`, `historique.ts`, migration `0036_parametrage_historique.sql`) : journal paginé, filtre par section, recherche ; alimenté par Entreprise, Cycles de travail et tous les référentiels ADP.


## 105. 2026-12-15 — Application de la migration 0036

````text
Yes, apply 0036
````

**Résumé :** seule la migration `supabase/migrations/0036_parametrage_historique.sql` a été appliquée à la base partagée, en une transaction (pas de `db:migrate` complet).
La table `parametrage_historique` existe (vide) : l'onglet Historique du Paramétrage affiche le journal et ses filtres.


## 106. 2026-12-15 — Paramétrage ADP et Historique : commit et push

````text
commit et push
````

**Résumé :** commit `ea19311` (référentiels de l'Administration du personnel, branchement de l'ADP, onglet Historique, migrations 0035 et 0036) poussé sur `origin main`.
Aucun nouveau commit sur origin au moment du push : pas de conflit.


## 107. 2026-12-16 — Journal de prompts L3 (Excel) : sessions de Naoufel

````text
@"C:\Users\Naouf\Desktop\Journal_de_Prompts_Leonida_L3-v6.xlsx"
Met à jour le journal de prompt
````

**Résumé :** `Journal_de_Prompts_Leonida_L3-v6.xlsx` (hors dépôt) : 14 lignes JP-57 à JP-70 ajoutées au nom de Naoufel (entrées 67 à 71, 88 à 91, 96 à 99, 102 à 106 de ce journal), prompts initiaux copiés mot pour mot, styles des lignes existantes conservés.
Synthèse recalculée (70 entrées : Maxime 26, Naoufel 31, Antoine 13 ; phase S4–S5 : 35, période 04–15/12/2026), titre et filtre étendus à la ligne 74 ; aucun fichier du projet modifié hormis ce journal.


## 108. 2026-12-16 — Réorganisation : Mon dossier en sous-onglets, briques Communication et Vue globale

````text
Réorganise la navigation et le découpage des briques autour de Administration du personnel (`src/modules/administration-personnel/`) selon les 4 points suivants, en conservant strictement toutes les données, tables SQL, contrôles d'unicité et fonctionnalités existantes :
1. Côté Utilisateur / Salarié — Réorganisation de « Mon dossier » et des Tickets

* Déplacement des Tickets utilisateur dans « Mes échanges » :
   * Retire l'accès/onglet Tickets de l'espace ADP côté salarié standard et déplace la création et la consultation de ses tickets RH dans la catégorie / rubrique `Mes échanges`.
* Sous-onglets horizontaux dans « Mon dossier » :
   * Transforme la page `Mon dossier` (côté salarié) pour qu'elle fonctionne avec une barre de sous-onglets horizontale sur la même page (exactement sur le même modèle visuel que les sous-onglets du module Paramétrage), composée de 2 sous-onglets :
      1. `Informations` (fiche personnelle, contrat, protection sociale / informations administratives du salarié).
      2. `Mes documents` (espace de dépôt et consultation des pièces justificatives demandées au salarié).

2. Création d'une nouvelle brique / module « Communication » dans le menu gauche

* Ajoute une nouvelle entrée/brique dans le menu principal de navigation à gauche nommée `Communication` (accessible aux profils RH et Admin RH).
* Retire le suivi des tickets RH et le suivi des documents salariés de l'intérieur du module Administration du personnel pour les centraliser ici.
* Directement sur la page `Communication`, affiche une barre de 2 sous-onglets horizontaux sur la même page (sans sous-menu déroulant dans la barre latérale) :
   1. `Suivi ticket` : vue RH / Admin RH permettant de consulter tous les tickets des salariés, y répondre, changer leur statut et les clôturer.
   2. `Suivi document` : vue RH / Admin RH permettant de suivre l'avancement des dépôts de pièces justificatives des salariés, valider ou refuser les documents déposés.

3. Extraction de « Import / Export » vers une nouvelle brique « Vue globale »

* Retire le sous-onglet/onglet `Import / Export` de l'intérieur du module Administration du personnel.
* Crée une nouvelle brique / entrée dans le menu principal de navigation à gauche nommée `Vue globale` (accessible aux profils RH et Admin RH).
* Déplace l'intégralité de la fonctionnalité `Import / Export` (téléchargement de matrice `.xlsx`, prévisualisation avec contrôles ligne par ligne vert/neutre/rouge, import partiel avec récapitulatif d'erreurs et section Export) dans cette nouvelle brique `Vue globale`.

4. Vérifications de cohérence

* Vérifie que toutes les routes, permissions par rôle (`Salarié` vs `RH` / `Admin RH`) et appels API/Supabase fonctionnent sans lien mort après ces déplacements.
* Assure-toi que l'application compile sans aucune erreur TypeScript ni problème de routage.
````

**Résumé :** Mon dossier en 2 sous-onglets (Informations, Mes documents `?onglet=documents`) ; tickets du salarié dans Mes échanges > Mes tickets (`/mes-echanges/tickets`) ; nouveaux modules `communication` (Suivi ticket, Suivi document) et `vue-globale` (Import en masse, Export), via le workflow `briques-adp.ts`, menu étendu aux services (`services: ["RH"]`).
Aucune table ni Server Action déplacée ; anciennes adresses ADP redirigées, liens des alertes, raccourcis et tableau de bord mis à jour, barre `OngletsHorizontaux` partagée dans `src/core/navigation/` ; tsc, lint et build OK.


## 109. 2026-12-16 — Flux « Demander un document » (Communication ↔ Mon dossier), pastilles orange

````text
Implémente l'intégralité du flux « Demander un document » entre l'espace RH / Admin RH (`Communication > Suivi document`) et l'espace Salarié (`Mon dossier > Mes documents`), incluant les notifications orange et la prévisualisation intégrée du fichier.
1. Base de données & Stockage (Migration SQL)

* Inspecte les tables, buckets Supabase Storage et mécanismes de notifications/badges existants dans l'application afin de réutiliser les conventions et composants en place.
* Crée ou adapte la table des demandes de documents (ex. `demandes_documents`) avec :
   * `id`, `salarie_id` (salarié ciblé), `demandeur_id` (utilisateur RH / Admin RH à l'origine de la demande),
   * `type_document_id` (référence vers les types de documents actifs configurés dans Paramétrage > Administration du personnel > Types de documents),
   * `instructions` / `message_rh` (texte libre saisi par le RH lors de la demande),
   * `reponse_salarie` (texte libre saisi par le salarié lors de son dépôt),
   * `fichier_url`, `fichier_nom`, `fichier_taille` (optionnels si le salarié répond par texte seul ou avec pièce jointe),
   * `statut` (`EN_ATTENTE`, `DEPOSE`, `VALIDE`, `REFUSE`), `motif_refus` (optionnel), `created_at`, `updated_at`.
* Limite strictement la taille des fichiers déposés à 10 Mo maximum (`10 * 1024 * 1024` octets) côté frontend et côté bucket/API.

2. Côté RH et Admin RH (`Communication > Suivi document`)

* Bouton & Formulaire « Demander un document » :
   * Ajoute un bouton principal `Demander un document` en haut de l'onglet `Suivi document` dans la brique `Communication`.
   * Au clic, ouvre une modale / panneau contenant :
      1. Recherche unique du salarié (`Nom / Prénom / Matricule` dans la même cellule) : champ de recherche auto-complété filtrant instantanément les salariés actifs par nom, prénom ou matricule pour en sélectionner un.
      2. Type de document demandé : liste déroulante alimentée dynamiquement par les Types de documents actifs du Paramétrage > Administration du personnel.
      3. Instructions / Précisions (espace texte libre) : zone de texte multi-lignes pour détailler la demande (période, format attendu, précisions...).
   * À la validation, crée la demande au statut `EN_ATTENTE` et l'affiche immédiatement dans la liste de suivi.
* Consultation, Prévisualisation & Traitement RH :
   * Affiche dans le suivi : salarié, type de document, instructions du RH, réponse écrite du salarié, fichier déposé et statut.
   * Ajoute un bouton `Prévisualiser` (icône œil) permettant d'ouvrir le document déposé (PDF, image...) dans une modale / tiroir de prévisualisation intégrée (sur le même modèle visuel que les autres écrans de documents de l'application), en complément du téléchargement.
   * Permets au RH / Admin RH de Valider ou Refuser (avec motif) le document déposé.

3. Côté Utilisateur / Salarié (`Mon dossier > Mes documents`)

* Dans le sous-onglet `Mes documents` de `Mon dossier`, affiche les demandes de documents reçues (en mettant en avant celles au statut `EN_ATTENTE` ou `REFUSE`) avec :
   * Le type de document demandé, la date, et les instructions / précisions du RH,
   * Le statut (`En attente`, `Déposé`, `Validé`, `Refusé` + motif éventuel).
* Permets au salarié de répondre directement via :
   1. Zone de dépôt de fichier : limitée à 10 Mo maximum avec contrôle immédiat et message d'erreur explicite si la taille dépasse 10 Mo.
   2. Champ « Réponse / Commentaire » : zone de texte permettant d'accompagner le dépôt d'un message.
* Ajoute également le bouton `Prévisualiser` sur le fichier déposé par le salarié.
* À l'envoi par le salarié, passe automatiquement le statut à `DEPOSE`.

4. Notifications / Pastilles Orange (Salarié & RH référent RRH)

* Réutilise le style de pastille/badge orange existant dans l'application (menu latéral et onglets) :
   * À la création de la demande par l'Admin RH / RH : déclenche une notification / pastille orange côté salarié ciblé sur l'entrée de menu `Mon dossier`, sur le sous-onglet `Mes documents` et sur la demande en attente. Elle disparaît automatiquement dès que le salarié soumet sa réponse/son dépôt (`statut !== 'EN_ATTENTE'`).
   * Au dépôt d'un fichier / réponse par le salarié : déclenche une notification / pastille orange côté RH référent (RRH) (le demandeur et les profils RH / Admin RH concernés) sur l'entrée de menu `Communication`, sur le sous-onglet `Suivi document` et sur la ligne passée au statut `DEPOSE`. Elle disparaît automatiquement dès que le RH valide ou refuse la demande (`VALIDE` ou `REFUSE`).
````

**Résumé :** migration `0037_adp_demandes_documents.sql` (table `adp_demandes_documents`, fichier = `adp_documents` lié, vue `pastilles_menu`), Server Actions `actionsDemandes.ts`, écrans `SuiviDemandesDocuments` / `ModaleDemandeDocument` (RH) et `MesDemandesDocuments` (salarié), aperçu intégré réutilisé.
Pastilles orange : menu latéral (`core/navigation/pastilles.ts`), sous-onglets (`OngletsHorizontaux.pastille`) et lignes ; alertes orange / vertes / rouges ; validation d'un fichier lié synchronisée avec sa demande.


## 110. 2026-12-16 — Application de la migration 0037

````text
Oui, applique 0037
````

**Résumé :** migration `0037_adp_demandes_documents.sql` appliquée seule sur la base partagée (table `adp_demandes_documents` vide, vue `pastilles_menu`).
Contrôle dans le navigateur de la modale « Demander un document » (sans envoi) ; correction de la position de l'icône de recherche (`ModaleDemandeDocument.tsx`).


## 111. 2026-12-16 — Pastilles orange : Communication, Mon dossier et tickets de Mes échanges

````text
Ajuste le système de pastilles de notification orange dans le menu latéral et les sous-onglets (côté Admin RH / RH et côté Salarié) en réutilisant exactement le même style visuel de pastille orange déjà en place sur `Communication` :
1. Côté Admin RH et RH — Menu latéral `Communication` et ses sous-onglets

* Pastille orange sur `Communication` (menu latéral) : Affiche la pastille orange dès qu'il existe au moins un événement non traité parmi les deux sous-onglets suivants :
   1. Sous-onglet `Suivi document` :
      * Réponse ou dépôt de fichier d'un salarié suite à une demande de document (`statut = DEPOSE`).
      * Dépôt spontané d'un document par un salarié dans son espace Mes documents (en attente de vérification RH).
      * Acquittement : la pastille disparaît pour cet élément dès que le RH valide ou refuse le document.
   2. Sous-onglet `Suivi ticket` :
      * Création d'un nouveau ticket par un salarié (non encore pris en charge / répondu par un RH).
      * Nouvelle réponse d'un salarié sur un ticket existant (dernier message posté par le salarié, en attente de réponse RH).
      * Acquittement : la pastille disparaît sur ce ticket dès qu'un RH répond au ticket ou le clôture.
* Affiche également la pastille orange sur chacun des deux sous-onglets horizontaux (`Suivi ticket` et `Suivi document`) à l'intérieur de `Communication` lorsqu'ils ont des éléments en attente.

2. Côté Utilisateur / Salarié — Menu latéral `Mon dossier` & `Mes documents`

* Pastille orange à côté de `Mon dossier` (menu latéral) et sur le sous-onglet `Mes documents` :
   * Affiche la pastille orange uniquement dans les deux cas suivants :
      1. Un RH a envoyé une demande de document qui est toujours en attente de dépôt/réponse du salarié (`statut = EN_ATTENTE`).
      2. Un RH a refusé un document déposé / demandé ou laissé une réponse/motif de refus (`statut = REFUSE`) nécessitant une action du salarié.
   * Règle stricte : En cas de document validé (`statut = VALIDE`), aucune pastille orange ne doit s'afficher.
   * Acquittement : dès que le salarié répond/redépose le document attendu (ou consulte le refus traité), la pastille disparaît.

3. Côté Utilisateur / Salarié — Pastille dédiée à côté de `Mes échanges` (Tickets RH)

* Ajoute une pastille orange dédiée et séparée juste à côté de l'entrée `Mes échanges` dans le menu latéral du salarié dès qu'un RH a posté une nouvelle réponse sur un ticket du salarié (dernier message provenant d'un RH / Admin RH non encore lu par le salarié).
* Cloisonnement strict : Cette pastille de réponse ticket RH doit être totalement distincte et séparée du compteur/pastille des mails non lus (ne jamais additionner ou fusionner les deux compteurs : affiche bien une pastille dédiée à côté de `Mes échanges` pour les réponses aux tickets RH, et sur le sous-onglet/section des tickets à l'intérieur de `Mes échanges`).
* Acquittement : la pastille disparaît dès que le salarié ouvre le ticket concerné pour lire la réponse du RH.
````

**Résumé :** migration `0038_pastilles_tickets_documents.sql` (`lu_salarie_le`, `refus_vu_le`, vue `pastilles_menu` par sous-onglet) ; menu, « Mes échanges » (pastille tickets séparée des mails), sous-onglets Communication / Mon dossier / Mes tickets et lignes.
Acquittements : ouverture du ticket (`marquerTicketLu`), consultation de Mes documents (`marquerRefusVus`), réponse / clôture / validation / refus RH ; menu rafraîchi après chaque action.


## 112. 2026-12-16 — Application de la migration 0038

````text
Yes, apply 0038
````

**Résumé :** migration `0038_pastilles_tickets_documents.sql` appliquée seule sur la base partagée (colonnes `lu_salarie_le`, `refus_vu_le`, vue `pastilles_menu` par sous-onglet).
Contrôle navigateur : pastille « Communication » (2), sous-onglet « Suivi ticket » et lignes à traiter ; pages Mon dossier et Mes échanges en 200.


## 113. 2026-12-16 — Pastilles synchronisées avec les notifications du haut, tickets RH cloisonnés

````text
Mets à jour le système de notifications (bandeau/cloche du haut Rouge / Orange / Vert), les pastilles du menu latéral et des sous-onglets, ainsi que le cloisonnement des tickets créés par un RH / Admin RH selon les règles suivantes :
1. Source unique de vérité : Synchronisation Pastilles latérales $\leftrightarrow$ Notifications du haut (Rouge / Orange / Vert)

* Inspecte le système existant des notifications en haut de l'écran (indicateurs/alertes Rouge, Orange, Vert) et relie-le directement au calcul des pastilles du menu latéral et des sous-onglets afin que les deux soient 100 % synchronisés en temps réel.
* Acquittement à la lecture / consultation (Tickets ET Documents) :
   * Dès qu'un utilisateur clique pour ouvrir et lire un ticket ou consulter un document/une demande de document concerné(e) (même sans y répondre ou valider immédiatement) :
      * L'élément passe à l'état lu pour cet utilisateur.
      * Le compteur de la pastille latérale et de la pastille du sous-onglet diminue immédiatement (et disparaît s'il atteint 0).
      * La notification correspondante dans le bandeau/cloche du haut (Rouge / Orange / Vert) disparaît automatiquement en même temps.

2. Règles des pastilles & notifications — Côté Admin RH et RH

* Pastille orange sur `Communication` (menu latéral) + sous-onglets (`Suivi ticket` / `Suivi document`) + notification du haut :
   * Déclenchée (non lue) lorsqu'un salarié :
      1. Crée un nouveau ticket (hors tickets créés par le RH/Admin RH connecté lui-même — voir point 4),
      2. Ajoute une nouvelle réponse sur un ticket existant (hors tickets créés par le RH/Admin RH connecté lui-même),
      3. Dépose un document (suite à une demande RH ou dépôt spontané dans Mes documents).
   * Dès que le RH / Admin RH clique et ouvre le ticket ou le document concerné en lecture, la notification du haut disparaît et le compteur des pastilles (`Communication` + `Suivi ticket` ou `Suivi document`) décrémente immédiatement.

3. Règles des pastilles & notifications — Côté Utilisateur / Salarié

* À côté de `Mon dossier` (menu latéral) + sous-onglet `Mes documents` + notification du haut :
   * Déclenchée (non lue) lorsqu'un RH envoie une demande de document ou refuse / commente un document déposé.
   * Règle stricte : En cas de document validé (`VALIDE`), aucune pastille orange ni notification orange n'est déclenchée sur `Mon dossier`.
   * Dès que le salarié ouvre `Mes documents` / consulte la demande ou le refus concerné, la pastille et la notification du haut disparaissent.
* Pastille dédiée à côté de `Mes échanges` (Tickets RH) + notification du haut :
   * Déclenchée (non lue) dès qu'un RH répond à un ticket du salarié.
   * Cloisonnement strict avec les mails : Cette pastille orange juste à côté de `Mes échanges` doit être totalement séparée et indépendante du compteur des mails non lus (ne jamais additionner ou mélanger les deux pastilles).
   * Dès que le salarié ouvre le ticket pour lire la réponse du RH, la pastille orange dédiée à côté de `Mes échanges` et la notification du haut disparaissent immédiatement.

4. Cloisonnement des tickets créés par un RH ou Admin RH

* Lorsqu'un utilisateur ayant le rôle RH ou Admin RH crée un ticket en tant que collaborateur depuis son espace personnel `Mes échanges` :
   * Ce ticket doit être strictement masqué pour lui-même dans la vue de gestion `Communication > Suivi ticket` (il ne le voit pas dans la file de traitement et ne peut pas se répondre à lui-même ni clôturer son propre ticket côté gestion).
   * Il ne peut le consulter et y répondre qu'en tant que demandeur dans son suivi personnel `Mes échanges` (avec la pastille dédiée à côté de `Mes échanges` lorsqu'un autre RH / RRH lui répond).
   * En revanche, les autres utilisateurs RH / Admin RH / RRH voient bien ce ticket dans `Communication > Suivi ticket` avec la notification/pastille associée pour le traiter.
````

**Résumé :** migration `0039_alertes_pastilles.sql` (colonne `alertes.pastille`, reprise, suppression de la vue `pastilles_menu` et des colonnes de lecture 0038) ; pastilles calculées depuis les alertes non lues (`core/navigation/pastilles.ts`), liens précis par ticket / document / demande.
Acquittement à l'ouverture (`acquitterNotifications`) ou au traitement (`acquitterPourTous`) ; réponses aux tickets en orange ; ses propres tickets restent hors de Communication > Suivi ticket.


## 114. 2026-12-16 — Application de la migration 0039

````text
Apply 0039
````

**Résumé :** migration `0039_alertes_pastilles.sql` appliquée seule sur la base partagée (colonne `alertes.pastille` et reprise ; vue `pastilles_menu` et colonnes de lecture 0038 supprimées).
Contrôle navigateur (Maxime Durand) : Communication 3, Suivi ticket 1 (TK-000005), Suivi document 2, cohérents avec la base.


## 115. 2026-12-19 — Remise à niveau du poste local et rejeu des migrations

````text
git status
git pull
npm install
npm run db:migrate
````

**Résumé :** `git pull` (13 commits, jusqu'à `2164744`, avance rapide), `npm install` (1 paquet ajouté) ; `npm run db:migrate` complet sur la base partagée, de `0001` à `0039`, sans erreur.
Les tables des migrations `0032` à `0039` étaient déjà présentes en base avant le rejeu. Aucun code modifié.


## 116. 2026-12-19 — GTA : horaires collectifs, JDR dynamiques, planning cliquable, Légifrance et fiches d'aide

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés signature bleu/violet/magenta/corail/ambre, verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`db()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, requêtes SQL paramétrées `$1, $2`), réalise une mise à jour complète **uniquement dans le module GTA**.

**Périmètre autorisé uniquement :** `src/modules/gta/`, `supabase/migrations/` (nouvelle migration numérotée après la dernière existante), `docs/FICHES_UTILISATION_GTA.md`, `README.md` et `HISTORIQUE_PROMPTS.md`.
**Interdiction absolue :** ne modifie aucun fichier dans `src/modules/parametrage/`, `src/modules/recrutement/`, `src/modules/administration-personnel/` ni `src/core/`. (La migration de l'onglet « Espace Paramétrage » vers le module global Paramétrage sera faite dans un prompt séparé.)

---

### 1. Migration SQL : plages horaires collectives & forfait annuel de référence
Inspecte la dernière migration dans `supabase/migrations/` et crée une nouvelle migration rejouable pour enrichir `public.gta_cycles_travail` :
- Ajoute les colonnes pour l'**horaire collectif** (nulles pour le forfait jours) :
  - `heure_debut` (`time null`, ex. `09:00` pour `35H` / `08:30` pour `39H`)
  - `heure_fin` (`time null`, ex. `17:00` pour `35H` / `17:30` pour `39H`)
  - `pause_dejeuner_min` (`integer not null default 60`)
  - `plage_fixe_debut` (`time null`), `plage_fixe_fin` (`time null`) — optionnelles
- Ajoute `jours_forfait_annuel` (`integer null`, ex. `218` pour `FORFAIT_JOURS`).
- Renseigne des valeurs par défaut cohérentes sur les cycles existants (`35H`, `39H`, `FORFAIT_JOURS`).
- Mets à jour le formulaire existant dans `Espace Paramétrage` (toujours dans `src/modules/gta/` pour l'instant) pour permettre d'éditer ces champs.
- Affiche l'horaire collectif du salarié (ex. `09h00 – 17h00 · Pause 60 min`) en rappel discret dans l'en-tête de l'**Espace Utilisateur** (et « Forfait 218 j — organisation autonome » pour un forfait jours) ainsi que dans **Infos utiles**.

---

### 2. Calcul automatique des jours de repos (JDR) pour le forfait jours
Revois le calcul annuel des JDR dans `src/modules/gta/donnees/reglesRepos.ts` et `repos.ts` pour utiliser la **formule légale dynamique par année civile** au lieu d'un nombre fixe :
```text
JDR = Jours calendaires de l'année (365 ou 366 si bissextile)
    − Week-ends réels de l'année (samedis + dimanches)
    − Jours fériés tombant un jour ouvré (lus depuis gta_jours_feries, hors samedi/dimanche)
    − Congés payés (25 jours ouvrés)
    − Forfait annuel du salarié (ex. 218 j depuis jours_forfait_annuel)
```
- Utilise un minimum de `0` (`Math.max(0, ...)`) et conserve la proratisation en base `365/366` en cas d'entrée ou de changement de cycle en cours d'année.
- Affiche le détail du calcul (année, jours calendaires, week-ends, fériés ouvrés, CP, forfait = X JDR) dans la carte du cycle `FORFAIT_JOURS` et en info-bulle discrète dans la carte JDR de l'Espace Utilisateur.
- Ajoute un avertissement discret précisant que cette formule s'applique au forfait temps plein (ex. 218 j).

---

### 3. Refonte ergonomique de l'Espace Utilisateur (LOT 1)
Réorganise `EspaceUtilisateur.tsx` dans cet ordre précis de haut en bas :
1. **En haut — Bandeau compact des compteurs (`Jauges.tsx`) :**
   - Rends les cartes compteurs (CP, RTT/JDR, Récupération, CET) nettement plus compactes (une seule ligne fine sur desktop) tout en conservant le bouton **« Transférer vers mon CET »** et l'indicateur de consommation.
2. **Au milieu — Planning interactif (`PlanningUtilisateur.tsx`) :**
   - Affiche juste au-dessus du planning une indication discrète : *« Cliquez sur un jour libre pour créer une demande, ou sur une demande en attente pour la consulter / l'annuler. »*
   - **Création directe depuis le planning :** cliquer sur une case de jour libre dans « Mon planning » ouvre la modale `Nouvelle demande` **pré-remplie** avec cette date (`date_debut` = `date_fin` = jour cliqué).
   - **Consultation / Annulation directe depuis le planning :** cliquer sur une case contenant une demande **`EN_ATTENTE`** ouvre une petite modale/popover affichant le motif, la période, le statut et un bouton **« Annuler la demande »** (branché sur l'action serveur d'annulation existante avec confirmation).
3. **En bas — Version écrite « Mes demandes » (`Historique.tsx`) :**
   - Conserve la liste chronologique écrite des demandes avec la recherche, les filtres de statut/mois et l'interrupteur des demandes annulées.

---

### 4. Liens Légifrance directement cliquables dans « Infos utiles »
Dans `src/modules/gta/donnees/infosUtiles.ts` et `composants/InfosUtiles.tsx` :
- Ajoute sur chaque règle juridique un champ `lienLegifrance` (`{ label, url }`) rendu en lien discret cliquable (`target="_blank" rel="noopener noreferrer"`) pointant vers l'article exact sur `legifrance.gouv.fr`.
- Liens officiels à utiliser :
  - **Cadres dirigeants (`L3111-2`) :** `https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006902439`
  - **Congés payés (`L3141-3`) :** `https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000033020826`
  - **Compte Épargne Temps (`L3151-2`) :** `https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000033022629`
- Pour les autres règles (durée légale 35h, durées maximales, repos quotidien 11h, repos hebdomadaire 35h), si tu ne peux pas vérifier l'ID `LEGIARTI` exact, utilise un lien de recherche officiel `https://www.legifrance.gouv.fr/search/code?tab_selection=code&query=...` plutôt que d'inventer un ID.

---

### 5. Fiche d'utilisation du module GTA uniquement (prête pour un futur chatbot)
- Crée `src/modules/gta/donnees/fichesUtilisation.ts` (format TypeScript typé : `id`, `module`, `onglet`, `rolesAutorises`, `objectif`, `actionsPrincipales[]`, `processEtapes[]`, `reglesCles[]`, `motsCles[]`) couvrant **uniquement le module GTA** :
  - Présentation générale du module **GTA**
  - `Espace Utilisateur` (compteurs, transfert CET, planning cliquable, pose/annulation, justificatifs)
  - `Espace Expert` (file de validation, planning d'équipe, variables, régularisations, exports CSV/PDF)
  - `Infos utiles` (guide RH, recherche, liens Légifrance)
  - `Espace Paramétrage` (en précisant son rôle temporaire en attendant son transfert dans le module global Paramétrage)
- Ajoute un petit bouton discret **« ? Fiche d'aide »** en haut de chaque onglet du module GTA qui ouvre un panneau latéral / modale affichant la fiche de l'onglet courant.
- Génère aussi le miroir lisible en Markdown : `docs/FICHES_UTILISATION_GTA.md`.

---

### 6. Vérification et journalisation
- Applique la migration (`npm run db:migrate`).
- Vérifie `npx tsc --noEmit` et `npm run lint` (sans erreur).
- Mets à jour `README.md` (formule dynamique JDR) et ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
- **Ne lance pas de navigateur automatique et ne fais aucun `git push`** : arrête-toi avec un résumé concis des fichiers modifiés pour que je puisse faire ma recette locale.
````

**Résumé :** migration `0040_gta_horaires_collectifs.sql` ; JDR calculés par `detailJdr` (9 j en 2026 au lieu de 12) ; nouveau bloc « Horaires collectifs & forfait annuel » dans l'Espace Paramétrage GTA, car le formulaire des cycles est déjà dans le module Paramétrage (non modifié).
Espace Utilisateur réordonné (compteurs compacts, planning cliquable via `DemandesInteractives`, « Mes demandes »), liens Légifrance, `fichesUtilisation.ts` et son miroir `docs/FICHES_UTILISATION_GTA.md`, bouton « Fiche d'aide », README.


## 117. 2026-12-19 — GTA : demande d'annulation, visite guidée et transfert du paramétrage

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés signature bleu/violet/magenta/corail/ambre, verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`db()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, requêtes SQL paramétrées `$1, $2`), applique les 3 correctifs suivants issus de la recette locale du module **GTA**.

**Périmètre autorisé uniquement :** `src/modules/gta/`, `src/modules/parametrage/`, `supabase/migrations/` (nouvelle migration numérotée après `0040`), `docs/FICHES_UTILISATION_GTA.md`, `README.md` et `HISTORIQUE_PROMPTS.md`.
**Interdiction absolue :** ne modifie aucun fichier interne de `src/modules/recrutement/`, `src/modules/administration-personnel/` ni du socle `src/core/`.

---

### 1. Flux de « Demande d'annulation » pour les congés déjà VALIDÉS (`Espace Utilisateur` & `Espace Expert`)
Un salarié ne peut pas supprimer unilatéralement une absence déjà `VALIDEE`, mais il doit pouvoir **demander son annulation** au manager / `RH_ADMIN` :
- **Base de données (si nécessaire, nouvelle migration `0041_...`)** : ajoute un statut ou des colonnes de suivi pour une demande d'annulation en cours (ex. `statut = 'ANNULATION_DEMANDEE'` ou `annulation_demandee_at` / `annulation_motif` sur `gta_demandes`, sans casser les requêtes existantes).
- **Côté salarié (`PlanningUtilisateur.tsx`, `DemandesInteractives.tsx`, `Historique.tsx`)** :
  - Clic sur une demande **`EN_ATTENTE`** : conserve la consultation et le bouton **« Annuler la demande »** (annulation directe).
  - Clic sur une demande **`VALIDEE`** (dans le planning **et** dans la liste écrite *Mes demandes*) : affiche une modale avec les détails de la demande, un champ motif d'annulation (optionnel) et un bouton **« Demander l'annulation »** qui passe la demande en attente de validation d'annulation et notifie le manager / `RH_ADMIN`.
  - Affiche un badge clair **« Annulation en attente »** sur le planning et dans *Mes demandes* tant que la demande n'est pas traitée.
- **Côté manager / `RH_ADMIN` (`Espace Expert > Validations`)** :
  - Fais remonter les demandes d'annulation dans la file de validation avec un badge distinct **« Demande d'annulation »**.
  - Deux actions serveur :
    - **Accepter l'annulation** : passe la demande à `ANNULEE` et **recrédite automatiquement** le compteur correspondant (CP / RTT / JDR / Récupération) dans la même transaction.
    - **Refuser l'annulation** : la demande redevient `VALIDEE` (sans toucher au compteur), avec conservation de la trace dans l'historique.

---

### 2. Tour guidé interactif (remplacement du panneau latéral « Fiche d'aide »)
Remplace le panneau latéral statique de droite par un **tour guidé interactif étape par étape** (façon tutoriel vidéo / spotlight) :
- **Mécanique UI** :
  - Clic sur le bouton **« ? Visite guidée »** (ou « ? Fiche d'aide ») en haut de la page : lance un overlay semi-transparent qui **met en surbrillance (`spotlight`) l'élément réel à l'écran** via des attributs `data-tour="..."` placés sur les blocs clés.
  - Bulle/carte flottante positionnée près de l'élément surligné avec : titre, explication concise, compteur d'étapes (`Étape X / N`), boutons **Précédent**, **Suivant**, **Passer (Skip)** et fermeture au clavier (`Échap`, `←`, `→`).
  - Scroll automatique fluide vers l'élément ciblé si nécessaire.
- **Scénario adapté dynamiquement au profil connecté** :
  - Salarié `35H` / `39H` : compteurs (CP, RTT, Récup, CET) → rappel horaire collectif → planning cliquable → *Mes demandes* → bouton *Nouvelle demande*.
  - Salarié `FORFAIT_JOURS` : met l'accent sur le compteur **JDR** (calcul légal dynamique) et la mention « organisation autonome ».
  - Profil sans compteurs (ex. stage/freelance) : saute automatiquement les étapes des jauges et du transfert CET.
  - Manager / `RH_ADMIN` : ajoute les étapes de l'**Espace Expert** (file de validation, planning d'équipe, exports).
- **Préparation chatbot** : conserve `src/modules/gta/donnees/fichesUtilisation.ts` et `docs/FICHES_UTILISATION_GTA.md` en base de connaissances structurée (ne pas les supprimer) et alimente les textes du tour guidé depuis cette source autant que possible.

---

### 3. Suppression de `Espace Paramétrage` dans GTA et migration complète vers `Paramétrage` (Admin uniquement)
- **Dans `src/modules/gta/`** :
  - Supprime complètement l'onglet interne **« Espace Paramétrage »** (de `Onglets.tsx`, `AccueilGta.tsx` et ses composants de paramétrage devenus obsolètes comme `HorairesCycles.tsx` une fois déplacés).
  - Si un utilisateur accède manuellement à `/gta?onglet=parametrage`, redirige-le vers `/parametrage?onglet=gta` s'il est `RH_ADMIN`, sinon vers `/gta`.
- **Dans `src/modules/parametrage/` (strictement réservé aux admins / `RH_ADMIN` côté serveur via `exigerUtilisateur`)** :
  - Vérifie que l'accès au module global `/parametrage` est bien bloqué côté serveur et masqué dans la navigation pour les non-admins.
  - Structure les onglets principaux de manière claire et lisible :
    - **Lot 1 · Entreprise**
    - **Lot 2 · GTA** (`/parametrage?onglet=gta`)
    - **Administration du personnel**
    - **Cybersécurité** (onglet existant ou placeholder propre si non encore développé, sans casser les autres onglets existants)
  - Dans **Lot 2 · GTA**, regroupe en 3 sous-onglets **tout** ce qui était dans le paramétrage GTA :
    1. **Cycles & Horaires collectifs** (`gta_cycles_travail` : heures hebdo, `heure_debut`, `heure_fin`, `pause_dejeuner_min`, plages fixes optionnelles, `jours_forfait_annuel`). Corrige l'affichage : pour le forfait jours, **n'affiche plus « 12 j » en dur** mais la formule légale dynamique (ex. `9 j` pour 2026). Corrige l'horaire par défaut du `39H` pour qu'il tombe juste sur **39 h / semaine** (ex. `08h30 – 17h18` avec `60 min` de pause).
    2. **Majorations heures sup** (`gta_regles_majoration`).
    3. **Jours fériés & ponts** (`gta_jours_feries`).

---

### 4. Vérification et journalisation
- Applique la migration éventuelle (`npm run db:migrate`).
- Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build` (sans erreur).
- Mets à jour `README.md`, `docs/FICHES_UTILISATION_GTA.md` et ajoute l'entrée correspondante dans `HISTORIQUE_PROMPTS.md`.
- **Ne fais aucun `git push`** : arrête-toi avec un résumé concis des fichiers modifiés et des points à tester en local.
````

**Résumé :** migration `0041_gta_annulations_et_parametrage.sql` (table `gta_annulations`, 39H à 08h30 – 17h18) ; annulation d'une absence validée demandée par le salarié, acceptée (compteur recrédité) ou refusée dans l'Espace Expert (`actionsAnnulation.ts`).
« Espace Paramétrage » retiré de la GTA et déplacé dans Paramétrage > Lot 2 · GTA (3 sous-onglets, onglet Cybersécurité réservé) ; `VisiteGuidee.tsx` remplace `FicheAide.tsx` ; README et fiches d'utilisation à jour.


## 118. 2026-12-19 — GTA : annulation partielle d'une demande validée et onglets du Paramétrage allégés

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida et les conventions du dépôt (`db()`, `exigerUtilisateur()`, requêtes SQL paramétrées), applique deux ajustements ciblés :

**Périmètre autorisé uniquement :** `src/modules/gta/`, `src/modules/parametrage/`, `supabase/migrations/` (si besoin d'une migration `0042_...`), `README.md` et `HISTORIQUE_PROMPTS.md`.

### 1. Alléger les onglets de `Paramétrage`
- Dans `src/modules/parametrage/`, retire les préfixes **`Lot 1 ·`** et **`Lot 2 ·`** des libellés d'onglets pour ne garder que les noms courts et propres : **Entreprise**, **GTA**, **Administration du personnel**, **Cybersécurité** (sans casser les URLs existantes comme `?onglet=gta`).

### 2. Permettre l'annulation partielle d'une demande validée (un ou plusieurs jours)
- **Table `gta_annulations` (migration `0042_...` si nécessaire)** : ajoute une colonne `jours_cibles` (`date[] null` ou `jsonb null`) : `null` = annulation totale de la demande ; liste de dates = annulation partielle des seuls jours sélectionnés.
- **Modale salarié (`ActionsAnnulation.tsx`, `PlanningUtilisateur.tsx`, `DemandesInteractives.tsx`)** :
  - Pour une demande **`VALIDEE` de plusieurs jours ouvrés**, affiche un sélecteur simple : **« Toute la demande »** (par défaut) ou **« Certains jours seulement »**.
  - En mode partiel, affiche des cases à cocher pour chaque jour ouvré de la période (en pré-cochant le jour sur lequel le salarié a cliqué dans le planning, s'il vient du planning) et le nombre de jours qui seront retirés.
  - Sur le planning, n'affiche le badge **« Annulation en attente »** que sur les jours concernés par la demande d'annulation.
- **Validation Manager / RH (`actionsAnnulation.ts`, `FileValidation.tsx`)** :
  - Affiche clairement dans la file de validation si la demande est **totale** ou **partielle** (avec la liste des jours concernés).
  - Si **acceptée** en mode partiel : ne recrédite **que les jours retirés**, et met à jour la demande d'origine (recalcul de `date_debut`/`date_fin` si jours en bordure, ou découpage propre en 2 demandes `VALIDEE` si des jours sont retirés au milieu de la période), le tout dans la même transaction.
  - Si **refusée** : ne modifie rien et conserve la trace dans l'historique.

### 3. Vérification
- Applique la migration si créée (`npm run db:migrate`).
- Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build` sans erreur.
- Mets à jour `HISTORIQUE_PROMPTS.md`. Ne fais aucun `git push`.
````

**Résumé :** migration `0042_gta_annulations_partielles.sql` (`jours_cibles`) ; choix « Toute la demande » / « Certains jours seulement », badge limité aux jours concernés, file de validation totale / partielle, recrédit des seuls jours retirés et découpage de la demande (`annulation.ts`, `actionsAnnulation.ts`).
Onglets du Paramétrage renommés « Entreprise » et « GTA » (adresses inchangées) ; README et `fichesUtilisation.ts` à jour.


## 119. 2026-12-19 — GTA : régénération des fiches d'utilisation

````text
Oui, régénère docs/FICHES_UTILISATION_GTA.md à partir de src/modules/gta/donnees/fichesUtilisation.ts pour qu'il soit à jour (onglet GTA sans « Lot 2 · » et annulation partielle). Ne fais toujours aucun git push.
````

**Résumé :** `docs/FICHES_UTILISATION_GTA.md` régénéré depuis `fichesUtilisation.ts` : onglet « Paramétrage > GTA » et annulation partielle.
Aucun fichier de code modifié.


## 120. 2026-12-19 — GTA : retrait d'une demande d'annulation en attente

````text
En respectant la charte graphique « Aurore Numérique » et les conventions du dépôt (`db()`, `exigerUtilisateur()`, requêtes SQL paramétrées), ajoute la possibilité pour un salarié de **retirer sa demande d'annulation** tant qu'elle est encore en attente.

**Périmètre autorisé uniquement :** `src/modules/gta/` (plus `docs/FICHES_UTILISATION_GTA.md` et `HISTORIQUE_PROMPTS.md`).

### Ce qu'il faut faire
- **Action serveur (`actionsAnnulation.ts`)** : ajoute une action `retirerDemandeAnnulation` (réservée au propriétaire de la demande, vérifié via `exigerUtilisateur()`). Elle doit passer la ligne correspondante dans `gta_annulations` à `ANNULEE` / `RETIREE` (ou la supprimer proprement si la contrainte de statut ne le prévoit pas, afin d'éviter une migration inutile) uniquement si elle est encore en attente — sans toucher à la demande d'origine ni aux compteurs.
- **Interface salarié (`DemandesInteractives.tsx`, `PlanningUtilisateur.tsx`, `Historique.tsx`)** : lorsque le salarié clique sur un jour ou une demande affichant **« Annulation en attente »** (annulation totale ou partielle), affiche les jours concernés et un bouton **« Retirer la demande d'annulation »** avec confirmation.
- **Côté Manager / RH (`FileValidation.tsx`)** : une demande d'annulation retirée disparaît automatiquement de la file de validation.
- **Vérification** : vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`, puis ajoute l'entrée dans `HISTORIQUE_PROMPTS.md` (sans `git push`).
````

**Résumé :** action `retirerDemandeAnnulation` (ligne en attente supprimée, sans migration) ; jours concernés et bouton « Retirer la demande d'annulation » avec confirmation dans la consultation, ouverte depuis le planning ou « Mes demandes ».
La file de validation se met à jour sans modification de `FileValidation.tsx` ; `fichesUtilisation.ts` et `docs/FICHES_UTILISATION_GTA.md` complétés.


## 121. 2026-12-19 — Commit et push de la mise à jour GTA et Paramétrage

````text
Fais un bilan rapide de `git status` pour vérifier qu'aucun fichier sensible (`.env.local`, fichiers temporaires) n'est inclus, puis prépare et exécute le commit et le push de la mise à jour GTA & migration vers Paramétrage (migrations 0040 à 0042, entrées HISTORIQUE_PROMPTS.md jusqu'à la dernière).

Message de commit suggéré :
`feat(gta): horaires collectifs, JDR dynamique, annulation partielle/retrait, visite guidée et migration vers Paramétrage`

Affiche le hash du commit et la confirmation du push à la fin.
````

**Résumé :** contrôle des fichiers à inclure (aucun secret ni fichier temporaire), puis commit et push sur `main` des entrées 115 à 121.
Aucun fichier de code modifié.


## 122. 2026-12-19 — Entretiens & Performance : Lot 1 (socle, paramétrage, campagnes)

(Premier envoi tronqué au milieu de la table 3 ; prompt complet renvoyé ensuite, reproduit ici.)

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`db()` et `enTransaction()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, `creerAlerte()` de `@/core/alertes`, `OngletsHorizontaux` de `@/core/navigation/`, helpers de `@/core/outils`, requêtes SQL paramétrées `$1, $2`), implémente le **Lot 1** du module **Entretiens & Performance**.

---

### PÉRIMÈTRE STRICT (à respecter à la lettre)
- **Fichiers/dossiers AUTORISÉS uniquement :**
  - `src/modules/entretiens/` *(nouveau module isolé)*
  - `src/app/(app)/entretiens/` *(nouvelle route)*
  - `src/modules/parametrage/` *(uniquement pour ajouter l'onglet `Entretiens & Performance` et ses actions/lectures dédiées, sans modifier les onglets existants)*
  - `src/core/navigation/menu.ts` *(uniquement pour déclarer l'entrée de menu `Entretiens & Performance`)*
  - `supabase/migrations/0043_entretiens_socle.sql` *(nouvelle migration rejouable)*
  - `HISTORIQUE_PROMPTS.md`
- **INTERDICTION ABSOLUE de modifier :**
  - `src/modules/gta/`, `src/modules/administration-personnel/`, `src/modules/recrutement/`, `src/modules/communication/`, `src/modules/vue-globale/`
  - Tout autre fichier de `src/core/` (`auth`, `db`, `alertes`, `home`, `layout`, `outils`)
  - Les migrations existantes `0001` à `0042`
  - `public.collaborateurs` (lecture seule uniquement, aucune modification de schéma)
  - `package.json` / `package-lock.json` *(aucune nouvelle dépendance pour ce Lot 1)*
  - `.env.local`
- **Règle d'or :** ne fais **aucun** `git commit`, **aucun** `git push`, et ne lance **pas** de navigateur automatique.

---

### 1. Migration SQL rejouable (`supabase/migrations/0043_entretiens_socle.sql`)
- Active `enable row level security` et `revoke all` sur toutes les nouvelles tables (même convention que les migrations précédentes), et utilise `IF NOT EXISTS` / `ON CONFLICT DO NOTHING` pour rester rejouable.
- Crée les 8 tables suivantes liées à `public.collaborateurs(id_collaborateur)` :
  1. `entretiens_parametres` (singleton `id = 1`) : `echelle_max` (défaut `5`), `mapping_sur_10` (`boolean default true`), `libelles_notes_json` (1 à 5), `libelles_eval_globale_json` (5 niveaux : *Insuffisant, À améliorer, Atteint, Dépasse les attentes, Exceptionnel*), `seuils_9box_json` (performance 1–5 → Faible/Moyen/Élevé, potentiel 1–3), `delai_parcours_initial_mois` (`12`), `delai_parcours_periodique_ans` (`4`), `delai_etat_lieux_ans` (`8`), `updated_at`.
  2. `entretiens_competences_ref` : `id`, `code` (unique), `libelle`, `famille`, `actif` (`boolean default true`), `created_at`.
  3. `entretiens_campagnes` : `id`, `nom`, `type_campagne` (`'ANNUEL' | 'PARCOURS_PRO' | 'MI_ANNEE'`), `date_debut`, `date_cloture`, `population_type` (`'TOUS' | 'SERVICE' | 'CONTRAT'`), `population_valeur` (nullable), `statut` (`'BROUILLON' | 'OUVERTE' | 'CLOTUREE'`), `id_createur`, `created_at`.
  4. `entretiens_dossiers` : `id`, `id_campagne`, `id_collaborateur`, `id_manager_evaluateur` (nullable), `statut` (`'BROUILLON' | 'EN_COURS' | 'SOUMIS' | 'SIGNE'`), `bilan_manager`, `bilan_collaborateur`, `souhaits_mobilite`, `souhaits_formation`, `souhaits_evolution`, `note_globale` (1–5 nullable), `commentaire_collaborateur`, `vu_collaborateur_le`, `finalise_manager_le`, `updated_at`, contrainte unique `(id_campagne, id_collaborateur)`.
  5. `entretiens_notes_competences` : `id`, `id_entretien`, `id_competence`, `note_brute` (1–5), `echelle_ref` (défaut `5`), `note_sur_10` (normalisée : `note_brute * 2` quand `echelle_ref = 5`, pour compatibilité future avec Formation/Recrutement), `commentaire`, contrainte unique `(id_entretien, id_competence)`.
  6. `entretiens_objectifs` : `id`, `id_entretien`, `intitule`, `indicateur`, `echeance`, `poids_pct` (numeric), `statut` (`'NON_DEMARRE' | 'EN_COURS' | 'ATTEINT' | 'NON_ATTEINT'`), `commentaire`, `updated_at`.
  7. `entretiens_objectifs_suivi` : `id`, `id_objectif`, `id_auteur`, `statut`, `commentaire`, `created_at`.
  8. `entretiens_potentiels` : `id`, `id_collaborateur` (unique), `potentiel` (check 1 à 3), `motif`, `id_rh`, `updated_at`.
- **Jeu de données de démo (seed idempotent)** :
  - Quelques compétences de base dans `entretiens_competences_ref` réparties par famille.
  - 3 campagnes clôturées historiques + dossiers `SIGNE` pour 2 salariés du service `VENTES` (pour préparer la comparaison historique du Lot 3).
  - Potentiels (1 à 3) pré-remplis dans `entretiens_potentiels` pour les salariés actifs du service `VENTES`.

---

### 2. Nouvel onglet `Paramétrage > Entretiens & Performance` (`RH_ADMIN` uniquement)
- Ajoute l'onglet **`Entretiens & Performance`** (`?onglet=entretiens`) dans `src/modules/parametrage/`, sans renommer ni modifier les onglets existants (`Entreprise`, `GTA`, `Administration du personnel`, `Cybersécurité`, `Historique`).
- Permet à `RH_ADMIN` de gérer :
  1. Le référentiel `entretiens_competences_ref` (ajout, renommage, famille, activation/désactivation sans suppression physique).
  2. Les libellés de l'échelle 1–5 et de l'évaluation globale, ainsi que le flag `mapping_sur_10`.
  3. Les seuils de la matrice **9-box**.
  4. Les délais légaux de l'**entretien de parcours professionnel** (1 an / 4 ans / 8 ans — C. trav., art. L6315-1, loi n° 2025-989 du 24/10/2025).
- Trace chaque modification dans `parametrage_historique` si le helper existe déjà dans `src/modules/parametrage/`.

---

### 3. Module `src/modules/entretiens/` — Lot 1 (Navigation & Campagnes 8.1)
- Déclare l'entrée `Entretiens & Performance` (`/entretiens`) dans `src/core/navigation/menu.ts`.
- Utilise `OngletsHorizontaux` avec affichage filtré par rôle **côté serveur** :
  - `COLLABORATEUR` : `Mes entretiens` *(placeholder propre prêt pour Lot 2)*
  - `MANAGER` : `Mes entretiens` + `Mon équipe` *(liste des entretiens de ses subordonnés directs `id_manager`)*
  - `RH_ADMIN` : `Mes entretiens` + `Mon équipe` + `Campagnes` *(actif par défaut pour RH_ADMIN)*
- **Écran `Campagnes` (`RH_ADMIN` uniquement)** :
  - Création d'une campagne : nom (ex. *Entretien annuel 2027*), type (`ANNUEL` / `PARCOURS_PRO` / `MI_ANNEE`), dates début/clôture, population cible (`TOUS` / par `code_service` / par `type_contrat`).
  - **Génération automatique** (dans `enTransaction()`) d'un dossier `entretiens_dossiers` au statut `BROUILLON` par salarié actif de la population cible, avec son `id_manager` comme évaluateur.
  - **Signalement parcours pro** (si `type_campagne = 'PARCOURS_PRO'`) : badge visuel sur les salariés dont l'entretien est dû (1re année d'embauche ou dernier entretien `PARCOURS_PRO` > 4 ans).
  - **Tableau de suivi** : `% complété`, nombre par statut (`BROUILLON` / `EN_COURS` / `SOUMIS` / `SIGNE`), liste des retardataires.
  - **Bouton « Relancer »** : envoie une alerte via `creerAlerte()` (`niveau: "ORANGE"`, lien vers `/entretiens`) au manager évaluateur concerné.

---

### 4. Sécurité & Vérifications finales
- Vérifie le rôle (`exigerUtilisateur()`) **côté serveur** sur chaque page et chaque Server Action (aucun accès aux campagnes ni à `Paramétrage` pour un `COLLABORATEUR` ou `MANAGER`).
- **Ne développe pas encore** le formulaire 5 sections, le workflow de signature, l'export PDF ni la matrice 9-box *(Lots 2 et 3)*.
- Exécute : `npm run db:migrate` (ou applique uniquement `0043` si le rejeu complet échoue), `npx tsc --noEmit` et `npm run lint`.
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
- Termine par un résumé concis des fichiers créés/modifiés et **arrête-toi sans commiter ni pousser**.
````

**Résumé :** migration `0043_entretiens_socle.sql` (8 tables, démo, colonne `rubrique` du journal), module `src/modules/entretiens/` (campagnes, suivi, relance, « Mon équipe »), route `/entretiens` et entrée de menu.
Paramétrage : onglet « Entretiens & Performance » (compétences, échelles, seuils 9-box, délais légaux), journalisé dans l'Historique.


## 123. 2026-12-19 — Entretiens & Performance : Lot 2 (formulaire, signature, PDF, clôture)

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`db()` et `enTransaction()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, `creerAlerte()` de `@/core/alertes`, `jspdf` et `jspdf-autotable` déjà installés, requêtes SQL paramétrées `$1, $2`), implémente le **Lot 2** du module **Entretiens & Performance**.

---

### PÉRIMÈTRE STRICT (à respecter à la lettre)
- **Fichiers/dossiers AUTORISÉS uniquement :**
  - `src/modules/entretiens/`
  - `src/app/(app)/entretiens/` *(incluant la nouvelle route dynamique d'un dossier, ex. `/entretiens/[id]`)*
  - `HISTORIQUE_PROMPTS.md`
- **INTERDICTION ABSOLUE de modifier :**
  - `src/modules/gta/`, `src/modules/administration-personnel/`, `src/modules/recrutement/`, `src/modules/communication/`, `src/modules/vue-globale/`, `src/modules/parametrage/`
  - Tout fichier de `src/core/` (`auth`, `db`, `alertes`, `home`, `layout`, `navigation`, `outils`)
  - Les migrations `0001` à `0043` *(aucune nouvelle migration nécessaire sauf blocage réel : le schéma `0043` couvre déjà le Lot 2)*
  - `package.json` / `package-lock.json` *(réutilise `jspdf` et `jspdf-autotable` déjà présents)*
  - `.env.local`
- **Règle d'or :** ne fais **aucun** `git commit`, **aucun** `git push`, et ne lance **pas** de navigateur automatique.

---

### 1. Ouverture des dossiers & liste `Mes entretiens`
- **Onglet `Mes entretiens` (tous les rôles)** : remplace le placeholder par la vraie liste des dossiers `entretiens_dossiers` du collaborateur connecté (campagne, type, date de clôture, évaluateur, statut), avec bouton d'ouverture vers `/entretiens/[id]`.
- **Onglet `Mon équipe` (managers & évaluateurs)** : chaque ligne devient cliquable pour ouvrir `/entretiens/[id]`.
- **Contrôle d'accès serveur strict sur `/entretiens/[id]`** :
  - Autorisé uniquement au **collaborateur concerné**, à son **évaluateur (`id_manager_evaluateur`)** ou à **`RH_ADMIN`**.
  - Tout autre utilisateur est redirigé vers `/entretiens` (ou refus 403 propre).

---

### 2. Formulaire d'entretien en 5 sections (`/entretiens/[id]`)
Un manager doit pouvoir compléter l'intégralité de l'entretien **sans quitter la page**.

| Section | Contenu | Éditable par |
|---|---|---|
| **1 — Bilan de l'année** | Texte libre manager (`bilan_manager`) + texte libre collaborateur (`bilan_collaborateur`) | Chacun son champ |
| **2 — Compétences** | Liste des compétences actives de `entretiens_competences_ref` : note **1 à 5** (avec les libellés issus de `entretiens_parametres`) + commentaire | Manager uniquement |
| **3 — Objectifs N+1** | **3 à 5 objectifs** : intitulé, indicateur, échéance, **poids en %** (somme affichée en temps réel, **contrôle strict `= 100 %`** avant soumission) | Manager uniquement |
| **4 — Souhaits d'évolution** | Mobilité interne, formation souhaitée, évolution de poste | Collaborateur uniquement |
| **5 — Évaluation globale** | Note **1 à 5** (libellés issus de `entretiens_parametres` : *Insuffisant* → *Exceptionnel*) | Manager uniquement |

- Enregistrement en base dans `entretiens_dossiers`, `entretiens_notes_competences` (en recalculant automatiquement `note_sur_10` si `mapping_sur_10 = true`) et `entretiens_objectifs`.
- Passage automatique de `BROUILLON` → `EN_COURS` dès la première sauvegarde.

---

### 3. Workflow de validation & signature (8.3)
- **Soumission par le manager** :
  - Bloque la soumission côté client **et** côté serveur si :
    - Moins de 3 ou plus de 5 objectifs,
    - La **somme des poids des objectifs ≠ 100 %**,
    - L'évaluation globale ou le bilan manager est vide.
  - Passe le dossier à `SOUMIS` et envoie une alerte via `creerAlerte()` (niveau `ORANGE`, origine `ADP`, lien `/entretiens/[id]`) au collaborateur.
- **Complément & validation par le collaborateur** :
  - Le collaborateur ne peut **jamais** modifier les notes, objectifs, bilan manager ni évaluation globale (contrôlé côté serveur !).
  - Il complète son bilan (section 1), ses souhaits d'évolution (section 4) et son `commentaire_collaborateur`, puis clique sur **« Vu et pris connaissance »** (`vu_collaborateur_le = now()`).
- **Finalisation par le manager** :
  - Bouton **« Finaliser »** (`finalise_manager_le = now()`).
- **Verrouillage définitif `SIGNE`** :
  - Dès que `vu_collaborateur_le` **et** `finalise_manager_le` sont tous les deux renseignés, le dossier passe automatiquement en statut **`SIGNE`**, devient **strictement non modifiable** (UI en lecture seule + refus serveur sur toute mutation), et déclenche une alerte `VERT` via `creerAlerte()` aux deux parties.

---

### 4. Export PDF officiel & clôture de campagne
- **Export PDF officiel** (bouton disponible sur tout dossier `SIGNE`, avec `jspdf` + `jspdf-autotable`) :
  - Mise en page propre et signable (en-tête Leonida, infos campagne / collaborateur / évaluateur / dates, les 5 sections complètes avec notes sur 5 et tableau des objectifs totalisant 100 %, bloc de double validation avec dates/heures exactes et mention « Signé électroniquement »).
- **Bouton « Clôturer la campagne »** (`RH_ADMIN` uniquement, sur l'onglet `Campagnes`) :
  - Permet de passer une campagne `OUVERTE` au statut `CLOTUREE` (avec confirmation).

---

### 5. Vérifications finales
- Exécute : `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
- Termine par un résumé concis des fichiers créés/modifiés et **arrête-toi sans commiter ni pousser**.
````

**Résumé :** page `/entretiens/[id]` (5 sections, accès et saisie par rôle revérifiés côté serveur), soumission, double validation, verrouillage `SIGNE` et alertes ; listes « Mes entretiens » et « Mon équipe » reliées aux dossiers.
PDF officiel des dossiers signés et clôture d'une campagne par RH_ADMIN. Uniquement `src/modules/entretiens/` et `src/app/(app)/entretiens/`, sans migration.

## 124. 2026-12-19 — Entretiens & Performance : Lot 3 (suivi des objectifs, évolution, 9-box, évaluateurs)

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`db()` et `enTransaction()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, `creerAlerte()` de `@/core/alertes`, `OngletsHorizontaux` de `@/core/navigation/`, helpers de `@/core/outils`, requêtes SQL paramétrées `$1, $2`), implémente le **Lot 3** du module **Entretiens & Performance**.

---

### PÉRIMÈTRE STRICT (à respecter à la lettre)
- **Fichiers/dossiers AUTORISÉS uniquement :**
  - `src/modules/entretiens/`
  - `src/app/(app)/entretiens/`
  - `HISTORIQUE_PROMPTS.md`
- **INTERDICTION ABSOLUE de modifier :**
  - `src/modules/gta/`, `src/modules/administration-personnel/`, `src/modules/recrutement/`, `src/modules/communication/`, `src/modules/vue-globale/`, `src/modules/parametrage/`
  - Tout fichier de `src/core/` (`auth`, `db`, `alertes`, `home`, `layout`, `navigation`, `outils`)
  - Les migrations `0001` à `0043` *(aucune nouvelle migration nécessaire : `entretiens_objectifs_suivi`, `entretiens_potentiels` et les 3 campagnes historiques de démo sont déjà en place dans la `0043`)*
  - `package.json` / `package-lock.json`
  - `.env.local`
- **Règle d'or :** ne fais **aucun** `git commit`, **aucun** `git push`, et ne lance **pas** de navigateur automatique.

---

### 1. Suivi des objectifs en cours d'année (`entretiens_objectifs_suivi`)
- Sur un dossier `SIGNE` (`/entretiens/[id]`), les sections 1 à 5 restent **strictement verrouillées**, mais la section **3 — Objectifs N+1** propose un panneau de suivi continu :
  - Ajout d'un point d'avancement sur un objectif : choix du statut (`NON_DEMARRE` / `EN_COURS` / `ATTEINT` / `NON_ATTEINT`) + commentaire horodaté dans `entretiens_objectifs_suivi`, avec mise à jour du statut courant sur `entretiens_objectifs`.
  - **Droits serveur** : réservé au **collaborateur concerné**, à son **évaluateur (`id_manager_evaluateur`)** ou à **`RH_ADMIN`**.
  - Affichage de l'historique chronologique des points de suivi sous chaque objectif.

---

### 2. Comparaison historique multi-années (dans `/entretiens/[id]` et/ou vue dédiée)
- Pour le collaborateur d'un dossier, affiche un bloc **« Évolution & historique »** comparant ses entretiens `SIGNE` précédents (les 3 campagnes historiques de démo `2023`, `2024`, `2025` pour les salariés concernés du service `Ventes`, plus `2027` une fois signé) :
  - **Tableau / courbe lisible** de la `note_globale` sur 5 (avec indication `/10` si `mapping_sur_10 = true`) année par année.
  - **Évolution par compétence** : note de chaque compétence sur les dernières campagnes clôturées, avec indicateur visuel de tendance (`↗`, `→`, `↘`).
  - **Rappel des objectifs** de la dernière campagne signée et leur statut final.
- **Droits serveur** : visible uniquement par les personnes autorisées à ouvrir le dossier du collaborateur (collaborateur lui-même, son évaluateur ou `RH_ADMIN`).

---

### 3. Matrice 9-box & gestion des potentiels (`RH_ADMIN` uniquement)
- Ajoute un onglet **`9-box & Talents`** dans `AccueilEntretiens` (`?onglet=9box`), **visible et accessible uniquement par `RH_ADMIN`** (refus serveur strict pour `MANAGER` et `COLLABORATEUR`).
- **Grille 3 × 3 interactive (Performance × Potentiel)** :
  - Axe horizontal **Performance** (Faible / Moyen / Élevé) calculé dynamiquement à partir de la **dernière `note_globale` signée** du collaborateur et des seuils configurés dans `entretiens_parametres.seuils_9box_json`.
  - Axe vertical **Potentiel** (1 Faible / 2 Moyen / 3 Élevé) lu depuis `entretiens_potentiels`.
  - Filtres par **service** (`code_service`) et par **campagne** (ou « dernière note signée »).
  - Chaque case affiche le compteur de salariés et les badges cliquables ; un salarié sans note signée ou sans potentiel est listé à part dans une section **« À positionner »**.
- **Édition du potentiel (`RH_ADMIN` uniquement)** :
  - Clic sur un collaborateur → panneau latéral ou modale pour définir/modifier `potentiel` (`1` à `3`) et `motif` (enregistré dans `entretiens_potentiels` avec `id_rh` et `updated_at`), avec mise à jour immédiate de la grille 9-box.

---

### 4. Bonus ciblé : désignation d'évaluateur pour les dossiers orphelins (`RH_ADMIN` uniquement)
- Dans l'onglet **`Campagnes`**, pour tout dossier dont `id_manager_evaluateur` est `NULL` (ex. collaborateur sans manager comme `1094`) ou dont le manager est inactif, affiche un sélecteur simple permettant à `RH_ADMIN` d'assigner un évaluateur actif sur ce dossier (contrôle serveur `RH_ADMIN` uniquement, refusé si le dossier est `SIGNE` ou la campagne `CLOTUREE`).

---

### 5. Vérifications finales
- Exécute : `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Teste les droits serveur et les mutations critiques dans une transaction annulée (suivi objectif, refus hors rôle, refus 9-box pour non-RH, mise à jour potentiel, assignation évaluateur).
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
- Termine par un résumé concis des fichiers créés/modifiés et **arrête-toi sans commiter ni pousser**.
````

**Résumé :** suivi horodaté des objectifs sur un dossier signé (collaborateur, évaluateur, RH_ADMIN), bloc « Évolution & historique » (courbe, notes et tendances par compétence, derniers objectifs), onglet « 9-box & Talents » avec saisie du potentiel (RH_ADMIN).
Désignation d'un évaluateur pour les dossiers orphelins dans « Campagnes ». Uniquement `src/modules/entretiens/`, sans migration.

## 125. 2026-12-19 — Entretiens & Performance : visite guidée et fiches d'utilisation

````text
Je souhaite ajouter une visite guidée interactive (mode spotlight étape par étape) sur mon module **Entretiens & Performance** (`src/modules/entretiens/`), exactement sur le même principe et la même charte visuelle que celle déjà présente dans le module GTA (`src/modules/gta/composants/VisiteGuidee.tsx`).

### Périmètre strict
- **Fichiers/dossiers AUTORISÉS uniquement :**
  - `src/modules/entretiens/`
  - `docs/FICHES_UTILISATION_ENTRETIENS.md` *(nouveau miroir lisible)*
  - `HISTORIQUE_PROMPTS.md`
- **INTERDICTION ABSOLUE de modifier :**
  - `src/modules/gta/` *(lecture seule uniquement, pour s'inspirer de `VisiteGuidee.tsx`)*
  - Tout autre module (`administration-personnel`, `recrutement`, `communication`, `vue-globale`, `parametrage`)
  - `src/core/`, les migrations `0001` à `0043`, `package.json` / `package-lock.json`, `.env.local`
- **Aucun** `git commit`, **aucun** `git push`, et ne lance **pas** de navigateur automatique.

### Consignes
1. **Composant `VisiteGuidee.tsx` dans `src/modules/entretiens/composants/`** : inspire-toi uniquement du fonctionnement et du design de celui de GTA : overlay semi-transparent, mise en surbrillance de l'élément réel via des attributs `data-tour="..."`, carte flottante avec titre, explication concise, compteur `Étape X / N`, boutons `Précédent` / `Suivant` / `Passer`, navigation clavier `←`, `→`, `Échap`, compatible mode clair et sombre.
2. **Base de connaissances prête pour le futur chatbot** : crée un fichier typé `src/modules/entretiens/donnees/fichesUtilisation.ts` décrivant le rôle du module, de chaque onglet (`Mes entretiens`, `Mon équipe`, `Campagnes`, `9-box & Talents`) ainsi que de la page dossier `/entretiens/[id]` (formulaire 5 sections, workflow de signature, suivi des objectifs, évolution & historique, export PDF), les actions possibles et les étapes clés — et alimente les textes de la visite guidée depuis ce fichier. Génère aussi son miroir lisible dans `docs/FICHES_UTILISATION_ENTRETIENS.md`.
3. **Adaptation au profil** : filtre dynamiquement les étapes de la visite selon le rôle de l'utilisateur connecté (`COLLABORATEUR`, `MANAGER` / salarié encadrant, `RH_ADMIN`) pour ne montrer que les zones auxquelles il a réellement accès (sans jamais cibler un onglet absent du DOM).
4. **Intégration UI** : ajoute un bouton discret **`? Visite guidée`** en haut de la page principale `Entretiens & Performance` (`AccueilEntretiens`) pour lancer la visite à tout moment. Ajoute les attributs `data-tour="..."` nécessaires dans les composants existants du module.
5. **Vérifications finales** : exécute `npx tsc --noEmit`, `npm run lint` et `npm run build`, ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`, puis fais un résumé concis des fichiers créés/modifiés sans commiter ni pousser.
````

**Résumé :** bouton « Visite guidée » sur l'accueil des entretiens, visite pas à pas filtrée selon les onglets du profil, et repères `data-tour` dans les composants du module.
Textes issus de `donnees/fichesUtilisation.ts` (base du futur chatbot), avec son miroir `docs/FICHES_UTILISATION_ENTRETIENS.md`.

## 126. 2026-12-19 — Entretiens & Performance : jeu de démonstration de l'équipe Informatique

````text
Génère un jeu de données de démonstration idempotent pour le module **Entretiens & Performance**, afin de peupler la matrice **9-box & Talents** et l'historique de tendances sur toute l'équipe **Informatique** (vérifie d'abord le `code_service` exact en base).

### Contraintes strictes
- **Ne modifie aucune migration existante (`0001` à `0043`)** et ne touche à aucun autre module que `src/modules/entretiens/` si besoin.
- Crée un script SQL de démo séparé et rejouable (ex. `supabase/seeds/entretiens_demo_equipe_it.sql`, sans créer de migration numérotée `0044+` pour éviter toute collision).
- Utilise uniquement les **collaborateurs actifs réellement présents** dans ce service en base, avec leurs managers réels comme évaluateurs.
- **Aucun** `git commit`, **aucun** `git push`.

### Contenu à générer (contexte entreprise agroalimentaire)
1. **Campagne clôturée de démo** (ex. *Entretien annuel 2026 — démo IT*, statut `CLOTUREE`) avec dossiers `SIGNE` pour tous les salariés actifs du service ciblé, plus **une campagne `2025`** pour 2 ou 3 d'entre eux afin d'illustrer la courbe et les flèches de tendance (`↗`, `→`, `↘`).
2. **Répartition réaliste dans la matrice 9-box** (avec notes globales variées de `1` à `5` et potentiels `1` à `3` dans `entretiens_potentiels`, chacun avec un `motif` RH crédible) : couvre un maximum des 9 cases (*Talent clé*, *Expert reconnu*, *Très performant*, *Fort potentiel*, *Contributeur solide*, *Contributeur fiable*, *Potentiel à révéler*, *Performance à redresser*, *À accompagner*).
3. **Notes de compétences** (`note_brute` 1–5 + `note_sur_10` = `note_brute * 2`) et **objectifs** (3 à 4 objectifs totalisant exactement `100 %`, avec quelques points dans `entretiens_objectifs_suivi`) ancrés dans l'**IT agroalimentaire** : ERP & traçabilité des lots, EDI grande distribution, cybersécurité industrielle (OT), capteurs chaîne du froid / IoT, support usine, conformité qualité (IFS/BRC).
4. **Exécute le script en base** (sans casser les données déjà créées sur `Ventes`), vérifie les compteurs de la 9-box via une requête SQL de lecture, et fais-moi un récapitulatif court des profils placés dans chaque case.
````

**Résumé :** script rejouable `supabase/seeds/entretiens_demo_equipe_it.sql` (hors migrations), exécuté en base : 14 entretiens signés 2026 et 3 de 2025, notes, objectifs, suivis et potentiels du service IT.
Les 9 cases de la matrice sont occupées ; aucune donnée d'un autre service ni aucun fichier de module n'est modifié.

## 127. 2026-12-19 — Entretiens & Performance : correctifs visuels de la visite guidée

````text
Corrige 3 petits défauts visuels observés en recette vidéo sur la visite guidée de `Entretiens & Performance` (`src/modules/entretiens/composants/VisiteGuidee.tsx`).

### Périmètre strict
- **Fichier AUTORISÉ uniquement :** `src/modules/entretiens/composants/VisiteGuidee.tsx` *(et `HISTORIQUE_PROMPTS.md` pour la trace)*
- Ne modifie aucun autre module, ni `src/core/`, ni les migrations, ni la base. Aucun `git commit`, aucun `git push`.

### Correctifs demandés
1. **Compteur `Étape X / N` stable** : ne fais pas varier `N` brutalement (`11` → `12` → `10`) au fil des transitions d'onglet. Calcule la liste effective des étapes une fois pour le rôle (ou n'incrémente/affiche que les étapes réellement présentes dans la navigation, sans recalcul intempestif pendant le rendu d'un autre onglet).
2. **Transition propre entre onglets** : quand une étape cible un élément situé sur un autre onglet (ex. *« Créer une campagne »* depuis `Mon équipe`), attends que le changement d'onglet soit effectif et que l'élément `[data-tour="..."]` soit monté dans le DOM avant d'afficher la carte de l'étape suivante (plus de bulle affichée sur l'ancien onglet).
3. **Garde-fou viewport sur la carte flottante** : borne toujours la position verticale (`top`) et horizontale (`left`) de la carte avec une marge de sécurité (ex. `16px` de tous les bords), même quand le bloc spotlighté est très haut (cas de l'étape *« Relancer et assigner »*).

### Vérifications
- Exécute `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Mets à jour `HISTORIQUE_PROMPTS.md` et fais un résumé court des ajustements.
````

**Résumé :** étapes présentes relevées sur tous les onglets au lancement (total « Étape X / N » fixe), carte affichée seulement une fois l'onglet ouvert et le bloc monté.
Carte toujours entière dans la fenêtre, à 16 px des bords. Seul `src/modules/entretiens/composants/VisiteGuidee.tsx` est modifié.


## 128. 2026-12-19 — Commit et push du module Entretiens & Performance

````text
git commit -m "feat(entretiens): module Entretiens & Performance (lots 1-3, PDF, 9-box, visite guidée)"
git push
````

**Résumé :** contrôle des fichiers à inclure (aucun secret ni fichier temporaire), puis commit et push sur `main` des entrées 122 à 128.
Aucun fichier de code modifié.

## 129. 2026-12-19 — Accueil : visite guidée globale du SIRH

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`exigerUtilisateur()` de `@/core/auth/session`, zéro nouvelle dépendance), crée une **visite guidée interactive globale du SIRH** directement sur la page d'accueil (`/accueil`), sur le même principe et la même charte visuelle que celles déjà présentes dans `src/modules/gta/composants/VisiteGuidee.tsx` et `src/modules/entretiens/composants/VisiteGuidee.tsx` (lecture seule uniquement pour t'en inspirer).

---

### PÉRIMÈTRE STRICT
- **Fichiers/dossiers AUTORISÉS uniquement :**
  - `src/core/home/` *(composant `VisiteGuideeAccueil.tsx`, base de connaissances `fichesUtilisationSirh.ts`, intégration dans `PageTableauBord.tsx`, `BandeauRaccourcis.tsx`, `Widgets.tsx`, `CarteModule.tsx` pour les `data-tour`)*
  - `src/core/navigation/` *(ajout discret d'attributs `data-tour` uniquement si nécessaire dans la barre latérale / `Navigation.tsx` / `CoquilleApplication.tsx` / `BoutonTheme.tsx`)*
  - `src/core/alertes/` *(ajout discret d'attributs `data-tour` uniquement sur les pastilles et l'icône boîte mail de `BarreAlertes.tsx`)*
  - `docs/FICHES_UTILISATION_SIRH.md` *(miroir lisible en Markdown)*
  - `HISTORIQUE_PROMPTS.md`
- **INTERDICTION ABSOLUE de modifier :**
  - Tout fichier dans `src/modules/` (`gta`, `administration-personnel`, `recrutement`, `communication`, `vue-globale`, `parametrage`, `entretiens`)
  - `src/core/db/`, `src/core/auth/`, `supabase/migrations/`, `package.json`, `.env.local`
- **Règle d'or :** ne fais **aucun** `git commit`, **aucun** `git push`, et ne lance **pas** de navigateur automatique.

---

### 1. Base de connaissances prête pour le futur chatbot (`src/core/home/fichesUtilisationSirh.ts`)
Crée un fichier TypeScript typé décrivant de manière structurée l'ensemble du **SIRH Leonida** (alimentant les textes de la visite guidée ET prêt à être réutilisé par un futur chatbot) :
- **Vue d'ensemble & architecture** : comment le SIRH est découpé en espaces métier reliés à un socle commun (base salariés unique, droits par rôle `COLLABORATEUR` / `MANAGER` / `RH_ADMIN`, notifications et messagerie transverses).
- **Navigation globale** :
  - Logo `LEONIDA PLATFORM` (retour à `/accueil`),
  - Menu latéral gauche avec modules en accordéon et pastilles orange de suivi,
  - Barre supérieure centrale : 3 pastilles d'alertes (Rouge = urgence / refus / arrêt, Orange = action requise / en attente, Vert = validation / info) + icône boîte mail à point rouge,
  - Bouton mode clair / sombre en haut à droite.
- **Messagerie & notifications (`Mes échanges`)** : distinction entre les vrais e-mails internes (boîte de réception, envoyés, favoris, pièces jointes, corbeille verrouillée 30 j), les notifications automatiques (onglet `Notification` avec redirection directe) et les tickets RH salariés (`Mes tickets`).
- **Page d'accueil (`/accueil`)** :
  - `Mes raccourcis rapides` (jusqu'à 6 accès directs personnalisables via « Personnaliser » et sauvegardés dans `localStorage`),
  - `Mon tableau de bord` (indicateurs temps réel adaptés au rôle),
  - `Tous les espaces SIRH` (cartes d'accès rapide avec bulle de sous-onglets pour les modules multi-écrans).
- **Rôle synthétique de chaque module accessible** (filtré selon le rôle connecté) :
  - `Administration du personnel` (Mon dossier, Annuaire ; et pour RH / `RH_ADMIN` : Dossier personnel, Contrat, Événement, Protection sociale),
  - `Communication` (`Suivi ticket` et `Suivi document`, RH / `RH_ADMIN`),
  - `Vue globale` (`Import / Export` en masse `.xlsx`, RH / `RH_ADMIN`),
  - `Recrutement` (Cooptation, Pilotage recrutement selon le profil),
  - `GTA` (compteurs CP / RTT / JDR / Récup / CET, planning interactif, validation équipe, variables),
  - `Entretiens & Performance` (Mes entretiens, Mon équipe, Campagnes, 9-box & Talents),
  - `Paramétrage` (Entreprise, GTA, Administration du personnel, Historique — `RH_ADMIN` uniquement).
- Génère le miroir lisible dans `docs/FICHES_UTILISATION_SIRH.md`.

---

### 2. Composant `VisiteGuideeAccueil.tsx` (mode spotlight étape par étape)
Inspire-toi du design et de la mécanique des visites guidées existantes (`overlay` semi-transparent, mise en surbrillance via `data-tour="..."`, carte flottante avec titre, explication concise, compteur `Étape X / N`, boutons **Précédent**, **Suivant**, **Passer**, navigation clavier `←`, `→`, `Échap`, scroll automatique fluide, compatible mode clair/sombre).

**Qualité UX indispensable (évite les défauts déjà rencontrés) :**
1. **Compteur `Étape X / N` stable** : calcule la liste effective des étapes présentes pour le rôle une seule fois à l'ouverture de la visite (aucun saut de `N` pendant le parcours).
2. **Garde-fou viewport** : borne toujours `top` et `left` de la carte flottante avec une marge de sécurité de `16px` de tous les bords, même sur un bloc très haut (ex. grille `Tous les espaces SIRH` ou barre latérale).
3. **Gestion propre des interactions guidées** :
   - Sur l'étape `Mes raccourcis rapides`, tu peux montrer le bouton `Personnaliser` et expliquer l'ajout/retrait des raccourcis (sans casser l'état de la page à la fermeture).
   - Sur l'étape `Tous les espaces SIRH`, explique que cliquer sur un module multi-écrans (comme *Administration du personnel* ou *GTA*) ouvre la bulle des sous-onglets.
   - Si une étape cible un élément qui dépend d'une zone dépliée ou montée, attends qu'elle soit bien présente dans le DOM avant de positionner la carte.

---

### 3. Scénario dynamique adapté au rôle connecté
N'affiche **jamais** une étape ciblant un élément absent du DOM pour le rôle connecté :
1. **En-tête d'accueil** (`Bonjour [Prénom]`, badge de rôle, date) : bienvenue et rôle du profil connecté.
2. **Barre supérieure — Alertes & Messagerie** : explication du code couleur Rouge / Orange / Vert + icône boîte mail à point rouge.
3. **Mode clair / sombre** : bouton soleil/lune en haut à droite.
4. **Menu latéral gauche** : navigation principale, accordéons, pastilles orange d'actions à traiter et accès `Mes échanges` (avec compteur) en bas.
5. **Mes raccourcis rapides** : explication des accès directs en 1 clic et du bouton `Personnaliser` (6 max, sauvegardés localement).
6. **Mon tableau de bord** : texte adapté dynamiquement au rôle (`COLLABORATEUR` : soldes GTA / dernières demandes / équipe du jour ; `MANAGER` : validations GTA / équipe / suivi recrutement ; `RH_ADMIN` : effectif actif / actions RH en attente / pilotage recrutement).
7. **Tous les espaces SIRH** : vue d'ensemble des modules autorisés pour le rôle et de la bulle de sous-onglets au clic.
8. **Dernière étape — Continuer dans les modules (passerelle pédagogique)** :
   - Explique clairement qu'une fois arrivé sur un module, l'utilisateur peut lancer la **visite guidée dédiée à ce module** via le bouton `? Visite guidée` (ex. disponible dans `GTA` et `Entretiens & Performance`).
   - Propose deux boutons d'accès direct optionnels dans cette dernière carte : **« Découvrir GTA »** (`/gta`) et **« Découvrir Entretiens »** (`/entretiens`), en plus du bouton **« Terminer »**.

---

### 4. Intégration UI sur `/accueil`
- Ajoute un bouton discret **`? Visite guidée`** dans l'en-tête de `PageTableauBord.tsx` (à droite, aligné proprement sur la ligne de `Bonjour [Prénom]`).
- Place les attributs `data-tour="..."` correspondants sur les zones clés de l'accueil et du socle visuel.
- Ajoute une option discrète **« Ne plus proposer automatiquement »** non bloquante : ne force **pas** l'ouverture automatique intrusive à chaque rechargement — le bouton `? Visite guidée` doit toujours permettre de relancer la visite à tout moment. *(Si tu prévois un bandeau de première visite, qu'il soit discret, fermable et mémorisé dans `localStorage` par `id_collaborateur`.)*

---

### 5. Vérifications finales
- Exécute : `npx tsc --noEmit`, `npm run lint` et `npm run build` (zéro erreur).
- Ajoute l'entrée correspondante dans `HISTORIQUE_PROMPTS.md`.
- Termine par un résumé concis des fichiers créés/modifiés et **arrête-toi sans commiter ni pousser**.
````

**Résumé :** visite guidée en 8 étapes sur l'accueil (`src/core/home/VisiteGuideeAccueil.tsx`), textes selon le rôle issus de `fichesUtilisationSirh.ts` (base du futur chatbot, miroir `docs/FICHES_UTILISATION_SIRH.md`).
Bouton « Visite guidée » et bandeau de première visite dans l'en-tête, repères `data-tour` sur l'accueil, le menu, la barre d'alertes et le bouton de thème.

## 130. 2026-12-19 — Règle de mise à jour des fiches, boutons de fin de visite, commit et push

````text
1. Ajoute la règle de mise à jour des fiches d'utilisation et visites guidées dans `CLAUDE.md` :
> "Mise à jour des visites guidées et fiches d'utilisation : À chaque ajout, suppression ou modification d'un module, d'un onglet, d'un droit d'accès ou d'une fonctionnalité visible, mets automatiquement à jour les fichiers `fichesUtilisation*.ts` concernés (module modifié et `src/core/home/fichesUtilisationSirh.ts` si le changement impacte la navigation, les droits ou le périmètre global) ainsi que leurs miroirs Markdown dans `docs/FICHES_UTILISATION_*.md`."
2. Dans `src/core/home/VisiteGuideeAccueil.tsx`, ajoute `whitespace-nowrap` sur les boutons **Découvrir GTA** et **Découvrir Entretiens** de l'étape finale pour qu'ils tiennent sur une seule ligne.
3. Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`, puis fais le `git commit` et `git push` de la visite guidée de l'accueil (en ajoutant l'entrée dans `HISTORIQUE_PROMPTS.md`).
````

**Résumé :** règle de mise à jour des fiches d'utilisation ajoutée dans `CLAUDE.md` ; boutons « Découvrir GTA » et « Découvrir Entretiens » sur une seule ligne (`VisiteGuideeAccueil.tsx`).
Vérifications, puis commit et push sur `main` de la visite guidée de l'accueil (entrées 129 et 130).

## 131. 2026-12-19 — Audit de performance ciblé (lecture seule)

````text
Fais un audit de performance ciblé (NE MODIFIE AUCUN FICHIER pour l’instant) à partir de mes mesures DevTools en prod Vercel :
- `gta?_rsc=...` / `gta?onglet=expert&vue=...` (10–12 kB) prennent entre **1,31 s et 2,64 s**
- `mon-dossier?_rsc=...` prend **1,55 s**
- `recrutement?_rsc=...` prend **891 ms**
- Une rafale de ~44 requêtes `<Link>` prefetch (`0,8 kB` chacune sur `recrutement`, `mon-dossier`, `dossiers-personnels`, `evenements`, `protection-sociale`) partent automatiquement et prennent 130–390 ms chacune.

Vérifie :
1. Les régions configurées (`vercel.json` / `next.config.*` / routes).
2. Les requêtes Supabase séquentielles ou lourdes dans `gta`, `mon-dossier` et `recrutement` (et si `auth`/session est appelée plusieurs fois par navigation).
3. Les `<Link>` où `prefetch={false}` réduirait immédiatement la rafale de requêtes.
4. L’absence éventuelle de `loading.tsx` sur ces routes.

Propose-moi un plan d’optimisation minimal et sans régression (3 à 5 patchs précis max) avant de toucher au code.
````

**Résumé :** aucun fichier modifié. Constat : base à Dublin sans région Vercel déclarée, ~12 allers-retours SQL et un verrou global à chaque affichage de la GTA.
Plan en 4 patchs : région `dub1`, synchronisation GTA conditionnelle, prefetch réduit, états de chargement.

## 132. 2026-12-19 — Patch 1 : fonctions Vercel à Dublin

````text
Oui, crée vercel.json avec "regions": ["dub1"] (patch 1 seul, sans push). Je déploierai et je te donnerai les nouvelles mesures avant de passer aux patchs 3 et 4.
````

**Résumé :** création de `vercel.json` (`regions: ["dub1"]`) pour exécuter les fonctions à côté de la base Supabase (`eu-west-1`).
Aucun code applicatif modifié, ni commit ni push ; nouvelles mesures attendues avant les patchs 3 et 4.

## 133. 2026-12-19 — Région `iad1` confirmée, commit du patch 1

````text
C’est confirmé : sur la prod actuelle, `X-Vercel-Id` affiche bien `cdg1::iad1::zc82h-1797683665901-4166be4bad7b`.
Tu peux commiter `vercel.json` et `HISTORIQUE_PROMPTS.md` (sans push, ou je pousse juste après).
````

**Résumé :** diagnostic confirmé (fonctions à Washington, base à Dublin) ; commit de `vercel.json` et de `HISTORIQUE_PROMPTS.md`.
Aucun push : le déploiement est lancé par l'utilisateur.

## 134. 2026-12-19 — Patchs 3 et 4 : prefetch au survol et états de chargement

````text
Le passage à `dub1` fonctionne très bien ! Voici les nouveaux temps relevés :
- `gta` (11,8 kB) : **274 ms** (vs ~2,62 s avant)
- `gta?planning=equipe` (12,7 kB) : **263 ms**
- `recrutement` (5,3 kB) : **295 ms** (vs 891 ms avant)
- Prefetches (0,8–1,0 kB) : **73–124 ms** (encore ~12 sur `recrutement` et ~5 sur `gta`)

Comme prévu, passe aux **patchs 3 et 4** (prefetch au survol / `prefetch={false}` + `loading.tsx` et `<Suspense key>` sur les onglets GTA). Garde les changements minimaux, sans toucher au reste du projet, et arrête-toi après avec le `git status` / `git diff --stat`.
````

**Résumé :** `LienSurvol` (`src/core/navigation/`) remplace `Link` dans le menu, l'accueil, la GTA et le recrutement : préchargement au survol, au focus ou au toucher seulement.
Squelette `Chargement` servi par `loading.tsx` sur `gta`, `recrutement` et `mon-dossier`, et `<Suspense key={onglet}>` dans `AccueilGta.tsx`.

## 135. 2026-12-19 — Commit des patchs 3 et 4

````text
Parfait, le diff est propre et le choix des 3 `loading.tsx` ciblés est validé.
Tu peux commiter ces changements sans push. Je pousserai ensuite pour vérifier sur Vercel, puis on attaquera l’Étape 1 du chantier Cybersécurité.
````

**Résumé :** commit des patchs 3 et 4 (prefetch au survol, squelettes de chargement), sans push.
Prochaine étape annoncée : chantier Cybersécurité, Étape 1.

## 136. 2026-12-19 — Connexion démo bloquée en production

````text
Fais un petit correctif de sécurité immédiat (sans rien toucher d’autre) :
Bloque `DEMO_LOGIN` côté code et côté serveur lorsque `NODE_ENV === 'production'` (conformément à ce que dit le `README`), afin que le bloc « Comptes de démonstration » et la connexion en un clic soient désactivés en prod même si la variable est à `true` sur Vercel.
Les comptes démo restent utilisables via le formulaire classique.
Vérifie avec `tsc`, `lint` et `build`, puis commite (sans push) et donne-moi le `git diff --stat`.
````

**Résumé :** `demoActive()` (`src/core/auth/connexion.ts`) renvoie toujours faux en production : bloc masqué et action serveur `seConnecterDemo` refusée.
Formulaire classique inchangé ; commit sans push.

## 137. 2026-12-19 — Cybersécurité, Étape 1 : socle d'audit et script de sécurité

````text
Oui, bonne idée d’adapter `scripts/tester-securite.mjs` (`npm run test:securite`) au blocage de la démo pour garder ce filet de sécurité pendant le chantier.

Voici l’**Étape 1 — Socle d’audit (`security_audit_logs`)** + adaptation du script de sécurité (rien d’autre) :

**Règles strictes :**
- Ne fais **QUE** cette Étape 1 (+ l’adaptation de `scripts/tester-securite.mjs`), puis arrête-toi et attends mon feu vert.
- **Cloisonnement strict** : ne modifie aucun autre module métier (GTA, Recrutement, Messagerie, etc.). Aucune nouvelle dépendance sans mon accord.
- Toute logique de sécurité s’exécute et se vérifie côté serveur ; aucun secret en dur.
- En fin d’étape : lance `tsc`, `lint` et `build`, résume les fichiers créés/modifiés, puis affiche `git status` et `git diff --stat`.

**À implémenter :**
1. **Inspection rapide** de `CLAUDE.md`, `src/` et des dernières migrations SQL pour suivre les conventions exactes du projet.
2. **Création de `src/core/securite/`** avec les types, constantes d’actions et helpers serveur.
3. **Migration SQL `security_audit_logs` en mode append-only** (aucun `UPDATE` ni `DELETE` autorisé via RLS/policies et/ou trigger) :
   - `id`, `created_at`
   - `actor_user_id` (l’utilisateur réel), `effective_user_id` (le compte simulé si mode proxy actif, sinon identique)
   - `action` (`LOGIN_SUCCESS`, `LOGIN_FAILED`, `ACCOUNT_LOCKED`, `LOGOUT_IDLE`, `PROXY_START`, `PROXY_STOP`, `SENSITIVE_FIELD_REVEAL`, `ROLE_CHANGED`, `EXPORT_AUDIT_CSV`)
   - `resource_type`, `resource_id`, `metadata` (JSONB — ne jamais y stocker de mot de passe, ni NIR/IBAN en clair)
   - `ip_address`, `user_agent`, `severity` (`info` | `warning` | `critical`)
4. **RLS** : lecture réservée exclusivement à `RH_ADMIN`, aucune modification ni suppression possible.
5. **Fonction serveur typée** `logSecurityEvent(...)` prête à être appelée par les prochaines étapes.
6. **Filet de sécurité (`scripts/tester-securite.mjs`)** : adapte le script pour qu’il vérifie que la connexion démo en 1 clic est bien refusée en production et qu’il ouvre la session de test via le formulaire classique.

Stoppe après l’Étape 1 avec le résumé + vérifications + `git status` / `git diff --stat`.
````

**Résumé :** `src/core/securite/` (`logSecurityEvent`, types, masquage) et migration `0044_security_audit_logs.sql` (ajout seul, lecture `RH_ADMIN`), à appliquer.
`scripts/tester-securite.mjs` vérifie le refus de la démo en production et ouvre sa session par le formulaire ; `CLAUDE.md` documente le journal.

## 138. 2026-12-19 — Commit de l'Étape 1 et application de la migration 0044

````text
Feu vert pour les deux :
1. Commite l’Étape 1 sur `feat/cybersecurite` (sans push).
2. Applique **uniquement** la migration `0044_security_audit_logs.sql` dans une transaction sur Supabase (ne lance pas `npm run db:migrate`). Vérifie ensuite que la table existe bien et que le rôle `securite_lecteur` est en place.

Arrête-toi dès que c’est fait avant de lancer l’Étape 2.
````

**Résumé :** migration `0044` appliquée seule sur Supabase, dans une transaction ; table, trigger, RLS et rôle `securite_lecteur` contrôlés en base.
Commit de l'Étape 1 sur `feat/cybersecurite`, sans push.

## 139. 2026-12-19 — Cybersécurité, Étape 2 : authentification, sessions et mode proxy

````text
On passe uniquement à l’**Étape 2 — SEC-1 : Authentification, Sessions & Mode Proxy** sur `feat/cybersecurite`.

**Règles strictes :**
- Ne fais **QUE** l’Étape 2, puis arrête-toi et attends mon feu vert.
- **Cloisonnement strict** : ne modifie aucun module métier (GTA, Recrutement, Messagerie, etc.). Aucune nouvelle dépendance sans mon accord.
- Inspecte d’abord `src/core/auth/` et ce qui est déjà en place (`DEMO_LOGIN` déjà bloqué en prod, blocage après 5 échecs déjà présent) pour ne rien dupliquer ni casser.
- Toute logique de sécurité s’exécute et se vérifie côté serveur ; aucun secret en dur.

**À implémenter (branché sur `logSecurityEvent(...)`) :**
1. **Connexion souple (`prenom.nom` ou email complet)** : accepte `prenom.nom` en plus de `prenom.nom@leonida.fr`, avec complétion `@leonida.fr` côté serveur et message d’erreur générique en cas d’échec (anti-énumération).
2. **Politique mots de passe, verrouillage & expiration** :
   - Validation serveur : ≥ 12 caractères, 4 types (majuscule, minuscule, chiffre, caractère spécial) sur création / changement de mot de passe.
   - Verrouillage **15 min après 5 échecs consécutifs** (vérifie et aligne l’existant, avec logs `LOGIN_FAILED` / `ACCOUNT_LOCKED` / `LOGIN_SUCCESS`).
   - Expiration de session après **30 min d’inactivité** (déconnexion propre + redirection login + log `LOGOUT_IDLE`).
   - Structure optionnelle **2FA/OTP pour `RH_ADMIN`** (sans bloquer les comptes qui ne l’ont pas encore activée).
3. **Mode Proxy / Impersonation `RH_ADMIN`** :
   - Entrée **« Mode Proxy (Tester un compte) »** dans le menu au clic sur le **profil en bas à gauche de la sidebar** (visible uniquement si le **vrai** compte connecté est `RH_ADMIN`).
   - Bascule contrôlée **côté serveur** (session/cookie signé séparé ou claim serveur vérifié, non falsifiable côté client) vers n’importe quel compte.
   - **Bandeau permanent en haut de l’application** indiquant le compte simulé, son rôle et un bouton **« Quitter »**.
   - Journalisation obligatoire de `PROXY_START` et `PROXY_STOP`, en conservant toujours `actor_user_id` = vrai `RH_ADMIN` pour toutes les actions effectuées pendant le proxy.
4. **`DEMO_LOGIN` / `README`** : vérifie que les comptes démo du CDC et leurs identifiants de test (sans exposer de secret critique) sont bien documentés dans le `README` pour la connexion via le formulaire classique.

En fin d’étape : lance `tsc`, `lint` et `build`, résume les fichiers créés/modifiés, affiche `git status` et `git diff --stat`, puis stoppe avant l’Étape 3.
````

**Résumé :** `src/core/auth/` (connexion souple, politique de mot de passe, inactivité, 2FA, mode proxy), menu du profil et bandeau dans `src/core/navigation/`, migration `0045` à appliquer.
`tester-securite.mjs`, `creer-comptes.mjs`, `README.md`, `CLAUDE.md` et les fiches d'utilisation du SIRH mis à jour ; aucun module métier modifié.

## 140. 2026-12-19 — Application de la migration 0045 et commit de l'Étape 2

````text
Oui, feu vert pour les deux :
1. Applique **uniquement** la migration `0045_securite_sessions_proxy_2fa.sql` dans une transaction sur Supabase (ne lance pas `npm run db:migrate`). Vérifie ensuite en base que les colonnes/tables sont bien présentes.
2. Commite l’Étape 2 sur `feat/cybersecurite` (sans push).

Arrête-toi dès que c’est fait avant de passer à l’Étape 3.
````

**Résumé :** migration `0045` appliquée seule sur Supabase, dans une transaction ; tables `securite_simulations` et `comptes_2fa`, RLS et actions du journal contrôlées.
Commit de l'Étape 2 sur `feat/cybersecurite`, sans push.

## 141. 2026-12-19 — Cybersécurité, Étape 3 : données sensibles et en-têtes HTTP

````text
Étape 2 validée et testée en local. On passe uniquement à l’**Étape 3 — SEC-2 : Données sensibles & En-têtes HTTP de sécurité** sur `feat/cybersecurite`.

**Règles strictes :**
- Ne fais **QUE** l’Étape 3, puis arrête-toi et attends mon feu vert.
- **Cloisonnement strict** : si tu dois toucher la fiche salarié/ADP pour le masquage NIR/IBAN, indique exactement les fichiers concernés et ne fais que le patch minimal (pas de refactoring).
- Aucune nouvelle dépendance sans mon accord ; aucun secret/clé en dur.

**À implémenter (branché sur `logSecurityEvent(...)`) :**
1. **Chiffrement au repos (`AES-256-GCM`) & masquage NIR / IBAN** :
   - Crée dans `src/core/securite/` les utilitaires serveur `encryptSensitive(value)` et `decryptSensitive(payload)` en `AES-256-GCM` (IV aléatoire unique + tag d’authentification), pilotés par `ENCRYPTION_KEY` (documentée dans `.env.example`, jamais en dur).
   - Chiffre NIR et IBAN en écriture (avec compatibilité propre si des valeurs existantes non chiffrées sont encore en base, sans casser la lecture).
   - Côté UI, affiche NIR et IBAN **masqués par défaut** avec un bouton **« Révéler »**.
   - Chaque clic appelle une route serveur dédiée qui vérifie les droits, déchiffre, renvoie la valeur (avec remasquage automatique après quelques secondes ou changement de vue) et écrit `SENSITIVE_FIELD_REVEAL` dans `security_audit_logs`.
2. **En-têtes HTTP de sécurité** (`next.config.*` / middleware) :
   - Vérifie d’abord les en-têtes déjà présents (en prod on a déjà `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Referrer-Policy`, `CSP`).
   - Complète ou ajuste proprement pour garantir : `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` (ou plus strict si déjà en `same-origin`), et `Permissions-Policy` restrictif (caméra, micro, géolocalisation désactivés par défaut).

En fin d’étape : lance `tsc`, `lint` et `build`, résume les fichiers créés/modifiés, affiche `git status` et `git diff --stat`, puis stoppe avant l’Étape 4.
````

**Résumé :** `src/core/securite/chiffrement.ts`, route `POST /api/administration/donnees-sensibles`, migration `0046` à appliquer, `.env.example`, `Permissions-Policy` dans `next.config.ts`.
ADP, patch limité au dossier personnel : `revelation.ts`, `ChampSensible.tsx`, `GestionDossier.tsx`, `dossiers.ts`, `actionsDossiers.ts`, `reglesDossier.ts`, `index.ts` ; documentation et `tester-securite.mjs` mis à jour.

## 142. 2026-12-19 — Application de la migration 0046 et commit de l'Étape 3

````text
Oui, feu vert pour les deux :
1. Applique **uniquement** la migration `0046_adp_chiffrement_nir_iban.sql` dans une transaction sur Supabase (sans lancer `npm run db:migrate`). Vérifie ensuite que les contraintes sont bien en place.
2. Commite l’Étape 3 sur `feat/cybersecurite` (sans push).

Arrête-toi dès que c’est fait avant de passer à l’Étape 4.
````

**Résumé :** migration `0046` appliquée seule sur Supabase, dans une transaction ; contraintes de `numero_secu` et `iban` contrôlées en base.
Commit de l'Étape 3 sur `feat/cybersecurite`, sans push.

## 143. 2026-12-19 — Ajout de ENCRYPTION_KEY dans .env.local

````text
Ajoute `ENCRYPTION_KEY` dans `.env.local` avec la commande Node (sans afficher la clé dans ta réponse) si elle n’y est pas déjà, et dis-moi quand c’est bon pour que je redémarre `npm run dev`.
````

**Résumé :** `ENCRYPTION_KEY` (32 octets en base64) définie dans `.env.local`, fichier ignoré par Git ; clé jamais affichée.
Aucun fichier de code modifié.

## 144. 2026-12-19 — Cybersécurité, Étape 4 : onglet Cybersécurité et finitions

````text
Étape 3 validée et commitée (`752bc49`). On passe uniquement à l’**Étape 4 — Onglet Cybersécurité dans `/parametrage` & finitions UI** sur `feat/cybersecurite`.

**Règles strictes :**
- Ne fais **QUE** l’Étape 4, puis arrête-toi et attends mon feu vert.
- **Cloisonnement strict** : ne modifie aucun module métier (GTA, Recrutement, Messagerie, ADP). Aucune nouvelle dépendance sans mon accord.
- Vérifie strictement les droits côté serveur (`RH_ADMIN` réel uniquement — y compris en mode proxy, ne pas exposer le journal à un non-`RH_ADMIN`).

**À implémenter :**
1. **Onglet « Cybersécurité » dans `/parametrage`** (accessible uniquement aux `RH_ADMIN`) :
   - **Journal d’audit (`security_audit_logs`)** lu via le rôle `securite_lecteur` : tableau paginé avec filtres (type d’action, utilisateur / `actor_user_id`, plage de dates) et affichage clair des événements proxy (`PROXY_START`, `PROXY_STOP`, `PROXY_ACTION`) et révélations (`SENSITIVE_FIELD_REVEAL`).
   - **Export du journal** (CSV ou JSON côté serveur, réservé `RH_ADMIN`, et journalisé dans `security_audit_logs`).
   - **Synthèse de posture sécurité** (lectures réelles uniquement, rien de fictif) : état des contrôles actifs (politique mot de passe, verrouillage 5 échecs / 15 min, expiration 30 min / 8 h, chiffrement `ENCRYPTION_KEY` configuré ou non — sans jamais afficher la clé, en-têtes HTTP, `DEMO_LOGIN` bloqué en prod, nombre de comptes avec 2FA activée).
   - **Écran d’activation 2FA/OTP** pour le compte `RH_ADMIN` connecté (branchement sur le socle `comptes_2fa` déjà créé à l’Étape 2, optionnel).
2. **Correction CSS mineure (Étape 2)** :
   - Corrige le léger rognage tout en bas de la barre latérale (*« Déconnexion »*) lorsque le bandeau orange **Mode Proxy** est affiché.

En fin d’étape : lance `tsc`, `lint`, `build` et `npm run test:securite`, résume les fichiers créés/modifiés, affiche `git status` et `git diff --stat`, puis stoppe avant tout commit.
````

**Résumé :** `src/modules/parametrage/` (synthèse, journal, export CSV, double authentification), lecture du journal dans `src/core/securite/lecture.ts`, route `/api/parametrage/journal-audit`.
`src/core/auth/` (confirmation d'identité, désactivation 2FA), barre latérale de `CoquilleApplication.tsx`, migration `0047` à appliquer, tests et fiches mis à jour.

## 145. 2026-12-19 — Application de la migration 0047 et commit de l'Étape 4

````text
Oui, vas-y : applique uniquement la migration 0047 sur Supabase dans une transaction, puis commite l'Étape 4 sur feat/cybersecurite sans push. Vérifie juste que 0045 modifiée ne pose aucun souci si on rejoue les migrations ailleurs.
````

**Résumé :** rejeu de `0044`, `0045` et `0047` vérifié dans un schéma jetable annulé (base neuve et base contenant des lignes 2FA) ; `0047` appliquée seule sur Supabase.
Commit de l'Étape 4 sur `feat/cybersecurite`, sans push.

## 146. 2026-12-19 — Récapitulatif de la branche pour préparer la PR

````text
Merci pour le bilan et la vérif des migrations. Est-ce que tu peux me faire un récapitulatif propre de toute la branche feat/cybersecurite (commits, migrations appliquées, variables d'environnement à configurer sur Vercel) pour préparer la PR ? Ne pushe pas encore.
````

**Résumé :** récapitulatif de la branche (4 commits, migrations 0044 à 0047, variables Vercel) fourni dans la réponse, sans push.
Aucun fichier de code modifié.

## 147. 2026-12-19 — Push de la branche et ouverture de la PR

````text
On est sur la branche `feat/cybersecurite` (4 commits d’avance sur `origin/main` : Étapes 1 à 4 de la cybersécurité, migrations `0044` à `0047` déjà appliquées sur Supabase). Les tests locaux sont validés.

Fais uniquement ces 3 actions, puis arrête-toi :
1. Commite `HISTORIQUE_PROMPTS.md`.
2. Pousse `feat/cybersecurite` sur GitHub.
3. Ouvre une PR de `feat/cybersecurite` vers `main` avec un résumé clair basé sur les commits (`git log origin/main..HEAD`), en précisant :
   - Migrations `0044` à `0047` déjà appliquées sur Supabase.
   - À faire avant merge : ajouter `ENCRYPTION_KEY` sur Vercel (même valeur que `.env.local`), vérifier `SESSION_SECRET` et `DATABASE_URL`, ne pas définir `DEMO_LOGIN` ni `MOT_DE_PASSE_COMMUN`.
   - Aucune nouvelle dépendance ; module métier touché : uniquement le dossier personnel ADP (NIR/IBAN chiffrés).
   - Effets au déploiement : reconnexion obligatoire, expiration après 30 min d’inactivité.

Ne fusionne pas la PR.
````

**Résumé :** commit de l'historique, push de `feat/cybersecurite` et ouverture de la PR vers `main`, sans fusion.
Aucun fichier de code modifié.

## 148. 2026-12-19 — Visite guidée du module Paramétrage et base de connaissances

````text
Je souhaite ajouter une visite guidée interactive (mode spotlight étape par étape) sur mon module Paramétrage, exactement sur le même principe et la même charte visuelle que celle déjà présente dans le module GTA (`src/modules/gta/composants/VisiteGuidee.tsx`).

Avant de coder :
- Crée une nouvelle branche depuis `main` (ex. `feat/parametrage-visite-chatbot`), sans `git push` avant ma validation.
- Vérifie aussi si la fiche réflexe « gestion de crise cyber » (4 étapes ANSSI, contacts CNIL / CERT-FR / Cybermalveillance.gouv.fr, délais 24h/72h, règle de sauvegarde 3-2-1) est déjà présente dans `Paramétrage > Cybersécurité`. Signale-moi simplement si elle manque (ne l'ajoute pas sans ma validation).

Consignes :
1. Ne modifie pas le module GTA : inspire-toi uniquement de son fonctionnement et de son design (overlay semi-transparent, mise en surbrillance de l'élément réel via des attributs `data-tour="..."`, carte flottante avec titre, explication concise, compteur `Étape X / N`, boutons Précédent / Suivant / Passer, navigation clavier `←`, `→`, `Échap`, compatible mode clair et sombre).
2. Base de connaissances prête pour le futur chatbot : crée un fichier typé `src/modules/parametrage/donnees/fichesUtilisation.ts` décrivant le rôle du module, de chaque onglet/sous-onglet (Entreprise, GTA, Administration du personnel, Entretiens & Performance, Cybersécurité, Historique), les actions possibles et les étapes clés — et alimente les textes de la visite guidée depuis ce fichier. Génère aussi un miroir lisible dans `docs/FICHES_UTILISATION_PARAMETRAGE.md`.
3. Adaptation au profil : filtre dynamiquement les étapes de la visite selon le rôle de l'utilisateur connecté (ex. collaborateur simple, manager, `RH_ADMIN`) pour ne montrer que les zones auxquelles il a réellement accès.
4. Intégration UI : ajoute un bouton discret « ? Visite guidée » en haut du module Paramétrage pour lancer la visite à tout moment.
5. Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`, puis ajoute l'entrée dans `HISTORIQUE_PROMPTS.md` (sans `git push`).
````

**Résumé :** `src/modules/parametrage/` : `composants/VisiteGuidee.tsx`, `donnees/fichesUtilisation.ts` (23 fiches, visite de 20 étapes filtrée par rôle), repères `data-tour` et bouton dans `AccueilParametrage.tsx`.
Miroir `docs/FICHES_UTILISATION_PARAMETRAGE.md`, fiches du SIRH complétées. Fiche « gestion de crise cyber » absente : signalée, non ajoutée.

## 149. 2026-12-19 — Fiche réflexe « Gestion de crise cyber »

````text
Oui, ajoute la fiche réflexe « Gestion de crise cyber » dans Paramétrage > Cybersécurité (sous la Synthèse ou dans un bloc dédié bien lisible, cohérent avec le design actuel) :
- Les 4 étapes ANSSI (préparation / détection, confinement, éradication & reprise, retour d'expérience)
- Les contacts officiels : CNIL, CERT-FR et Cybermalveillance.gouv.fr
- Les délais réglementaires : 24h / 72h (notification NIS2 / RGPD)
- La règle de sauvegarde 3-2-1

Mets aussi à jour `src/modules/parametrage/donnees/fichesUtilisation.ts` et son miroir `docs/FICHES_UTILISATION_PARAMETRAGE.md` pour que la visite guidée et le futur chatbot incluent cette fiche.

Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`, puis ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`. Toujours sans commit ni `git push` avant ma validation.
````

**Résumé :** sous-onglet « Gestion de crise » de Paramétrage > Cybersécurité (`composants/CriseCyber.tsx`), contenu unique `CRISE_CYBER` dans `donnees/fichesUtilisation.ts`, visite portée à 22 étapes.
Miroir du Paramétrage, fiches du SIRH et `README.md` mis à jour.

## 150. 2026-12-19 — Validation et commit de la visite guidée et de la fiche de crise

````text
J'ai tout vérifié en vidéo (fiche Gestion de crise, visite ciblée Cybersécurité 6 étapes, visite complète Paramétrage 22 étapes) : tout est OK pour moi.
Tu peux commiter l'ensemble sur `feat/parametrage-visite-chatbot` avec un message clair (sans `git push`).
````

**Résumé :** commit de la visite guidée, de la base de connaissances et de la fiche « Gestion de crise » sur `feat/parametrage-visite-chatbot`, sans push.
Aucun autre fichier de code modifié.

## 151. 2026-12-19 — Push et PR de la visite guidée du Paramétrage

````text
Oui, tu peux pousser la branche `feat/parametrage-visite-chatbot` et ouvrir la PR vers `main`.
````

**Résumé :** push de `feat/parametrage-visite-chatbot` et ouverture de la PR vers `main`, sans fusion.
Aucun fichier de code modifié.

## 152. 2026-12-19 — Registre des visites guidées

````text
Crée une branche depuis `main` (ex. `feat/registre-visites-guidees`) pour automatiser l'affichage des visites guidées sur la page d'accueil :

1. Crée un registre central (ex. `src/core/visiteGuidee/registre.ts`) listant les modules ayant une visite guidée (`id`, `label`, `href`, `roles`), avec GTA, Entretiens et Paramétrage (`RH_ADMIN` uniquement).
2. Branche l'étape 8 / 8 de la visite guidée de la page d'accueil sur ce registre pour qu'elle affiche dynamiquement les boutons « Découvrir [module] → » et adapte son texte selon le rôle de l'utilisateur connecté.
3. Profites-en pour appliquer le correctif de fermeture immédiate (sans attendre l'événement `close` tardif) sur la visite de l'accueil.
4. Ajoute une règle courte dans `CLAUDE.md` indiquant de mettre à jour ce registre (et le `fichesUtilisation.ts` concerné) à chaque ajout ou modification d'un module avec visite guidée.
5. Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`, sans `git push`.
````

**Résumé :** registre `src/core/visiteGuidee/registre.ts` ; la dernière étape de la visite de l'accueil en tire ses boutons et son texte selon le rôle, et la visite se ferme immédiatement.
Règle ajoutée dans `CLAUDE.md`, fiches du SIRH et leur miroir mis à jour.

## 153. 2026-12-19 — Commit du registre des visites guidées

````text
Oui, commite ces changements sur feat/registre-visites-guidees (sans push pour l'instant).
````

**Résumé :** commit du registre des visites guidées sur `feat/registre-visites-guidees`, sans push.
Aucun autre fichier de code modifié.

## 154. 2026-12-19 — Vérification de gh et PR du Paramétrage

````text
Vérifie si `gh` est disponible et connecté. Si oui :
1. Pousse la branche `feat/parametrage-visite-chatbot` (si ce n'est pas déjà fait).
2. Crée la PR vers `main` avec un résumé clair des changements.
3. Attends ma validation avant de fusionner (ne merge pas encore).
````

**Résumé :** `gh` n'est pas installé ; branche déjà poussée, PR non créée à cette étape.
Aucun fichier de code modifié.

## 155. 2026-12-19 — Création de la PR du Paramétrage

````text
Oui, crée la PR de feat/parametrage-visite-chatbot vers main avec le connecteur GitHub, sans la fusionner.
````

**Résumé :** formulaire de PR prérempli avec le connecteur GitHub, à valider par l'utilisateur.
Aucun fichier de code modifié.

## 156. 2026-12-19 — Fusion de main dans la branche du registre et push

````text
La PR de `feat/parametrage-visite-chatbot` est fusionnée dans `main`.
Peux-tu :
1. Récupérer `main` (`git fetch origin` et mise à jour de `main` en local).
2. Fusionner `main` dans `feat/registre-visites-guidees`.
3. Résoudre le conflit dans `HISTORIQUE_PROMPTS.md` en gardant les entrées des deux branches.
4. Vérifier `npx tsc --noEmit`, `npm run lint` et `npm run build`.
5. Pousser `feat/registre-visites-guidees` sur GitHub pour que je puisse ouvrir la PR.
````

**Résumé :** fusion de `main` dans `feat/registre-visites-guidees`, conflit de l'historique résolu en gardant les entrées des deux branches, puis push.
Aucun autre fichier modifié à la main.

## 157. 2026-12-19 — Page « Bientôt disponible » du module Formation

````text
Contexte projet :
Tu travailles sur **Leonida-SIRH** (Next.js, TypeScript, charte « Aurore Numérique »).
Je ne veux PAS développer la logique métier ni de base de données pour le module Formation pour le moment : je veux juste créer un **espace « Bientôt disponible »** propre et cohérent avec le reste du SIRH, qui annonce les 3 lots prévus.

À faire (dans `src/modules/formation/` uniquement) :
1. Créer la page du module **Formation** avec un bandeau / badge **« Module en cours de développement — Bientôt disponible »** (pas de boutons cassés, pas d'appel Supabase, pas de migration SQL).
2. Afficher 3 cartes élégantes reprenant le design system « Aurore Numérique » pour présenter les 3 lots à venir :
   - **Lot 1 — Catalogue Formation & E-learning interne** : thèmes variés, formations certifiantes / non certifiantes, internes / externes, et création de modules e-learning par des salariés « expert » (sous validation manager et RH).
   - **Lot 2 — Besoins & Suivi** : remontée des besoins par le manager, suivi daté (`Planifié`, `En cours`, `Terminé`) et pilotage du budget par équipe et global.
   - **Lot 3 — Référentiel de compétences & Cartographie** : compétences regroupées par Famille (IT, RH, Gestion de projet, Communication…), filtres par niveau de maîtrise, cartographie visuelle des forces et des écarts.
3. Ajouter l'entrée **Formation** dans le menu de navigation latéral avec un discret badge **« Bientôt »** (accessible en lecture à tous les rôles pour montrer la feuille de route).
4. Vérifier que le build passe (`npm run build`).

Git & Push :
1. Crée et bascule sur la branche `feat/formation-placeholder` (ou la branche courante si tu préfères).
2. Ajoute les fichiers modifiés (`git add -A`), commit : `feat(formation): ajout page placeholder "Bientot disponible" (lots 1 a 3)`.
3. Pousse la branche (`git push -u origin feat/formation-placeholder`).
````

**Résumé :** module `src/modules/formation/` (page d'annonce des 3 lots, sans données), route `/formation` et entrée de menu avec le badge « Bientôt ».
Fiches du SIRH, leur miroir et `CLAUDE.md` mis à jour ; commit et push de `feat/formation-placeholder`.

## 158. 2026-12-20 — Synchronisation de l'environnement local

````text
Avant de coder, synchronise l'environnement local :
0. Vérifie `git status`, assure-toi d'être sur `main` avec un dossier propre, exécute `git pull origin main` (et `npm install` uniquement si `package.json` / `package-lock.json` a changé).
````

**Résumé :** `main` déjà à jour avec `origin/main`, dossier propre, `npm install` inutile.
Aucun fichier modifié.

## 159. 2026-12-20 — Ajustements IDCC 1513 du module GTA

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`db()` et `enTransaction()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, `creerAlerte()` de `@/core/alertes`, requêtes SQL paramétrées `$1, $2`), applique les ajustements **IDCC 1513 (agroalimentaire)** sur le module **GTA**.

### Périmètre strict
- **Fichiers/dossiers AUTORISÉS uniquement :** `src/modules/gta/`, `docs/FICHES_UTILISATION_GTA.md`, `README.md`, `HISTORIQUE_PROMPTS.md` (et une nouvelle migration SQL `supabase/migrations/0048_...` uniquement si une colonne/contrainte manquante l'exige).
- **INTERDICTION ABSOLUE :** ne modifie aucun fichier dans `src/core/`, `src/modules/administration-personnel/`, `src/modules/recrutement/`, `src/modules/communication/`, `src/modules/vue-globale/`, `src/modules/parametrage/` ou `src/modules/entretiens/`.
- **Règle d'or :** ne fais **aucun** `git commit`, **aucun** `git push`, et ne lance **pas** de navigateur automatique.

### Besoins fonctionnels GTA (IDCC 1513)
1. **Contexte & périmètre / rattachement (lecture seule des données déjà chargées) :**
   - Affiche un tag/rappel discret de périmètre (site de production vs transport externalisé / rattachement) dans l'en-tête de l'Espace Utilisateur et de l'Espace Expert, avec la vigilance documentaire : l'IDCC 1513 vise officiellement les eaux embouteillées, boissons sans alcool et bière (brochure 3247), pas une convention générique de tout l'agroalimentaire.
2. **Cycles, pauses & compteurs exportables vers la simulation Paie :**
   - Dans l'Espace Utilisateur et l'Espace Expert (`Variables.tsx` / exports CSV & PDF), conserve les compteurs existants (CP, RTT/JDR, Récupération, CET) et isole un encart/bandeau **« Hypothèses de simulation IDCC 1513 »** (heures de nuit, dimanche/férié occasionnel, option repos compensateur) sans figer de taux conventionnels en dur dans le calcul métier.
   - Rappelle les pauses/coupures en horaire ininterrompu dans `InfosUtiles.tsx` sans casser les règles de calcul des jours ouvrés.
3. **Conformité absences / maladie :**
   - Ajoute un bandeau discret **« Loi > CCN »** sur les règles d'acquisition de congés pendant arrêt maladie (rappel de l'articulation légale au-delà d'anciennes clauses conventionnelles) dans `InfosUtiles.tsx` et dans le contexte absences de l'Espace Utilisateur / Expert.

### Documentation & vérifications
- Mets à jour `src/modules/gta/donnees/fichesUtilisation.ts` et régénère `docs/FICHES_UTILISATION_GTA.md` (conformément à `CLAUDE.md`).
- Mets à jour `README.md` et ajoute l'entrée correspondante dans `HISTORIQUE_PROMPTS.md`.
- Exécute `npx tsc --noEmit`, `npm run lint` et `npm run build`, puis rends-moi un résumé concis sans commiter ni pousser.
````

**Résumé :** GTA : rappel de périmètre, encart « Hypothèses de simulation IDCC 1513 » (écrans, relevé PDF, exports CSV et PDF), bandeau « Loi > CCN », pauses et repères IDCC 1513 dans Infos utiles.
Fiches d'utilisation, leur miroir et `README.md` mis à jour ; aucune migration, aucun compteur ni calcul de jours ouvrés modifié.

## 160. 2026-12-20 — Vérification locale du module GTA

````text
Ouvre l'environnement local (ou donne-moi la commande exacte pour lancer `npm run dev` sur `http://localhost:3000`) afin que je vérifie le module GTA :
1. En-têtes Espace Utilisateur et Espace Expert (`IDCC 1513 · à confirmer`, rattachement, vigilance brochure 3247) en modes clair et sombre.
2. Bandeau `Loi > CCN` et rubriques pauses / horaire ininterrompu / maladie dans `Infos utiles`.
3. Encart « Hypothèses de simulation IDCC 1513 » et téléchargement d'un export CSV + d'un export PDF (relevé salarié et variables).

Ne fais ni `git commit` ni `git push` tant que je n'ai pas validé le rendu.
````

**Résumé :** serveur de développement lancé sur `http://localhost:3000` pour la vérification du rendu.
Aucun fichier modifié.

## 161. 2026-12-20 — Allègement de l'UX du module GTA

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (#0C1127, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt, revois l'UX du module GTA pour prioriser la lisibilité et l'accès immédiat au Planning.

### Périmètre strict
- Fichiers/dossiers AUTORISÉS uniquement : `src/modules/gta/`, `docs/FICHES_UTILISATION_GTA.md`, `README.md`, `HISTORIQUE_PROMPTS.md`.
- INTERDICTION ABSOLUE : ne modifie aucun fichier dans `src/core/`, `src/modules/administration-personnel/`, `src/modules/recrutement/`, `src/modules/communication/`, `src/modules/vue-globale/`, `src/modules/parametrage/` ou `src/modules/entretiens/`.
- Règle d'or : ne fais aucun `git commit`, aucun `git push`, ne crée pas de migration SQL et ne lance pas de navigateur automatique.

### Objectifs UX & allègement IDCC 1513
1. Espace Utilisateur (`/gta`) — strict minimum (voire rien) :
   - Retire de l'en-tête et du flux principal de l'Espace Utilisateur la phrase de vigilance brochure 3247 / NAF 1089Z, les pills de rattachement/périmètre superflues et le bandeau « Loi > CCN » au-dessus de « Mes demandes ».
   - Garde uniquement, si nécessaire, un micro-badge ultra-discret (ou supprime-le complètement si cela n'apporte rien au quotidien) afin que « Mes compteurs », le bouton « Télécharger mon relevé GTA (PDF) » et le « Planning » soient immédiatement lisibles au-dessus de la ligne de flottaison.
   - Retire l'encart déplié « Hypothèses de simulation IDCC 1513 » du flux principal de l'Espace Utilisateur (déplace-le dans un accordéon fermé par défaut ou conserve-le uniquement dans l'export PDF / Variables).

2. Espace Expert (`/gta?onglet=expert`) — sobre et actionnable :
   - Allège l'en-tête (pas de pavé explicatif long ; garde au plus un rappel compact du périmètre si utile) et conserve un bandeau « Loi > CCN » court sur une ligne uniquement au-dessus de la file de validation si cela ne surcharge pas l'écran.
   - Garde l'encart « Hypothèses de simulation IDCC 1513 » dans la vue `Variables` et dans les exports CSV/PDF (+4 colonnes en fin de ligne CSV inchangées, relevé PDF salarié inchangé).

3. `Infos utiles` (`/gta?onglet=infos`) — source de référence complète :
   - Centralise ici les repères IDCC 1513 (brochure 3247, vigilance NAF 1089Z, distinction production / transport externalisé), les pauses / horaire ininterrompu, l'acquisition de congés en arrêt maladie et le bandeau « Loi > CCN ».

### Documentation & vérifications
- Mets à jour `src/modules/gta/donnees/fichesUtilisation.ts` et régénère `docs/FICHES_UTILISATION_GTA.md` (conformément à `CLAUDE.md`).
- Mets à jour `README.md` et ajoute une entrée dans `HISTORIQUE_PROMPTS.md`.
- Exécute `npx tsc --noEmit`, `npm run lint` et `npm run build`, puis rends-moi un résumé concis sans commiter ni pousser.
````

**Résumé :** GTA : repères IDCC 1513 retirés de l'Espace Utilisateur et de l'en-tête de l'Espace Expert, bandeau « Loi > CCN » sur une ligne au-dessus de la file de validation, repères centralisés dans Infos utiles (dont NAF 1089Z).
Encart des hypothèses limité à « Variables », exports et relevé PDF inchangés ; fiches, miroir et `README.md` mis à jour.

## 162. 2026-12-20 — Visite guidée et écran de chargement de la GTA

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida et le périmètre GTA uniquement (`src/modules/gta/`), corrige les problèmes constatés en recette vidéo (sans faire de `git commit`, de `git push` ni de migration SQL) :

### 1. Visite guidée GTA (positionnement & scroll)
- Vérifie le composant de visite guidée et les ancres/sélecteurs `data-tour` utilisés sur `EspaceUtilisateur.tsx` et `EspaceExpert.tsx`.
- Corrige l'étape « Votre planning cliquable » (notamment visible sur le profil Collaborateur, étape 5/7) : l'infobulle et le surlignage se placent au mauvais endroit quand la page change de section.
- Assure-toi que chaque changement d'étape :
  1. Fait défiler la cible (`scrollIntoView({ behavior: 'smooth', block: 'center' })` ou recalcul immédiat après scroll) avant de positionner le spotlight et l'infobulle.
  2. Recalcule la position au `scroll` / `resize` et si la hauteur du bloc change, afin que la bulle reste toujours collée à la bonne zone sur petit et grand écran.
  3. Garde le parcours cohérent pour les deux profils (Collaborateur : 7 étapes ; Manager / RH : 11 étapes avec l'étape hypothèses IDCC 1513 dans Variables).

### 2. Écran de chargement GTA
- Améliore le fallback/skeleton de `/gta` (transition entre onglets ou ouverture en mode Proxy) pour éviter le flash de grands blocs vides.

### Vérifications
- Lance `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Rends-moi un résumé concis des correctifs appliqués sans commiter ni pousser.
````

**Résumé :** `VisiteGuidee.tsx` : défilement et position recalculés à chaque étape et à chaque changement de taille, surbrillance limitée à la zone visible pour un bloc plus haut que l'écran.
Nouveau squelette GTA (`composants/Chargement.tsx`), utilisé entre les onglets et par `src/app/(app)/gta/loading.tsx` (réexport).

## 163. 2026-12-20 — Commit local du lot GTA

````text
Commit local GTA sans push
````

**Résumé :** commit local du lot GTA sur la branche `feat/gta-idcc1513-visite-guidee`, sans push.
Aucun fichier modifié.

## 164. 2026-12-20 — Finitions du module Entretiens & Performance

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida et les conventions du dépôt, fais un lot de finition léger sur le module Entretiens & Performance (sans toucher à src/core/, src/modules/gta/, src/modules/administration-personnel/, src/modules/recrutement/, src/modules/communication/, src/modules/vue-globale/ ou src/modules/parametrage/).

### Périmètre autorisé
- `src/modules/entretiens/`, documentation associée si pertinent, `README.md`, `HISTORIQUE_PROMPTS.md` (aucune migration SQL sauf manque bloquant).
- Règle d'or : aucun `git commit`, aucun `git push`, aucun navigateur automatique.

### Ajustements ciblés (retour recette Admin RH)
1. Campagnes : allège la lecture de « Entretiens restant à signer » (regroupement/filtrage ou densité plus sobre des lignes « Relancer » / brouillons) sans perdre les actions.
2. 9-Box & Talents : garde le bloc « À positionner » lisible et vérifie la cohérence des états clair/sombre (pas de régression sur la visite guidée multi-onglets).
3. Mes entretiens / Mon équipe : vérifie que l'état vide reste clair pour un compte Admin RH (rappel du périmètre de campagne).
4. Contexte CCN : pas de bandeau intrusif ; garde toute note éventuelle discrète ou documentée.

### Vérifications
- Exécute `npx tsc --noEmit`, `npm run lint` et `npm run build`, puis rends un résumé concis.
````

**Résumé :** Campagnes : entretiens restants repliés par évaluateur, avec filtres (`RestantsASigner.tsx`) ; 9-box : « À positionner » en deux blocs expliqués ; états vides précisés pour les RH / Admin.
Fiches d'utilisation, miroir et `README.md` mis à jour (note sur la convention collective dans le README seulement).

## 165. 2026-12-20 — Branche dédiée et visite guidée des Entretiens

````text
1. Garde `feat/gta-idcc1513-visite-guidee` (commit 5c51b22) intacte, puis déplace/isole les modifications Entretiens & Performance en cours sur une nouvelle branche dédiée `feat/entretiens-finition` créée depuis `main` (sans `git push`).
2. Applique à la visite guidée d'Entretiens & Performance le correctif de placement de la GTA (défilement immédiat avant positionnement, cadre arrêté au-dessus de la bulle pour les blocs hauts comme la 9-Box, recalcul au scroll/resize/changement de hauteur).
3. Relance `npx tsc --noEmit`, `npm run lint` et `npm run build`, puis fais un commit local propre sur `feat/entretiens-finition`.
````

**Résumé :** lot Entretiens isolé sur `feat/entretiens-finition` (les entrées 158 à 162 sont sur la branche GTA).
`src/modules/entretiens/composants/VisiteGuidee.tsx` : placement repris de la GTA.

## 166. 2026-12-20 — Push des branches GTA et Entretiens

````text
Pousse les deux branches locales déjà commitées sur le dépôt distant, sans modifier le code et sans toucher à `main` :
1. `git push -u origin feat/gta-idcc1513-visite-guidee` (commit `5c51b22`)
2. `git push -u origin feat/entretiens-finition` (commit `49c14d3`)

Vérifie ensuite `git status` et confirme-moi les deux branches poussées ainsi que les liens de création de PR si GitHub les affiche.
````

**Résumé :** demande de push des branches `feat/gta-idcc1513-visite-guidee` (5c51b22) et `feat/entretiens-finition` (49c14d3).
Aucun fichier modifié. Entrée ajoutée après coup, comme les trois suivantes.

## 167. 2026-12-20 — Demande de PR et de fusion avec gh

````text
Si `gh` (GitHub CLI) est disponible et authentifié, crée puis fusionne les deux PRs dans l'ordre :
1. `feat/gta-idcc1513-visite-guidee` (commit `5c51b22`) -> `main`
2. `feat/entretiens-finition` (commit `49c14d3`) -> `main`
Lors du conflit prévu dans `HISTORIQUE_PROMPTS.md`, garde les deux blocs consécutifs (entrées 158 à 162, puis 163 à 165).

Si `gh` n'est pas disponible, ne force rien : dis-moi simplement de les fusionner sur GitHub, puis resynchronise `main` en local (`git checkout main && git pull origin main`).
````

**Résumé :** fusion faite finalement en local avec git (entrée suivante).
Aucun fichier modifié.

## 168. 2026-12-20 — Fusion locale des deux branches dans main et push

````text
Fais les deux fusions directement en local avec git (sans utiliser gh) et pousse `main` :

1. Passe sur `main` et récupère l'état distant :
   `git checkout main && git pull origin main`
2. Fusionne d'abord la branche GTA dans `main` :
   `git merge --no-ff feat/gta-idcc1513-visite-guidee`
3. Fusionne ensuite la branche Entretiens dans `main` :
   `git merge --no-ff feat/entretiens-finition`
4. Résous le conflit attendu dans `HISTORIQUE_PROMPTS.md` en gardant les deux blocs consécutifs dans l'ordre : entrées 158 à 162, puis entrées 163 à 165 (sans aucune ligne <<<<<<<, ======= ni >>>>>>>).
5. Termine le commit de merge.
6. Relance `npx tsc --noEmit`, `npm run lint` et `npm run build` pour vérifier que tout passe après fusion.
7. Si tout est vert, pousse `main` sur GitHub (`git push origin main`).

Confirme-moi le résultat de chaque étape et l'état de `git status`.
````

**Résumé :** `main` réunit les lots GTA (2aec2d8) et Entretiens (9316684) ; `origin/main` est au même commit.
`HISTORIQUE_PROMPTS.md` : entrées 158 à 162, puis 163 à 165.

## 169. 2026-12-20 — Suppression des branches fusionnées

````text
git branch -d feat/gta-idcc1513-visite-guidee feat/entretiens-finition
git push origin --delete feat/gta-idcc1513-visite-guidee feat/entretiens-finition
````

**Résumé :** nettoyage des deux branches fusionnées, en local et sur GitHub.
Aucun fichier modifié.

## 170. 2026-12-20 — Palette de commandes globale (Ctrl + K)

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (#0C1127, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt, implémente une palette de commandes globale (`Ctrl + K` / `⌘ + K`) sur une nouvelle branche dédiée `feat/palette-commandes` créée depuis `main` (9316684).

### Périmètre & garde-fous
- Crée d'abord la branche : `git checkout -b feat/palette-commandes`.
- Ajoute un composant client isolé (ex. dans `src/core/ui/` ou `src/components/`, selon la structure existante du dépôt) et monte-le proprement dans le layout applicatif `(app)`.
- INTERDICTION ABSOLUE : ne modifie pas la logique métier de `src/modules/gta/`, `src/modules/entretiens/`, `src/modules/administration-personnel/`, `src/modules/recrutement/`, `src/modules/communication/`, `src/modules/vue-globale/` ou `src/modules/parametrage/`.
- Aucune migration SQL, aucun `git commit`, aucun `git push`, aucun navigateur automatique.

### Fonctionnalités attendues
1. **Ouverture / fermeture & UX** :
   - Raccourci clavier global `Ctrl + K` (Windows/Linux) et `⌘ + K` (Mac), plus fermeture par `Échap` ou clic extérieur.
   - Navigation au clavier complète (`↑`, `↓`, `Entrée`), surbrillance claire de l'élément actif, compatibilité mode clair/sombre et responsive.
   - Bouton discret d'accès (ex. petite pilule « Rechercher… Ctrl+K ») dans la barre du haut si elle existe et ne casse pas l'alignement.

2. **Commandes groupées (sans appels BDD lourds)** :
   - **Navigation** : liens directs vers les modules et vues clés (Vue globale, GTA — Espace Utilisateur / Expert / Infos utiles / Variables, Entretiens & Performance — Mes entretiens / Mon équipe / Campagnes / 9-Box, Paramétrage — Entreprise, etc.) filtrés selon le rôle de l'utilisateur courant si l'info est déjà disponible dans le layout.
   - **Actions rapides** : basculer le thème clair/sombre, lancer la visite guidée si présente, ou accéder aux pages existantes (`Nouvelle demande` GTA via l'URL/onglet déjà prévu).
   - **Recherche floue côté client** : filtre instantané sur les libellés et mots-clés (ex. taper « 9box », « export », « idcc », « congés »).

3. **Respect de l'existant** :
   - Ne duplique pas de système de raccourcis existant (vérifie d'abord si un listener global `keydown` existe déjà).
   - Mets à jour `HISTORIQUE_PROMPTS.md` (en ajoutant aussi les entrées de push/fusion précédentes si nécessaire, sans supprimer l'existant).

### Vérifications
- Exécute `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Rends-moi un résumé concis des fichiers créés/modifiés et confirme que rien n'est commité ni poussé.
````

**Résumé :** nouvelle palette (`src/core/navigation/PaletteCommandes.tsx`, `commandes.ts`), ouverte par `Ctrl + K` / `⌘ + K` ou la pilule de la barre du haut : pages par rôle, actions rapides, recherche floue.
`theme.ts` et `BoutonTheme.tsx` partagent la bascule du thème ; fiche « Barre supérieure », son miroir, la visite de l'accueil et `README.md` mis à jour. Aucun module modifié.

## 171. 2026-12-20 — Affinage de la palette de commandes

````text
En restant strictement sur `feat/palette-commandes` et sans toucher à `src/modules/`, affine l'UX de `PaletteCommandes.tsx` et `commandes.ts` suite au test vidéo :

1. Recherche & classement :
   - Enrichis les synonymes/mots-clés (ex. `abs` / `absence` / `congé` -> GTA & Nouvelle demande, `paie` / `export` / `variables` -> Variables & soldes).
   - Priorise les correspondances exactes/préfixes avant les correspondances partielles et déduplique ou regroupe les sous-entrées trop proches.

2. Densité à l'ouverture :
   - Limite la vue sans filtre aux actions rapides clés et aux pages principales (avec un plafond visible raisonnable pour éviter un long scroll initial).

3. Clavier & transitions :
   - Garde `↑` / `↓` / `Entrée` / `Échap` réactifs, conserve le verrou si une modale est déjà ouverte, et vérifie la fermeture au clic extérieur.
   - Ajoute un court rappel de test à vérifier en local (dont le repli mobile et le clic extérieur).

Relance `npx tsc --noEmit`, `npm run lint` et `npm run build`, sans commit ni push.
````

**Résumé :** `commandes.ts` : synonymes, pluriels, classement en 7 rangs, entrées voisines regroupées, pages principales par rôle ; `PaletteCommandes.tsx` : ouverture allégée, fondu, liste adaptée au mobile.
Fiche « Barre supérieure », son miroir et `README.md` (liste de vérification locale) mis à jour.

## 172. 2026-12-20 — Finitions de la palette de commandes

````text
En restant strictement sur `feat/palette-commandes` et sans toucher à `src/modules/`, peaufine `PaletteCommandes.tsx` et `commandes.ts` (sans commit ni push) :

1. Pertinence sur les préfixes très courts (1 lettre) :
   - Lorsqu'un seul caractère est saisi (ex. `p`), priorise strictement les titres de modules et pages principales commençant par cette lettre (ex. `Paramétrage`, `Planning`) avant les entrées secondaires ou mots-clés internes (comme `Date limite`, `Boîte de réception`, `Mes tickets`).

2. Transitions de navigation :
   - Ferme la palette immédiatement au déclenchement d'une navigation (sans bloquer l'affichage) et évite tout saccade ou flash pendant le changement de vue.

3. Responsive & mobile (375 px) :
   - Vérifie que la pilule de recherche se réduit bien en simple icône loupe dans la barre du haut sans chevaucher les pastilles d'alertes.
   - Vérifie que la modale s'adapte proprement à un écran de 375 px (marges latérales, hauteur max compatible avec le clavier virtuel, zone de clic confortable sur les résultats, fermeture propre en touchant le voile extérieur, et défilement tactile fluide sans changer la sélection).

4. Vérifications :
   - Lance `npx tsc --noEmit`, `npm run lint` et `npm run build`.
   - Rends-moi un résumé concis des ajustements effectués.
````

**Résumé :** `commandes.ts` : classement propre à une seule lettre, entrées au nom des modules ; `PaletteCommandes.tsx` : préchargement de la page choisie, Entrée maintenue neutralisée, hauteur calée sur le clavier virtuel, lignes de 48 px sur mobile.
Fiche « Barre supérieure », son miroir et `README.md` mis à jour.

## 173. 2026-12-20 — Commit, fusion et push de la palette de commandes

````text
Finalise et pousse le lot palette de commandes (`feat/palette-commandes`) en local avec git (sans utiliser `gh`) :

1. Vérifie `git status` sur `feat/palette-commandes` et fais un commit local propre avec les modifications en cours (dont `HISTORIQUE_PROMPTS.md` / `README.md` si non encore inclus).
2. Passe sur `main`, récupère l'état distant (`git pull --rebase origin main`), puis fusionne `feat/palette-commandes` dans `main` (`git merge --no-ff feat/palette-commandes`).
3. Relance `npx tsc --noEmit`, `npm run lint` et `npm run build`.
4. Si tout est vert, pousse `main` (`git push origin main`), puis supprime `feat/palette-commandes` en local et sur `origin` une fois la fusion confirmée.

Rends-moi un résumé concis avec le SHA final et l'état de `git status`.
````

**Résumé :** commit du lot sur `feat/palette-commandes`, puis fusion dans `main`, vérifications et push demandés dans la foulée.
Aucun autre fichier modifié.

## 174. 2026-12-20 — Journal de prompts L3 (Excel) : sessions de Maxime

````text
@"C:\Users\Maxime\Downloads\Journal_de_Prompts_Leonida_L3-v7_export (1).xlsx"
A partir de l'historique des prompts, je veux que tu mettes à jour mon journal de prompt ; garde la mise en forme et reprends ma façon de parler ; juste fait attention à la colonne où on doit reprendre le prompt précis.
````

**Résumé :** `Journal_de_Prompts_Leonida_L3-v9.xlsx` (hors dépôt) : 5 lignes JP-93 à JP-97 ajoutées au nom de Maxime (entrées 157 à 173 de ce journal), prompts copiés mot pour mot, mise en forme conservée.
Synthèse, titre et filtre étendus à 97 entrées ; aucun fichier du projet modifié hormis ce journal.

## 175. 2026-12-20 — Cybersécurité étape 6 : RGPD et imports

````text
Contexte : projet SIRH Leonida (L3, Next.js / Supabase / région Vercel dub1, scripts Node dans scripts/).
Les étapes 1 à 5 du module Paramétrage & Cybersécurité sont déjà en place. On passe maintenant uniquement à l'Étape 6 (RGPD & Imports) et ses garde-fous complémentaires (réf. CNIL / Art. 13-14-15-17-20-22).

1. Dans Paramétrage & Cybersécurité (src/core/securite/ + /parametrage, réservé RH_ADMIN) :
- Journaliser les événements RGPD (export, purge Art. 17) dans security_audit_logs via logSecurityEvent(...) sans donnée personnelle (pas de nom, e-mail ni CV).
- Exposer le statut des garde-fous RGPD (rétention/archivage, exceptions Art. 17 §3, note sauvegardes) et la fiche/visite guidée associée.
- Implémenter l'action d'effacement Art. 17 (suppression en cascade base + pièces jointes) avec contrôle RBAC strict.

2. Hors onglet Cybersécurité (dépôt, scripts & modules métier) :
- .gitignore : exclure BDD.xlsx et les imports/exports CSV/XLSX locaux.
- scripts/ : ajouter une purge/suppression explicite après import-collaborateurs.mjs / verifier-import.mjs (sans écrire de lignes sensibles dans les logs).
- Recrutement / candidats : champs de traçabilité origine/info (Art. 13/14), échéance d'archivage/purge, et validation humaine obligatoire (Art. 22).
- scripts/tester-securite.mjs : ajouter un test dédié Art. 17 + vérifier la cohérence avec supabase/migrations/*.sql.

3. Garde-fous complémentaires à intégrer / vérifier :
- Droit d'accès et de portabilité (Art. 15 et 20) : export JSON/PDF limité au concerné ou RH_ADMIN.
- Isolation directe en base : vérifier les règles RLS Supabase en complément des contrôles Next.js.
- Protection CSV : neutraliser les cellules commençant par =, +, - ou @ à l'export (journal d'audit et exports RH).
- Rotation des secrets : documenter la procédure de rotation de SESSION_SECRET et ENCRYPTION_KEY en complément de la fiche crise cyber.

Consigne : liste d'abord les écarts sur cette Étape 6 dans le dépôt actuel (sans toucher à la v7 ni à la v9 du journal), propose un plan court, puis applique les changements par diff ciblé.
````

**Résumé :** migration `0048_rgpd.sql`, sous-onglet « Cybersécurité > RGPD » (état, export, effacement art. 17), « Mes données personnelles » dans le profil, traçabilité et décision humaine pour les candidats, CSV protégés.
`BDD.xlsx` retiré du suivi git, scripts `purger-fichiers-import`, `rotation-cle` et `tester-rgpd`, imports sans valeur dans les messages ; fiches, miroirs, `README.md` et `CLAUDE.md` mis à jour.

## 176. 2026-12-20 — Migration 0048 seule et blocage formation_*

````text
N'applique pas encore db:migrate sur toute la base.
1. Vérifie d'abord si tu peux n'exécuter que la migration 0048_rgpd.sql (sans rejouer les 47 précédentes), mais attends ma confirmation après que j'aie fait une sauvegarde / prévenu l'équipe.
2. Pour les tables formation_* absentes du dépôt, documente simplement le point dans le README (blocage connu pour l'effacement Art. 17 d'un salarié).
3. On laisse BDD.xlsx dans les anciens commits pour ne pas réécrire l'historique Git (données fictives L3).
4. Ne fais ni commit ni push pour l'instant, mais donne-moi la commande exacte pour lancer uniquement la 0048 quand je serai prêt.
````

**Résumé :** `scripts/migrate.mjs` accepte un nom de fichier pour n'appliquer que cette migration ; prérequis de la 0048 contrôlés en lecture seule, rien n'est appliqué à la base partagée.
`README.md` : commande ajoutée et blocage connu des tables `formation_*` pour l'effacement d'un salarié (art. 17).

## 177. 2026-12-20 — Application de la migration 0048

````text
node scripts/migrate.mjs 0048_rgpd.sql
````

**Résumé :** migration `0048_rgpd.sql` appliquée seule à la base Supabase partagée, puis contrôlée en lecture seule.
Aucun autre fichier du projet modifié.

## 178. 2026-12-20 — Commit et push de l'étape 6 (RGPD & Imports)

````text
La migration `0048_rgpd.sql` est déjà appliquée sur Supabase et mes vérifications visuelles sont OK.

Prépare le commit et pousse la branche pour déployer sur Vercel :
1. Vérifie avec `git status` que `BDD.xlsx` est bien retiré du suivi Git (sans le supprimer de mon poste) et qu'aucun `.env.local` ni export temporaire `.csv`/`.xlsx` n'est inclus.
2. Fais un commit propre regroupant toute l'Étape 6 (RGPD & Imports) et ses garde-fous, ainsi que la mise à jour de `README.md`, `scripts/migrate.mjs` et `HISTORIQUE_PROMPTS.md`.
3. Pousse la branche (`git push`) pour déclencher le déploiement et rétablir la compatibilité avec la base sur le module Recrutement.
4. Donne-moi le hash du commit et la confirmation du push (et un court message prêt à envoyer à l'équipe pour leur dire de faire un `git pull` avant tout `npm run db:migrate`).
````

**Résumé :** commit de toute l'étape 6 (RGPD, imports, garde-fous, documentation) et push demandé pour le déploiement Vercel.
`BDD.xlsx` retiré du suivi git et conservé sur le poste ; aucun fichier `.env`, CSV ou Excel inclus.

## 179. 2026-12-14 — Recrutement : journal de prompts L3 (Excel) mis à jour au nom d'Antoine

**Auteur :** Antoine

````text
@"C:Users
tnpeDownloadsJournal_de_Prompts_Leonida_L3-v5.xlsx"
Avec les prompts que je t'ai envoyé, mets à jour ce fichier excel (je suis Antoine)
````

**Résumé :** livrable L3 hors dépôt : `Journal_de_Prompts_Leonida_L3-v6.xlsx` créé à partir de la v5 (conservée), avec les sessions d'Antoine JP-42 (Lot 2, 09/12) et JP-51 à JP-54 (14/12), prompts recopiés mot pour mot.
Identifiants suivants décalés d'un cran (ordre chronologique), titre, période et synthèse mis à jour (54 entrées : Maxime 24, Naoufel 17, Antoine 13) ; aucun fichier du code modifié.

## 180. 2026-12-16 — Recrutement : git pull

**Auteur :** Antoine

````text
gitpull
````

**Résumé :** `git pull` en avance rapide jusqu'à `ea19311` (14 commits : Paramétrage, tickets RH ADP, accueil par rôle, alertes, nettoyage transverse touchant aussi le Recrutement, migrations 0032 à 0036).
Conflit d'ajout dans ce journal résolu (entrée Recrutement du 14/12 renumérotée 106) ; aucun fichier du code modifié.

## 181. 2026-12-16 — Formation : Lot 1 – Catalogue Formation (développement local)

**Auteur :** Antoine

````text
@"D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB.RCT\FORMATION\EB_Lot1_Catalogue_Formation.docx" @"D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB.RCT\FORMATION\EB_Module_Formation.docx"

Nous démarrons le développement en local du nouveau module Formation, en commençant par le Lot 1 – Catalogue Formation, en nous appuyant sur l'EB détaillée du Lot 1 – Catalogue Formation (`EB_Lot1_Catalogue_Formation`), l'EB globale du module Formation (`EB_Module_Formation`) ainsi que les précisions métier et les conventions déjà posées dans le SIRH Leonida.

1. Audit du dépôt et préparation locale

* Vérifie l'état actuel du dépôt en local (`git status`, branche, environnement, base de données / `.env.local` et port opérationnel).
* Inspecte ce qui existe déjà dans le SIRH Leonida : design system sombre par défaut, accessibilité RGAA / WCAG 2.1 AA, centre de notifications, recherche globale, référentiel des 100 salariés, 9 services, types de contrat (CDI, CDD, Alternance, Freelance, Stage), 18 managers, 1 directeur général sans manager, 4 personnes RH, ainsi que le référentiel des 63 compétences.
* Prépare proprement les fondations/stubs nécessaires pour les liens avec le Lot 2 (Besoins et suivi) et le Lot 3 (Référentiel de compétences / échelle 1 à 10) sans casser l'existant ni bloquer le développement local du Lot 1.

2. Périmètre fonctionnel à développer – Lot 1 : Catalogue Formation

A. Consultation, recherche, filtrage et fiches de formation (F1-01 à F1-15)

* Onglet « Catalogue » du module Formation visible de tous les salariés (y compris stagiaires, alternants et freelances, selon les règles convenues), accessible depuis le menu et la recherche globale, pensé mobile-first pour la consultation, la recherche et la demande d'inscription.
* Affichage en cartes (avec bascule en liste) : titre, thème, badges de certification (certifiante ou non, avec intitulé, organisme et validité si certifiante), d'origine (interne ou externe) et de modalité (présentiel, à distance en direct, e-learning, mixte) affichés avec icône et libellé, durée en heures, et prochaine session.
* Recherche textuelle (titre, thème, compétence visée, organisme) et filtres combinables (thème, certifiante/non certifiante, interne/externe, modalité, durée, compétence/famille visée, session ouverte) avec compteur de résultats, réinitialisation, mémorisation des derniers filtres et tri (nom, durée, prochaine session).
* Fiche détaillée d'une formation : objectifs, public cible, prérequis, durée, compétences visées et niveau cible (sur l'échelle de 1 à 10 à structurer avec le Lot 3), organisme ou formateur/auteur, liste des sessions (dates, lieu ou lien, places restantes, état : Ouverte, Complète, Terminée, Annulée avec motif), action « Demander à m'inscrire » vers le flux de besoin (Lot 2), favoris/souhaits et lien de partage.
* Règle sur les coûts : prévoir la donnée de coût par participant en respectant les règles de visibilité (masquée pour les collaborateurs ; à structurer/paramétrer pour les managers et RH selon les points À VALIDER).
* Gestion du catalogue côté RH : créer, modifier, publier, suspendre, archiver (avec passage en brouillon et historique des modifications ; une formation archivée disparaît du catalogue actif mais reste conservée dans l'historique des salariés qui l'ont suivie), gérer les sessions, gérer les listes paramétrables (thèmes, modalités, organismes, langues, motifs d'annulation) et exporter en Excel/CSV.

B. Modules e-learning proposés par les salariés « experts » (F1-20 à F1-32)

* Repères de l'échelle de compétences sur 10 : 1–3 Junior (notions ou pratique encadrée), 4–5 Confirmé (autonomie sur le périmètre courant), 6–8 Senior (capacité à cadrer, transmettre ou piloter des sujets complexes), 9–10 Expert (référence pointue / transverse).
* Le bouton/espace « Proposer un module e-learning » n'apparaît que pour les salariés disposant d'au moins une compétence au niveau expert (hypothèse par défaut : 9 ou 10/10, configurable), avec rel Lecture du niveau au moment de la proposition et conservation d'une proposition déjà engagée en cas d'évolution ultérieure (règles à rendre configurables).
* Formulaire de proposition (brouillon puis envoi avec contrôle des champs, alerte non bloquante si doublon/sujet similaire, accusé de réception) et suivi dans « Mes propositions » avec statuts (icône + libellé) et commentaires.
* Circuit de validation : première validation par le manager direct (ou hiérarchie supérieure / RH si manager expert ou cas du directeur général, sans auto-validation), puis validation RH (autre que l'auteur), passage « En réalisation » avec dépôt de supports et suivi du temps estimé/consommé, contrôle avant publication, puis publication au catalogue avec mention de l'auteur et badge « Module interne » (diffusion/lecture directe dans le SIRH prévue pour les modules internes).

3. Règles transverses, notifications, RGPD, UX/UI et points À VALIDER

* Design system sombre de Leonida, conformité RGAA / WCAG 2.1 AA, statuts toujours accompagnés d'une icône et d'un libellé (jamais la couleur seule), mobile-first côté consultation/parcours salarié et poste de travail côté gestion RH.
* Intégration au centre de notifications existant (propositions à valider, décisions, compléments, publication, modifications/annulations de session, demandes d'inscription) en limitant strictement chaque notification au profil et au périmètre concernés.
* Traçabilité de toutes les actions clés (auteur, date, ancienne/nouvelle valeur, commentaire), respect des droits par périmètre hiérarchique et base configurable pour les points « À VALIDER » (paliers exacts, règles d'accès par contrat, visibilité des coûts pour les managers, rôle/périmètre des 4 RH / profil formation, délais et règles sur le temps de création et la propriété des contenus).
* Hors périmètre initial : pas de gestion comptable/paie/facturation ni d'intégration à des plateformes externes inexistantes.

4. Méthode de travail et livrable attendu
5. Présente un court plan d'implémentation aligné sur le dépôt local.
6. Implémente le Lot 1 en local de manière propre, typée et modulaire, et vérifie que l'application locale compile et démarre sans erreur.
7. Indique les fichiers créés ou modifiés, comment lancer et tester le Lot 1 en local (parcours salarié, salarié expert e-learning, validation manager/RH et gestion catalogue RH), ainsi que les points « À VALIDER » restant à confirmer.
````

**Résumé :** nouveau module `src/modules/formation/` (route `/formation`) et migration `0037_formation_catalogue.sql` : catalogue (cartes ou liste, recherche, filtres mémorisés, tri, fiche, sessions, demande d’inscription vers le Lot 2, souhaits, partage), gestion RH (statuts, versions, sessions, listes, export Excel/CSV, historique) et circuit e-learning des experts (manager puis RH, supports, temps, contrôle, publication « Module interne »), fondations des Lots 2 et 3.
Socle touché avec l’accord d’Antoine : entrée de menu (`menu.ts`) et origine d’alerte « FORMATION » (`alertes/types.ts`, contrainte `alertes_module_check`) ; parcours testés dans le navigateur avec les comptes de démonstration puis données de test supprimées.

## 182. 2026-12-16 — Formation : commit local du Lot 1 (sans push)

**Auteur :** Antoine

````text
Oui, fais un commit local propre (sans push pour l'instant).

Je vais lancer l'application en local (npm.cmd run dev) et recetter le Lot 1 sur /formation avec les comptes de démo (Pierre Blanc, Alice Garcia, Maxime Durand) en vérifiant le catalogue, les demandes, le parcours e-learning complet et la gestion RH, ainsi que les points non encore testés dans le navigateur (auto-validation, cas du DG, relances).

Donne-moi simplement le message du commit effectué et confirme-moi que je peux démarrer mes tests en local tout de suite.
````

**Résumé :** commit local du module Formation Lot 1 (module, route, migration 0037, entrée de menu, origine d’alerte FORMATION, CLAUDE.md, journal) ; aucun push.
Serveur de développement de l’assistant arrêté pour libérer le port 3000 avant la recette locale d’Antoine.

## 183. 2026-12-20 — Formation : Lots 2 (besoins et suivi) et 3 (référentiel de compétences) en local

**Auteur :** Antoine

````text
@"D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB.RCT\FORMATION\EB_Lot2_Besoins_Suivi_Formation.docx" @"D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB.RCT\FORMATION\EB_Lot3_Referentiel_Competences.docx"

Tu agis en tant qu'architecte logiciel full-stack, expert SIRH et UI/UX designer senior sur le projet Leonida-SIRH.
Le dépôt Git en local vient d'être mis à jour avec les expressions de besoin détaillées du Lot 2 – Besoins et suivi (EB_Lot2_Besoins_Suivi_Formation.docx) et du Lot 3 – Référentiel de compétences (EB_Lot3_Referentiel_Competences.docx), en continuité du Lot 1 – Catalogue Formation déjà développé juste avant dans le module Formation. Règle Git impérative : on garde tout en local (commits locaux autorisés), mais on ne fait AUCUN git push sur le dépôt distant ni aucune mise en production (ni le Lot 1 fait juste avant, ni les Lots 2 et 3). Ta mission est d'intégrer ces deux lots en local de manière cohérente, modulaire et testable.

1. Audit de l'existant et préparation locale

* Vérifie l'état du dépôt (git status, branche, historique local incluant le Lot 1 non poussé, .env.local / port Supabase actif, migration 0037 déjà appliquée et module src/modules/formation/ existant).
* Reprends les briques partagées de Leonida (design system sombre par défaut, RGAA / WCAG 2.1 AA, centre de notifications, recherche globale, statuts avec icône + libellé, référentiel des 100 salariés / 9 services / 18 managers / DG / 63 compétences) et fais évoluer les tables/stubs du Lot 1 si nécessaire sans casser ce qui fonctionne.
* Respecte la règle d'isolement et de cloisonnement : pas de module d'auto-évaluation / entretiens annuels complet (hors périmètre, à connecter plus tard), pas de comptabilité/paie/facturation.

2. Intégration du Lot 2 – Besoins et suivi (F2-01 à F2-32)

* Remontée et double validation des besoins (manager puis RH ; pour une demande d'un manager pour lui-même : N+1 + RH ; pour le DG : RH ; refus/complément avec commentaire obligatoire ; suivi des statuts et historique tracé).
* Intégration avec le Lot 1 : « Demander à m'inscrire » crée un besoin rattaché au circuit ; alertes de cohérence (déjà inscrit/suivi, seuil budgétaire) ; visibilité informative des propositions e-learning d'experts.
* Planification et suivi de réalisation : regroupement de besoins en sessions, gestion des places et listes d'attente (visibles Formation), états datés et historisés (À planifier / Planifié / En cours / Terminé, Annulé, Reporté avec motif obligatoire), passage auto pour l'e-learning interne et mise à jour RH pour le présentiel/externe ; une formation terminée ne modifie pas directement les points de compétence.
* Budget de formation : enveloppe annuelle par équipe (paramétrable, défaut 100 000 € à l'init et repères de cadrage à documenter), jauge visuelle avec message d'alerte à 80 % (configurable) et alerte rouge non bloquante au-delà de 100 % (dérogation/financement autre), pilotage manager sur son équipe, suivi RH global, profil Comptabilité en lecture sur le détail de toutes les équipes, exports Excel/CSV.
* Vues : « Mes formations » (salarié, sans coût), « Mon équipe » (manager, avec coûts par participant selon cadrage), pilotage RH et tableaux de bord.

3. Intégration du Lot 3 – Référentiel de compétences (F3-01 à F3-50)

* Référentiel structuré par familles (rattachement des 63 compétences, édition/ajout/archivage/fusion avec contrôle d'impact) et échelle entière de 1 à 10 (Junior 1–3, Confirmé 4–5, Senior 6–8, Expert 9–10, icône + libellé) applicable à tous les contrats (CDI, CDD, alternance, stage, freelance).
* Édition rapide des notes côté RH (tiroir latéral / curseur / saisie clavier, motif et source obligatoires, historique et retour arrière tracés) et gestion du circuit de validation des entretiens.
* Visualisations interactives et accessibles : tableau salariés × compétences triable (mono et multi-colonnes), filtres croisés avec compteurs en direct (ex. >= 8), carte de chaleur interactive services × familles, diagrammes de Kiviat (radar) comparatifs, alternative tableau pour chaque graphique, masquage sous seuil d'effectif minimal, exports Excel/CSV et image.
* Analyses (forces, vigilances/dépendances, écarts), règle de perte exceptionnelle du palier Expert (e-learning en cours abandonné/supprimé, module déjà publié maintenu en ligne) et passerelles vers le Lot 1 et le module Recrutement.

4. Livrable attendu

* Résume le plan de migration/intégration et les points « À VALIDER » conservés comme paramètres.
* Implémente le code, les migrations/requêtes et les tests/vérifications (typecheck, lint, build).
* Confirme explicitement que le Lot 1 (ainsi que les ajouts des Lots 2 et 3) reste uniquement en local et qu'aucun git push n'a été exécuté.
* Indique les fichiers créés/modifiés, les commandes pour lancer et recetter les Lots 2 et 3 en local sur /formation, ainsi que les éventuels écarts restants.
````

**Résumé :** module Formation étendu (migration 0049, `donnees/` suivi, besoins, budget, compétences, automatismes, exports ; onglets Besoins, Suivi, Budget, Compétences avec tableaux, carte de chaleur, radar, exports image, README) : double validation manager puis RH, planification avec liste d’attente, budget par équipe à jauge, notes 1-10 avec tiroir, historique et validation RH.
Recette navigateur avec les comptes de démonstration puis données de test supprimées ; typecheck, lint et build OK ; commit local uniquement, aucun push ni mise en production.

## 184. 2026-12-20 — Formation : recette fonctionnelle des Lots 1, 2 et 3 (162 tests)

**Auteur :** Antoine

````text
@"D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB.RCT\FORMATION\Recette_Lot1_Catalogue_Formation.xlsx" @"D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB.RCT\FORMATION\Recette_Lot2_Besoins_Suivi_Formation.xlsx" @"D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB.RCT\FORMATION\Recette_Lot3_Referentiel_Competences.xlsx"

Voici le prompt prêt à envoyer à Claude avec tes trois fichiers Excel (soit 162 cas de test au total : 61 pour le Lot 1, 50 pour le Lot 2 et 51 pour le Lot 3, tous actuellement non renseignés).
Tu agis en tant que testeur QA / expert recette SIRH sur le projet Leonida-SIRH en local.
Je te joins mes 3 cahiers de recette Excel du module Formation (en local, sans push Git) :

* Recette_Lot1_Catalogue_Formation.xlsx (onglet « Recette Lot 1 Catalogue », 61 tests, préfixes CF-xx)
* Recette_Lot2_Besoins_Suivi_Formation.xlsx (onglet « Recette Lot 2 Besoins Suivi », 50 tests, préfixes BS-xx)
* Recette_Lot3_Referentiel_Competences.xlsx (onglet « Recette Lot 3 Référentiel », 51 tests, préfixes RC-xx)

Ta mission est d'exécuter l'intégralité des 162 lignes de test en local, de renseigner les fichiers Excel selon leur mode d'emploi (un seul « X » par ligne dans OK ou KO, jamais les deux, et explication détaillée dans « Commentaires »), et de me donner un compte rendu clair et factuel.

1. Règles strictes d'exécution

* Exécute les tests lot par lot, ligne par ligne, sur l'application démarrée en local avec les profils/comptes appropriés (collaborateur, manager, RH / formation, comptabilité selon le cas).
* Interdiction de tricher ou d'inventer des résultats : si un test n'a pas pu être exécuté ou n'est pas couvert, marque-le KO (ou signale-le explicitement dans Commentaires + synthèse) plutôt que de mettre OK par défaut.
* Ne modifie pas le code applicatif pendant la passe de recette : note chaque anomalie en KO avec la cause exacte (écart attendu vs obtenu, erreur console/API/SQL, route ou composant suspect), puis propose un plan de correction séparé à la fin.
* Nettoie les données de test créées pendant la recette (ou indique précisément ce qui reste en base).

2. Mise à jour des fichiers Excel

* Remplis les colonnes OK, KO et Commentaires dans chacun des 3 classeurs en conservant la mise en forme et les formules des onglets « Synthèse » (pour que les compteurs OK / KO / taux de réussite se mettent à jour automatiquement).
* Renseigne aussi l'en-tête si pertinent (environnement local, version testée, date) et fournis-moi les 3 fichiers complétés en téléchargement.

3. Restitution attendue dans la réponse

* Pour chaque lot, liste tous les tests en KO (N°, Réf. exigence, Fonctionnalité, statut KO, pourquoi c'est KO).
* Donne un tableau récapitulatif global (Lot 1, Lot 2, Lot 3, Total : Tests, OK, KO, Non réalisés).
* Classe les KO par priorité (bloquants / M vs S) et propose les corrections à faire après recette.
* Confirme qu'aucun git push n'a été effectué.

Commence par vérifier que le serveur local et la base répondent, puis déroule les 3 cahiers sans sauter de lignes.
````

**Résumé :** recette exécutée sur localhost:3000 (commit ee63027) avec les comptes de démonstration : Lot 1 49 OK / 12 KO, Lot 2 29 OK / 21 KO, Lot 3 25 OK / 26 KO ; classeurs complétés en copies « _resultats.xlsx » dans EB.RCT/FORMATION, formules de Synthèse conservées.
Aucun code applicatif modifié ; données de test supprimées (base identique à la sauvegarde d’avant recette, séquences recalées) ; aucun push.

## 185. 2026-12-20 — Formation : corrections bloquantes de recette (droits d’accès et traçabilité)

**Auteur :** Antoine

````text
Oui, tu peux commencer les corrections bloquantes dans src/modules/formation/, en priorité sur les droits d'accès et la traçabilité, en restant strictement en local (aucun git push).
Procède par lot de corrections cohérentes :

1. Corrige d'abord les KO bloquants liés aux droits et à la traçabilité.
2. Vérifie que le typecheck, le lint et le build passent après tes modifications.
3. Re-teste uniquement les scénarios KO concernés en local pour confirmer qu'ils passent désormais OK.
4. Fais un point concis avec la liste des fichiers modifiés, les KO résolus et les prochains KO à traiter (avec un commit local si tout est propre).
````

**Résumé :** droits (onglet Gestion sans le rôle BUDGET, Besoins réservé aux managers et à l’équipe formation, « Mes formations » avec mes besoins) ; historique lisible (libellés de listes, statuts, services) ; consultations tracées (migration 0050, `tracerConsultation`, journal dans Gestion).
CF-58, BS-01, BS-47, CF-22, CF-59, CF-60, BS-48, RC-49 re-testés OK en local ; typecheck, lint, build OK ; données de test supprimées ; commit local, aucun push.

## 186. 2026-12-20 — Formation : cahiers de recette mis à jour et serveur local relancé

**Auteur :** Antoine

````text
Peux-tu maintenant :

1. Mettre à jour et me renvoyer les 3 cahiers de recette complétés (`Recette_Lot1_Catalogue_Formation_resultats.xlsx`, `Recette_Lot2_Besoins_Suivi_Formation_resultats.xlsx` et `Recette_Lot3_Referentiel_Competences_resultats.xlsx`) en intégrant les corrections déjà effectuées et re-testées OK (droits, traçabilité, et niveaux attendus / écarts), sans écraser les fichiers originaux et en gardant les onglets « Synthèse » à jour. Indique-moi le chemin exact de chaque fichier (ou rends-les téléchargeables) ainsi qu'un bref récapitulatif du nombre de OK / KO restants par lot.
2. Vérifier que le serveur de développement local tourne sur le port 3000 (le relancer proprement avec `.env.local` sur le port 5432 si besoin), confirmer qu'il répond bien (code 200) et me donner le lien exact en local pour tester directement les modifications (ex. http://localhost:3000/formation) ainsi que les comptes en un clic à utiliser.

Rappelle-moi aussi qu'aucun git push n'a été effectué et que tout reste bien en local.
````

**Résumé :** cahiers « _resultats.xlsx » régénérés depuis les originaux (intacts) : 8 KO corrigés en a2728df passés OK (CF-22, CF-58, CF-59, CF-60, BS-01, BS-47, BS-48, RC-49), Synthèse recalculée ; niveaux attendus / écarts non implémentés, donc laissés KO.
Serveur de développement relancé sur le port 3000 (`npm run dev`, `.env.local`, base sur le port 5432) : réponses 200 vérifiées ; aucun push.

## 187. 2026-12-20 — Formation : régénération propre des cahiers de recette (fichier Lot 3 corrompu)

**Auteur :** Antoine

````text
Le fichier `Recette_Lot3_Referentiel_Competences_resultats.xlsx` que tu as généré affiche une erreur de corruption à l'ouverture dans Excel (« Nous avons trouvé un problème dans le contenu... ») et, une fois récupéré, le classeur est vide.
Peux-tu régénérer proprement les 3 fichiers `_resultats.xlsx` dans `D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB.RCT\FORMATION\` en procédant ainsi :

1. Repars à chaque fois du fichier original vierge (`Recette_Lot1_Catalogue_Formation.xlsx`, `Recette_Lot2_Besoins_Suivi_Formation.xlsx`, `Recette_Lot3_Referentiel_Competences.xlsx`), sans jamais réécrire ni altérer la structure des onglets, les formules de l'onglet « Synthèse » ou les styles XML.
2. Écris uniquement les valeurs (`X` dans OK ou KO, texte simple dans Commentaires) dans les cellules cibles des onglets de recette.
3. Si une bibliothèque comme `openpyxl` corrompt le XML des classeurs existants (à cause de validations de données, styles ou formules), génère des fichiers `.xlsx` neufs et propres (ou passe par un export CSV/Excel propre et valide) puis vérifie qu'ils s'ouvrent sans erreur (test de relecture complète + vérification que les lignes et compteurs OK/KO ne sont pas vides).
4. En complément, affiche aussi directement dans ta réponse le tableau récapitulatif des KO restants par lot (Lot 1, Lot 2, Lot 3) pour que je puisse les lire immédiatement même sans Excel.
````

**Résumé :** cause : ExcelJS réécrivait tout le classeur (styles, thème, feuilles) ; les 3 « _resultats.xlsx » sont régénérés depuis les originaux en ne modifiant que le contenu des cellules ciblées dans le XML (sheet1 et sheet2), styles, formules et onglets intacts.
Contrôles : XML valide, structure identique aux originaux, relecture SheetJS / ExcelJS et ouverture dans Excel avec recalcul (53/8, 32/18, 26/25) ; aucun code applicatif modifié, aucun push.

## 188. 2026-12-22 — Formation : correction des KO de recette (Lots 1 à 3) et seconde passe

**Auteur :** Antoine

````text
Tu agis en tant qu'architecte logiciel full-stack, expert SIRH, UI/UX designer senior et testeur QA sur le projet Leonida-SIRH.
Maintenant que j'ai accès aux résultats de recette et que tous les KO des Lots 1, 2 et 3 sont identifiés, corrige le maximum de KO possible (en commençant par les bloquants et priorités M, puis S et C si faisable), exécute une seconde passe de recette complète en local et renvoie-moi les 3 fichiers Excel mis à jour dans le même format et au même emplacement que la dernière fois.
1. Corrections des KO (en local, sans git push)
* Traite l'ensemble des KO relevés sur les Lots 1, 2 et 3 (droits, traçabilité, niveaux attendus/écarts, référentiel/familles, filtres, pièces jointes/justificatifs, notifications, exports, accessibilité et points transverses autorisés).
* Respecte les règles de Leonida : design system sombre par défaut, RGAA / WCAG 2.1 AA, statuts avec icône et libellé, cloisonnement strict des périmètres et confidentialité, et conservation des paramètres « À VALIDER » configurables.
* Si un KO ne peut pas être corrigé (dépendance externe, arbitrage métier ou point hors périmètre), explique clairement pourquoi et garde-le en KO documenté.
* Lance typecheck, lint et build pour vérifier qu'il n'y a aucune régression.
2. Seconde passe de recette et fichiers Excel
* Re-teste en local les scénarios corrigés (et vérifie l'ensemble des lignes des 3 cahiers) avec les comptes de démo appropriés.
* Mets à jour les 3 fichiers `_resultats.xlsx` dans `D:\ETUDES\Sorbonne\Gouvernance IT\Projet\EB.RCT\FORMATION\` (en repartant proprement des originaux si besoin pour éviter toute corruption XML, avec onglet « Synthèse » à jour et fichiers valides à l'ouverture).
* Nettoie les données de test créées pendant la passe.
3. Compte rendu attendu
* Tableau récapitulatif avant / après par lot (Total, OK, KO, Non réalisés).
* Liste des KO désormais passés OK et des éventuels KO restants (avec la raison).
* Confirmation de la génération et du chemin des 3 fichiers `_resultats.xlsx`, du statut du serveur local (ex. http://localhost:3000/formation) et qu'aucun git push n'a été effectué.
````

**Résumé :** `src/modules/formation/` + migrations 0051-0052 : niveaux attendus et écarts, échelle paramétrable, familles (renommage, fusion), auto-évaluation, fiche salarié et courbe, carte (mesures, détail, familles, mobile), radar par équipe / famille / attendu, filtres (besoins, suivi, budget, équipe), chargé de formation, session complète, justificatifs, e-learning automatique, alertes budget 80 % / dérogation 100 % (À VALIDER), notifications manager, erreurs par champ, liste « Modalités détaillées », date cible, exports conformes aux filtres.
Seconde passe : 158 OK / 4 KO (CF-02 et RC-33 recherche globale dans `src/core`, RC-45 module Recrutement, BS-17 aucun stagiaire présent) ; données de test nettoyées (diff nul), typecheck / lint / build OK, cahiers régénérés ; aucun push.

## 189. 2026-12-22 — Formation : synchronisation du dépôt avant push (arrêt sur conflits)

**Auteur :** Antoine

````text
Les recettes des Lots 1, 2 et 3 sont validées. Je t'autorise maintenant à synchroniser le dépôt puis à push le module Formation dans son intégralité.

1. Récupération des nouveautés distantes

* Vérifie l'état local (`git status`, branche courante, commits locaux dont `a2728df` et `2c2c017`, fichiers non suivis / éventuels fichiers de recette à exclure ou garder).
* Fais un `git fetch` puis rapatrie les nouveautés distantes (`git pull --rebase` ou merge propre selon la config de la branche ; si un conflit survient, arrête-toi et montre-moi les fichiers en conflit avant de forcer quoi que ce soit).

2. Vérifications avant push

* Rejoue `typecheck`, `lint` et le build de production après intégration des nouveautés distantes pour confirmer qu'il n'y a aucune régression sur le module Formation (`src/modules/formation/`, route `/formation`, migrations `0037` / `0050` / `0051` / `0052` et éventuels ajustements de socle).
* Vérifie que la base Supabase partagée (port 5432) est cohérente et qu'aucune donnée de test ou secret (`.env.local`) n'est inclus dans le push.

3. Push du module Formation complet

* Pousse l'ensemble des commits du module Formation (Lots 1, 2 et 3) vers la branche distante.
* Confirme-moi à la fin : la branche, le SHA final poussé, les fichiers inclus, l'état de `git status` et que le serveur local (`http://localhost:3000/formation`) reste opérationnel.
````

**Résumé :** `git fetch` : `main` en avance de 4 commits Formation et en retard de 29 ; simulation de fusion (`git merge-tree`) : 5 conflits
(`AccueilFormation.tsx`, `formation/index.ts`, `menu.ts`, `CLAUDE.md`, `HISTORIQUE_PROMPTS.md`) présentés avec une résolution proposée ; rien modifié ni poussé.

## 190. 2026-12-22 — Formation : fusion de origin/main, vérifications et push

**Auteur :** Antoine

````text
Oui, tu peux lancer le merge avec les résolutions proposées (garder notre version de `AccueilFormation.tsx` et `index.ts`, fusionner `menu.ts` en gardant « Entretiens & Performance » et Formation sans `bientot: true`, garder les lignes de `CLAUDE.md`, renuméroter `HISTORIQUE_PROMPTS.md` à partir de 179), sans renommer les deux migrations `0037_*`.
Je t'autorise aussi à mettre à jour les mentions obsolètes « bientôt disponible » pour Formation (`src/core/home/fichesUtilisationSirh.ts`, `docs/FICHES_UTILISATION_SIRH.md` et `Navigation.tsx`) et à vérifier que l'entrée 176 / migration `0048` ne bloque pas les tables `formation_*` ni le périmètre RGPD.
Ensuite :

1. Lance `typecheck`, `lint` et le build de production.
2. Vérifie l'état de la base et des fichiers à pousser (pas de `.env.local`, pas de données de test).
3. Fais le `git push` sur `main`.
4. Donne-moi le SHA final poussé, l'état de `git status`, la confirmation que `http://localhost:3000/formation` répond bien, et note la piste `Ctrl + K` (`4f1098a`) pour traiter `CF-02` / `RC-33` plus tard.
````

**Résumé :** fusion de `origin/main` (conflits résolus comme validé, historique Formation renuméroté 179 à 188) ; fiches d'utilisation Formation à jour (code et `docs/`), badge « Bientôt » retiré via `menu.ts` ;
0048 ne bloque pas `formation_*`, mais 22 clés étrangères `formation_*` sans `on delete` bloquent l'effacement art. 17 (noté dans le README du module, à arbitrer) ; typecheck, lint, build OK, puis push de `main`. Piste CF-02 / RC-33 : palette Ctrl + K (`4f1098a`).

## 191. 2026-12-22 — ADP : onglets horizontaux à la place du menu déroulant

**Auteur :** Naoufel

````text
Revois la navigation du module ADP pour adopter exactement le même visuel et fonctionnement d'onglets horizontaux que le module Paramétrage (et Communication / Mon dossier).

À faire :
1. Barre latérale gauche :
   - Remplace la liste déroulante (sous-menu accordéon) du module ADP par une entrée de menu directe simple qui ouvre la page principale d'ADP.
2. Page principale ADP :
   - Affiche en haut de page tous les anciens sous-éléments de la liste déroulante d'ADP sous forme d'onglets horizontaux cliquables, en réutilisant strictement le même composant / style d'onglets que dans Paramétrage (mêmes espacements, état actif, responsive et pastilles de notification si présentes).
   - Conserve intégralement le contenu, les formulaires, les droits d'accès et la logique métier de chaque vue.
3. Routage & URL :
   - Fais en sorte que l'URL ou le paramètre d'onglet soit synchronisé avec l'onglet actif (comme dans Paramétrage), et que les anciens liens/redirections vers les sous-pages d'ADP continuent d'ouvrir automatiquement le bon onglet.
   - Vérifie qu'au rechargement de la page (F5), l'utilisateur reste bien sur l'onglet ADP sélectionné.

Ne modifie aucune autre brique du SIRH. À la fin, fais-moi un court résumé des fichiers modifiés et des onglets migrés.
````

**Résumé :** ADP en entrée simple du menu latéral (`menu.ts`, `Navigation.tsx`) ; ses 6 onglets passent en haut de page (`AdministrationLayout`, `OngletsAdp`, composant partagé `OngletsHorizontaux`), adresses et droits inchangés.
Titres des vues ADP au niveau 2 sous le titre du module ; carte de l'accueil, fiches d'utilisation SIRH (code et `docs/`) et `CLAUDE.md` à jour.

## 192. 2026-12-22 — ADP : recherche unique, récapitulatif du salarié, Annuaire et Mon dossier hors du module

**Auteur :** Naoufel

````text
Fais les évolutions suivantes sur la navigation globale et sur le module ADP :

### 1. Sortir "Annuaire" et "Mon dossier" du module ADP
- Retire les onglets/entrées "Annuaire" et "Mon dossier" du module ADP.
- **Annuaire :** Place l'accès à l'Annuaire dans le bandeau supérieur (header), juste à droite de la barre de recherche globale (avec un style cohérent avec le header, icône + infobulle ou libellé court).
- **Mon dossier :** Ajoute l'entrée "Mon dossier" dans le menu déroulant qui s'ouvre au clic sur son propre profil (avec "Mode proxy", "Changer mdp", "Mes données perso"). Conserve intégralement son contenu (sous-onglets Informations / Mes documents), ses droits et ses pastilles de notification existantes.
- Assure-toi que toutes les anciennes routes/redirections vers ces deux écrans restent fonctionnelles.

### 2. Recherche unifiée dès l'ouverture du module ADP
- Au clic sur "ADP", affiche directement la recherche salarié en haut du module (commune à tous les onglets restants : Dossier personnel, Contrat, Événement, Protection sociale).
- Utilise le même composant de recherche classique que pour les 3 autres onglets : **Période + Matricule + Nom / Prénom**.
- **Comportement universel pour Dossier personnel :** puisque le dossier personnel n'est pas lié à une période spécifique, il reste accessible quelle que soit la période. Pour un salarié sorti, la recherche doit afficher/sélectionner automatiquement sa **dernière période** d'activité.
- Une fois un salarié sélectionné, cette sélection reste partagée lorsqu'on navigue entre les onglets d'ADP (sans avoir à le rechercher de nouveau).

### 3. Bandeau récapitulatif du salarié sélectionné (sous "Dossier et informations des salariés")
Une fois un salarié sélectionné dans la recherche, affiche un bloc récapitulatif bien lisible juste en dessous du titre **"Dossier et informations des salariés"** avec la hiérarchie suivante :
- **En gros :** Nom et Prénom du salarié.
- **Juste en dessous du nom :** le Matricule.
- **À droite du matricule (taille moyenne) :** la **date d'embauche sans coupure** (la date de début de la période d'emploi continue actuelle : si un salarié est parti puis revenu, prendre la date de sa dernière embauche ; s'il a eu une succession de contrats sans coupure, prendre la date de début du tout premier contrat de cette séquence continue).
- **À côté de la date d'embauche (conditionnel) :** afficher la **date de fin** uniquement si le salarié possède réellement une date de fin de sortie renseignée. **S'il n'a pas de date de fin, n'affiche absolument rien** (aucun texte, pas de tiret, pas de "date de fin : 0" ni "null").

Ne casse aucune règle métier, aucun droit d'accès et aucune pastille de notification existante. À la fin, fais-moi un court résumé des fichiers modifiés et de la logique utilisée pour calculer la date d'embauche sans coupure.
````

**Résumé :** Annuaire dans la barre supérieure et « Mon dossier » (avec pastille) dans le menu du profil (`src/core/navigation/`), adresses conservées ; ADP réservée au service RH et RH_ADMIN, avec 4 onglets, une recherche commune et la sélection portée par l'adresse (`CadreAdp`, `RechercheSalarie`).
Récapitulatif du salarié avec date d'embauche sans coupure et date de fin (`emploiContinu`) ; fiches d'utilisation SIRH, `CLAUDE.md` et test de sécurité à jour.

## 193. 2026-12-22 — Mise en valeur des éléments non lus et matrice d'import à la carte

**Auteur :** Naoufel

````text
Fais les deux évolutions suivantes :

### 1. Harmonisation visuelle des éléments avec pastille (Tickets & Documents)
Actuellement, les réponses du salarié sur une demande de document ressortent visuellement avec une couleur de fond / mise en valeur différente dans la liste.
- Applique **exactement le même traitement visuel** (couleur de fond / bordure / indicateur de ligne) à **tous les éléments concernés par une pastille orange non lue**, afin que l'utilisateur repère immédiatement sur la page quel ticket ou document a reçu une nouvelle action :
  - **Côté RH / Admin RH (`Communication > Suivi ticket` et `Communication > Suivi document`) :** nouveaux tickets, réponses salariés sur un ticket, nouveaux dépôts ou réponses sur une demande de document.
  - **Côté Salarié (`Mes échanges` et `Mon dossier > Mes documents`) :** réponses RH sur un ticket, nouvelles demandes de document ou refus RH.
- Dès que l'élément est ouvert / consulté (acquittement à la lecture), il doit retrouver automatiquement son apparence neutre normale en même temps que la pastille disparaît.
- Conserve toutes les règles existantes (aucune mise en avant orange pour un document validé, pas de mélange avec les mails non lus, cloisonnement des tickets RH).

### 2. Onglet "Import de masse" : Générateur de matrice dynamique à la carte
Sous les boutons **"Télécharger la matrice"** et **"Importer & contrôler"**, ajoute un système de sélection de colonnes par cases à cocher (façon requêteur) pour générer une matrice d'import sur mesure :
- **Architecture extensible (prioritaire) :** définis la liste des champs importables dans **un fichier/tableau de configuration centralisé et proprement typé** (ex. `id`, `label`, `category`, `required`, `description/format`, `columnKey`, `defaultSelected`), afin que mes collègues puissent ajouter de nouvelles cases/colonnes simplement en ajoutant une entrée dans cette config sans toucher au reste du code UI ni au moteur d'export.
- **Cases de base à mettre en place pour le socle (groupées par thème) :**
  - *Clé obligatoire (cochée & verrouillée)* : **Matricule** (indispensable pour identifier le salarié lors de l'import).
  - *Identité & Coordonnées* : Nom, Prénom, Email personnel, Téléphone, Adresse postale.
  - *Contrat & Affectation* : Date d'embauche, Type de contrat, Poste / Intitulé, Service / Département, Date de fin.
  - *Données bancaires / Admin* : IBAN, NIR (en respectant bien le chiffrement existant via `ENCRYPTION_KEY`).
- **Ergonomie :**
  - Boutons rapides *"Tout sélectionner"* / *"Tout désélectionner"* (en gardant toujours les clés obligatoires cochées).
  - Un bouton **"Télécharger la matrice"** qui génère un fichier (Excel/CSV selon le format déjà en place) contenant **uniquement** les colonnes cochées.
  - Un moteur **"Importer & contrôler"** qui lit dynamiquement les colonnes présentes dans le fichier importé, contrôle uniquement ces champs et met à jour les données correspondantes sans écraser les colonnes non incluses dans la matrice.

À la fin, indique-moi les fichiers modifiés et **le chemin exact du fichier de configuration** où mes collègues pourront ajouter leurs futures colonnes d'import.
````

**Résumé :** Même fond et barre orange pour tout ticket, document ou demande non lu, côté RH et salarié (`miseEnValeur`), avec un lien de notification par demande ou document côté salarié et un bouton « Marquer lu ».
Import en masse piloté par `configImportMasse.ts` : cases à cocher, matrice à la carte, contrôle des seules colonnes présentes, IBAN et NIR chiffrés ; fiches d'utilisation SIRH et `CLAUDE.md` à jour.

## 194. 2026-12-22 — Mes documents en 3 vues, matrice Excel mise en forme et export à la carte

**Auteur :** Naoufel

````text
Fais les ajustements suivants sur "Mon dossier > Mes documents", l'Import de masse et l'Export :

### 1. Sous-onglets dans "Mon dossier > Mes documents"
Découpe la vue "Mes documents" en 3 sous-onglets horizontaux :
- **"Synthèse"** (onglet principal par défaut) : tableau de suivi des types de documents du salarié avec leur statut : **En attente**, **À jour**, **Refusé**, **Expiré** (prévois le statut "Expiré" basé sur une future date d'expiration ; pour le moment, aucun document n'a de date d'expiration, donc aucun n'apparaît expiré).
- **"Demandes"** : regroupe uniquement les demandes de documents envoyées par les RH (avec la pastille orange sur les demandes en attente / refusées).
- **"Dépôts"** : regroupe l'historique des documents déposés par le salarié (avec prévisualisation et statut).

### 2. Formatage visuel de la matrice Excel (Import de masse)
Dans la génération du fichier matrice (Excel) :
- Applique des **bordures tracées** (quadrillage propre et visible) sur les colonnes et cellules du tableau généré.
- Mets les **titres de colonnes (ligne d'en-tête) sur fond vert** avec un texte bien lisible (ex. gras blanc ou vert très foncé selon la charte).

### 3. Cases à cocher épurées avec icône d'information (Import & Export)
Dans le sélecteur de colonnes (Import de masse ET Export) :
- N'affiche **plus** le texte de description/format directement sous chaque case à cocher : affiche uniquement l'**intitulé** court.
- Ajoute une petite icône **"i"** à côté de chaque intitulé : au clic sur cette icône (popover / infobulle interactive), la description complète et le format attendu s'affichent proprement.

### 4. Écran "Export" calqué sur le même système que l'Import de masse
Reproduis le même système de sélection de colonnes par cases à cocher (en réutilisant **le même fichier de configuration centralisé** que l'Import de masse, sans génération de matrice vide) :
- L'utilisateur coche les données qu'il souhaite exporter (avec le même principe d'icône "i" au clic et les boutons *Tout sélectionner / Tout désélectionner*).
- **Panneau / colonne latérale de sélection des salariés :**
  - Recherche et ajout manuel de salariés par **Matricule, Nom ou Prénom** (liste des salariés retenus affichée avec possibilité de retirer un salarié).
  - Option/bouton **"Ajouter tous les salariés présents dans l'entreprise"** : ajoute automatiquement tous les salariés disposant d'un contrat actuel dont la date de fin est vide ou non encore dépassée.
- Un bouton **"Exporter"** qui génère le fichier Excel (avec les mêmes colonnes tracées et en-têtes sur fond vert) contenant les données des salariés sélectionnés pour les colonnes cochées.

À la fin, confirme-moi le **chemin exact du fichier de configuration centralisé** partagé entre l'import et l'export.
````

**Résumé :** « Mes documents » découpé en Synthèse (statut par type, « Expiré » prévu), Demandes et Dépôts ; matrice Excel tracée avec en-tête vert ; cases réduites à l'intitulé avec bulle « i » (`SelecteurColonnes`).
Écran « Export de données » sur la même configuration `configImportMasse.ts` : choix des colonnes et des salariés, IBAN et NIR tracés au journal d'audit ; `exceljs` passé en dépendance, fiches SIRH et `CLAUDE.md` à jour.

## 195. 2026-12-22 — Filtre des catégories à l'import et à l'export

**Auteur :** Naoufel

````text
Fais l'ajustement suivant sur les deux écrans "Import de masse" et "Export de données" (en réutilisant toujours le même fichier de configuration centralisé) :

- Ajoute une **liste déroulante multi-sélection (dropdown avec cases à cocher)** placée **juste à côté de la clé obligatoire (Matricule)**, permettant de filtrer les **catégories de champs** à afficher à l'écran.
- **Fonctionnement :**
  - L'utilisateur ouvre la liste déroulante et coche / décoche les catégories qu'il souhaite voir affichées (ex. *Identité & Coordonnées*, *Contrat & Affectation*, *Données bancaires / Admin*, ainsi que toutes les futures catégories ajoutées dans le fichier de configuration).
  - Seules les cases à cocher appartenant aux catégories sélectionnées s'affichent dans la zone principale, afin d'éviter la surcharge visuelle quand de nouveaux champs seront ajoutés.
  - **Important :** masquer une catégorie dans l'affichage ne décoche **pas** automatiquement les champs déjà sélectionnés à l'intérieur (et la clé obligatoire `Matricule` reste toujours active et visible).
  - Prévois un indicateur court sur le bouton de la liste déroulante (ex. *"Catégories (2/3)"* ou *"Toutes les catégories"*).
````

**Résumé :** Liste déroulante à cases à côté du matricule (`SelecteurColonnes`, commun aux deux écrans) : filtre les catégories de `configImportMasse.ts` affichées, sans décocher les champs masqués.
« Tout sélectionner / désélectionner » limités aux catégories affichées, rappel des cases cochées masquées ; fiches SIRH et `CLAUDE.md` à jour.

## 196. 2026-12-23 — Audit en lecture seule après le pull (Formation, ADP)

**Auteur :** Naoufel

````text
Suite au `git pull` sur `main` (`4262f5c`) qui a récupéré le module **Formation** (lots 1 à 3) et les évolutions **ADP**, fais un contrôle technique propre avant toute nouvelle modification.

### Périmètre strict
- **Mode LECTURE SEULE d'abord** : ne lance **pas** `npm run db:migrate`, ne modifie aucun fichier de code et ne fais **aucun** `git commit` ni `git push`.
- Ne touche pas à `.env.local` ni aux migrations déjà appliquées (`0001` à `0047`).

### 1. Audit des 5 nouvelles migrations sur Supabase
Vérifie en lecture seule sur la base Supabase commune si les objets créés par ces 5 migrations existent déjà :
- `supabase/migrations/0037_formation_catalogue.sql`
- `supabase/migrations/0049_...` à `0052_...`

Pour chacune, indique clairement : **Déjà appliquée** / **Partiellement appliquée** / **Manquante**, avec les tables ou colonnes constatées.

### 2. Doublon de numérotation `0037`
Analyse l'impact du doublon entre `0037_adp_demandes_documents.sql` et `0037_formation_catalogue.sql` :
- Sont-elles bien indépendantes (aucune collision de nom de table, index, trigger ou vue) ?
- Quel est l'impact sur `npm run db:migrate` (ordre d'exécution alphabétique / rejouabilité) ?
- Propose une solution propre (renommer ou laisser tel quel) avant d'y toucher.

### 3. Contrôle de compilation & cohérence
- Lance `npx tsc --noEmit` et `npm run lint` pour confirmer que le code récupéré compile sans erreur.
- Vérifie rapidement si le module **Formation** et les nouveaux onglets **ADP** sont bien déclarés dans `src/core/navigation/menu.ts` et dans `src/core/visiteGuidee/registre.ts`.

Arrête-toi après ton bilan et attends ma validation avant d'appliquer une migration ou de renommer un fichier.
````

**Résumé :** aucun fichier ni donnée modifié : `0037_formation_catalogue` et `0049` à `0052` déjà appliquées, doublon `0037` sans collision (laissé tel quel), `tsc` et lint sans erreur, menu et registre cohérents.
Défauts relevés : rejeu bloqué à `0049` (230 lignes `CONSULTATION`), RLS absente sur 2 tables de `0051`, clés étrangères Formation bloquant l'effacement RGPD et données Formation absentes de l'export (à arbitrer).

## 197. 2026-12-23 — Formation : migrations 0049 et 0050 rejouables, 0053 (RLS) préparée

**Auteur :** Naoufel

````text
Oui, valide le lot suivant : corrige la rejouabilité de `0049` et `0050`, et prépare la migration `0053` pour la RLS, **sans rien appliquer en base**.

### Périmètre strict
- **Aucune écriture en base** : ne lance pas `npm run db:migrate` et n'exécute pas `0053` sur Supabase.
- **Aucun `git commit` ni `git push` automatique.**
- Ne touche pas aux autres migrations (`0001` à `0048`, `0051`, `0052`), ni au doublon `0037`.

### 1. Corriger la rejouabilité de `0049` et `0050`
- Aligne la liste des valeurs autorisées de la contrainte d'objets sur `formation_historique` dans `0049_formation_besoins_competences.sql` et `0050_formation_historique_consultation.sql` (comme dans `0045` pour le journal d'audit), afin qu'elle inclue toutes les valeurs actuelles (`CONSULTATION`, `PARAMETRE`, `ATTENDU`, et toute autre valeur présente dans les migrations ultérieures ou en base).
- Vérifie que `0049` et `0050` restent 100 % idempotentes si elles sont rejouées sur la base existante.

### 2. Préparer la migration `0053` (RLS)
- Crée `supabase/migrations/0053_formation_rls_niveaux_auto_eval.sql` (adapte le nom si une convention plus précise est utilisée).
- Active la RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`) sur `formation_niveaux_attendus` et `formation_auto_evaluations`, en respectant exactement le même modèle de sécurité/policies que les autres tables du module **Formation** (sans ouvrir d'accès non prévu à `anon` ou `authenticated`).

### 3. Traçabilité & contrôle
- Mets à jour `HISTORIQUE_PROMPTS.md` avec le bilan de l'audit précédent et ce lot.
- Lance `npx tsc --noEmit` et `npm run lint` pour vérifier qu'il n'y a aucune régression.
- Montre-moi le diff exact des fichiers modifiés/créés et attends ma validation avant d'appliquer `0053` sur Supabase.
````

**Résumé :** `0049` et `0050` reprennent la liste complète des objets de `formation_historique` ; `0049` ne recrée plus de besoin pour une demande d'inscription déjà reliée à un besoin.
Nouvelle migration `0053_formation_rls_niveaux_auto_eval.sql` (RLS et droits retirés sur `formation_niveaux_attendus` et `formation_auto_evaluations`), non appliquée en base ; README Formation à jour.

## 198. 2026-12-23 — Formation : migration 0053 (RLS) appliquée sur la base commune

**Auteur :** Naoufel

````text
Oui, c'est validé : applique **uniquement** `0053_formation_rls_niveaux_auto_eval.sql` sur la base Supabase commune avec `node scripts/migrate.mjs 0053_formation_rls_niveaux_auto_eval.sql`.

Ensuite :
1. Vérifie en base (en lecture seule) que la RLS est bien active sur `formation_niveaux_attendus` et `formation_auto_evaluations`, et qu'`anon` et `authenticated` n'ont aucun droit dessus.
2. Mets à jour `HISTORIQUE_PROMPTS.md` avec l'application de `0053` et le résultat de la vérification.
3. Arrête-toi là sans faire de `git commit` ni de `git push`.
````

**Résumé :** `0053_formation_rls_niveaux_auto_eval.sql` appliquée seule sur la base Supabase commune, aucune autre migration rejouée.
Vérifié en lecture seule : RLS active sur `formation_niveaux_attendus` et `formation_auto_evaluations`, aucun droit pour `anon` ni `authenticated`, aucune policy ; plus aucune table `formation_*` sans RLS.

## 199. 2026-12-23 — Formation : commit et push du lot 0049, 0050 et 0053

**Auteur :** Naoufel

````text
Fais un `git status` rapide pour vérifier que seuls ces 5 fichiers sont modifiés (`0049_formation_besoins_competences.sql`, `0050_formation_historique_consultation.sql`, `0053_formation_rls_niveaux_auto_eval.sql`, `src/modules/formation/README.md`, `HISTORIQUE_PROMPTS.md`) et qu'aucun fichier sensible n'est inclus.

Ensuite :
1. Commite ces 5 fichiers avec le message :
   `fix(formation): rejouabilite 0049/0050 et activation RLS (0053)`
2. Exécute `git pull --rebase` (pour vérifier la synchro) puis `git push origin main`.
3. Confirme-moi le hash du commit poussé.
````

**Résumé :** contrôle avant commit : seuls les 5 fichiers prévus sont modifiés, aucun secret dans les ajouts.
Commit du lot sur `main` (entrées 196 à 199), sans autre modification fonctionnelle.

## 200. 2026-12-23 — Paie : Lot 1, socle, paramétrage et variables mensuelles

**Auteur :** Naoufel

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`db()` et `enTransaction()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, `OngletsHorizontaux` de `@/core/navigation/`, `logSecurityEvent()` de `@/core/securite/`, requêtes SQL paramétrées `$1, $2`), implémente le **Lot 1** du **Module E — Paie** (`src/modules/paie/`).

### CONTEXTE MÉTIER & CONFORMITÉ PÉDAGOGIQUE
- Entreprise : **Leonida SAS** (PME agroalimentaire, lue dynamiquement depuis `public.parametrage_entreprise` : SIRET `89451237000018`, NAF `1089Z`, convention collective **`IDCC 1513`** — Activités de production des eaux embouteillées, boissons rafraîchissantes et bières / Agroalimentaire).
- Simulation pédagogique : les cotisations sont forfaitaires et non conformes à la législation. Cette mention doit figurer partout où un paramètre, un calcul, un bulletin ou une DSN est affiché.

### PÉRIMÈTRE STRICT
- **Autorisés uniquement :**
  - `src/modules/paie/` *(nouveau module isolé)*
  - `src/app/(app)/paie/` *(nouvelle route)*
  - `src/modules/parametrage/` *(uniquement pour ajouter l'onglet `Paie` réservé `RH_ADMIN` et sa journalisation dans `parametrage_historique`)*
  - `src/core/navigation/menu.ts` *(uniquement pour déclarer l'entrée `Paie` `/paie`)*
  - `supabase/migrations/0054_paie_socle.sql` *(nouvelle migration rejouable — ne pas toucher aux migrations 0001 à 0053)*
  - `HISTORIQUE_PROMPTS.md`
- **Interdictions :** ne modifie aucun fichier interne de `gta/`, `administration-personnel/`, `recrutement/`, `communication/`, `vue-globale/`, `entretiens/`, `formation/`, ni le reste de `src/core/`. Aucune nouvelle dépendance dans `package.json`. Aucun `git commit` ni `git push`. Ne lance pas `npm run db:migrate` : je validerai `0054` avant de l'appliquer seule.

### 1. Migration SQL rejouable (`supabase/migrations/0054_paie_socle.sql`)
- Active `enable row level security` et `revoke all` sur toutes les nouvelles tables (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`).
- Crée :
  1. `paie_parametres` (singleton `id = 1`) :
     - `code_idcc` (text, défaut `'1513'`), `libelle_idcc` (text, défaut `'IDCC 1513 — Production des eaux embouteillées, boissons rafraîchissantes et bières'`),
     - `taux_cotisations_salariales` (`22.00`), `taux_cotisations_patronales` (`42.00`),
     - `tr_valeur_faciale` (`9.00`), `tr_part_employeur_pct` (`50.00`), `indemnite_transport_mensuelle` (`40.00`),
     - `mutuelle_standard` (`35.00`), `mutuelle_option_1` (`15.00`), `mutuelle_option_2` (`28.00`), `mutuelle_famille_sup` (`25.00`),
     - `prevoyance_standard` (`12.00`), `prevoyance_avance` (`22.00`),
     - `base_jours_absence` (`21.67`),
     - `paliers_anciennete_json` (JSONB configurable en % du brut sur le modèle IDCC 1513 : 3 ans = 3 %, 6 ans = 6 %, 9 ans = 9 %, 12 ans = 12 %, 15 ans = 15 %),
     - `dsn_code_urssaf` (text, défaut `'827'`), `dsn_ctp_deplafonne` (text, défaut `'100'`), `dsn_ctp_plafonne` (text, défaut `'100'`), `dsn_contact_nom` (text), `dsn_contact_email` (text), `dsn_contact_telephone` (text), `dsn_jour_echeance` (int, défaut `15`),
     - `updated_at`.
  2. `paie_periodes` : `id`, `annee`, `mois` (1–12), `statut` (`'EN_COURS' | 'VALIDEE'`), `date_ouverture`, `date_validation`, `id_valideur`, `parametres_snapshot_json`, contrainte unique `(annee, mois)`.
  3. `paie_variables` : `id`, `id_periode`, `id_collaborateur`, `heures_sup_nb` (numeric), `heures_sup_taux` (numeric, défaut 25), `prime_ponctuelle_montant` (numeric), `prime_ponctuelle_libelle` (text), `jours_absence_non_remuneree` (numeric), `source_gta` (boolean default false), `updated_at`, contrainte unique `(id_periode, id_collaborateur)`.
  4. `paie_bulletins` (prêt pour le Lot 2) : `id`, `id_periode`, `id_collaborateur`, `salaire_base`, `prime_anciennete`, `indemnite_transport`, `montant_heures_sup`, `prime_ponctuelle`, `retenue_absences`, `brut_total`, `cotisations_salariales`, `cotisations_patronales`, `mutuelle_salariale`, `prevoyance_salariale`, `tr_part_salariale`, `tr_part_employeur`, `net_a_payer`, `cout_employeur`, `detail_json` *(stockera les bases DSN 02/03/31)*, `created_at`, contrainte unique `(id_periode, id_collaborateur)`.
  5. `paie_dsn_exports` (prêt pour le Lot 4) : `id`, `id_periode`, `type_declaration` (`'NORMALE' | 'ANNULE_REMPLACE'`), `mode_envoi` (`'ESSAI'`), `nom_fichier` (text), `nb_individus` (int), `nb_rubriques` (int), `total_brut` (numeric), `total_cotisations` (numeric), `controles_json` (jsonb), `statut` (`'GENERE' | 'ERREUR'`), `id_auteur`, `created_at`.

### 2. Onglet `Paramétrage > Paie` (`RH_ADMIN` uniquement)
- Permet d'éditer tous les champs de `paie_parametres` (IDCC 1513, cotisations, TR, transport, mutuelle/prévoyance, base `21,67`, paliers d'ancienneté et bloc `Paramètres DSN pédagogiques`).
- Journalise chaque modification dans `parametrage_historique`.

### 3. Module `src/modules/paie/` — Lot 1 (10.1 & 10.2)
- Navigation `OngletsHorizontaux` filtrée par rôle côté serveur :
  - `COLLABORATEUR` / `MANAGER` : `Mes bulletins` *(placeholder propre prêt pour le Lot 2)*.
  - `RH_ADMIN` : `Préparation & Variables` (actif par défaut) + `Mes bulletins` + `Masse salariale` *(placeholder Lot 3)* + `DSN` *(placeholder Lot 4)*.
- **Ouvrir une période de paie** (mois + année, ex. décembre 2026) : statut `EN_COURS`.
- **Tableau de saisie des variables mensuelles** (1 ligne par collaborateur actif éligible — **exclure** les `Freelance` et les contrats terminés avant le mois) :
  - Colonnes : Collaborateur (matricule + nom), Service, Contrat / Cycle, Ancienneté & palier `IDCC 1513` (calculée avec `date_anciennete` prioritaire sur `date_embauche`), Salaire brut base (lu depuis `collaborateurs` / `adp_periodes_contrat`), Heures sup (nb + taux %, désactivé/bloqué visuellement et côté serveur pour `FORFAIT_JOURS` et `Stage`), Prime ponctuelle (montant + libellé), Jours d'absence non rémunérée.
  - Bouton **« Importer depuis la GTA »** : lit en lecture seule `gta_demandes` sur le mois sélectionné (absences non rémunérées validées + heures supplémentaires validées pour les cycles horaires hors forfait jours et stagiaires) et pré-remplit les lignes en marquant `source_gta = true`.
  - Si la période est `VALIDEE`, tout le tableau est verrouillé en lecture seule (et bloqué côté serveur).
  - Journaliser les modifications de variables dans `security_audit_logs`.

### 4. Vérifications
- Ne développe pas encore le calcul définitif du bulletin PDF, la masse salariale ni le générateur DSN (Lots 2, 3 et 4).
- Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build` (sans navigateur ni push), et ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
````

**Résumé :** nouveau module `src/modules/paie/` (ouverture d'une période, tableau des variables, import GTA), route et entrée de menu `/paie`, onglet « Paramétrage > Paie » avec historique et migration `0054_paie_socle.sql` (5 tables), non appliquée en base.
Reste ouvert : la trace des variables dans `security_audit_logs` attend la déclaration d'une action « paie » dans `src/core/securite/types.ts` et les migrations 0045, 0047 et 0048, hors périmètre ; l'écran le signale.

## 201. 2026-12-23 — Paie : migration 0054 appliquée sur la base commune

**Auteur :** Naoufel

````text
C'est validé : applique **uniquement** `0054_paie_socle.sql` sur la base Supabase commune avec `node scripts/migrate.mjs 0054_paie_socle.sql`.

Ensuite :
1. Vérifie en lecture seule que les 5 tables (`paie_parametres`, `paie_periodes`, `paie_variables`, `paie_bulletins`, `paie_dsn_exports`) existent, que la RLS est bien active sur chacune avec aucun droit pour `anon` et `authenticated`, et que `paie_parametres` contient bien sa ligne singleton `id = 1`.
2. Vérifie que `paie_parametres` est bien lisible depuis l'application (`IDCC 1513`, taux `22.00` / `42.00`).
3. Mets à jour `HISTORIQUE_PROMPTS.md` avec l'application de `0054` et le résultat de la vérification.
4. Arrête-toi là sans faire de `git commit` ni de `git push`.
````

Confirmation, après un blocage de la commande par le mode automatique : « Oui, appliquer 0054_paie_socle.sql seule maintenant, puis fais la vérification en lecture seule et mets à jour HISTORIQUE_PROMPTS.md »

**Résumé :** `0054_paie_socle.sql` appliquée seule sur la base Supabase commune, aucune autre migration rejouée.
Vérifié en lecture seule : 5 tables `paie_*` avec RLS active, aucune policy, aucun droit pour `anon` ni `authenticated` ; ligne `id = 1` lue par les fonctions de l'application (IDCC 1513, 22,00 % / 42,00 %).

## 202. 2026-12-23 — Paie : variables inscrites au journal d'audit

**Auteur :** Naoufel

````text
Tu as mon accord pour débloquer la journalisation des modifications de variables de paie dans `security_audit_logs`.

1. Ajoute l'action `PAYROLL_VARIABLES_CHANGED` dans `src/core/securite/types.ts`.
2. Crée une nouvelle migration rejouable `supabase/migrations/0055_audit_paie_action.sql` qui met à jour la contrainte SQL de `security_audit_logs` pour accepter `PAYROLL_VARIABLES_CHANGED` (sans toucher aux données existantes).
3. Mets aussi à jour la liste de cette contrainte dans les migrations `0045`, `0047` et `0048` (sur le même modèle que `0049`/`0050`/`0051` pour Formation) afin qu'un rejeu complet reste possible.
4. Active la trace `journaliserAction` dans `src/modules/paie/` et retire le bandeau d'avertissement correspondant à l'écran.
5. Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`.
6. Applique **uniquement** `0055_audit_paie_action.sql` avec `node scripts/migrate.mjs 0055_audit_paie_action.sql`, puis vérifie en lecture seule que la contrainte accepte bien `PAYROLL_VARIABLES_CHANGED`.
7. Mets à jour `HISTORIQUE_PROMPTS.md` et arrête-toi là sans faire de `git commit` ni de `git push`.
````

**Résumé :** action `PAYROLL_VARIABLES_CHANGED` ajoutée à `src/core/securite/types.ts` et à la contrainte dans `0045`, `0047`, `0048` et la nouvelle `0055_audit_paie_action.sql` ; trace activée dans `src/modules/paie/`, bandeau retiré.
`0055` appliquée seule sur la base Supabase commune, lancée par l'utilisateur (commande bloquée par le mode automatique) ; vérifié en lecture seule : la contrainte accepte `PAYROLL_VARIABLES_CHANGED` et garde les 16 actions précédentes. Lot 1 commité et poussé sur `main` à sa demande (entrées 200 à 202).

## 203. 2026-12-23 — Paie : Lot 2, moteur de calcul, validation, bulletins PDF et « Mes bulletins »

**Auteur :** Naoufel

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`db()` et `enTransaction()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, `OngletsHorizontaux` de `@/core/navigation/`, `journaliserAction()` de `@/core/securite/`, requêtes SQL paramétrées `$1, $2`), implémente le **Lot 2** du **Module E — Paie** (`src/modules/paie/`) : **moteur de calcul, validation de période, bulletins PDF et onglet `Mes bulletins`**.

### CONTEXTE & PÉRIMÈTRE STRICT
- **Déjà en place (Lot 1, commit `b7d72d8`) :** tables `paie_parametres` (singleton `id = 1`, `IDCC 1513`), `paie_periodes`, `paie_variables`, `paie_bulletins`, `paie_dsn_exports` (migrations `0054` et `0055`), onglet `Paramétrage > Paie`, et onglet `Préparation & Variables` dans `/paie`.
- **Simulation pédagogique obligatoire :** mention explicite (« Simulation pédagogique — cotisations forfaitaires non conformes à la législation ») sur l'aperçu de calcul, sur chaque bulletin affiché et dans le PDF téléchargé.
- **Fichiers autorisés uniquement :**
  - `src/modules/paie/`
  - `src/app/(app)/paie/`
  - `src/app/api/paie/` *(si besoin d'une route API pour le téléchargement PDF sécurisé)*
  - `HISTORIQUE_PROMPTS.md`
  - **Aucune modification** de `0001` à `0055`, ni des autres modules métier (`gta/`, `administration-personnel/`, `recrutement/`, `communication/`, `vue-globale/`, `entretiens/`, `formation/`), ni de `src/core/` (n'ajoute pas de nouvelle action dans `types.ts` sans me demander : utilise une trace compatible existante ou signale-le moi si nécessaire). Aucune nouvelle dépendance dans `package.json` (utilise la lib PDF déjà présente dans le dépôt si installée, sinon génère une vue imprimable HTML/PDF propre ou signale-le). Aucun `git commit` ni `git push`.

### 1. Moteur de calcul serveur (`src/modules/paie/`)
Crée une fonction pure et testable qui calcule un bulletin à partir de `paie_parametres` (ou du `parametres_snapshot_json` de la période), des données collaborateur/contrat et de la ligne `paie_variables` :
- **Salaire de base :** lu depuis le contrat actif sur la période (proratisé si entrée/sortie en cours de mois selon la base `base_jours_absence` = `21,67`).
- **Prime d'ancienneté (`IDCC 1513`) :** % appliqué au salaire de base selon `paliers_anciennete_json` et l'ancienneté à la fin du mois (`date_anciennete` prioritaire sur `date_embauche`).
- **Heures supplémentaires :** `heures_sup_nb × taux_horaire × (1 + heures_sup_taux / 100)` (strictement `0` pour `FORFAIT_JOURS` et `Stage`).
- **Prime ponctuelle :** `prime_ponctuelle_montant`.
- **Retenue absences non rémunérées :** `jours_absence_non_remuneree × (salaire_base / base_jours_absence)`.
- **Brut total :** `salaire_base + prime_anciennete + montant_heures_sup + prime_ponctuelle - retenue_absences`.
- **Cotisations forfaitaires :**
  - Salariales : `brut_total × taux_cotisations_salariales / 100` (défaut `22 %`).
  - Patronales : `brut_total × taux_cotisations_patronales / 100` (défaut `42 %`).
- **Mutuelle & Prévoyance (part salariale) :** lues depuis `paie_parametres` selon le choix du collaborateur (sinon valeur standard par défaut, `0` si non éligible / stage selon les données existantes).
- **Titres-restaurant :** calcul sur les jours ouvrés du mois diminués des absences, valeur faciale `tr_valeur_faciale` (`9,00 €`), part employeur `tr_part_employeur_pct` (`50 %`) et part salariale restante.
- **Indemnité transport :** `indemnite_transport_mensuelle` (`40,00 €`, proratisée si besoin ou `0` selon les données contrat).
- **Net à payer :** `brut_total - cotisations_salariales - mutuelle_salariale - prevoyance_salariale - tr_part_salariale + indemnite_transport`.
- **Coût employeur :** `brut_total + cotisations_patronales + tr_part_employeur + indemnite_transport`.
- **`detail_json` :** stocke les paramètres utilisés, le détail des calculs et les **bases DSN** prêtes pour le Lot 4 (`base_02` brut déplafonné, `base_03` brut plafonné, `base_31` rémunération nette fiscale pédagogique).

### 2. Prévisualisation & Validation de la période (`RH_ADMIN`)
Dans `Préparation & Variables` :
- Bouton **« Prévisualiser les bulletins »** : calcule et affiche un tableau récapitulatif (brut, cotisations salariales/patronales, net à payer, coût employeur) sans rien écrire ni verrouiller.
- Bouton **« Calculer et valider la période »** (avec modale de confirmation claire précisant l'irréversibilité) :
  - Dans **une seule transaction** (`enTransaction()`): fige `parametres_snapshot_json` dans `paie_periodes`, passe `statut = 'VALIDEE'`, `date_validation = now()`, `id_valideur`, et insère/met à jour toutes les lignes dans `paie_bulletins` (`ON CONFLICT (id_periode, id_collaborateur) DO UPDATE`).
  - Une fois validée, les variables restent strictement verrouillées en lecture seule côté interface et côté serveur.

### 3. Onglet `Mes bulletins` (tous rôles)
- **Sécurité stricte côté serveur :**
  - `COLLABORATEUR` et `MANAGER` ne peuvent voir et télécharger **que leurs propres bulletins** (uniquement sur les périodes `VALIDEE`, jamais `EN_COURS`). Toute tentative d'accès par ID à un autre bulletin renvoie `403` ou `404`.
  - `RH_ADMIN` peut consulter ses propres bulletins et filtrer par salarié / période sur les périodes `VALIDEE`.
- **Vue bulletin & téléchargement PDF :**
  - Fiche détaillée lisible (en-tête Leonida SAS dynamique, SIRET, NAF, IDCC 1513, salarié, période, lignes de brut, cotisations, retenues, net à payer, mentions pédagogiques).
  - Téléchargement PDF sécurisé (vérification de session + propriété du bulletin côté serveur).

### 4. Vérifications & Journal
- Vérifie les arrondis à 2 décimales et la cohérence comptable (ex. sur 2–3 salariés réels lus en lecture seule, sans modifier la base).
- Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Mets à jour `HISTORIQUE_PROMPTS.md` et arrête-toi là sans faire de `git commit` ni de `git push`.
````

**Résumé :** dans `src/modules/paie/`, moteur pur (`donnees/moteur.ts`), prévisualisation et validation en une transaction, « Mes bulletins », fiche `/paie/bulletins/<id>` et PDF serveur (`/api/paie/bulletins/<id>`, jsPDF déjà installé), 404 hors de ses propres bulletins.
Contrôlé en lecture seule sur 3 mois réels (211 bulletins, aucun écart au centime) ; validation testée sur une base jetable. Rien d'écrit sur la base commune ; validation tracée sous `PAYROLL_VARIABLES_CHANGED` (origine `VALIDATION_PERIODE`).

## 204. 2026-12-23 — Paie : action d'audit dédiée à la validation d'une période

**Auteur :** Naoufel

````text
Oui, c'est validé : ajoute l'action dédiée `PAYROLL_PERIOD_VALIDATED` pour la validation d'une période de paie, et profite-en pour boucler proprement le Lot 2.

1. Déclare `PAYROLL_PERIOD_VALIDATED` dans `src/core/securite/types.ts` (libellé clair, ex. « Paie : période validée »).
2. Crée la migration rejouable `supabase/migrations/0056_audit_paie_validation.sql` pour mettre à jour la contrainte SQL de `security_audit_logs` sans toucher aux données existantes.
3. Mets à jour la liste de cette contrainte dans les migrations `0045`, `0047`, `0048` et `0055` pour que tout rejeu complet reste cohérent.
4. Utilise `PAYROLL_PERIOD_VALIDATED` dans la validation de période de `src/modules/paie/`.
5. Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`.
6. Applique **uniquement** `0056_audit_paie_validation.sql` avec `node scripts/migrate.mjs 0056_audit_paie_validation.sql`, puis vérifie en lecture seule que la contrainte accepte bien `PAYROLL_PERIOD_VALIDATED`.
7. Mets à jour `HISTORIQUE_PROMPTS.md` et arrête-toi là sans faire de `git commit` ni de `git push`.
````

**Résumé :** action `PAYROLL_PERIOD_VALIDATED` (« Paie : période validée », niveau Attention) ajoutée à `src/core/securite/types.ts` et à la contrainte dans `0045`, `0047`, `0048`, `0055` et la nouvelle `0056_audit_paie_validation.sql` ; la validation de période l'utilise à la place de `PAYROLL_VARIABLES_CHANGED`.
`0056` appliquée seule sur la base Supabase commune ; vérifié en lecture seule : la contrainte accepte la nouvelle action et garde les 17 précédentes, 446 lignes du journal intactes.

## 205. 2026-12-23 — Paie : Lot 3, tableau de bord « Masse salariale » et export CSV

**Auteur :** Naoufel

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`db()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, `OngletsHorizontaux` de `@/core/navigation/`, requêtes SQL paramétrées `$1, $2`), implémente le **Lot 3** du **Module E — Paie** (`src/modules/paie/`) : l'onglet **`Masse salariale`** (réservé `RH_ADMIN`).

### CONTEXTE & PÉRIMÈTRE STRICT
- **Déjà en place :** `paie_parametres`, `paie_periodes`, `paie_variables`, `paie_bulletins`, `paie_dsn_exports` (migrations `0054` à `0056`), onglet `Paramétrage > Paie`, onglets `Préparation & Variables` et `Mes bulletins` (Lot 1 `b7d72d8`, Lot 2 `6f15bc4`).
- **Simulation pédagogique obligatoire :** afficher la mention (« Simulation pédagogique — cotisations forfaitaires non conformes à la législation ») sur l'écran et dans les exports CSV.
- **Fichiers autorisés uniquement :**
  - `src/modules/paie/`
  - `src/app/(app)/paie/`
  - `src/app/api/paie/` *(si besoin d'une route sécurisée pour l'export CSV)*
  - `HISTORIQUE_PROMPTS.md`
- **Interdictions :** ne modifie aucun autre module métier, ni `src/core/`, ni aucune migration existante. Aucune nouvelle migration SQL nécessaire. Aucune nouvelle dépendance dans `package.json`. Aucun `git commit` ni `git push`.

### 1. Données & Filtres (`RH_ADMIN` uniquement)
- Remplace le placeholder de l'onglet **`Masse salariale`** par un tableau de bord analytique alimenté **exclusivement** par les périodes `VALIDEE` (via `paie_bulletins` + `paie_periodes`).
- Sélecteur de période : une période précise (mois/année) ou un filtre par année (cumul annuel).
- Filtres supplémentaires : par **service**, par **type de contrat** et par **genre** (si la colonne existe dans `collaborateurs`, sinon omets-le proprement sans inventer).
- **État vide propre :** si aucune période n'est encore `VALIDEE`, affiche un état vide pédagogique clair avec un lien vers `Préparation & Variables`.

### 2. Indicateurs clés (KPI) & Tableaux
- **KPI cards :** Effectif payé, Masse salariale brute totale, Total cotisations salariales, Total cotisations patronales, Total net à payer, Coût employeur total, Salaire brut moyen (et écart vs période précédente validée si elle existe).
- **Répartition par service :** tableau synthétique (effectif, brut total, charges patronales, coût employeur, % du coût total) + visualisation graphique propre (barres CSS ou lib déjà présente dans le dépôt).
- **Répartition par type de contrat :** CDI, CDD, Stage, Alternance, etc. (effectif, brut moyen, coût employeur total).
- **Évolution mensuelle** (sur l'année sélectionnée) : brut, net et coût employeur par période validée.

### 3. Export CSV sécurisé
- Bouton **« Exporter la masse salariale (CSV) »** : télécharge un fichier CSV encodé UTF-8 avec BOM (`\uFEFF`), séparateur `;`, compatible Excel, respectant les filtres actifs.
- Protection côté serveur : session obligatoire + rôle `RH_ADMIN` uniquement (`401`/`403` sinon).

### 4. Vérifications & Journal
- Vérifie la cohérence des agrégations (test sur une base jetable en mémoire si aucune période n'est validée dans la base commune).
- Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Mets à jour `HISTORIQUE_PROMPTS.md` et arrête-toi là sans faire de `git commit` ni de `git push`.
````

**Résumé :** dans `src/modules/paie/`, onglet « Masse salariale » (`donnees/masseSalariale.ts`, `composants/MasseSalariale.tsx`, `EvolutionMasse.tsx`) : filtres période ou année, service et contrat, 7 indicateurs, répartitions et évolution ; export CSV `GET /api/paie/masse-salariale` (401 / 403). Pas de filtre par genre : colonne absente de `collaborateurs`.
Aucune période validée dans la base commune (lue seulement) : agrégats, filtres et droits contrôlés sur une base jetable en mémoire, sans écart. Fiches d'utilisation (`src/core/`) non modifiées, hors du périmètre autorisé.

## 206. 2026-12-23 — Paie : Lot 4, onglet « DSN » (mode ESSAI)

**Auteur :** Naoufel

````text
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés bleu/violet/magenta/corail/ambre, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`db()` et `enTransaction()` de `@/core/db`, `exigerUtilisateur()` de `@/core/auth/session`, `OngletsHorizontaux` de `@/core/navigation/`, `journaliserAction()` de `@/core/securite/`, requêtes SQL paramétrées `$1, $2`), implémente le **Lot 4** du **Module E — Paie** (`src/modules/paie/`) : l'onglet **`DSN`** (réservé `RH_ADMIN`).

### CONTEXTE & PÉRIMÈTRE STRICT
- **Déjà en place :** `paie_parametres` (incluant `dsn_code_urssaf`, `dsn_ctp_deplafonne`, `dsn_ctp_plafonne`, `dsn_contact_*`, `dsn_jour_echeance`), `paie_periodes`, `paie_bulletins` (avec `detail_json` contenant `base_02`, `base_03`, `base_31`), `paie_dsn_exports`. Lots 1, 2 et 3 terminés.
- **Simulation pédagogique obligatoire :** la DSN est strictement en **mode `ESSAI`**, non transmissible à Net-Entreprises. Cette mention doit figurer sur l'écran, dans les contrôles et dans l'en-tête/commentaire de suivi.
- **Fichiers autorisés uniquement :**
  - `src/modules/paie/`
  - `src/app/(app)/paie/`
  - `src/app/api/paie/` *(route API sécurisée pour le téléchargement du fichier `.dsn`/`.txt`)*
  - `HISTORIQUE_PROMPTS.md`
- **Interdictions :** ne modifie aucun autre module métier, ni `src/core/`, ni aucune migration existante. Aucune nouvelle dépendance dans `package.json`. Aucun `git commit` ni `git push`.

### 1. Générateur DSN mensuelle pédagogique (NEODeS simplifiée)
Remplace le placeholder de l'onglet **`DSN`** par :
- **Sélection d'une période `VALIDEE`** (état vide propre si aucune période n'est validée, avec lien vers `Préparation & Variables`).
- **Type de déclaration :** `NORMALE` ou `ANNULE_REMPLACE` (`mode_envoi` figé à `'ESSAI'`).
- **Contrôles de cohérence avant génération** (affichés sous forme de checklist lisible avec statut `OK` / `ALERTE` / `ERREUR`) :
  - SIRET (14 chiffres) et NAF renseignés dans `parametrage_entreprise`.
  - Paramètres DSN renseignés (`dsn_code_urssaf`, CTP, contact déclarant).
  - Cohérence de chaque individu inclus : NIR/matricule, nom, prénom, contrat actif, absence de doublon.
  - Égalité exacte entre le total brut des bulletins de la période et le total brut des rubriques DSN générées.
- **Contenu du fichier DSN (format texte `S10` / `S20` / `S21` NEODeS simplifié, UTF-8) :**
  - `S10` (envoi & émetteur, mode essai `01`),
  - `S20` (déclaration mensuelle, type `NORMALE` ou `ANNULE_REMPLACE`),
  - `S21` (entreprise Leonida SAS, établissement SIRET, individus couverts avec bases `02` déplafonné, `03` plafonné, `31` net fiscal pédagogique lues depuis `paie_bulletins.detail_json`, et agrégat cotisations URSSAF avec `dsn_ctp_deplafonne` / `dsn_ctp_plafonne`).

### 2. Historique & Téléchargement sécurisé
- Bouton **« Générer la DSN (ESSAI) »** : enregistre la trace dans `paie_dsn_exports` (`statut = 'GENERE'` ou `'ERREUR'`, `nb_individus`, `nb_rubriques`, `total_brut`, `total_cotisations`, `controles_json`, `id_auteur`).
- Tableau **Historique des exports DSN** (date, période, type, mode `ESSAI`, statut, effectif, total brut, total cotisations, contrôles, bouton **Télécharger**).
- Route de téléchargement sécurisée : session obligatoire + `RH_ADMIN` uniquement (`401`/`403`), régénération déterministe ou lecture du snapshot sans faille de traversal sur `nom_fichier`.

### 3. Vérifications & Journal
- Teste la génération, les contrôles de cohérence, le mode `ANNULE_REMPLACE` et les droits (`401`/`403`) sur une base jetable en mémoire sans rien écrire dans la base commune.
- Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Mets à jour `HISTORIQUE_PROMPTS.md` et arrête-toi là sans faire de `git commit` ni de `git push`.
````

**Résumé :** dans `src/modules/paie/`, onglet « DSN » (`donnees/dsn.ts`, `lectureDsn.ts`, `actionsDsn.ts`, `telechargementDsn.ts`, `composants/Dsn.tsx`, `GenererDsn.tsx`, `ListeControles.tsx`) : 14 contrôles, génération d'essai, historique ; `GET /api/paie/dsn/<id>` (401 / 403) régénère le fichier, vérifie son empreinte et trace le téléchargement. NIR jamais repris : le matricule identifie le salarié.
Testé sur une base jetable en mémoire (75 contrôles sans échec), rien écrit dans la base commune. Fiches d'utilisation (`src/core/`, `docs/`) non modifiées, hors du périmètre autorisé.

## 207. 2026-12-23 — Paie : action d'audit dédiée à la DSN

**Auteur :** Naoufel

````text
Oui, c'est validé : ajoute l'action d'audit dédiée à la DSN (ex. `PAYROLL_DSN_EXPORTED`, libellé « Paie : export DSN ») avant de commiter le Lot 4.

1. Déclare l'action dans `src/core/securite/types.ts`.
2. Crée la migration rejouable `supabase/migrations/0057_audit_paie_dsn.sql` pour mettre à jour la contrainte SQL de `security_audit_logs` sans toucher aux données existantes.
3. Mets à jour la liste de cette contrainte dans les migrations `0045`, `0047`, `0048`, `0055` et `0056` pour que tout rejeu complet reste cohérent.
4. Utilise cette action dans `src/modules/paie/` pour tracer la génération et le téléchargement DSN.
5. Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`.
6. Applique **uniquement** `0057_audit_paie_dsn.sql` avec `node scripts/migrate.mjs 0057_audit_paie_dsn.sql`, puis vérifie en lecture seule que la contrainte accepte bien la nouvelle action.
7. Mets à jour `HISTORIQUE_PROMPTS.md` et arrête-toi là sans faire de `git commit` ni de `git push`.
````

**Résumé :** action `PAYROLL_DSN_EXPORTED` (« Paie : export DSN », niveau Attention) ajoutée à `src/core/securite/types.ts` et à la contrainte dans `0045`, `0047`, `0048`, `0055`, `0056` et la nouvelle `0057_audit_paie_dsn.sql` ; elle trace chaque génération de DSN (réussie ou en erreur, dans la même transaction) et chaque téléchargement, à la place de `SENSITIVE_FIELD_REVEAL`.
`0057` appliquée seule sur la base Supabase commune ; vérifié en lecture seule : la contrainte accepte la nouvelle action et garde les 18 précédentes, 446 lignes du journal intactes.

## 208. 2026-12-23 — Paie : documentation et export RGPD

**Auteur :** Naoufel

````text
En respectant les conventions du dépôt Leonida-SIRH (`CLAUDE.md`, charte « Aurore Numérique », requêtes SQL paramétrées `$1, $2`), réalise le **lot de finition (documentation + export RGPD)** du **Module E — Paie** (`src/modules/paie/`).

### CONTEXTE (tout est déjà poussé sur `origin/main`)
- Le Module E — Paie est complet sur 4 lots :
  - **Lot 1 (`b7d72d8`)** : migration `0054_paie_socle.sql` (`paie_parametres`, `paie_periodes`, `paie_variables`, `paie_bulletins`, `paie_dsn_exports`), onglet `Paramétrage > Paie`, onglet `Préparation & Variables` (import GTA), action d'audit `PAYROLL_VARIABLES_CHANGED` (`0055`).
  - **Lot 2 (`6f15bc4`)** : moteur de calcul (`IDCC 1513`, taux forfaitaires `22 %` / `42 %`, PMSS en constante), prévisualisation, validation irréversible en transaction, onglet `Mes bulletins` + PDF (`jsPDF`), action d'audit `PAYROLL_PERIOD_VALIDATED` (`0056`).
  - **Lot 3 (`60384b5`)** : onglet `Masse salariale` (périodes `VALIDEE` uniquement, filtres mois/année, service, type de contrat, KPI, graphiques, export CSV UTF-8 BOM `;` réservé `RH_ADMIN`).
  - **Lot 4 (`e293d8b`)** : onglet `DSN` (mode `ESSAI`, format texte `S10`/`S20`/`S21` NEODeS simplifié, contrôles de cohérence, empreinte SHA-256 à la régénération, matricule à la place du NIR), action d'audit `PAYROLL_DSN_EXPORTED` (`0057`).
- Mention pédagogique obligatoire partout : simulation pédagogique, cotisations forfaitaires non conformes à la législation, DSN en mode `ESSAI` non transmissible à Net-Entreprises.

### TÂCHES DEMANDÉES
1. **Fiches d'utilisation & documentation :**
   - Mets à jour `src/core/home/fichesUtilisationSirh.ts` et son miroir dans `docs/` pour couvrir les 4 onglets du module Paie (`Préparation & Variables`, `Mes bulletins`, `Masse salariale`, `DSN`) ainsi que la mention de simulation pédagogique (`IDCC 1513`, mode `ESSAI`).
   - Mets à jour le tableau des modules dans `CLAUDE.md` et `docs/FICHES_UTILISATION_PARAMETRAGE.md` (onglet `Paramétrage > Paie`).
2. **Export RGPD (`src/core/securite/portabilite.ts`) :**
   - Ajoute les données personnelles de paie du salarié (`paie_variables`, et `paie_bulletins` des périodes `VALIDEE` uniquement, en lecture seule) à l'export de portabilité.
   - Ne touche pas encore aux tables Formation (elles seront traitées à part).
3. **Interdictions & Vérifications :**
   - Ne modifie aucune migration SQL (`0001` à `0057`), aucun autre module métier, ni la base Supabase commune.
   - Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`.
   - Mets à jour `HISTORIQUE_PROMPTS.md`.
   - Arrête-toi là sans faire de `git commit` ni de `git push`.
````

**Résumé :** fiche « Paie » (4 onglets) et rubrique Paramétrage > Paie dans `src/core/home/fichesUtilisationSirh.ts`, miroirs `docs/FICHES_UTILISATION_SIRH.md` et `docs/FICHES_UTILISATION_PARAMETRAGE.md`, ligne Paie dans `CLAUDE.md`.
Export RGPD (`src/core/securite/portabilite.ts`) : variables du mois (avec le statut de la période) et bulletins des seules périodes validées ; testé sur une base jetable en mémoire, rien lu ni écrit dans la base commune.

## 209. 2026-12-23 — Paie : ajustements du lot de finition, commit et push

**Auteur :** Naoufel

````text
Oui, fais ces deux derniers ajustements puis commite et pousse le lot de finition Paie :

1. Dans `src/core/securite/portabilite.ts`, limite aussi l'export `paie_variables` aux périodes dont le statut est `VALIDEE` (comme pour `paie_bulletins`).
2. Dans `src/modules/parametrage/` et `docs/FICHES_UTILISATION_PARAMETRAGE.md` (ainsi que la fiche Paie si concernée), corrige la mention de la prime d'ancienneté : « en % du salaire de base » au lieu de « en % du brut », pour correspondre au moteur de calcul.
3. Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`.
4. Mets à jour `HISTORIQUE_PROMPTS.md`.
5. Fais un `git status` rapide pour vérifier qu'aucun secret ni fichier temporaire n'est présent, puis commite et pousse tout ce lot sur `origin/main` avec le message :
   `docs(paie): fiches d'utilisation, table CLAUDE.md et export RGPD`
6. Donne-moi le hash du commit poussé.
````

**Résumé :** export RGPD (`src/core/securite/portabilite.ts`) : les variables de paie sont limitées aux périodes validées, comme les bulletins (remplace le comportement décrit en 208).
Prime d'ancienneté « en % du salaire de base » dans `ReglagesPaie.tsx`, `fichesUtilisation.ts` (Paramétrage) et `docs/FICHES_UTILISATION_PARAMETRAGE.md` ; la fiche Paie n'était pas concernée.

## 210. 2026-12-23 — Paie : recette de bout en bout sur décembre 2026 (base jetable)

**Auteur :** Naoufel

````text
Lance l'application en arrière-plan sur une **base jetable en mémoire** (sans rien écrire ni valider dans la base Supabase commune, même méthode que pour tes tests des Lots 2, 3 et 4) et exécute de bout en bout le plan de recette du **Module E — Paie & DSN** pour la période **décembre 2026**.

### JEU DE DONNÉES À VÉRIFIER (6 profils + 1 témoin négatif)
- `1023` Thomas Dubois (CDI · 39H · IT · 3 150,00 €) → HS importées GTA, absence, ancienneté > 8 ans
- `1016` Valerie David (CDI · FORFAIT_JOURS · IT · 4 483,17 €) → blocage HS, ancienneté > 8 ans, plafond SS
- `1044` Pierre Blanc (CDI · FORFAIT_JOURS · VENTES · 4 200,00 €) → répartition service VENTES vs IT, palier 3 ans
- `1021` Emmanuel Morin (Alternance · 35H · IT · 1 650,00 €) → cas alternant 35H, bas salaire, code contrat DSN
- `1024` Nicolas Lacroix (CDI · FORFAIT_JOURS · IT · 5 800,00 €) → palier max ancienneté (15 ans), droits `MANAGER`
- `1012` Maxime Durand (CDI · FORFAIT_JOURS · RH · 7 133,85 €) → droits `RH_ADMIN`, ancienneté < 3 ans (0 %)
- `1034` Manon Leroy (Freelance) → témoin négatif (exclue partout)

### RECETTE À EXÉCUTER
1. **Lot 1 — Paramétrage & Variables**
   - Vérifie `Paramétrage > Paie` (`IDCC 1513`, taux `22 %` / `42 %`, prime d'ancienneté en `% du salaire de base`) et renseigne un contact déclarant DSN factice pour les tests.
   - Ouvre **décembre 2026**, clique sur **« Importer depuis la GTA »**.
   - Contrôle les 6 profils, les paliers d'ancienneté, le blocage HS sur les `FORFAIT_JOURS` et l'exclusion de `1034`.
   - Vérifie la trace `PAYROLL_VARIABLES_CHANGED` dans le journal d'audit.

2. **Lot 2 — Validation & Bulletins PDF**
   - Prévisualise puis valide **décembre 2026** (uniquement sur la base jetable) et vérifie le verrouillage en lecture seule + la trace `PAYROLL_PERIOD_VALIDATED`.
   - Contrôle les PDF des 6 profils (en-tête `IDCC 1513`, mention pédagogique, aucun NIR/IBAN en clair).
   - Vérifie côté `COLLABORATEUR` / `MANAGER` que chacun ne voit que ses propres bulletins et jamais ceux d'un autre salarié.

3. **Lot 3 — Masse salariale & Export CSV**
   - Vérifie les 7 KPI, la répartition par service (`IT` / `VENTES` / `RH`) et par type de contrat.
   - Exporte le CSV UTF-8 (`;`) et vérifie l'égalité exacte des totaux avec la période validée.

4. **Lot 4 — DSN (ESSAI)**
   - Génère la DSN `NORMALE` de **décembre 2026** et vérifie tous les contrôles au vert.
   - Inspecte le fichier `.dsn`/`.txt` téléchargé : présence de `IDCC 1513`, des 6 profils, absence de `1034`, aucun NIR/IBAN en clair, égalité des totaux brut/cotisations entre nominatif et agrégé, et trace `PAYROLL_DSN_EXPORTED`.

### RESTITUTION
- Donne-moi une checklist `OK / KO` point par point avec les montants clés (brut, net, coût employeur) pour les 6 salariés.
- Si tu trouves un bug, corrige-le proprement sans modifier la base commune, sinon arrête le serveur de test et n'effectue aucun `git commit` ni `git push`.
````

**Résumé :** recette jouée dans le navigateur, puis 63 contrôles automatisés sans échec (base en mémoire, migrations du dépôt, salariés de `BDD.xlsx`) : 6 bulletins, brut 27 872,10 €, net 21 113,23 €, coût employeur 40 403,39 €. Aucun bug du module Paie.
Aucun fichier applicatif modifié, rien lu ni écrit dans la base commune ; serveur et base de test arrêtés.

## 211. 2026-12-23 — Paie : serveur de recette laissé ouvert (base jetable)

**Auteur :** Naoufel

````text
Relance le serveur sur la base jetable en mémoire (avec les mêmes 6 profils + décembre 2026 validé et la DSN générée), mais laisse-le ouvert cette fois pour que je puisse regarder les écrans dans mon navigateur. Donne-moi l'URL exacte et les identifiants de test (RH_ADMIN 1012, MANAGER 1024, COLLABORATEUR 1023). Ne touche pas à la base Supabase commune.
````

**Résumé :** serveur local relancé sur une base en mémoire (décembre 2026 validé, DSN d'essai générée) et laissé ouvert ; connexions 1012, 1024 et 1023 vérifiées.
Aucun fichier applicatif modifié, base commune non touchée ; mot de passe de test dans un fichier local ignoré par git.

## 212. 2026-12-23 — Paie : visite guidée ; défilement fluide et retour au départ sur toutes les visites

**Auteur :** Naoufel

````text
En respectant les conventions du dépôt Leonida-SIRH (`CLAUDE.md`, charte « Aurore Numérique ») et sans toucher à la base Supabase ni aux migrations SQL, réalise ces deux chantiers :

### 1. Ajouter la visite guidée interactive (mode spotlight) dans le module Paie (`/paie`)
Inspire-toi exactement du principe et de la charte visuelle de `src/modules/gta/composants/VisiteGuidee.tsx` :
- **Mode spotlight étape par étape :** overlay semi-transparent, mise en surbrillance de l'élément réel via des attributs `data-tour="..."`, carte flottante avec titre, explication concise, compteur `Étape X / N`, boutons `Précédent` / `Suivant` / `Passer` / `Terminer`, navigation clavier (`←`, `→`, `Échap`), compatible mode clair et sombre.
- **Base de connaissances prête pour le futur chatbot :** crée un fichier typé `src/modules/paie/donnees/fichesUtilisation.ts` décrivant le rôle du module, de chaque onglet (`Préparation & Variables`, `Mes bulletins`, `Masse salariale`, `DSN`), les actions possibles et les étapes clés — et alimente les textes de la visite guidée depuis ce fichier. Génère aussi un miroir lisible dans `docs/FICHES_UTILISATION_PAIE.md`.
- **Adaptation dynamique au rôle :** filtre les étapes selon le rôle connecté pour ne montrer que les zones réellement accessibles :
  - **`COLLABORATEUR` / `MANAGER` :** onglet `Mes bulletins` (consultation, téléchargement PDF et mention de simulation pédagogique).
  - **`RH_ADMIN` :** les 4 onglets (`Préparation & Variables` + import GTA + prévisualisation/validation irréversible, `Mes bulletins`, `Masse salariale` + export CSV, et `DSN` en mode `ESSAI`).
- **Mention pédagogique obligatoire :** rappelle clairement qu'il s'agit d'une simulation pédagogique (`IDCC 1513`, cotisations forfaitaires non conformes à la législation, DSN en mode `ESSAI` non transmissible à Net-Entreprises).
- **Intégration UI :** ajoute un bouton discret **« ? Visite guidée »** en haut du module `/paie` pour lancer la visite à tout moment.

### 2. Défilement fluide & retour au point de départ sur TOUTES les visites guidées
- Sur le module **Paie** ainsi que sur toutes les visites guidées déjà existantes du SIRH (Paramétrage, GTA, ADP, Formation, Entretiens, Recrutement, etc. — sans modifier le contenu métier ni les étapes de ces modules) :
  - Au lancement d'une visite, mémorise la position de défilement initiale (`window.scrollY` / conteneur scrollable concerné) ou le bouton déclencheur.
  - À chaque changement d'étape, effectue un défilement fluide (`behavior: "smooth"`, sans saut sec, en respectant `prefers-reduced-motion`).
  - À la fin de la visite (**Terminer**), lors d'un **Passer** ou d'une fermeture (**Échap** / croix), ramène automatiquement et de façon fluide l'écran à la position exacte de départ (en haut / sur le bouton « Visite guidée »).

### 3. Vérifications & Journal
- Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
- Arrête-toi là sans faire de `git commit` ni de `git push`.
````

**Résumé :** visite guidée de la Paie (17 étapes RH / Admin, 3 pour les autres profils), textes dans `src/modules/paie/donnees/fichesUtilisation.ts`, miroir `docs/FICHES_UTILISATION_PAIE.md`, registre et fiche SIRH à jour.
Défilement fluide et retour au départ centralisés dans `src/core/visiteGuidee/defilement.ts`, utilisés par les visites Accueil, GTA, Entretiens, Paramétrage et Paie (seules existantes) ; aucune migration, base commune non touchée.

## 213. 2026-12-23 — Visite guidée de l'Administration du personnel (ADP) et fiches structurées pour l'assistant

**Auteur :** Naoufel

````text
En respectant les conventions du dépôt Leonida-SIRH (`CLAUDE.md`, charte « Aurore Numérique ») et sans toucher à la base Supabase ni aux migrations SQL, ajoute une **visite guidée interactive en lecture seule** sur le module **ADP** (`/adp` ou la route réelle du module), sur le même modèle technique et visuel que `Paie` et `GTA`.

### Règle stricte : 100 % lecture seule
- La visite ne doit **en aucun cas** modifier, enregistrer, supprimer ou soumettre de données, ni altérer le travail en cours de l'utilisateur.
- Elle peut uniquement mettre en surbrillance les éléments (`data-tour="..."`) et naviguer visuellement entre les onglets/sous-onglets du module.
- Si un formulaire contient une saisie non enregistrée, la visite doit **protéger cette saisie** (ne pas changer d'onglet ni réinitialiser le formulaire, sur le même principe que la visite `Paie`).
- Utilise le mécanisme commun de défilement fluide et de retour au point de départ (`defilement.ts`), avec restitution du focus sur le bouton déclencheur à la fermeture (`Terminer`, `Passer`, `Échap` ou croix).

### Livrables attendus pour le module ADP
1. **Couverture complète des onglets :** inspecte tous les onglets/sous-onglets réellement présents dans le module ADP et ajoute des repères `data-tour="..."` propres sans modifier la logique métier.
2. **Adaptation au rôle :** filtre dynamiquement les étapes selon le rôle de l'utilisateur connecté (`COLLABORATEUR`, `MANAGER`, `RH_ADMIN`) pour ne montrer que les onglets et zones auxquels il a réellement accès.
3. **Base de connaissances prête pour le futur chatbot :**
   - Crée `src/modules/adp/donnees/fichesUtilisation.ts` (rôle du module, chaque onglet/sous-onglet, actions possibles, étapes clés) et alimente la visite guidée depuis ce fichier.
   - Crée le miroir lisible dans `docs/FICHES_UTILISATION_ADP.md`.
4. **Intégration UI :** ajoute le bouton discret **« ? Visite guidée »** en haut du module ADP, avec mode spotlight (overlay semi-transparent, carte flottante, compteur `Étape X / N`, `Précédent` / `Suivant` / `Passer` / `Terminer`, clavier `←`, `→`, `Échap`, modes clair et sombre).
5. **Visite de l'accueil :** si pertinent, vérifie que la visite de l'accueil mentionne bien ADP.

### Vérifications & Journal
- Lance `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Teste la visite dans le navigateur (en lecture seule : vérification qu'aucune donnée n'est modifiée, test du défilement fluide, retour au départ, fermeture par `Passer` / croix / `Échap`, rôles disponibles, mode clair/sombre).
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
- Arrête-toi sans faire de `git commit` ni de `git push`.



### Complément : structurer `fichesUtilisation.ts` pour le futur assistant IA (questions de process)
Pour chaque onglet / sous-onglet du module, enrichis `src/modules/adp/donnees/fichesUtilisation.ts` (et son miroir `docs/FICHES_UTILISATION_ADP.md`) avec une structure typée et exploitable en RAG / base de connaissances :
- `id` et `onglet` (identifiant stable + libellé exact dans l'interface)
- `rolesAutorises` (`COLLABORATEUR`, `MANAGER`, `RH_ADMIN`)
- `objectif` (à quoi sert cet onglet en une phrase claire)
- `prerequis` (ce qu'il faut avoir fait ou configuré avant d'agir ici)
- `etapesProcess` (procédure pas à pas numérotée : « comment faire X »)
- `reglesEtBlocages` (contraintes métier, champs obligatoires, verrous, cas d'erreur fréquents)
- `actionsDisponibles` (boutons/exports présents et leur effet réel)
- `questionsFrequentes` (paires `question` / `reponse` concises sur les vrais cas d'usage du process)
- `sourceDonnees` / `droitsAcces` (ce que voit chaque rôle, sans jamais exposer de données sensibles)

Les textes de la visite guidée restent alimentés depuis ce même fichier, pour n'avoir qu'une **seule source de vérité** entre l'UI et le futur assistant IA.
````

**Résumé :** Visites en lecture seule de l'ADP (4 onglets), de l'Annuaire et de Mon dossier (`VisiteGuidee.tsx`, `etatVisite.ts`, repères `data-tour`), étapes selon le rôle ou le service RH, saisie protégée, aucune notification acquittée ni dossier purgé par la visite.
13 fiches structurées dans `src/modules/administration-personnel/donnees/fichesUtilisation.ts` et miroir `docs/FICHES_UTILISATION_ADP.md` ; registre, visite de l'accueil, fiches SIRH et `CLAUDE.md` mis à jour. Aucune migration.

## 214. 2026-12-23 — Visite guidée en lecture seule et fiches d'utilisation du module Formation

**Auteur :** Naoufel

````text
En respectant les conventions du dépôt Leonida-SIRH (`CLAUDE.md`, charte « Aurore Numérique ») et sans toucher à la base Supabase ni aux migrations SQL, ajoute une **visite guidée interactive en lecture seule** sur le module **Formation** (et ses différents écrans/routes s'il est réparti sur plusieurs pages), sur le même modèle technique et visuel que `Paie`, `ADP` et `GTA`.

### Règle stricte : 100 % lecture seule
- La visite ne doit **en aucun cas** modifier, enregistrer, supprimer, purger ou soumettre de données, ni déclencher d'effet de bord à l'ouverture d'un onglet (marquage de notifications comme lues, purge auto, recalcul, etc.) — neutralise ces effets pendant la visite si nécessaire.
- Protège toute saisie non enregistrée (ne pas changer d'onglet ni réinitialiser un formulaire en cours).
- Utilise le mécanisme commun de défilement fluide et de retour au point de départ (`defilement.ts`), avec restitution du focus sur le bouton déclencheur à la fermeture (`Terminer`, `Passer`, `Échap` ou croix).

### Livrables attendus pour le module Formation
1. **Couverture complète :** inspecte tous les onglets/sous-onglets/écrans réellement présents dans le module Formation et ajoute des repères `data-tour="..."` propres sans modifier la logique métier.
2. **Adaptation au rôle :** filtre dynamiquement les étapes selon le rôle connecté (`COLLABORATEUR`, `MANAGER`, `RH_ADMIN`, etc.) pour ne montrer que les zones réellement accessibles.
3. **Fiches d'utilisation pour le futur assistant IA (`fichesUtilisation.ts` + `docs/FICHES_UTILISATION_FORMATION.md`) :**
   Structure typée et exploitable en base de connaissances (seule source de vérité alimentant aussi la visite guidée), avec pour chaque onglet / sous-onglet :
   - `id` et `onglet` (identifiant stable + libellé exact dans l'interface)
   - `rolesAutorises`
   - `objectif` (en une phrase claire)
   - `prerequis`
   - `etapesProcess` (procédure pas à pas numérotée : « comment faire X »)
   - `reglesEtBlocages` (contraintes métier, champs obligatoires, verrous, cas d'erreur fréquents)
   - `actionsDisponibles` (boutons/exports présents et leur effet réel)
   - `questionsFrequentes` (paires `question` / `reponse` concises sur les vrais cas d'usage)
   - `sourceDonnees` / `droitsAcces`
4. **Intégration UI :** ajoute le bouton discret **« ? Visite guidée »** en haut de chaque écran concerné (mode spotlight, compteur `Étape X / N`, `Précédent` / `Suivant` / `Passer` / `Terminer`, clavier `←`, `→`, `Échap`, modes clair et sombre).
5. **Visite de l'accueil :** vérifie qu'elle mentionne bien Formation selon le profil.

### Vérifications & Journal
- Lance `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Teste dans le navigateur sur base jetable (vérification qu'aucune table n'est modifiée par la visite, défilement fluide, retour au départ, saisies protégées, rôles, clair/sombre et mobile).
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
- Arrête-toi sans faire de `git commit` ni de `git push`.
````

**Résumé :**
Formation : bouton « Visite guidée » sur chaque écran, étapes filtrées selon les droits, repères `data-tour`, fiches typées (`donnees/fichesUtilisation.ts`, `donnees/ecran.ts`, `docs/FICHES_UTILISATION_FORMATION.md`) ; écrans ouverts par la visite en `visite=1` (ni automatisme, ni mémoire de filtres), écrans à consultation tracée jamais ouverts, saisies protégées.
Accueil : Formation ajoutée au registre des visites et à la fiche SIRH ; `CLAUDE.md` et README du module à jour. Testé sur base jetable : 6 profils, 97 tables identiques avant et après.

## 215. 2026-12-23 — Recrutement : visite guidée en lecture seule et règle de maintenance des visites

**Auteur :** Naoufel

**Prompt :**

`````text
En respectant les conventions du dépôt Leonida-SIRH (`CLAUDE.md`, charte « Aurore Numérique ») et sans toucher à la base Supabase ni aux migrations SQL, réalise ces deux points :

### 1. Ajouter la règle de maintenance dans `CLAUDE.md`
Ajoute une consigne courte et claire dans la section adaptée de `CLAUDE.md` :
> Tout ajout, renommage ou retrait d'onglet, d'écran, d'action clé ou de règle métier sur un module disposant d'une visite guidée doit mettre à jour dans le même lot ses repères `data-tour`, son fichier `fichesUtilisation.ts` et son miroir `docs/FICHES_UTILISATION_*.md`. (Les petits correctifs internes ou visuels ne nécessitent pas de mise à jour.)

### 2. Visite guidée interactive en lecture seule sur le module Recrutement
Sur le même modèle technique et visuel que `Paie`, `ADP`, `Formation` et `GTA` :
- **100 % lecture seule :** aucune écriture, modification, suppression, purge ou journalisation de consultation pendant la visite. Neutralise tout effet de bord à l'ouverture et évite toute redirection qui perdrait `?visite=1`.
- **Saisies protégées :** ne change pas d'onglet et ne réinitialise aucun formulaire si une saisie non enregistrée est en cours.
- **Défilement commun :** utilise `defilement.ts` avec retour fluide au point de départ et restitution du focus sur le bouton déclencheur à la fermeture (`Terminer`, `Passer`, `Échap` ou croix).
- **Couverture & rôles :** inspecte tous les onglets/écrans réellement présents dans Recrutement, pose les repères `data-tour="..."` sans modifier la logique métier, et filtre dynamiquement les étapes selon les droits réels du compte connecté.
- **Fiches d'utilisation IA (`fichesUtilisation.ts` + `docs/FICHES_UTILISATION_RECRUTEMENT.md`) :** source unique typée alimentant la visite guidée, avec pour chaque onglet/sous-onglet : `id`, `onglet`, `rolesAutorises`, `objectif`, `prerequis`, `etapesProcess`, `reglesEtBlocages`, `actionsDisponibles`, `questionsFrequentes`, `sourceDonnees` / `droitsAcces`.
- **Intégration UI :** bouton discret **« ? Visite guidée »** en haut de chaque écran concerné (mode spotlight, compteur `Étape X / N`, `Précédent` / `Suivant` / `Passer` / `Terminer`, clavier `←`, `→`, `Échap`, modes clair et sombre).
- **Visite de l'accueil :** vérifie qu'elle mentionne bien Recrutement selon le profil.

### Vérifications & Journal
- Lance `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Teste dans le navigateur sur base jetable (vérification qu'aucune table n'est modifiée par la visite, défilement fluide, retour au départ, saisies protégées, rôles, clair/sombre et mobile).
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
- Arrête-toi sans faire de `git commit` ni de `git push`.
`````

**Résumé :**
Recrutement : visite guidée filtrée par les droits, fiches d'utilisation et miroir `docs/`, purge RGPD suspendue avec `visite=1`, saisies protégées ; règle de maintenance dans `CLAUDE.md`, module ajouté au registre et à la fiche SIRH.
Types, lint et compilation sans erreur ; testé sur base jetable (6 profils, 97 tables identiques avant et après, clair, sombre et mobile). Aucune migration, base Supabase non touchée.

## 216. 2026-12-23 — Communication : visite guidée en lecture seule et fiches d'utilisation IA

**Auteur :** Naoufel

**Prompt :** (reçu coupé après « tsc --noEmit »)

`````text
En respectant les conventions du dépôt Leonida-SIRH (`CLAUDE.md`, charte « Aurore Numérique ») et sans toucher à la base Supabase ni aux migrations SQL, ajoute une **visite guidée interactive en lecture seule** sur le module **Communication** (et ses différents écrans/onglets/routes s'il est réparti sur plusieurs pages), sur le même modèle technique et visuel que `Paie`, `ADP`, `Formation`, `Recrutement` et `GTA`.

### Règle stricte : 100 % lecture seule
- La visite ne doit **en aucun cas** modifier, enregistrer, supprimer, publier ou soumettre de données, ni déclencher d'effet de bord à l'ouverture d'un onglet ou d'un écran (marquage de notifications/messages comme lus, purge auto, recalcul, journalisation de consultation, etc.) — neutralise ces effets pendant la visite si nécessaire.
- Évite toute redirection qui perdrait le paramètre de visite (`?visite=1`).
- Protège toute saisie non enregistrée (ne pas changer d'onglet ni réinitialiser un formulaire en cours).
- Utilise le mécanisme commun de défilement fluide et de retour au point de départ (`defilement.ts`), avec restitution du focus sur le bouton déclencheur à la fermeture (`Terminer`, `Passer`, `Échap` ou croix).

### Livrables attendus pour le module Communication
1. **Couverture complète :** inspecte tous les onglets, sous-onglets et écrans réellement présents dans le module Communication et ajoute des repères `data-tour="..."` propres sans modifier la logique métier.
2. **Adaptation au rôle :** filtre dynamiquement les étapes selon les droits réels du compte connecté (`COLLABORATEUR`, `MANAGER`, `RH_ADMIN`, etc.) pour ne montrer que les zones réellement accessibles.
3. **Fiches d'utilisation pour le futur assistant IA (`fichesUtilisation.ts` + `docs/FICHES_UTILISATION_COMMUNICATION.md`) :**
   Structure typée et exploitable en base de connaissances (seule source de vérité alimentant aussi la visite guidée), avec pour chaque onglet / sous-onglet :
   - `id` et `onglet` (identifiant stable + libellé exact dans l'interface)
   - `rolesAutorises`
   - `objectif` (en une phrase claire)
   - `prerequis`
   - `etapesProcess` (procédure pas à pas numérotée : « comment faire X »)
   - `reglesEtBlocages` (contraintes métier, champs obligatoires, verrous, cas d'erreur fréquents)
   - `actionsDisponibles` (boutons/exports présents et leur effet réel)
   - `questionsFrequentes` (paires `question` / `reponse` concises sur les vrais cas d'usage)
   - `sourceDonnees` / `droitsAcces`
4. **Intégration UI :** ajoute le bouton discret **« ? Visite guidée »** en haut de chaque écran concerné (mode spotlight, compteur `Étape X / N`, `Précédent` / `Suivant` / `Passer` / `Terminer`, clavier `←`, `→`, `Échap`, modes clair et sombre).
5. **Visite de l'accueil :** vérifie qu'elle mentionne bien Communication selon le profil.

### Vérifications & Journal
- Lance `npx tsc --noEmit`,
`````

**Résumé :**
Communication : visite guidée filtrée par les droits, fiches d'utilisation et miroir `docs/`, repères `data-tour` dans les composants de l'ADP affichés par le module ; avec `visite=1`, `SuiviDocuments` n'acquitte aucune notification. Registre des visites, fiche SIRH et `CLAUDE.md` à jour.
Types, lint et compilation sans erreur ; testé sur base jetable (service RH et RH / Admin, 97 tables identiques avant et après, saisies protégées, clair, sombre et mobile). Aucune migration, base Supabase non touchée.

## 217. 2026-12-23 — RGPD Formation : effacement (art. 17) et export de portabilité (art. 15 et 20)

**Auteur :** Naoufel

**Prompt :**

`````text
En respectant les conventions du dépôt Leonida-SIRH (`CLAUDE.md`, charte « Aurore Numérique ») et la logique RGPD déjà en place (`portabilite.ts`, effacement Art. 17, journal d'audit), traite le chantier **RGPD Formation** :

### 1. Audit & correction de la suppression / effacement (Art. 17) sur Formation
- Repère toutes les tables et clés étrangères du module **Formation** liées à un salarié.
- Identifie ce qui bloque ou casse aujourd'hui lors de la suppression/effacement d'un salarié (Art. 17).
- Corrige proprement la logique (suppression en cascade, anonymisation ou exception documentée selon les obligations légales / `ON DELETE` adapté), sans casser l'historique métier indispensable (ex. attestations/obligations).
- Si une migration SQL est nécessaire, crée la migration suivante numérotée proprement (ne la pousse pas sur la base commune Supabase sans ma validation) et vérifie qu'elle s'applique sans erreur sur base jetable.

### 2. Export de portabilité RGPD (Art. 15 / 20)
- Vérifie si les données **Formation** du salarié sont bien incluses dans `portabilite.ts` (export PDF / JSON depuis le menu profil).
- Ajoute les données pertinentes de Formation (inscriptions, réalisations, besoins, attestations, etc.) en excluant toute donnée interne RH ou sensible non destinée au salarié.

### 3. Vérifications & Journal
- Lance `npx tsc --noEmit`, `npm run lint`, `npm run build` et les tests de sécurité/RGPD existants.
- Teste l'effacement Art. 17 et l'export de portabilité sur une base locale jetable.
- Si ce lot ajoute ou modifie une règle métier ou une action visible, mets à jour `fichesUtilisation.ts` et son miroir `docs/FICHES_UTILISATION_FORMATION.md`.
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
- Arrête-toi sans faire de `git commit` ni de `git push`.
`````

**Résumé :**
Migration `0058_rgpd_formation.sql` (23 clés étrangères corrigées, déclencheur de nettoyage, formations terminées gardées sans identité), sections Formation dans `portabilite.ts`, attestations comptées dans l'aperçu d'effacement, écrans adaptés (« Ancien salarié »), fiches, README et `CLAUDE.md` à jour.
Testé sur base jetable uniquement ; migration appliquée ensuite sur la base Supabase commune, après validation (entrée 218).

## 218. 2026-12-23 — RGPD Formation : migration 0058 sur Supabase, commit et push

**Auteur :** Naoufel

**Prompt :**

`````text
Oui, applique uniquement la migration `0058_rgpd_formation.sql` sur la base Supabase commune et vérifie qu'elle passe sans erreur.
Ensuite, fais un `git status` rapide pour vérifier qu'aucun secret ni fichier temporaire n'est présent, puis commite et pousse tout ce lot sur `origin/main` avec le message :
`feat(rgpd,formation): deblocage effacement art. 17 (0058) et export portabilite art. 15/20`
Donne-moi le hash du commit poussé.
`````

**Résumé :**
Migration `0058` appliquée seule sur la base commune, sans erreur : 23 clés étrangères bloquantes avant, 0 après, déclencheur actif, aucune ligne supprimée (aucun dossier échu).
Lot RGPD Formation commité et poussé sur `origin/main` après contrôle de l'absence de secret et de fichier temporaire.

## 219. 2026-12-23 — Accueil, visites guidées et recherche globale : trois améliorations UX

**Auteur :** Naoufel

**Prompt :**

`````text
En respectant les conventions du dépôt Leonida-SIRH (`CLAUDE.md`, charte « Aurore Numérique ») et sans toucher à la base Supabase ni aux migrations SQL, réalise ces trois améliorations UX :

### 1. Ajouter Paie, Formation et Communication dans « Mes raccourcis rapides » (Accueil)
- Dans le composant de personnalisation des raccourcis rapides (accueil / dashboard) :
  - Ajoute les nouvelles options : **Paie** (icône ticket/euro), **Formation** (icône chapeau diplôme/livre) et **Communication** (icône message/bulle de chat).
  - Assure-toi que les droits d'accès sont respectés : un collaborateur ne doit voir que les raccourcis autorisés pour son profil (ex. pas de "Gérer la Paie" ou "Communication RH" s'il n'est pas RH/Admin).
  - Associe bien chaque raccourci à sa route et à son ouverture immédiate (avec `?visite=1` préservé si lancé depuis la visite guidée).

### 2. Visites guidées : Mémoriser et restaurer l'onglet de départ à la fermeture
- Dans le moteur et les visites (`defilement.ts` / composants de visites) :
  - Au clic sur « ? Visite guidée », mémorise la position de défilement (`scrollY`), le bouton déclencheur, ET **l'onglet / sous-onglet actif de départ**.
  - À la fermeture (Terminer, Passer, Échap ou croix) : restaure fidèlement l'onglet et sous-onglet d'où l'utilisateur est parti (ex. `Espace utilisateur` dans GTA, `Suivi ticket` dans Communication, premier onglet de départ dans Paie/ADP/Formation/Recrutement).
  - Applique ensuite le retour fluide en haut et redonne le focus au bouton.
  - Allège visuellement l'étape finale 9/9 de l'Accueil (« Continuez dans les espaces ») en resserrant la grille des boutons pour un affichage plus compact.

### 3. Mettre à jour la barre de recherche globale (`Ctrl + K`)
- Indexe et rend accessibles tous les nouveaux écrans, onglets et sous-onglets :
  - **Paie** (Traitement, Bulletins, Masse salariale, DSN, Paramètres de paie).
  - **Formation** (Besoins, Catalogue, Sessions, Financement, Collaborateurs).
  - **Recrutement** (Offres, Candidatures, Entretiens, Offres d'emploi).
  - **Communication** (Suivi tickets, Suivi documents, Demandes).
  - Filtre strictement les résultats selon les droits du compte connecté (un collaborateur ne doit voir que ses espaces autorisés).

### Vérifications & Journal
- Lance `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Teste dans le navigateur sur base jetable : vérifie la mémorisation des raccourcis, le retour d'onglet en fin de visite (GTA, Communication, etc.), et la recherche `Ctrl + K`.
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
- Arrête-toi sans faire de `git commit` ni de `git push`.
`````

**Résumé :**
Raccourcis Paie, Formation et Communication selon le profil ; retour à l'onglet et au sous-onglet de départ dans les 8 visites (`defilement.ts`, écran rouvert avec `visite=1`, sans purge ni automatisme) ; étape finale de l'accueil resserrée ; Ctrl + K étendu à Paie, Formation, Recrutement et Communication, avec les droits calculés par les modules (`src/workflows/droits-recherche.ts`).
Types, lint et compilation sans erreur ; testé sur base jetable (8 profils). Fiche SIRH, miroir `docs/` et `CLAUDE.md` à jour. Aucune migration, base Supabase non touchée.

## 220. 2026-12-23 — Assistant du SIRH relié aux fiches d'utilisation

**Auteur :** Naoufel

**Prompt :**

`````text
En respectant les conventions du dépôt Leonida-SIRH (`CLAUDE.md`, charte « Aurore Numérique ») et sans toucher à la base Supabase ni aux migrations SQL, branche l'assistant IA sur les **fiches d'utilisation structurées** du dépôt pour qu'il puisse répondre précisément aux questions de process, de navigation et de droits d'accès.

### 1. Sources de vérité à indexer / charger
L'assistant IA doit s'appuyer exclusivement sur les fiches déjà générées dans le dépôt :
- Fichiers source typés : tous les `fichesUtilisation.ts` présents dans `src/` (Paie, ADP, Formation, Recrutement, Communication, et tout autre module qui en dispose).
- Miroirs Markdown lisibles : tous les fichiers `docs/FICHES_UTILISATION_*.md`.

### 2. Règles strictes de fonctionnement de l'assistant
1. **Zéro hallucination :** si une question porte sur un écran, une règle métier ou un blocage absent des fiches, l'assistant doit répondre clairement qu'il n'a pas l'information plutôt que d'inventer.
2. **Filtrage strict selon le rôle :** avant de répondre, prends en compte le rôle et les droits réels du compte connecté (`COLLABORATEUR`, `MANAGER`, `RH_ADMIN`, service RH, droits Formation/Recrutement). Ne propose jamais d'écran, d'onglet ou d'action auquel l'utilisateur n'a pas accès.
3. **Exploitation des champs structurés :** utilise les propriétés des fiches (`id`, `onglet`, `rolesAutorises`, `objectif`, `prerequis`, `etapesProcess`, `reglesEtBlocages`, `actionsDisponibles`, `questionsFrequentes`, `sourceDonnees` / `droitsAcces`) pour donner des réponses courtes, numérotées et avec les libellés exacts de l'interface.
4. **100 % lecture seule & sécurité :** l'assistant n'écrit aucune donnée en base, ne déclenche aucun effet de bord et rappelle que les simulations sensibles (ex. Paie `IDCC 1513`, DSN en mode `ESSAI`) ne valent pas production légale.

### 3. Vérifications & Maintenance
- Teste l'assistant avec plusieurs profils (`COLLABORATEUR`, `MANAGER`, `RH_ADMIN`) pour vérifier qu'il retrouve bien les fiches de chaque module sans fuiter d'écrans interdits.
- Lance `npx tsc --noEmit`, `npm run lint` et `npm run build`.
- Si ce lot ajoute, renomme ou retire un onglet, un écran, une action clé ou une règle métier, mets aussi à jour dans le même lot les repères `data-tour`, le fichier `fichesUtilisation.ts` concerné, son miroir `docs/FICHES_UTILISATION_*.md` et les entrées de la barre de recherche globale (`Ctrl + K`).
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
`````

(Choix du moteur, demandé en cours de tâche : « Moteur local, sans LLM (Recommended) ».)

**Résumé :**
Assistant créé (il n'en existait aucun) : bouton de la barre supérieure et Ctrl + K, `POST /api/assistant`, moteur local `src/core/assistant/` qui cite les fiches ouvertes au compte (`src/workflows/assistant*.ts`, `droitsFiches` des modules), barre mobile resserrée, fiche et étape de visite « Assistant ».
Types, lint, compilation et `npm run test:assistant` sans erreur ; testé sur base jetable avec 6 profils et en mode proxy, aucune table modifiée. Aucune migration, base Supabase non touchée.

## 221. 2026-12-23 — Assistant : commit et push

**Auteur :** Naoufel

**Prompt :**

`````text
Fais un `git status` rapide pour vérifier qu'aucun secret ni fichier temporaire n'est présent, puis commite et pousse tout ce lot sur `origin/main` avec le message :
`feat(assistant): assistant local sans LLM branche sur les fiches d'utilisation avec filtrage par droits`
Donne-moi le hash du commit poussé.
`````

**Résumé :**
Lot de l'assistant (entrée 220) contrôlé : aucun secret ajouté, aucun fichier temporaire.
Commité et poussé sur `origin/main` ; aucun changement de code par rapport à l'entrée 220.

## 222. 2026-12-24 — Diagnostic : Annuaire des accès et suite du plan

**Auteur :** Maxime

**Prompt :**

`````text
Tu travailles sur le dépôt **Leonida-SIRH** (base `main` @ `2f7cfd4`). Lis `CLAUDE.md` avant toute chose.

### Contexte & règles strictes
- **Gel des livrables** : dimanche 10 janvier 2027 à 23 h 59.
- **Périmètre des autres membres (ne pas toucher)** :
  - **Naoufel** = ADP (`src/modules/administration-personnel/`, migrations `0059`–`0064`)
  - **Antoine** = Recrutement (`src/modules/recrutement/`, migrations `0065`–`0069`)
- **Cloisonnement** : aucun import direct inter-modules (passer par `src/workflows/`), `src/app/` = réexports uniquement, menu via `src/core/navigation/menu.ts`, aucune écriture directe dans `collaborateurs` hors `administration-personnel/donnees/collaborateurs.ts`.
- **Sécurité / DB** : ne modifie **pas** la base Supabase commune, ne lance **jamais** `npm run db:migrate`, et ne fais aucun commit/push sans ma validation.

### Mission en 2 temps (100 % lecture seule pour l'instant)
1. **Étape 1 — `Paramétrage > Annuaire des accès`** (à développer en premier sur une branche `feat/parametrage-annuaire-acces`) :
   - Indique l'emplacement exact dans le module Paramétrage et dans `src/core/navigation/menu.ts`.
   - Liste les tables/fonctions déjà existantes à réutiliser (`comptes_acces`, `collaborateurs`, rôles/services, `journaliserAction`…).
   - Propose les colonnes, filtres et actions (en garantissant un accès **exclusivement réservé aux `RH_ADMIN` ayant accès au Paramétrage**, contrôlé côté serveur dans la page et chaque Server Action).
   - Liste les fichiers de passation à mettre à jour (`data-tour`, `fichesUtilisation.ts`, miroir `docs/FICHES_UTILISATION_*.md`, `src/core/navigation/commandes.ts`, `scripts/tester-assistant.mjs`).

2. **Plan d'action pour la suite (état des lieux court des écarts restants face au CDC)** :
   - **GTA** (`src/modules/gta/` ou équivalent) : ce qu'il manque éventuellement (règles, exports, alertes, vues).
   - **Entretien / Performance** : ce qu'il manque éventuellement.
   - **Paie** (`src/modules/paie/`) : ce qu'il manque éventuellement (en gardant en tête que la passerelle Recrutement → ADP → Paie → DSN `ESSAI` est gérée côté Antoine/Naoufel).
   - **Import CSV `RH_ADMIN` dans l'interface** : où le brancher proprement.

N'écris aucun code pour le moment. Présente ton diagnostic de manière claire et concise, puis attends ma validation pour démarrer l'Étape 1.
`````

**Résumé :**
Diagnostic en lecture seule : proposition de l'onglet « Paramétrage > Annuaire des accès » et état des lieux GTA, Performance, Paie et import CSV.
Aucun fichier modifié, base Supabase non touchée.

## 223. 2026-12-24 — Paramétrage : Annuaire des accès (lot 1a, lecture seule)

**Auteur :** Maxime

**Prompt :**

`````text
Oui, crée la branche `feat/parametrage-annuaire-acces` et développe le lot 1a uniquement (consulter, filtrer, voir les événements du compte dans le journal, tester le compte), sans migration, sans commit et sans push.
Respecte strictement ces règles :

* Aucun import direct entre deux modules (passer par `src/workflows/` si besoin).
* Aucune modification dans `src/app/`, `menu.ts`, ni dans la base Supabase (ne jamais lancer `npm run db:migrate`).
* Aucune écriture dans `collaborateurs` (et ne touche pas aux fichiers existants hors périmètre).
* Vérifie bien que le vrai compte et le compte simulé sont `RH_ADMIN` côté serveur, et ne lis/n'affiche jamais `code_hash`, secret 2FA, salaire, NIR ni IBAN.
* Ajoute ce prompt dans `HISTORIQUE_PROMPTS.md` comme prévu.
* En fin de lot, lance `npm run lint` (et les tests liés à l'assistant / droits si pertinent) et résume-moi les fichiers créés/modifiés avant tout commit.

Si ce lot ajoute, renomme ou retire un onglet, un écran, une action clé ou une règle métier, mets aussi à jour dans le même lot les repères data-tour, le fichier fichesUtilisation.ts concerné, son miroir docs/FICHES_UTILISATION*.md et les entrées de la barre de recherche globale (Ctrl + K).
`````

**Résumé :**
Onglet « Annuaire des accès » (`?onglet=acces`) : liste filtrable des rôles et des comptes, lien vers le journal d'audit, bouton « Tester » (mode proxy) ; vrai compte et compte simulé `RH_ADMIN` (`donnees/acces.ts`, `actionsAcces.ts`, `typesAcces.ts`, `composants/AnnuaireAcces.tsx`, `TesterCompte.tsx`). Fiches, miroirs, visite, Ctrl + K, README et tests de l'assistant mis à jour.
Lint, types, compilation et `npm run test:assistant` sans erreur ; testé sur une base jetable locale. Aucune migration, aucune écriture dans `collaborateurs`, base Supabase non touchée.

## 224. 2026-12-24 — Annuaire des accès : commit du lot 1a

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite ce lot sur la branche feat/parametrage-annuaire-acces, sans push pour l'instant, avec un message de commit clair (ex. : feat(parametrage): ajouter l'onglet Annuaire des accès (lot 1a)).
Une fois le commit fait, donne-moi le git status et la ligne du commit (git log -1 --oneline), puis arrête-toi là en attendant ma validation.
`````

**Résumé :**
Lot 1a (entrée 223) commité sur la branche `feat/parametrage-annuaire-acces`, sans push.
Aucun changement de code par rapport à l'entrée 223.

## 225. 2026-12-24 — Annuaire des accès : push de la branche

**Auteur :** Maxime

**Prompt :**

`````text
Pousse la branche feat/parametrage-annuaire-acces (git push -u origin feat/parametrage-annuaire-acces), sans toucher à main.
`````

**Résumé :**
Branche `feat/parametrage-annuaire-acces` poussée sur `origin` (lot 1a, entrée 223), `main` inchangée.
Aucun changement de code.

## 226. 2026-12-24 — Merge de la PR n° 5 et parcours professionnel sans note globale ni objectifs (lot 1)

**Auteur :** Maxime

**Prompt :**

`````text
On passe tout par toi, sans que j'aie à toucher à PowerShell.

1. **Merge & mise à jour de `main` :**
   - Vérifie la PR `#5` (`feat/parametrage-annuaire-acces` → `main`). Si les checks sont toujours verts et sans conflit, **merge-la** dans `main` avec `gh pr merge 5 --merge --delete-branch` (ou laisse-moi valider si un truc te paraît anormal).
   - Mets de côté `HISTORIQUE_PROMPTS.md` si besoin (`git stash`), passe sur `main`, fais un `git pull`, puis récupère `HISTORIQUE_PROMPTS.md`.

2. **Lot 1 — Parcours professionnel (`Entretiens / Performance`) :**
   - Crée une nouvelle branche locale `feat/entretiens-parcours-pro` depuis `main` à jour.
   - Respecte la séparation légale (`L6315-1`) : retire l'obligation de note globale et d'objectifs sur le parcours professionnel (vérifie aussi l'impact sur la 9-box dans `lecture.ts` et le PDF).
   - Aucune migration, aucun commit/push, aucune modification des modules de Naoufel (ADP) ou d'Antoine (Recrutement).
   - Mets à jour `fichesUtilisation.ts`, le miroir `docs/`, les repères `data-tour` si besoin, et `HISTORIQUE_PROMPTS.md` en local (avec les entrées en attente).
   - Lance `npx tsc --noEmit`, `npm run lint`, `npm run test:assistant` et `npm run build` à la fin.

Arrête-toi avec le résumé des modifications sans commiter.
`````

**Résumé :**
PR n° 5 mergée dans `main`. Module `entretiens`, campagnes « Parcours professionnel » : ni objectifs ni évaluation globale (formulaire, contrôle serveur, soumission, PDF), exclues de la matrice 9-box, historique séparé des évaluations (`types.ts`, `lecture.ts`, `actionsDossier.ts`, `FormulaireEntretien.tsx`, `Evolution.tsx`, `DossierEntretien.tsx`, `pdf.ts`).
Fiches, textes de la visite guidée et miroir `docs/` mis à jour ; repères `data-tour` inchangés. Aucune migration, aucun commit.

## 227. 2026-12-24 — GTA lot 2 : demande en brouillon et demande sans manager

**Auteur :** Maxime

**Prompt :**

`````text
On garde les notes de compétences facultatives telles quelles pour éviter une migration sur la base commune.

1. **Finalise et pousse le lot 1 (`feat/entretiens-parcours-pro`) :**
   - Vérifie `git status` (aucun `.env*`, `.xlsx`, `.csv`).
   - Commite les changements du lot (y compris `HISTORIQUE_PROMPTS.md` avec les entrées 225 et 226) sur `feat/entretiens-parcours-pro`, pousse la branche et ouvre une PR vers `main` avec `gh` (ne merge pas encore).

2. **Enchaîne avec le lot 2 — GTA (brouillon + demande sans manager) :**
   - Repars de `main` à jour (`5fcd827`) sur une nouvelle branche locale `feat/gta-brouillon-alertes`.
   - Aucune migration, aucun commit/push, aucune modification des modules de Naoufel (ADP) ou d'Antoine (Recrutement).
   - Implémente les 2 correctifs GTA prioritaires :
     1. Permettre de créer/enregistrer une demande au statut **Brouillon** (`actions.ts`, `NouvelleDemande.tsx`, `Historique.tsx` — déjà prévu en base dans `gta_demandes`).
     2. Gérer les **demandes sans manager** (ou si le manager est parti) en alertant les `RH_ADMIN` présents (`actions.ts`, `notifications.ts`).
   - Mets à jour `fichesUtilisation.ts`, le miroir `docs/`, les repères `data-tour` si besoin et `HISTORIQUE_PROMPTS.md`.
   - Lance `npx tsc --noEmit`, `npm run lint`, `npm run test:assistant` et `npm run build` à la fin.

Arrête-toi avec le lien de la PR du lot 1 et le résumé des modifications du lot 2 sans commiter.
`````

**Résumé :**
Lot 1 poussé (PR n° 6, non mergée). GTA : brouillon enregistré, repris, envoyé ou supprimé depuis « Mes demandes », privé (ni alerte, ni planning, ni relevé, ni solde réservé) ; sans manager en poste, la demande alerte les `RH_ADMIN` présents.
Fiches, miroir et Infos utiles à jour, `data-tour` inchangés ; types, lint, compilation et `npm run test:assistant` sans erreur ; testé sur base jetable locale. Aucune migration, base Supabase non touchée.

## 228. 2026-12-24 — Paie lot 3 : notification du bulletin disponible

**Auteur :** Maxime

**Prompt :**

`````text
1. **Finalise le lot 2 (`feat/gta-brouillon-alertes`) :**
   - Vérifie `git status` (aucun `.env*`, `.xlsx`, `.csv`, ni fichier de test temporaire).
   - Commite les changements du lot 2 (y compris l'entrée 227 de `HISTORIQUE_PROMPTS.md`) sur `feat/gta-brouillon-alertes`, pousse la branche et ouvre une PR vers `main` avec `gh`.
   - Ne merge **pas** encore la PR du lot 2 (je garde la main).

2. **Enchaîne avec le lot 3 — Paie (notification du bulletin disponible) :**
   - Repars de `main` à jour sur une nouvelle branche locale `feat/paie-notification-bulletin`.
   - Aucune migration, aucun commit/push, aucune modification des modules de Naoufel (ADP) ou d'Antoine (Recrutement).
   - Lors de la validation d'une période de paie (`validerPeriode` dans `actions.ts`), envoie une alerte au salarié concerné pour le prévenir que son bulletin est disponible (sans afficher de montant dans l'alerte, étiquette/module prévu par l'existant).
   - Mets à jour `fichesUtilisation.ts`, le miroir `docs/`, et `HISTORIQUE_PROMPTS.md` en local.
   - Lance `npx tsc --noEmit`, `npm run lint`, `npm run test:assistant` et `npm run build` à la fin.

Arrête-toi avec le lien de la PR du lot 2 et le résumé du lot 3 sans commiter.
`````

**Résumé :**
Lot 2 poussé (PR n° 7, non mergée). Paie : après la validation d'une période, chaque salarié encore présent reçoit une alerte verte sans montant, étiquette `ADP` (comme les Entretiens), qui ouvre son bulletin (`donnees/notifications.ts`, `donnees/actions.ts`).
Un échec d'envoi n'annule pas la validation et s'affiche au RH. Fiches et miroir à jour ; testé sur base jetable locale. Aucune migration, base Supabase non touchée.

## 229. 2026-12-24 — Audit de performance complet (lecture seule)

**Auteur :** Maxime

**Prompt :**

`````text
Fais un audit de performance complet de tout le système Leonida SIRH en LECTURE SEULE (ne modifie aucun fichier et ne lance aucune migration pour l’instant).

Contexte : nous avons déjà fait un premier audit ciblé (#131) qui a mené à la région Vercel `dub1`, au composant `LienSurvol` (prefetch au survol) et aux `loading.tsx` sur `gta`, `recrutement` et `mon-dossier`. Depuis, plusieurs modules et briques ont été ajoutés (`entretiens`, `parametrage`, `communication`, `vue-globale`, tableau de bord `/accueil`, `core/securite`, pastilles/alertes synchronisées). Je veux identifier tout ce qui ralentit encore l’application pour la refluidifier proprement.

Inspecte l’ensemble de `src/core/`, `src/modules/` et `src/app/` sur les 6 axes suivants :

1. **Requêtes Supabase & allers-retours SQL** :
   - Repère les pages/layouts qui enchaînent trop de requêtes séquentielles (`await` en cascade) au lieu de les paralléliser (`Promise.all` sur le pool, hors client de transaction partagé) ou de les regrouper.
   - Vérifie les requêtes lourdes, les N+1, les jointures non indexées ou les colonnes manquantes côté index dans `supabase/migrations/`.
   - Regarde ce qui est exécuté à **chaque navigation** dans le layout global (`CoquilleApplication`, `exigerUtilisateur()`, vérification inactivité/session/proxy, pastilles, alertes, `logSecurityEvent`).

2. **Doublons d’appels serveur par navigation** :
   - Vérifie si `exigerUtilisateur()`, les lectures de droits, de référentiels ou de pastilles sont appelées plusieurs fois dans une même requête serveur (absence de `React.cache` ou de passage en props).

3. **Prefetch & rafales réseau (`<Link>` vs `LienSurvol`)** :
   - Liste tous les écrans récents (`entretiens`, `parametrage`, `communication`, `vue-globale`, `administration-personnel`, `mes-echanges`, `accueil`) qui utilisent encore `<Link>` avec prefetch automatique au lieu de `LienSurvol` ou `prefetch={false}`.

4. **Expérience de chargement (streaming / `loading.tsx` / `<Suspense>`)** :
   - Liste les routes et sous-onglets qui n’ont pas de `loading.tsx` ni de `<Suspense key={...}>` et donnent une impression de freeze au clic.

5. **Poids client (JS / bundles / re-rendus)** :
   - Repère les composants `"use client"` trop larges (notamment autour des formulaires, tableaux, graphiques, visites guidées ou imports de grosses libs comme `jspdf` / `xlsx` chargées sans import dynamique).

6. **Synchronisations & écritures cachées au chargement (GET)** :
   - Repère toute écriture en base ou verrou (`pg_advisory_xact_lock`, purge, sync) déclenché automatiquement à l’affichage d’une page (ex. `synchroniserRepos` dans la GTA, purges ADP, etc.).

Format de réponse attendu :
- Un diagnostic synthétique classé par impact (**Critique / Moyen / Faible**), avec les fichiers et fonctions exacts.
- Un **plan d’optimisation en 4 à 6 patchs minimums, indépendants et sans régression**, avec le gain estimé et le niveau de risque pour chaque patch.
- Aucune modification de code ni commit : attends mon feu vert avant d’appliquer quoi que ce soit.
`````

**Résumé :**
Diagnostic classé (écritures et verrous à l'affichage, pool, rafraîchissement, écrans d'attente, poids ADP) et plan de 6 patchs indépendants, ordre validé 1 → 2 → 4 → 5 → 3 → 6.
Aucun fichier modifié, aucune migration ; base consultée en lecture seule.

## 230. 2026-12-24 — Performance, patch 1 : layout, purge des alertes et rafraîchissement du Recrutement

**Auteur :** Maxime

**Prompt :**

`````text
Feu vert pour le patch 1 uniquement (sans commit ni push), et je valide l’ordre 1 → 2 → 4 → 5 → 3 → 6 pour la suite.

Deux précisions pour ce patch 1 :
1. Pour `purgerCorbeille` déplacé dans `after()` (une fois par jour et par instance), vérifie que le `SELECT` des compteurs non-lus exclut bien côté SQL tout élément en corbeille ou expiré afin qu’aucun compteur ne soit faux si la purge n’a pas encore tourné.
2. Pour `RafraichissementAuto.tsx` (passage à 60 s sans doublon au retour d’onglet), vérifie aussi qu’il ne se déclenche pas inutilement quand l’onglet est masqué (`document.visibilityState`).

Pense bien à journaliser l’audit + ce patch 1 dans `HISTORIQUE_PROMPTS.md`. Présente-moi le diff résumé et les vérifications lancées (typecheck/build/tests) avant de passer au patch 2 (où tu vérifieras d’abord la limite et le mode du pooler Supabase).
`````

**Résumé :**
Layout : non-lus seulement (`lireNonLus`, corbeille exclue en SQL), lectures lancées ensemble, purge des alertes après la réponse une fois par jour et par instance ; brouillons de pièces jointes périmés exclus du plafond (`src/core/alertes/`, `CoquilleApplication.tsx`).
Recrutement : relecture à 60 s, arrêtée onglet masqué, une seule au retour (`RafraichissementAuto.tsx`, `PARAMETRAGE.md`). Testé sur base jetable locale ; aucune migration, aucun commit.

## 231. 2026-12-24 — Performance, patch 2 : taille du pool de connexions

**Auteur :** Maxime

**Prompt :**

`````text
Le patch 1 est validé. Tu as mon feu vert pour passer au **patch 2** (`src/core/db/index.ts` — taille du pool et délai d’inactivité), toujours sans commit ni push.

Avant de modifier la valeur de `max` et d’`idleTimeoutMillis` :
1. Vérifie en lecture seule la configuration actuelle (`DATABASE_URL` côté mode pooler : Transaction Pooler `:6543` vs Session Pooler `:5432`) et la limite de connexions côté Supabase, sans jamais afficher le mot de passe ni l’URL complète.
2. Adapte `max` et `idleTimeoutMillis` de façon prudente pour du serverless Vercel (où le pool se multiplie par le nombre d’instances actives).
3. Vérifie avec `tsc --noEmit`, `npm run lint` et `npm run build`, puis ajoute l’entrée dans `HISTORIQUE_PROMPTS.md`.

Présente-moi le diff résumé et les justifications de tes valeurs avant de passer au patch 4.
`````

**Résumé :**
`src/core/db/index.ts` : pool réglé selon le mode du pooler, par instance. Transaction (6543) : 5 connexions, 30 s d'inactivité ; Session (5432) : inchangé, 3 connexions et 10 s.
Limites vérifiées en lecture seule, testé sur les deux ports ; types, lint et compilation sans erreur. Aucune migration, aucun commit.

## 232. 2026-12-24 — Performance, patch 4 : lectures en double, cascades et travaux quotidiens après la réponse

**Auteur :** Maxime

**Prompt :**

`````text
Le patch 2 est validé (je vérifierai de mon côté que `DATABASE_URL` est bien sur `:6543` dans Vercel).

Tu as mon feu vert pour appliquer le **patch 4** (M1 à M5 : `cache()` sur les lectures en double, parallélisation des cascades d’`await`, regroupement du N+1 dans Formation, et déplacement des purges/automatismes ADP, Recrutement et Formation dans `after()` une fois par jour et par instance), toujours **sans commit ni push**.

Garde-fous à respecter :
1. **Sécurité RGPD / rétention** : si `purgerDossiersExpires` (ADP) ou `appliquerConservation` (Recrutement) ne tournent plus avant l'affichage, assure-toi que les lectures SQL excluent/refusent déjà tout dossier échu (3 ans après sortie) pour qu’il reste strictement inaccessible même avant le passage quotidien de la purge.
2. **Formation** : vérifie que le passage de `synchroniserSuivi` / `relancerPropositions` dans `after()` ne crée aucun état incohérent visible sur les pages d'accueil ou de suivi.
3. Ne touche pas encore aux `loading.tsx`, `<Suspense>` ni à `LienSurvol` (réservés au patch 5), ni aux règles métier GTA (patch 3).

Lance `tsc --noEmit`, `npm run lint`, `npm run build` et `npm run test:assistant`, journalise dans `HISTORIQUE_PROMPTS.md`, puis présente-moi le diff résumé et les points non testés avant de passer au patch 5.
`````

**Résumé :**
ADP, Recrutement, Formation : purges, rappels et relances après la réponse, une fois par jour et par instance (`core/outils/quotidien.ts`) ; toute lecture nominative exclut elle-même les données échues (`core/securite/conservation.ts`) ; `cache()`, lectures parallèles, historique des notes en une requête.
Formation : le passage « Planifié → En cours » reste fait avant l'affichage et après chaque planification. Testé sur base jetable, types, lint, compilation et test de l'assistant sans erreur ; aucune migration, aucun commit.

## 233. 2026-12-24 — Performance, patch 5 : squelettes de chargement, Suspense par onglet et préchargement au survol

**Auteur :** Maxime

**Prompt :**

`````text
Le patch 4 est validé. Tu as mon feu vert pour appliquer le **patch 5** (M6 et prefetch : ajout des `loading.tsx` manquants, `<Suspense key={...}>` sur les sous-onglets `?onglet=` / `?vue=` / `?sous=`, et remplacement des `<Link>` par `LienSurvol`), toujours **sans commit ni push**.

Points de vigilance pour ce patch 5 :
1. Réutilise le composant de squelette `Chargement` existant pour garder un rendu homogène partout.
2. Vérifie bien les routes qui font un `redirect()` ou renvoient une 404 (ainsi que `generateMetadata`) afin que les nouveaux `loading.tsx` ne provoquent ni flash bizarre ni régression de droits.
3. Pour le remplacement `<Link>` → `LienSurvol`, traite les modules listés dans l’audit (`accueil`, `mes-echanges`, `entretiens`, `parametrage`, `administration-personnel`, `communication`, `formation`, `recrutement`, `gta`) sans casser les comportements spécifiques (focus, styles actifs, `onClick`).
4. Ne touche toujours pas à la logique métier de la GTA (réservée au patch 3) ni au découpage des bundles ADP (patch 6).

Lance `tsc --noEmit`, `npm run lint`, `npm run build` et `npm run test:assistant`, journalise dans `HISTORIQUE_PROMPTS.md`, puis présente-moi le diff résumé avant de passer au patch 3.
`````

**Résumé :**
14 `loading.tsx`, `<Suspense key>` sur les sous-onglets, liens en `LienSurvol` ; compteurs de Mes échanges et liste de l'annuaire affichés après leur cadre. Visites guidées : elles attendent la fin du squelette (`core/visiteGuidee/defilement.ts`).
Redirections, 404, droits par profil, focus et visites contrôlés sur base jetable et au navigateur ; types, lint, compilation et test de l'assistant sans erreur ; aucune migration, aucun commit.

## 234. 2026-12-24 — Performance, patch 3 : synchronisation RTT / JDR sans verrou quand les compteurs sont à jour

**Auteur :** Maxime

**Prompt :**

`````text
Le patch 5 est validé. Tu as mon feu vert pour appliquer le **patch 3** (GTA : lecture sans verrou d’abord dans `synchroniserReposSeul`, transaction verrouillée uniquement en cas d’écart, et `cache()` sur `lireProfilEligibilite`, `lireHoraireSalarie`, `lireFermetures`), toujours **sans commit ni push**.

Garde-fous à respecter :
1. **Concurrence (évite tout double crédit/débit)** : si la lecture sans verrou détecte un écart, la fonction doit **revérifier l’écart à l’intérieur de la transaction verrouillée** avant d’écrire, afin que deux requêtes simultanées (ex. bascule d’année ou ouverture de l’Espace Expert en même temps que l’Espace Utilisateur) ne fassent jamais la mise à jour deux fois.
2. **Espace Expert (vue RH)** : assure-toi qu’un salarié déjà à jour n’ouvre aucune transaction ni verrou.
3. **Tests obligatoires sur ta base jetable** : vérifie le bon résultat et l’absence de verrou inutile sur les cas suivants :
   - profil déjà à jour (0 écriture, 0 verrou),
   - bascule d’année civile / péremption RTT et JDR au 31/12,
   - avenant / changement de cycle en cours d’année (proratisation),
   - deux appels concurrents sur un même salarié en écart (un seul doit appliquer la mise à jour).
4. Ne touche pas encore aux bundles ADP (réservés au patch 6).

Lance `tsc --noEmit`, `npm run lint`, `npm run build` et `npm run test:assistant`, journalise dans `HISTORIQUE_PROMPTS.md`, puis présente-moi le diff résumé et les résultats des tests avant de passer au patch 6.
`````

**Résumé :**
GTA : `synchroniserReposSeul` lit et compare sans verrou, n'ouvre une transaction que pour les salariés en écart, et l'écart est revérifié sous verrou (`donnees/repos.ts`) ; `cache()` sur `lireProfilEligibilite`, `lireHoraireSalarie` et `lireFermetures`, jamais dans une transaction.
Résultats identiques à l'ancien calcul sur base jetable (bascule d'année, péremption, avenants, appels concurrents) ; types, lint, compilation et test de l'assistant sans erreur ; aucune règle métier changée, aucune migration, aucun commit.

## 235. 2026-12-24 — Performance, patch 6 : gros composants de l'ADP chargés à la demande

**Auteur :** Maxime

**Prompt :**

`````text
Le patch 3 est validé. Tu as mon feu vert pour appliquer le **patch 6** (dernier patch : alléger le bundle ADP avec `next/dynamic` sur les gros composants comme `GestionContrat`, `GestionProtection`, `GestionDossier`, etc., sans toucher à la règle de cloisonnement ni au contrat d’`index.ts`), toujours **sans commit ni push**.

Consignes pour ce patch 6 :
1. Mesure la taille du bundle sur le build actuel **avant** modification (en particulier sur les routes légères qui importent l’ADP comme `vue-globale`, `mes-echanges/tickets` et `administration/mon-dossier`).
2. Charge les gros composants interactifs ADP à la demande avec `next/dynamic` (en gardant un affichage d’attente cohérent avec le squelette `Chargement` existant si besoin).
3. Vérifie qu’aucune route ni aucun flux (formulaires, modales, sauvegarde, visites guidées, révélation NIR/IBAN) ne régresse, et mesure la taille du bundle **après** modification.
4. Lance `tsc --noEmit`, `npm run lint`, `npm run build` et `npm run test:assistant`, puis journalise dans `HISTORIQUE_PROMPTS.md`.

Présente-moi le comparatif avant/après, le diff résumé et un bilan global propre de tous les patchs appliqués avant qu’on décide de commiter et pousser.
`````

**Résumé :**
ADP : 13 gros composants interactifs chargés avec `next/dynamic` depuis `composants/aLaDemande.tsx` (rendu serveur conservé, squelette `ChargementContenu`) ; les 25 routes qui passent par l'`index.ts` de l'ADP perdent 54 Ko de JavaScript compressé (229 → 175 Ko) ; règle ajoutée à CLAUDE.md.
Formulaires, modales, garde de sortie, révélation NIR / IBAN, dépôt et aperçu de documents, import / export et visites guidées contrôlés au navigateur sur base jetable ; types, lint, compilation et test de l'assistant sans erreur ; `index.ts` inchangé, aucune migration, aucun commit.

## 236. 2026-12-24 — Performance : branche, commit et pull request des 6 patchs

**Auteur :** Maxime

**Prompt :**

`````text
Les 6 patchs sont validés. Tu as mon feu vert pour :
1. Créer la branche `perf/optimisations`.
2. Commiter l'ensemble des 6 patchs (idéalement un commit par patch si c'est simple à découper, sinon un commit unique clair et détaillé listant les patchs 1 à 6).
3. Pousser la branche et ouvrir une pull request vers `main` avec le récapitulatif des gains et la checklist de test à faire sur la préversion Vercel.

Ne merge pas encore sur `main`.
`````

**Résumé :**
Branche `perf/optimisations` : un commit unique pour les patchs 1 à 6 (ils se chevauchent dans plusieurs fichiers), poussée avec une pull request vers `main`, non mergée.
La pull request contient le récapitulatif des gains et la checklist de test sur la préversion Vercel ; aucun changement de code.

## 237. 2026-12-24 — Tableau de bord RH dans la Vue globale (Lot 6)

**Auteur :** Naoufel

````text
Implémente le Tableau de bord RH (Lot 6) dans le module existant "Vue globale" (navigation par sous-onglets horizontaux, sans liste déroulante dans la barre latérale).

### 1. Navigation & Droits d'accès
- Ajoute un sous-onglet horizontal **"Tableau de bord"** dans le module **"Vue globale"** (en réutilisant strictement le même style/composant d'onglets horizontaux que dans ADP et Paramétrage).
- **Accès restreint :** réservé uniquement aux **Directeurs et RH** (pas de version manager). Les données de **salaires** restent strictement visibles par les RH uniquement.
- Assure-toi que l'onglet actif reste bien conservé au rechargement de la page (F5).

### 2. Filtres liés à l'URL (partageables et conservés au F5)
- Lie tous les filtres globaux du tableau de bord aux paramètres de l'URL (`?indicateur=&graphique=&service=&contrat=&categorie=&site=&du=&au=`), validés côté serveur (en s'inspirant des modèles `recrutement/donnees/tableauBord.ts` et `paie/donnees/masseSalariale.ts`).
- Dès que l'utilisateur change un filtre, l'indicateur ou le type de graphique, l'URL est mise à jour automatiquement.
- Au rechargement (F5) ou en partageant le lien à un collègue, la même vue et les mêmes filtres se chargent directement.
- Les mêmes filtres URL s'appliquent à l'identique à l'affichage écran et aux exports.

### 3. Catégorie "Indicateur" & Choix du type de graphique
Ajoute une zone / catégorie **"Indicateur"** bien lisible en haut du tableau de bord avec :
- **Une liste déroulante de sélection de l'indicateur** à afficher (indicateurs CDC 9.5) :
  1. Effectif total & répartition par type de contrat
  2. Pyramide des âges (tranches de 5 ans)
  3. Répartition par service
  4. Ancienneté moyenne par service / classification
  5. Taux de précaires (CDD + Stage + Alternance)
- **Un sélecteur direct du type de graphique** (ex. *Barres*, *Camembert / Donut*, *Courbe / Aires*, *Pyramide* selon la pertinence de l'indicateur choisi).
- L'indicateur et le graphique sélectionnés s'affichent **immédiatement à l'écran** (graphiques en **SVG maison**, en reprenant le style de `formation/composants/suivi/Graphiques.tsx` ou `paie/composants/EvolutionMasse.tsx`), accompagnés des chiffres clés / tableau récapitulatif.

### 4. Exports pour édition (Excel, CSV, PDF)
Ajoute des boutons d'export directement liés aux filtres et à l'indicateur actifs dans l'URL :
- **Excel :** utilise `composants/classeurExcel.ts` (`telechargerClasseur(nom, feuilles)`) via Server Action avec contrôle des droits et journalisation (sur le modèle de `actionsExportMasse.ts`).
- **CSV :** avec `neutraliserFormule` (`@/core/outils`).
- **PDF :** via `jspdf-autotable` (inclus dans le projet), en affichant clairement dans l'en-tête le titre de l'indicateur, les **filtres actifs**, la **date** et l'**auteur** de l'export.

À la fin, fais-moi un court résumé des fichiers créés/modifiés et confirme-moi comment sont nommés les paramètres dans l'URL.
````

**Résumé :** Onglet « Tableau de bord » de la Vue globale (RH et directeurs) : 5 indicateurs, graphiques SVG au choix, filtres dans l'adresse, exports Excel, CSV et PDF des mêmes données (`src/modules/vue-globale/`).
Exports tracés par la nouvelle action `EXPORT_DASHBOARD` (migration 0059), `BoutonClasseur` partagé par l'ADP ; menu, recherche, raccourcis, fiches SIRH et `CLAUDE.md` à jour.

## 238. 2026-12-24 — Contrôle et application de la migration 0059

**Auteur :** Naoufel

````text
Avant d'appliquer la migration 0059 sur la base partagée, montre-moi brièvement ce qu'elle fait (tables/colonnes ajoutées ou contraintes modifiées). Si c'est sans impact destructif pour les autres modules, tu peux l'appliquer.
````

**Résumé :** Migration `0059_audit_tableau_bord.sql` comparée à la base (une seule action ajoutée à la contrainte du journal d'audit, aucune retirée), puis appliquée seule.
Exports Excel, CSV et PDF du tableau de bord activés et testés depuis l'écran ; aucun fichier de code modifié.

## 239. 2026-12-24 — Graphique affiché intégré aux exports PDF et Excel

**Auteur :** Naoufel

````text
Fais l'ajustement suivant sur les exports du sous-onglet "Tableau de bord" (module "Vue globale") :

### Intégrer le graphique SVG actuellement affiché dans les exports PDF et Excel
- **Export PDF (`jspdf` / `jspdf-autotable`) :**
  - Convertis le graphique SVG actuellement affiché à l'écran (selon l'indicateur, les filtres URL et le type de graphique sélectionnés) en image haute résolution (via canvas -> PNG) et intègre-le proprement dans le document PDF, **au-dessus** du tableau récapitulatif des données (en conservant l'en-tête avec le titre, les filtres actifs, la date et l'auteur).
- **Export Excel (`composants/classeurExcel.ts`) :**
  - Intègre l'image PNG du graphique dans le classeur Excel (sur la feuille de l'indicateur ou sur une feuille dédiée "Graphique" selon ce que supporte proprement la librairie Excel en place), en conservant le tableau de données filtrées.
- **Export CSV :**
  - Inchangé (le format CSV ne supporte pas les images/graphiques).

Ne casse aucune règle de droit d'accès, de filtre URL ni de journalisation existante. À la fin, précise comment le graphique a été intégré dans le PDF et dans l'Excel.
````

**Résumé :** Graphiques du tableau de bord convertis en PNG (`src/core/outils/imageGraphique.ts`), placés au-dessus des données dans le PDF et sur une feuille « Graphique » du classeur Excel ; CSV inchangé.
`telechargerClasseur` et `BoutonClasseur` (ADP) acceptent des images ; droits, filtres et journal d'audit inchangés ; fiche SIRH et `CLAUDE.md` à jour.

## 240. 2026-12-24 — Graphique Excel natif lié aux cellules

**Auteur :** Naoufel

````text
Fais l'ajustement suivant sur l'export Excel du sous-onglet "Tableau de bord" (module "Vue globale") :

### Graphique natif dynamique dans l'export Excel (remplace l'image PNG figée)
- Au lieu d'intégrer une image PNG statique du graphique dans le classeur Excel (`composants/classeurExcel.ts`), génère un **vrai graphique natif Excel (chart XML / OOXML)** lié aux cellules du tableau de données de la feuille.
- **Objectif :** quand l'utilisateur ouvre le fichier `.xlsx` et modifie une valeur dans le tableau, le graphique Excel doit se **recalculer et se mettre à jour automatiquement**.
- Adapte le type de graphique Excel au type sélectionné à l'écran (ex. barres/colonnes, courbe, camembert/anneau, barres empilées pour la pyramide des âges).
- Si la librairie Excel actuellement installée ne gère pas nativement les graphiques dynamiques liés aux cellules, indique-le clairement et propose la solution la plus légère (ex. injection OOXML propre dans le `.xlsx` ou dépendance adaptée) avant de modifier le package.json.

### Autres formats inchangés
- **PDF :** conserve l'intégration du graphique en image haute résolution (SVG -> PNG) au-dessus du tableau récapitulatif.
- **CSV :** format texte brut uniquement (données éditables avec `neutraliserFormule`, sans graphique car non supporté par le format CSV).

Ne casse aucune règle de droit d'accès, de filtre URL ni de journalisation existante.
````

**Résumé :** L'image PNG de l'export Excel est remplacée par un graphique natif lié au tableau (`graphiqueExcel.ts` et `classeurExcel.ts` de l'ADP, OOXML ajouté sans nouvelle dépendance) ; totaux, parts et taux en formules (`vue-globale/donnees/classeur.ts`).
PDF (image) et CSV inchangés, `imageGraphique.ts` déplacé dans la Vue globale ; droits, filtres et journal d'audit inchangés ; fiche SIRH et `CLAUDE.md` à jour.

## 241. 2026-12-24 — Nouveau module « Parcour »

**Auteur :** Naoufel

````text
Crée un nouveau module dans la navigation principale (barre latérale gauche, sans liste déroulante accordéon) nommé **"Parcour"**.

### 1. Entrée dans le menu latéral
- Ajoute une nouvelle entrée cliquable dans `src/core/navigation/menu.ts` intitulée exactement **"Parcour"**.
- **Accès :** réservé aux **RH** (`roles: ["RH_ADMIN"]`, `services: ["RH"]`).
- Clic direct sur le module → ouvre la page principale sur le premier sous-onglet (**Embauche**).

### 2. 3 sous-onglets horizontaux (vides pour l'instant)
Réutilise strictement le même composant / style d'onglets horizontaux que dans **ADP**, **Paramétrage** et **Vue globale** :
1. **Embauche** (onglet par défaut)
2. **Sortie**
3. **Intégration**

- Synchronise l'onglet actif avec l'URL (pour que le rechargement F5 conserve bien l'onglet sélectionné).
- Pour l'instant, laisse le contenu des 3 sous-onglets volontairement **vide** (un simple bloc d'état vide propre indiquant le nom de la section, en attendant l'implémentation métier de l'onboarding / offboarding).

À la fin, indique-moi les fichiers créés/modifiés et les routes mises en place.
````

**Résumé :** Module `src/modules/parcour/` et route `/parcour`, réservés aux RH : onglets Embauche (défaut), Sortie et Intégration, vides pour l'instant et conservés dans l'adresse.
Entrée du menu, recherche globale, fiche SIRH et son miroir, test de l'assistant et `CLAUDE.md` à jour.

## 242. 2026-12-24 — Module renommé « Parcours »

**Auteur :** Naoufel

````text
Parcours avec un S
````

**Résumé :** Le module « Parcour » devient « Parcours » : libellé, adresse `/parcours` et dossier `src/modules/parcours/`.
Menu, recherche globale, fiche SIRH et son miroir et `CLAUDE.md` alignés ; l'assistant distingue ce module de la carte « Parcours » du Recrutement (`acces.ts`, test ajouté).

## 243. 2026-12-24 — Passe d'amélioration UX et visuelle

**Auteur :** Maxime

**Prompt :**

`````text
J'aimerais que tu fasses une passe d'amélioration UX / visuelle sur l'application (sans modifier aucune règle métier, aucun calcul ni aucun droit d'accès).
Voici déjà les points concrets repérés lors d'une revue rapide :
1. Modale « Nouvelle demande » (module GTA)

* Tout est empilé verticalement : sur un écran de laptop ou dès qu'une alerte de solde apparaît, il faut scroller pour atteindre les boutons d'action (`Annuler`, `Enregistrer en brouillon`, `Soumettre la demande`).
* Mettre un pied de modale fixe (`sticky footer`) pour que les boutons restent toujours visibles.
* Passer la modale en 2 colonnes sur desktop : formulaire à gauche (Favoris, Présence / Absence, Motif, Dates, Commentaire) et récapitulatif compact à droite (jours ouvrés, solde actuel, solde après demande, éventuelle alerte d'insuffisance).
* Réduire la hauteur par défaut du champ `Commentaire (facultatif)` (2 lignes extensibles au lieu de 4–5).
* Afficher le solde directement dans le menu `Motif` (ex. `Congés Payés (CP) — 0,6 j dispo`) pour éviter de remplir les dates avant de découvrir qu'il manque du solde.
* Garder un accès rapide au bouton `Nouvelle demande` quand on descend vers le Planning (ex. raccourci à côté de Mon planning / Planning de mon équipe ou en-tête compact).

2. Autres points repérés ailleurs dans l'app

* Visites guidées sur les modales (ex. création d'une demande de recrutement) : l'infobulle se superpose parfois sur les champs du bas du formulaire (`Date de prise de poste souhaitée`, `Le besoin`). La repositionner sur le côté ou ajuster le scroll.
* Squelettes de chargement : ils sont un peu massifs (grands blocs bleus vides). Garder le titre du module et les onglets visibles pendant le chargement rendra la transition plus fluide.
* Tableaux longs (Demandes de recrutement, Journal d'audit, Paie) : figer les en-têtes de colonnes (`sticky header`) pour ne pas avoir à remonter pour lire les titres.
* Barre d'onglets de Paramétrage : elle est déjà très chargée (Entreprise, GTA, Administration du personnel, Entretiens & Performance, Paie, Annuaire des accès, Cybersécurité, Historique) et risque de déborder sur des écrans plus petits. Prévoir une meilleure adaptation responsive / overflow propre.

En plus de ces points, n'hésite pas à auditer l'interface et à proposer / appliquer d'autres améliorations UX évidentes que tu repères (espacements, hiérarchie visuelle, lisibilité, états vides, feedback utilisateur).
Procède dans une branche dédiée, garde les changements ciblés et lisibles, et résume-moi ce que tu as modifié + vérifie que `tsc`, `lint` et `build` passent.
`````

**Résumé :**
GTA : modale « Nouvelle demande » en 2 colonnes à pied fixe, solde dans le menu Motif, raccourci près du planning ; socle : bulle des visites guidées placée à côté des blocs hauts, squelettes allégés qui gardent titre et onglets, barres d'onglets défilantes, en-têtes de tableaux figés (`tableau-fige`).
Recrutement : styles des boutons et champs rétablis dans les écrans rendus côté serveur (`production/styles.ts`) ; fiches GTA et CLAUDE.md à jour ; aucune règle métier, aucun calcul ni droit d'accès modifié, aucune migration, aucun commit.

## 244. 2026-12-24 — Commit de la passe UX et visuelle

**Auteur :** Maxime

**Prompt :**

`````text
Oui, vas-y pour le commit sur feat/ux-passe-visuelle, sans push. Garde la proposition du menu mobile repliable pour une prochaine branche / PR séparée pour qu'on puisse d'abord tester et valider cette passe visuelle tranquillement (on vérifiera aussi en préversion le défilement de Masse salariale et DSN en Paie).
`````

**Résumé :**
Passe visuelle (entrée 243) commitée sur `feat/ux-passe-visuelle`, sans push ; aucun changement de code supplémentaire.
Reportés : menu mobile repliable dans une branche et une pull request séparées ; défilement de « Masse salariale » et « DSN » à vérifier en préversion.

## 245. 2026-12-24 — Pull request de la passe visuelle et test en local

**Auteur :** Maxime

**Prompt :**

`````text
Tu peux pousser la branche feat/ux-passe-visuelle sur GitHub et ouvrir une PR (en brouillon si tu préfères) pour que je puisse tout tester directement sur la préversion Vercel. Je te ferai un retour si je repère un détail à ajuster.
Lance l'application en local sur la branche feat/ux-passe-visuelle (sans toucher à la base Supabase commune — utilise la base temporaire PGlite ou un environnement de test sûr), et ouvre-la dans le navigateur pour que je puisse tester moi-même étape par étape. Donne-moi simplement l'URL locale et les identifiants de test (RH, manager, collaborateur) si besoin.
`````

**Résumé :**
Branche `feat/ux-passe-visuelle` poussée avec une pull request en brouillon vers `main`, non mergée ; aucun changement de code.
Application lancée en local sur une base temporaire en mémoire (hors dépôt), avec des comptes de test RH, manager et collaborateur ; base commune non touchée.

## 246. 2026-12-26 — Point d'étape sur le dépôt et la PR de la passe visuelle

**Auteur :** Maxime

**Prompt :**

`````text
Fais un point complet après ces 2 jours :

1. Vérifie l'état du dépôt (`git status`, `git fetch` / `git pull` si besoin sur `main` et `feat/ux-passe-visuelle` — sans rien écraser s'il y a des modifs locales).
2. Donne-moi le statut de la PR #10 (`feat: passe UX et visuelle`), des checks GitHub et le lien de la préversion Vercel.
3. Résume ce que tu avais terminé de vérifier juste avant mon départ (notamment les 3 connexions et les en-têtes figés de « Masse salariale » et « DSN » en Paie).
`````

**Résumé :**
`main` local avancé de 6 commits (Vue globale, module Parcours), sans divergence ; aucun changement de code.
PR de la passe visuelle en conflit avec `main` sur 3 fichiers (`HISTORIQUE_PROMPTS.md`, `vue-globale/index.ts`, `vue-globale/pages/VueGlobale.tsx`), non résolus.

## 247. 2026-12-26 — Fusion de main dans la passe visuelle

**Auteur :** Maxime

**Prompt :**

`````text
Oui, fusionne `main` dans `feat/ux-passe-visuelle` en local et règle les 3 conflits sans encore pousser :

* `HISTORIQUE_PROMPTS.md` : garde toutes les entrées des deux côtés et renumérote proprement.
* `vue-globale/index.ts` et `vue-globale/pages/VueGlobale.tsx` : combine le nouveau tableau de bord avec ton squelette de chargement, en masquant bien les onglets Import/Export sur le squelette pour les directeurs.

Lance ensuite un build/check rapide pour vérifier que rien ne casse avec le nouveau `main` (et le module Parcours), puis dis-moi quand c'est prêt pour que je valide le push.
`````

**Résumé :**
`main` (tableau de bord de la Vue globale, module Parcours) fusionné en local dans `feat/ux-passe-visuelle`, sans push ; entrées 237 à 240 de la branche renumérotées 243 à 246.
Vue globale : tableau de bord et droits de `main` conservés ; le squelette garde le titre et remplace onglets et sous-titre par des traits neutres, car les directeurs n'ont que le tableau de bord.

## 248. 2026-12-26 — Push de la passe visuelle fusionnée avec main

**Auteur :** Maxime

**Prompt :**

`````text
Oui, pousse feat/ux-passe-visuelle sur GitHub pour mettre à jour la PR #10 (toujours en brouillon) et relancer la préversion Vercel. Préviens-moi quand les checks et le déploiement sont au vert avec le lien de préversion.
`````

**Résumé :**
Branche `feat/ux-passe-visuelle` poussée avec la fusion de `main` ; pull request mise à jour, toujours en brouillon et non mergée.
Préversion Vercel relancée ; aucun changement de code.

## 249. 2026-12-26 — Raccourcis par défaut du rôle Collaborateur

**Auteur :** Maxime

**Prompt :**

`````text
En respectant strictement CLAUDE.md, interviens UNIQUEMENT dans `src/core/home/` et `HISTORIQUE_PROMPTS.md` (ne touche à aucun autre rôle ni à aucun autre module).

Objectif : mettre à jour les raccourcis par défaut du rôle `COLLABORATEUR` (max 6) dans `src/core/home/raccourcis.ts` (et la lecture par défaut dans `BandeauRaccourcis.tsx` uniquement si nécessaire) :
1. Poser un congé / TTV -> `/gta`
2. Tickets RH -> `/mes-echanges/tickets`
3. Mes documents -> `/administration/mon-dossier?onglet=documents`
4. Mon planning -> utilise l'URL exacte déjà prévue dans le catalogue `raccourcis.ts` pour `Mon planning`
5. Mon dossier -> `/administration/mon-dossier`
6. Mes échanges -> `/mes-echanges`

Contraintes :
- Ne modifie pas les raccourcis par défaut ni le catalogue des rôles `MANAGER` et `RH_ADMIN`.
- Vérifie que chaque lien correspond bien à une route existante et autorisée pour `COLLABORATEUR`.
- Vérifie `npx tsc --noEmit` et `npm run lint`.
- Ajoute l'entrée correspondante à la fin de `HISTORIQUE_PROMPTS.md`.
- Ne fais aucun `git push`.
`````

**Résumé :**
`src/core/home/raccourcis.ts` : 6 raccourcis par défaut du Collaborateur (congé / TTV, tickets RH, documents, planning, dossier, échanges) ; « Coopter un talent » reste au choix dans « Personnaliser ».
Catalogue, défauts des rôles Manager et RH / Admin et `BandeauRaccourcis.tsx` inchangés.

## 250. 2026-12-26 — DSN : contact déclarant facultatif

**Auteur :** Maxime

**Prompt :**

`````text
En respectant strictement CLAUDE.md, identifie d'abord le module Paie / DSN (ex. `src/modules/paie/`) et interviens UNIQUEMENT dans ce dossier (et `HISTORIQUE_PROMPTS.md`).

Problème : dans la DSN, les champs liés aux contacts bloquent la validation / génération / soumission alors qu'ils doivent être facultatifs.

Tâches :
1. Inspecte la validation front-end et serveur (Zod / contrôles manuels / Server Actions / contraintes SQL éventuelles) sur les contacts DSN.
2. Rends les champs de contact optionnels (accepter vide, `null` ou non renseigné sans bloquer ni émettre d'erreur).
3. Conserve une validation de format uniquement si un champ est effectivement renseigné (ex. e-mail ou téléphone non vide).
4. Ne modifie aucune autre règle DSN ni aucun autre module.
5. Vérifie `npx tsc --noEmit` et `npm run lint`.
6. Ajoute l'entrée correspondante à la fin de `HISTORIQUE_PROMPTS.md`.
7. Ne fais aucun `git push`.
`````

**Résumé :**
`src/modules/paie/donnees/dsn.ts` : le contrôle « Contact déclarant (facultatif) » ne donne plus ni erreur ni alerte ; un champ vide est simplement omis du fichier.
Format de l'e-mail et du téléphone toujours contrôlé à la saisie dans « Paramétrage > Paie », seulement s'ils sont renseignés ; autres règles DSN inchangées.

## 251. 2026-12-26 — Vérification des fiches et commit local des deux lots

**Auteur :** Maxime

**Prompt :**

`````text
Avant de commiter en local (sans push), vérifie explicitement si les changements des deux derniers lots (raccourcis par défaut `COLLABORATEUR` + règle DSN `Contact déclarant (facultatif)`) nécessitent une mise à jour de :
- les repères `data-tour`,
- les fichiers `fichesUtilisation.ts` concernés et leurs miroirs `docs/FICHESUTILISATION*.md`,
- les entrées de la barre de recherche globale (Ctrl + K).

Mets-les à jour uniquement si un texte mentionne encore l'ancien comportement ou les anciens raccourcis, puis commite ces deux lots en local (sans `git push`).
`````

**Résumé :**
Repères `data-tour`, fiches d'utilisation (accueil, Paie, Paramétrage), miroirs `docs/` et recherche globale vérifiés : aucun texte périmé, aucune mise à jour nécessaire.
Raccourcis du Collaborateur et contact DSN facultatif commités en local, sans push ; aucun autre changement de code.

## 252. 2026-12-26 — Assistant et tickets RH : question libre au service RH

**Auteur :** Maxime

**Prompt :**

`````text
On ne pousse pas encore sur GitHub : on continue en local sur `feat/ux-passe-visuelle` avec le lot suivant.

En respectant strictement CLAUDE.md, inspecte en lecture seule l'agent IA et le flux Tickets RH (`/mes-echanges/tickets` et `src/modules/administration-personnel/`), puis applique la correction strictement dans les dossiers concernés, `HISTORIQUE_PROMPTS.md` et les fichiers de documentation/navigation listés ci-dessous si impactés (ne touche pas à GTA, Recrutement ou Paie).

Problème signalé : quand une question est trop complexe, l'agent IA invite l'utilisateur à poser sa question via un ticket, mais l'utilisateur a l'impression que le ticket sert uniquement à demander des documents.

Tâches :
1. Vérifie où pointe exactement le bouton/lien de l'agent IA (il doit pointer vers `/mes-echanges/tickets`, pas vers une demande de document).
2. Vérifie le formulaire `+ Nouveau ticket` : assure-toi qu'on peut bien ouvrir un ticket pour une question libre (sans pièce jointe obligatoire, avec des libellés clairs : ex. catégorie `Question RH / Autre demande` ou `Autre demande` bien visible et explicite).
3. Si l'utilisateur arrive depuis l'agent IA, pré-sélectionne ou indique clairement qu'il peut poser sa question complexe au service RH.
4. Si ce lot ajoute, renomme ou retire un onglet, un écran, une action clé ou une règle métier, mets aussi à jour dans le même lot les repères `data-tour`, le fichier `fichesUtilisation.ts` concerné, son miroir `docs/FICHESUTILISATION*.md` et les entrées de la barre de recherche globale (Ctrl + K).
5. Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run test:assistant`.
6. Ajoute l'entrée correspondante à la fin de `HISTORIQUE_PROMPTS.md`.
7. Ne fais aucun `git push`.
`````

**Résumé :**
Assistant (`moteur.ts`) : message plus clair et lien `/mes-echanges/tickets?nouveau=question`, qui ouvre le formulaire ; ADP (tickets) : « Question RH / Autre demande » en tête des catégories, présélectionnée à l'arrivée depuis l'assistant, textes explicites.
Fiches Assistant et Mes échanges (`fichesUtilisationSirh.ts`), miroir `docs/FICHES_UTILISATION_SIRH.md` et mots-clés Ctrl + K de « Mes tickets » mis à jour ; aucun repère `data-tour` ni aucune donnée de la base modifiés.

## 253. 2026-12-26 — Audit du parcours de A à Z et guide de démonstration (PDF)

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite ce lot en local sur `feat/ux-passe-visuelle` (sans `git push`).

Ensuite, passe au lot suivant (en lecture seule côté code métier : ne modifie aucun code applicatif, mode audit + documentation PDF uniquement) :

Tu agis en tant qu'auditeur SIRH et testeur fonctionnel bout-en-bout sur Leonida-SIRH.

Objectif : simuler un parcours complet de recrutement de A à Z jusqu'à la paie et la sortie du salarié pour préparer une démonstration et identifier tout maillon manquant :
1. **Recrutement** (`MANAGER` → `RH_ADMIN`) : création d'un besoin, validation RH, publication de l'offre, candidature/cooptation, entretiens, passage à `Proposition d'embauche` / `Recrutement finalisé`.
2. **Entrée / ADP** : création de la fiche collaborateur dans `public.collaborateurs` (ou constat si le pont automatique manque encore), contrat / période contractuelle, dossier personnel, mutuelle/prévoyance, rattachement manager/RH/RRH, demande et validation de documents.
3. **GTA & Espace Collaborateur** : connexion du nouveau salarié, compteurs CP/RTT/JDR/CET selon son cycle, pose d'une absence/TTV, validation manager, impact planning et variables mensuelles.
4. **Paie & DSN** : récupération des variables GTA, génération/contrôle paie et DSN (en vérifiant que l'absence de contacts ne bloque plus).
5. **Sortie du salarié** : enregistrement de la date de fin de contrat / sortie, blocage d'accès, mise à jour de l'effectif actif, conservation RGPD / purge.

Livrables attendus :
1. Un **rapport détaillé** listant chaque étape réalisée, le rôle utilisé, l'URL exacte, le résultat observé et tous les **points bloquants ou maillons manquants** entre modules.
2. Un **fichier PDF clair et structuré** (ex. `docs/DEMO_RECRUTEMENT_A_Z_LEONIDA.pdf`) prêt pour une démonstration, présentant étape par étape le scénario, les écrans, les actions à faire et les limites actuelles connues.
3. Indique si des données de test ont été créées (utilise idéalement une base de test jetable / isolée comme pour le lot précédent afin de ne pas polluer la base commune) et comment les nettoyer proprement.
4. Ne fais aucun `git push`.
`````

**Résumé :**
Lot tickets commité en local (b35e38d), puis parcours recrutement → ADP → GTA → paie / DSN → sortie joué sur une base jetable en mémoire ; aucun code applicatif modifié, aucun push.
Ajout de docs/DEMO_RECRUTEMENT_A_Z_LEONIDA.pdf : scénario, écrans, résultats, contournements et 13 constats (dont 5 bloquants : embauche, compte de connexion et sortie).

## 254. 2026-12-26 — Date de fin de contrat reportée dans la fiche centrale

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite en local `DEMO_RECRUTEMENT_A_Z_LEONIDA.pdf` et l'entrée 253 de `HISTORIQUE_PROMPTS.md` sur `feat/ux-passe-visuelle` (sans `git push`).

Ensuite, on traite le point bloquant n° 5 de l'audit (correctif ciblé de sécurité) :

En respectant strictement CLAUDE.md, interviens UNIQUEMENT dans le module Administration du personnel / Contrats (`src/modules/administration-personnel/` et la Server Action ou couche SQL associée), `HISTORIQUE_PROMPTS.md`, et les fichiers de documentation/navigation si impactés. Ne touche pas encore au module Parcours ni au Recrutement.

Problème constaté lors de l'audit :
- Une date de fin de contrat saisie dans `/administration/contrats/[id]` n'est pas reportée dans la fiche centrale `public.collaborateurs` (`date_sortie` / champ utilisé par le blocage d'accès et l'effectif actif).
- Résultat : un salarié dont le contrat est terminé peut toujours se connecter et reste compté dans l'effectif actif.

Tâches :
1. Identifie la Server Action / logique serveur qui enregistre ou met à jour la date de fin dans `adp_periodes_contrat` (et celle qui gère l'import en masse pour comparaison).
2. Fais en sorte que la mise à jour d'une date de fin de contrat (période courante / la plus récente) synchronise automatiquement la date de sortie sur la fiche centrale `public.collaborateurs` — sans écraser une période plus récente si on modifie un ancien contrat historique.
3. Vérifie que le blocage d'accès au lendemain de la date de sortie et la mise à jour de l'effectif actif fonctionnent immédiatement sur une base de test jetable en mémoire (comme pour les lots précédents).
4. Si ce lot ajoute, renomme ou retire un onglet, un écran, une action clé ou une règle métier, mets aussi à jour dans le même lot les repères `data-tour`, le fichier `fichesUtilisation.ts` concerné, son miroir `docs/FICHESUTILISATION*.md` et les entrées de la barre de recherche globale (Ctrl + K).
5. Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run test:assistant`.
6. Ajoute l'entrée correspondante à la fin de `HISTORIQUE_PROMPTS.md`.
7. Ne fais aucun `git push`.
`````

**Résumé :**
`synchroniserSalarie` (`contrats.ts`) reporte la fin de la dernière période dans `collaborateurs.date_fin_contrat` (contrats, avenants, import) ; sortie d'un CDI conservée, date de plus de 3 ans refusée dans l'écran Contrat (`actionsContrats.ts`).
Fiche et visite « Contrat », miroir `docs/FICHES_UTILISATION_ADP.md` et mots-clés Ctrl + K mis à jour ; accès, effectif et cas limites vérifiés sur base jetable.

## 255. 2026-12-26 — Sortie d'un salarié en CDI

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite ce correctif en local sur `feat/ux-passe-visuelle` (sans `git push`).

Ensuite, on traite le point bloquant n° 4 de l'audit : permettre d'enregistrer la sortie d'un salarié en CDI (démission, licenciement, retraite, rupture conventionnelle, etc.).

En respectant strictement CLAUDE.md, interviens UNIQUEMENT dans le module Administration du personnel / Contrats (`src/modules/administration-personnel/` et la Server Action associée), `HISTORIQUE_PROMPTS.md`, et les fichiers de documentation/navigation si impactés. Ne touche pas encore au module Parcours ni au Recrutement.

Tâches :
1. Inspecte l'écran `/administration/contrats/[id]` et la logique serveur `contrats.ts` pour voir comment la date de fin et le motif de sortie sont gérés sur un CDI.
2. Permets de saisir (et modifier/effacer si erreur) la **date de sortie** d'un CDI (avec réutilisation du même mécanisme de synchronisation vers `collaborateurs.date_fin_contrat` et du même garde-fou de 3 ans que tu viens d'ajouter).
3. Vérifie que cette date coupe bien l'accès dès le lendemain et retire le salarié de l'effectif actif.
4. Si ce lot ajoute, renomme ou retire un onglet, un écran, une action clé ou une règle métier, mets aussi à jour dans le même lot les repères `data-tour`, le fichier `fichesUtilisation.ts` concerné, son miroir `docs/FICHESUTILISATION*.md` et les entrées de la barre de recherche globale (Ctrl + K).
5. Teste le scénario complet (saisie de sortie CDI, dernier jour, lendemain, annulation/correction) sur une base jetable en mémoire.
6. Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run test:assistant`.
7. Ajoute l'entrée correspondante à la fin de `HISTORIQUE_PROMPTS.md`.
8. Ne fais aucun `git push`.
`````

**Résumé :**
Écran Contrat (`GestionContrat.tsx`, `actionsContrats.ts`, `contrats.ts`) : « Date de sortie » saisissable, modifiable et effaçable sur la dernière période d'un CDI, avec avertissement avant enregistrement ; import en masse : message dédié, fichier exporté réimportable.
Fiche et visite « Contrat », miroir `docs/FICHES_UTILISATION_ADP.md` et mots-clés Ctrl + K mis à jour ; accès, effectif, correction et annulation vérifiés sur base jetable, sans migration.

## 256. 2026-12-26 — Guide de démonstration mis à jour après les correctifs de sortie

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite ce lot en local sur `feat/ux-passe-visuelle` (sans `git push`).

Ensuite, mets à jour `docs/DEMO_RECRUTEMENT_A_Z_LEONIDA.pdf` (sans modifier aucun code applicatif) pour refléter les correctifs que nous venons de faire sur cette branche :
- Étape 5.1 (sortie d'un CDI) : désormais disponible dans `/administration/contrats/[id]` via « Date de sortie (dernier jour) » (note que le motif de sortie n'est pas encore stocké).
- Étape 5.2 (fin d'un CDD) : la date de fin saisie dans Contrat se reporte désormais automatiquement dans `collaborateurs.date_fin_contrat`, sans devoir repasser par l'import en masse.
- Retire les points 4 et 5 de la liste des bloquants actuels (garde une note sur la reprise nécessaire des anciennes dates saisies avant le correctif n° 5).
- Ajoute une entrée dans `HISTORIQUE_PROMPTS.md`, puis commite la mise à jour du PDF en local (sans `git push`).
`````

**Résumé :**
`docs/DEMO_RECRUTEMENT_A_Z_LEONIDA.pdf` : étapes 5.1 et 5.2 à jour (22 étapes sur 25 fonctionnent), points 4 et 5 retirés des bloquants, synthèse et liaisons entre modules ajustées.
Constats ajoutés : reprise des anciennes dates de fin (majeur) et motif de sortie non stocké (mineur) ; aucun code applicatif modifié.

## 257. 2026-12-26 — Contrôle en lecture seule des dates de fin non reportées

**Auteur :** Maxime

**Prompt :**

`````text
Oui, fais cette vérification en lecture seule stricte sur la base commune (aucune écriture, aucune migration, aucun script de reprise pour l'instant).

Objectif : lister les salariés dont la date de fin de leur dernière période de contrat (`adp_periodes_contrat`) n'est pas reportée à l'identique dans `collaborateurs.date_fin_contrat` :
1. Affiche pour chaque cas concerné : matricule / ID, nom (ou identifiant interne si besoin), date de fin de la dernière période, valeur actuelle de `collaborateurs.date_fin_contrat`, et si un compte de connexion est encore actif.
2. Signale explicitement les cas dont la sortie dépasse 3 ans (risque de purge RGPD lors d'une reprise).
3. Donne une synthèse chiffrée (nombre total de fiches désynchronisées, dont > 3 ans, dont encore avec accès actif).
4. Ne modifie rien en base ni dans le code applicatif, et ne fais aucun `git push`.
`````

**Résumé :**
Base commune lue dans une transaction `READ ONLY` annulée par `ROLLBACK` : 98 fiches, 1 seul écart (sortie d'un CDI connue de la seule fiche centrale), aucune sortie de plus de 3 ans parmi les écarts, aucun accès encore ouvert.
Aucune reprise nécessaire à ce jour ; aucun code applicatif ni aucune donnée modifiés.

## 258. 2026-12-26 — Plan du module Parcours (embauche et compte)

**Auteur :** Maxime

**Prompt :**

`````text
Parfait, merci.

Oui, crée une nouvelle branche à partir de `main` à jour (par exemple `feat/parcours-onboarding`), et prépare un plan court et concret pour le module `Parcours` (sans écrire de code ni de migration pour l'instant).

Le plan doit couvrir les 3 derniers points bloquants de l'audit :
1. Pont Recrutement → ADP (pré-remplissage / déclenchement automatique ou semi-automatique après « Recrutement finalisé »).
2. Création d'une fiche salarié (et première période de contrat) depuis un écran dédié — y compris pour une embauche hors Recrutement.
3. Création et activation du compte de connexion du nouveau salarié.

Indique clairement dans ton plan :
- L'existant réutilisable dans le dépôt (notamment `src/modules/parcours/`, `recrutement`, `administration-personnel` et la couche auth).
- Les questions métier à trancher avant de coder : génération du matricule, format/unicité de l'e-mail professionnel, création et activation du compte (mot de passe temporaire / lien / activation à la date d'embauche).
- Si une migration SQL est nécessaire sur la base commune (et comment la découper proprement en lots testables).
- Les éventuels effets de bord à éviter (par exemple l'accès ou les demandes GTA avant la date d'embauche).

Ne touche pas encore au code applicatif et ne fais aucun `git push`.
`````

**Résumé :**
`docs/PLAN_PARCOURS_ONBOARDING.md` : existant réutilisable, 10 décisions à prendre, effets de bord, 5 lots et 2 migrations proposées, sur la branche `feat/parcours-onboarding`.
Aucun code applicatif, aucune migration ni aucune donnée modifiés (base commune lue en lecture seule).

## 259. 2026-12-26 — Parcours, lot 0 : garde d’embauche

**Auteur :** Maxime

**Prompt :**

`````text
Le plan `PLAN_PARCOURS_ONBOARDING.md` est très clair et me convient. Je valide les 10 recommandations (D1 à D10) et le découpage en lots (0 à 4).

Tu as mon feu vert pour :
1. Commiter en local `PLAN_PARCOURS_ONBOARDING.md` et l'entrée 258 de `HISTORIQUE_PROMPTS.md` sur `feat/parcours-onboarding` (sans `git push`).
2. Démarrer le **Lot 0** (garde d'embauche `EN_POSTE`, refus GTA avant la date d'embauche, exclusion des futurs salariés dans l'effectif d'accueil, messagerie, planning, espace Expert et Formation), y compris dans les dossiers hors de `parcours` listés dans ton plan (`src/core/`, `gta`, `formation`).

Contraintes pour ce lot :
- Teste sur une base jetable en mémoire qu'un salarié embauché demain ne peut pas se connecter, ne peut pas poser d'absence avant sa date d'embauche et n'est compté nulle part — puis qu'il l'est bien le jour J, sans régression pour les 98 fiches existantes.
- Mets à jour `fichesUtilisation.ts`, son miroir `docs/` et Ctrl + K si une règle métier change, ainsi que `HISTORIQUE_PROMPTS.md`.
- Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run test:assistant`.
- Aucune migration sur la base commune dans ce lot, et aucun `git push`.
`````

**Résumé :**
Condition `EN_POSTE` (`src/core/auth/session.ts`) : ni connexion, ni session, ni mode proxy avant la date d’embauche ; futurs salariés exclus de l’accueil, de la messagerie, de la GTA et de la Formation.
GTA : demande ou brouillon refusé avant l’embauche ; fiches GTA, Formation et SIRH, miroirs `docs/`, Ctrl + K et `CLAUDE.md` à jour. Aucune migration.

## 260. 2026-12-26 — Parcours, lot 1 : créer, reporter et annuler une embauche

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite le lot 0 en local sur `feat/parcours-onboarding` (sans `git push`).

Ensuite, démarre le **lot 1** (`PLAN_PARCOURS_ONBOARDING.md`), en incluant les deux ajustements repérés :
1. Passer les listes restantes de `recrutement` et `entretiens` à la règle `EN_POSTE` (afin qu'un futur salarié ne soit pas proposé comme intervenant avant son embauche).
2. Ajouter le libellé lisible pour `avant_embauche` dans le journal d'audit du module `parametrage`.
3. Écrire la migration `0060_parcours_embauches.sql` (numérotation des matricules, unicité de l'e-mail insensible à la casse, table `parcours_embauches` avec contraintes RGPD/RLS). **Ne l'applique surtout pas à la base commune** : teste-la uniquement sur la base jetable en mémoire.
4. Implémenter la création d'un salarié (« Nouvelle embauche » hors Recrutement avec création simultanée de la fiche, première période de contrat et protection sociale), le report d'arrivée et l'annulation avant le jour J.

Contraintes :
- Teste tous les cas sur la base jetable (création complète, créations simultanées donnant deux matricules distincts, rollback en cas d'erreur, alerte d'homonyme/réembauche, report d'arrivée, annulation).
- Mets à jour `data-tour` si besoin, `fichesUtilisation.ts`, son miroir `docs/`, Ctrl + K et `HISTORIQUE_PROMPTS.md`.
- Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run test:assistant`.
- Aucune écriture sur la base commune et aucun `git push`.
`````

**Résumé :**
Lot 0 commité ; `EN_POSTE` dans `recrutement` et `entretiens`, libellé d'audit `avant_embauche`, migration `0060_parcours_embauches.sql` (testée sur base jetable, non appliquée à la base commune).
« Nouvelle embauche », report et annulation : `src/modules/parcours/`, `src/workflows/embauche.ts`, `embauche.ts` et `ecriturePeriode.ts` de l'ADP ; dates impossibles refusées (`estDate`), export RGPD, fiches SIRH, Ctrl + K et `CLAUDE.md` à jour.

## 261. 2026-12-26 — Parcours, lot 2 : du candidat retenu à la fiche salarié

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite le lot 1 en local sur `feat/parcours-onboarding` (sans `git push` et sans appliquer la migration `0060` à la base commune).

Ensuite, enchaîne avec le **lot 2** de `PLAN_PARCOURS_ONBOARDING.md` (pont avec le Recrutement — aucune migration SQL dans ce lot) :
1. Afficher dans `Parcours > Embauche` les candidats au statut « Recrutement finalisé » qui n'ont pas encore de fiche salarié.
2. Ajouter le bouton « Préparer l'embauche » qui préremplit le formulaire avec les données du candidat et de l'offre (poste, service, lieu, type de contrat, manager, e-mail perso, téléphone, date de prise de poste).
3. Garantir qu'une candidature ne peut être convertie en fiche salarié qu'une seule fois (y compris en cas de double clic ou de candidature issue d'une cooptation).
4. Ajouter l'alerte si une candidature déjà transformée en fiche est rouverte ou refusée (sans supprimer la fiche automatiquement).

Contraintes :
- Teste le scénario complet sur la base jetable (candidature directe, cooptation, préremplissage, unicité de conversion, alerte de réouverture).
- Mets à jour `fichesUtilisation.ts`, son miroir `docs/`, Ctrl + K et `HISTORIQUE_PROMPTS.md`.
- Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run test:assistant`.
- Aucune écriture sur la base commune et aucun `git push`.
`````

**Résumé :**
Parcours > Embauche : candidats « Recrutement finalisé » sans fiche, « Préparer l’embauche » prérempli, une seule fiche par candidature (double envoi, cooptation, fusion), alerte si elle est refusée ou rouverte. Lot 1 commité ; aucune migration.
Fichiers : `src/modules/parcours/`, `embauches.ts` du Recrutement (lecture seule), `embauche.ts` de l’ADP (coordonnées personnelles), `src/workflows/embauche.ts`, fiches SIRH et Recrutement, Ctrl + K et `CLAUDE.md`.

## 262. 2026-12-26 — Parcours, lot 3 : lien d'activation, retour d'un ancien salarié et rattachement

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite le lot 2 en local sur `feat/parcours-onboarding` (sans `git push` et sans appliquer `0060` à la base commune).

Ensuite, démarre le **lot 3** de `PLAN_PARCOURS_ONBOARDING.md` (comptes de connexion et liens d'activation à usage unique) :
1. Écris la migration `0061_comptes_activation.sql` (table `comptes_activations` avec empreinte du lien uniquement, expiration, utilisation, auteur, RLS, suppression en cascade et export RGPD + actions d'audit, en mettant aussi à jour `0045` si nécessaire). **Ne l'applique surtout pas à la base commune** : teste-la uniquement sur la base jetable en mémoire.
2. Implémente la génération, le renvoi et l'annulation du lien d'activation à usage unique (valable 7 jours à partir de l'embauche, ou de sa création si plus tardive), ainsi que la page publique d'activation permettant au salarié de choisir son mot de passe (avec blocage avant le jour J).
3. Respecte la règle des rôles (D6) : `RH` ne crée que des `COLLABORATEUR` ; seul un `RH_ADMIN` attribue `MANAGER` ou `RH_ADMIN`.
4. Exclus les fiches créées via `Parcours` de `npm run db:comptes` pour qu'elles ne reçoivent jamais le mot de passe commun.
5. Intègre aussi les deux petits ajustements repérés :
   - Retour d'un ancien salarié : empêcher la réouverture de son accès tant que sa nouvelle période n'a pas commencé.
   - Bouton « Rattacher à une fiche existante » dans `Parcours > Embauche` pour les candidats finalisés déjà créés ou réembauchés manuellement.

Contraintes :
- Teste tous les cas sur la base jetable (lien valide, expiré, déjà utilisé, remplacé/annulé, ouverture avant l'embauche, rôles D6, retour d'ancien salarié, rattachement).
- Mets à jour `fichesUtilisation.ts`, son miroir `docs/`, Ctrl + K et `HISTORIQUE_PROMPTS.md`.
- Vérifie `npx tsc --noEmit`, `npm run lint`, `npm run test:assistant` et la compilation.
- Aucune écriture sur la base commune et aucun `git push`.
`````

**Résumé :**
Lien d'activation à usage unique et page publique « Activer mon compte », rôles D6, embauches exclues de `db:comptes`, accès fermé entre deux contrats, rattachement d'une candidature à une fiche existante. Lot 2 commité.
Fichiers : `0061_comptes_activation.sql` (non appliquée à la base commune), `src/core/auth/`, `src/app/activation/`, `src/modules/parcours/`, `contrats.ts` de l'ADP, `scripts/creer-comptes.mjs`, audit, export RGPD, fiches, Ctrl + K, README et `CLAUDE.md`.

## 263. 2026-12-26 — Parcours, lot 4 : recette complète de A à Z et guide PDF

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite le lot 3 en local sur `feat/parcours-onboarding` (sans `git push`, et sans appliquer `0060` ni `0061` à la base commune).

Ensuite, réalise le **lot 4** de `PLAN_PARCOURS_ONBOARDING.md` (recette complète de A à Z et mise à jour du guide PDF) :
1. Rejoue le scénario complet de bout en bout sur une base jetable en mémoire (migrations `0060` et `0061` appliquées en mémoire uniquement) : Recrutement (besoin → offre → candidature / cooptation → finalisation) → `Parcours > Embauche` (préremplissage, création fiche + contrat + protection sociale, génération du lien d'activation) → blocage avant le jour J → activation le jour J → GTA → Paie / DSN → sortie → contrôle d'accès.
2. Mets à jour `docs/DEMO_RECRUTEMENT_A_Z_LEONIDA.pdf` pour refléter l'ensemble du flux désormais fonctionnel (retire les 3 derniers points bloquants du plan initial, actualise le tableau récapitulatif et précise que la mise en ligne attend l'application des migrations `0060` et `0061` sur la base commune).
3. Passe finale de cohérence documentaire sur l'ensemble des lots (0 à 4) : puisque ces lots ajoutent, renomment ou modifient des écrans, actions clés et règles métier, vérifie et mets à jour si besoin les repères `data-tour`, les fichiers `fichesUtilisation.ts` concernés, leurs miroirs `docs/FICHES_UTILISATION*.md` et les entrées de la barre de recherche globale (Ctrl + K).
4. Ajoute l'entrée correspondante à la fin de `HISTORIQUE_PROMPTS.md`.
5. Vérifie `npx tsc --noEmit`, `npm run lint`, `npm run test:assistant` et `npm run build`.
6. Aucune écriture sur la base commune et aucun `git push`.
`````

**Résumé :**
Recette rejouée à l'écran sur une base jetable, horloge avancée du besoin de recrutement à la purge à 3 ans : aucun point bloquant. Lot 3 commité ; base commune non modifiée, `0060` et `0061` restent à y appliquer.
Fichiers : `docs/DEMO_RECRUTEMENT_A_Z_LEONIDA.pdf`, fiches SIRH, ADP et Paramétrage avec leurs miroirs, Ctrl + K, test de l'assistant, README et plan Parcours ; aucune règle métier modifiée.

## 264. 2026-12-26 — Commit du lot 4 et check-list de mise en ligne

**Auteur :** Maxime

**Prompt :**

`````text
Nous reprenons le travail sur `Leonida-SIRH`, branche locale `feat/parcours-onboarding` (issue de `main` après la fusion de la PR #10 en `54c4359`). Respecte strictement `CLAUDE.md`.

Contexte exact (ne refais pas ce qui est déjà fait) :
- Commits déjà présents en local sur `feat/parcours-onboarding` :
  - `5492a24` : `docs/PLAN_PARCOURS_ONBOARDING.md` et entrée 258 de `HISTORIQUE_PROMPTS.md`
  - `9a7a2e3` : Lot 0 (garde d'embauche `EN_POSTE`, refus GTA avant embauche, listes/effectif) + entrée 259
  - `3c66a45` : Lot 1 (migration `0060_parcours_embauches.sql` écrite mais NON appliquée en base commune, création salarié/contrat/protection, report, annulation, `recrutement`/`entretiens` en `EN_POSTE`, libellé d'audit `avant_embauche`, refus des dates impossibles) + entrée 260
  - `db4d83d` : Lot 2 (pont Recrutement → `Parcours > Embauche`, préremplissage, unicité double clic/cooptation/fusion, alerte de réouverture/refus) + entrée 261
  - `44ba81e` : Lot 3 (migration `0061_comptes_activation.sql` écrite mais NON appliquée en base commune, lien d'activation à usage unique, page publique `/activation`, règles de rôles D6, exclusion de `npm run db:comptes`, retour d'ancien salarié, rattachement/détachement de candidature) + entrée 262
- Travail en cours dans le working tree (NON commité) : **Lot 4** de `PLAN_PARCOURS_ONBOARDING.md` :
  - Recette A à Z jouée sur base jetable en mémoire (62/62 réussis)
  - `docs/DEMO_RECRUTEMENT_A_Z_LEONIDA.pdf` mis à jour en 14 pages (27 étapes OK, 1 contournement CP, 0 bloquant)
  - Fiches d'utilisation, miroirs `docs/`, mots-clés Ctrl + K et réponse de l'assistant sur le lien d'activation mis à jour (`data-tour` vérifiés, rien à changer)
  - Entrée 263 ajoutée à `HISTORIQUE_PROMPTS.md`
  - Contrôles déjà passés : `npx tsc --noEmit`, `npm run lint`, `npm run build` et `npm run test:assistant` (11 839/11 839)

Contraintes impératives :
- Aucun `git push`.
- Aucune écriture sur la base commune (ne pas appliquer `0060` ni `0061`).

Tâches immédiates :
1. Vérifie `git branch --show-current`, `git status` et `git log -n 6 --oneline`.
2. Commite le Lot 4 en local sur `feat/parcours-onboarding` (sans `git push`).
3. Fais-moi un court récapitulatif des commits de la branche (lots 0 à 4) et de la check-list exacte avant mise en ligne (sauvegarde base commune → `0060` → `0061` → vérification → push / PR → déploiement).
`````

**Résumé :**
Lot 4 (entrée 263) commité en local sur `feat/parcours-onboarding`, sans push ; récapitulatif des lots 0 à 4 et check-list de mise en ligne remis.
Aucun changement de code supplémentaire ; base commune non modifiée, `0060` et `0061` restent à y appliquer.

## 265. 2026-12-26 — Push et pull request en brouillon du module Parcours

**Auteur :** Maxime

**Prompt :**

`````text
On ne touche toujours pas à la base commune : n'applique ni `0060` ni `0061` pour l'instant, et ne fusionne rien sur `main`.

Par contre, tu peux maintenant :
1. Vérifier rapidement `git status` (et relancer `tsc`, `lint`, `test:assistant` uniquement si nécessaire — seul l'historique a changé depuis le dernier passage).
2. Pousser la branche `feat/parcours-onboarding` sur GitHub (`git push -u origin feat/parcours-onboarding`).
3. Ouvrir une **PR en brouillon (draft)** vers `main` avec un titre et une description clairs résumant les lots 0 à 4 (sans donnée nominative ni secret) et en précisant bien en haut de la description :
   - ⚠️ **Ne pas fusionner avant** : sauvegarde de la base commune + application de `0060` puis `0061` (`node scripts/migrate.mjs <fichier>`).
   - Tant que ces migrations ne sont pas appliquées, `Parcours > Embauche` affichera que la base n'est pas à jour (le reste de l'application fonctionne normalement).
4. Donne-moi le lien de la PR et indique si la préversion Vercel passe au vert.
`````

**Résumé :**
Branche `feat/parcours-onboarding` poussée avec une pull request en brouillon vers `main`, non fusionnée ; aucun changement de code.
Base commune non modifiée : `0060` et `0061` restent à y appliquer avant toute fusion.

## 266. 2026-12-26 — Mise en ligne du module Parcours : migrations 0060 et 0061, fusion de la PR #11

**Auteur :** Maxime

**Prompt :**

`````text
Je ne veux rien faire manuellement dans Supabase : occupe-toi de toute la mise en ligne de la PR #11 depuis le terminal.

Procède dans cet ordre strict et arrête-toi immédiatement au moindre écart ou erreur :

1. **Contrôles en lecture seule** (sur la base commune via Node / la connexion du projet) :
   - Exécute `select lower(email), count(*) from public.collaborateurs group by 1 having count(*) > 1;` (doit renvoyer 0 ligne).
   - Exécute `select count(*), max(id_collaborateur) from public.collaborateurs;` et note les valeurs.
   - Si tu peux faire un export JSON/CSV local rapide de sauvegarde de `public.collaborateurs` (et tables clés) hors git avant de migrer, fais-le.

2. **Application des migrations** (ne lance surtout pas `npm run db:migrate` ni `npm run db:comptes`) :
   - `node scripts/migrate.mjs 0060_parcours_embauches.sql`
   - `node scripts/migrate.mjs 0061_comptes_activation.sql`

3. **Vérification post-migration** :
   - Exécute la requête SQL de contrôle (tables `parcours_embauches` et `comptes_activations`, index `collaborateurs_email_minuscules_uidx`, RLS active, contrainte `ACCOUNT_ACTIVATED` dans `security_audit_logs_action_chk`, séquence `collaborateurs_matricule_seq >= max(id_collaborateur)`).
   - Vérifie que le nombre de lignes dans `public.collaborateurs` est identique à l'étape 1.

4. **Fusion & déploiement** :
   - Si tout est à `true`, passe la PR #11 en prête (`ready for review`) et fusionne-la sur `main`.
   - Vérifie que le déploiement Vercel de `main` est au vert et confirme-moi que je peux tester `Parcours > Embauche` et `/activation` en production.
`````

**Résumé :**
Base commune sauvegardée hors dépôt (97 tables), puis `0060` et `0061` appliquées et vérifiées : 98 salariés avant comme après, aucune ligne modifiée.
PR #11 fusionnée sur `main` (`c8a830a`) et déployée sur Vercel ; aucun changement de code supplémentaire.

## 267. 2026-12-26 — Recette du module Parcours après la mise en ligne

**Auteur :** Maxime

**Prompt :**

`````text
Fais la recette post-push du module Parcours en production (`main` · `c8a830a`) sans laisser aucune donnée de test dans la base commune, et rends-moi un compte rendu structuré (OK / KO / Non testable sans connexion).

Consignes strictes :
- N'écris rien d'irréversible en production : aucune validation de paie, aucune sortie de vrai salarié, aucun « Recrutement finalisé ».
- Ne saisis pas de mot de passe en production.

Vérifie dans cet ordre :
1. **Base commune (lecture seule)** :
   - Confirme les 98 salariés, le `max(id_collaborateur)` (1100), 0 doublon d'e-mail.
   - Confirme que `parcours_embauches` et `comptes_activations` sont présentes, propres (0 ligne d'essai) et avec RLS active.
   - Vérifie qu'aucune erreur n'apparaît côté journal d'audit ou cohérence des dates de fin de contrat.
2. **Production publique** :
   - Vérifie que `/`, `/activation` (avec un faux jeton), `/parcours` (redirection vers connexion) répondent correctement sans erreur serveur.
3. **Scénario réversible Parcours (sur base jetable locale, code exact de `main`)** :
   - Création d'une embauche future → garde `EN_POSTE` (absent des effectifs/listes) → génération, renvoi et annulation du lien d'activation → blocage avant le jour J → report d'arrivée → annulation de l'embauche et retour à l'effectif initial.
4. **Répétition des contrôles automatisés** :
   - Résume le dernier état de `tsc`, `lint`, `build`, `test:assistant` et de l'état de `git status` / entrée `266` de `HISTORIQUE_PROMPTS.md`.

Termine le compte rendu par une courte check-list des 3 ou 4 vérifications visuelles que je devrai faire moi-même en 2 minutes une fois connecté sur la production (dont `Parcours > Embauche` sans message « base pas à jour »).
`````

**Résumé :**
Recette sans anomalie : base commune lue seulement (98 salariés, tables Parcours vides), pages publiques de production conformes, scénario réversible rejoué sur une base jetable (34 / 34).
`tsc`, lint, build et test de l'assistant repassés ; aucun fichier de code modifié, aucune donnée d'essai en base commune.

## 268. 2026-12-26 — Audit de Parcours, de la DSN et des paramètres liés

**Auteur :** Maxime

**Prompt :**

`````text
Avant toute chose, mets à jour la branche `main` :
0. **Synchronisation Git**
   - Vérifie `git status` (et préviens-moi s'il reste des modifications locales non commitées, notamment sur `HISTORIQUE_PROMPTS.md`).
   - Bascule sur `main`, lance `git pull` pour récupérer la dernière version à jour, puis crée une nouvelle branche depuis `main`. Ne lance aucune commande `db:migrate` ni `db:comptes` avant que cette mise à jour soit faite.

Ensuite, fais un audit ciblé et un plan de correction (sans toucher à la base commune tant que je n'ai pas validé) sur les trois points suivants :

1. **Module `Parcours` (`/parcours`)**
   - Ajoute le bouton et le scénario de **« Visite guidée »** en haut à droite, sur le même modèle que `Paramétrage` et `Paie`.
   - Passe en revue tout l'onglet `Embauche` (formulaire, préremplissage Recrutement, alertes poste/lieu absents, liens d'activation, report/annulation) pour signaler tout bug, oubli UX ou texte peu clair.
   - Vérifie si les onglets `Sortie` et `Intégration` doivent rester en attente ou recevoir un message d'état propre cohérent avec la visite guidée.

2. **Module `Paie` (`/paie` et onglet `DSN`)**
   - La génération et le téléchargement `.dsn` fonctionnent, mais l'utilisateur pense que ça ne « se lance pas » car Windows n'associe pas l'extension `.dsn`. Ajoute une courte aide UX dans l'onglet DSN (ex. : « Fichier texte brut à ouvrir avec un éditeur de texte ») et propose, si pertinent, un bouton **« Aperçu »** ou **« Télécharger en .txt »** à côté de **« Télécharger »**.
   - Vérifie pourquoi des exports antérieurs du `25/12/2026` apparaissent en statut `Erreur` (lecture seule sur la base commune) et confirme si un correctif est nécessaire.
   - Passe en revue les contrôles DSN (`Type de déclaration`, `NIR au dossier`, `Contact déclarant`) et le reste du module `Paie` pour relever d'éventuelles améliorations rapides.

3. **Lien avec `Paramétrage`**
   - Ne modifie pas tout le module `Paramétrage`. Vérifie uniquement les écrans liés à `Parcours` et `Paie` (`Administration du personnel > Postes / Sites` et `Paie`), notamment pourquoi le poste/site de l'offre d'Inès Lefèvre remonte en alerte, et dis-moi s'il suffit d'ajouter ces entrées dans le paramétrage ou s'il faut améliorer la correspondance dans le code.

4. **Livrable**
   - Présente-moi d'abord le diagnostic court (point par point) et ce que tu proposes de modifier avant d'appliquer des changements en base.
   - Une fois les corrections validées : relance `tsc`, `lint`, `build`, `test:assistant` et mets à jour les fiches d'utilisation / `HISTORIQUE_PROMPTS.md`.
`````

**Résumé :**
Diagnostic et plan, base commune lue seulement : exports DSN en erreur dus au contact déclarant, alors obligatoire (déjà corrigé) ; alerte d'Inès Lefèvre justifiée.
`main` local mis à jour (`c8a830a`), branche `feat/audit-parcours-paie` créée ; aucun code modifié à cette étape.

## 269. 2026-12-26 — Visite guidée de Parcours, corrections d'Embauche et aide DSN

**Auteur :** Maxime

**Prompt :**

`````text
Oui, le plan est validé : lance les 3 étapes telles que proposées, sans aucune écriture en base et sans push.
- Laisse de côté la migration pour tracer les annulations d'embauche (on la fera dans un lot séparé).
- Commite bien les entrées 266 et 267 d'HISTORIQUE_PROMPTS.md avec ce lot sur la branche feat/audit-parcours-paie.
- Ne touche pas au Paramétrage (je verrai moi-même pour désactiver le service/poste « Test » si besoin).
`````

**Résumé :**
Parcours : visite guidée, fiches du module, liens d'activation, messages et préremplissage (poste proche suggéré, site reconnu par sa ville). Paie : aide DSN, version `.txt`, motif de refus affiché, type proposé.
`src/modules/parcours/`, `src/modules/paie/`, registre des visites, assistant et miroirs `docs/` ; ni base, ni Paramétrage modifiés, aucun push.

## 270. 2026-12-26 — Push et pull request de l'audit Parcours et Paie

**Auteur :** Maxime

**Prompt :**

`````text
Les 3 vérifications locales sont OK. Pousse la branche `feat/audit-parcours-paie` et ouvre une PR vers `main` avec un résumé clair en français (visite guidée Parcours, améliorations Embauche/suggestions poste & site, et améliorations UX de l'onglet DSN). Ne fusionne pas encore la PR.
`````

**Résumé :**
Vérifications locales validées par Maxime ; branche `feat/audit-parcours-paie` poussée et pull request ouverte vers `main`, non fusionnée.
Aucun changement de code, aucune migration.

## 271. 2026-12-26 — Annulations d'embauche tracées au journal d'audit

**Auteur :** Maxime

**Prompt :**

`````text
Reprise du projet Leonida SIRH après fusion de la PR #12.

État actuel :
- Branche `main` locale et distante à jour sur `0af0127` (PR #11 Parcours/Onboarding et PR #12 Visite guidée Parcours + UX Paie/DSN fusionnées).
- Base commune : migrations `0060_parcours_embauches.sql` et `0061_comptes_activation.sql` appliquées ; 98 salariés intacts (77 présents, 21 sortis).
- Sauvegarde avant migrations : `C:\Users\maxim\Sauvegardes-Leonida\2026-12-26-avant-0060-0061` (données personnelles, à supprimer après validation finale).
- Aucune donnée de test ajoutée en production ; contrôles `tsc`, `lint`, `build` et `test:assistant` (11 948 / 11 948) au vert.

Tâche à réaliser maintenant :
Prépare le lot pour tracer les annulations d'embauche au journal d'audit :
1. Crée une nouvelle branche depuis `main` à jour (`0af0127`).
2. Écris la migration et le code associé, puis teste uniquement sur une base jetable isolée (aucune écriture ni migration sur la base commune).
3. Relance `tsc`, `lint`, `build` et `test:assistant`, et mets à jour `HISTORIQUE_PROMPTS.md`.
4. Ne pousse pas encore la branche : présente-moi d'abord le résumé (ce qui est tracé, contenu de la migration, résultat des tests) avant toute application en base.
`````

**Résumé :**
« Annuler l'embauche » écrit `EMPLOYEE_HIRE_CANCELLED` dans la même transaction que la suppression, sans nom ; migration `0062_audit_annulation_embauche.sql` (testée sur base jetable, non appliquée à la base commune) et listes d'actions des migrations `0045` à `0061` complétées.
`src/modules/parcours/donnees/actions.ts`, `src/core/securite/types.ts`, fiches Parcours, SIRH et Paramétrage avec leurs miroirs, mots-clés Ctrl + K ; branche `feat/audit-annulation-embauche` non poussée.

## 272. 2026-12-26 — Commit local et application de la migration 0062

**Auteur :** Maxime

**Prompt :**

`````text
Oui, c'est validé :
1. Commite ce lot en local sur la branche `feat/audit-annulation-embauche` (sans pousser pour l'instant).
2. Applique uniquement la migration `0062_audit_annulation_embauche.sql` sur la base commune.
3. Fais un contrôle rapide en lecture seule pour confirmer que `EMPLOYEE_HIRE_CANCELLED` est bien présent dans la liste autorisée et qu'aucune table ni donnée n'a bougé.

Reviens ensuite vers moi avec le résultat avant de pousser et d'ouvrir la PR.
`````

**Résumé :**
Lot commité en local (`9d8231a`), migration `0062` seule appliquée à la base commune : 25 actions autorisées au journal, dont `EMPLOYEE_HIRE_CANCELLED`.
Empreintes avant / après identiques (99 tables, structure, 98 salariés) ; aucun changement de code, branche non poussée.

## 273. 2026-12-26 — Push et pull request des annulations d'embauche tracées

**Auteur :** Maxime

**Prompt :**

`````text
Oui, c'est validé :
1. Commite l'entrée 272 de `HISTORIQUE_PROMPTS.md`.
2. Pousse la branche `feat/audit-annulation-embauche`.
3. Ouvre la PR vers `main` avec un résumé clair en français (trace `EMPLOYEE_HIRE_CANCELLED`, migration `0062` déjà appliquée sur la base commune, respect de la vie privée et tests OK).
4. Ne fusionne pas encore la PR et n'active pas Auto-fix.
`````

**Résumé :**
Branche `feat/audit-annulation-embauche` poussée et pull request ouverte vers `main`, non fusionnée, sans Auto-fix.
Aucun changement de code, aucune nouvelle migration.

## 274. 2026-12-26 — Fusion de la PR #13 et contrôle du déploiement

**Auteur :** Maxime

**Prompt :**

`````text
Fais-le toi-même :
1. Attends que les contrôles (dont le déploiement de préversion Vercel) soient tous au vert sur la PR #13.
2. Si tout est vert et sans conflit, fusionne la PR #13 dans `main` (sans activer Auto-fix ni la fusion automatique).
3. Mets ensuite à jour le `main` local (`git checkout main && git pull`).
4. Ne teste aucune annulation sur la préversion ni sur la production, et confirme-moi une fois que le déploiement Vercel de `main` est bien vert.
`````

**Résumé :**
PR #13 fusionnée dans `main` (`6620f1d`) après contrôles au vert ; `main` local à jour et déploiement Vercel de `main` réussi.
Aucun changement de code, aucune annulation testée en préversion ni en production.

## 275. 2026-12-26 — Contrôle RLS des migrations corrigé

**Auteur :** Maxime

**Prompt :**

`````text
Oui, corrige `verifierMigrations` sur une nouvelle branche créée depuis `main` (`6620f1d`), sans toucher à la base et sans pousser :
- Fais en sorte qu'il reconnaisse correctement l'activation de la RLS sur les 14 tables Formation et Paie concernées (sans affaiblir le contrôle pour une vraie table sans RLS).
- Ajoute un test ou vérifie qu'une table réellement sans RLS continue bien d'être signalée.
- Mets à jour `HISTORIQUE_PROMPTS.md` (avec la demande de fusion de la PR #13 et ce lot).
- Présente-moi le résultat avant commit et push.
`````

**Résumé :**
`scripts/tester-rgpd.mjs` reconnaît la RLS activée par une boucle sur une liste de tables (14 fausses alertes supprimées) ; une table absente de la liste reste signalée.
Nouveau `scripts/tester-migrations.mjs` (`npm run test:migrations`, sans base ni serveur), `README.md` et `CLAUDE.md` complétés ; ni base ni application modifiées, aucun push.

## 276. 2026-12-26 — Push et pull request du contrôle RLS corrigé

**Auteur :** Maxime

**Prompt :**

`````text
Oui, c'est validé :
1. Commite ce lot en local sur `fix/controle-rls-migrations`.
2. Pousse la branche et ouvre la PR vers `main` avec un résumé clair en français (correction des 14 fausses alertes RLS dans `verifierMigrations`, nouveau test `npm run test:migrations`, entrées 274 et 275 de l'historique).
3. Ne fusionne pas encore la PR et n'active pas Auto-fix.
`````

**Résumé :**
Lot commité, branche `fix/controle-rls-migrations` poussée et pull request ouverte vers `main`, non fusionnée, sans Auto-fix.
Aucun changement de l'application, aucune migration.

## 277. 2026-12-26 — Fusion de la PR #14

**Auteur :** Maxime

**Prompt :**

`````text
Attends que le dernier contrôle passe au vert sur la PR #14, puis fusionne-la dans `main` (commit de fusion, sans activer Auto-fix ni la fusion automatique) et mets à jour mon `main` local (`git checkout main && git pull`). Confirme-moi une fois que c'est fait.
`````

**Résumé :**
PR #14 fusionnée dans `main` par un commit de fusion (`98f8427`) ; `main` local à jour.
Aucun changement de l'application, aucune migration.

## 278. 2026-12-26 — Visite guidée de la Vue globale

**Auteur :** Maxime

**Prompt :**

`````text
Ajoute le bouton et le scénario de **« Visite guidée »** sur le module **Vue globale** (`/vue-globale`), sur le même modèle que `Parcours`, `Paramétrage` et `Paie`.

1. **Git**
   - Crée une nouvelle branche depuis `main` à jour (`98f8427`).
   - Ne touche pas à la base commune et ne pousse pas encore la branche.

2. **Visite guidée `Vue globale`**
   - Ajoute le bouton « Visite guidée » en haut à droite et les repères sur les écrans/onglets concernés (`Import en masse`, `Export de données`, `Tableau de bord`, selon ce qui est réellement présent et accessible).
   - Fais sauter proprement les étapes sans contenu à montrer si nécessaire, et reviens au point de départ à la fin.
   - Mets à jour les fiches du module, leur miroir `docs/`, l'inscription au registre et l'assistant (comme pour `Parcours`).

3. **Historique & vérifications**
   - Mets à jour `HISTORIQUE_PROMPTS.md` (en profitant de ce lot pour ajouter la trace de la fusion de la PR #14 si elle n'y est pas encore).
   - Lance `tsc`, `lint`, `build`, `test:assistant` et teste le déroulé de la visite guidée hors base commune.
   - Présente-moi le résumé avant commit et push.
`````

**Résumé :**
Visite de 12 étapes sur les 3 onglets (5 étapes pour un directeur, qui n'a que le tableau de bord) : `src/modules/vue-globale/` (bouton, fiches, droit de l'assistant), repères `data-tour` et `data-saisie-en-cours` dans l'import et l'export de l'ADP.
Registre des visites, assistant et son test, fiches SIRH, `docs/FICHES_UTILISATION_VUE_GLOBALE.md` et `CLAUDE.md` à jour ; testé sur base jetable, sans migration, commit ni push.

## 279. 2026-12-26 — Push et pull request de la visite guidée de la Vue globale

**Auteur :** Maxime

**Prompt :**

`````text
Oui, c'est validé :
1. Commite ce lot en local sur `feat/visite-guidee-vue-globale`.
2. Pousse la branche et ouvre la PR vers `main` avec un résumé clair en français (visite guidée Vue globale : 12 étapes RH / 5 étapes Directeurs, protection des saisies en cours, mise à jour de l'assistant et des fiches, entrées 277 et 278 de l'historique).
3. Ne fusionne pas encore la PR et n'active pas Auto-fix.
`````

**Résumé :**
Lot commité, branche `feat/visite-guidee-vue-globale` poussée et pull request ouverte vers `main`, non fusionnée, sans Auto-fix.
Aucun autre changement de l'application, aucune migration.

## 280. 2026-12-26 — Audit et plan de polissage graphique et performance

**Auteur :** Maxime

**Prompt :**

`````text
Je veux faire un audit et un léger polissage graphique + performance de Leonida SIRH, sans refonte risquée et sans toucher à la base commune ni aux fonctionnalités métier (le gel de l'application approche pour le 10 janvier 2027).

Crée une nouvelle branche depuis `main` à jour (`eb51a32`). Ne pousse rien avant mon accord.

### Étape 1 — Audit rapide (sans encore modifier le code)
Vérifie dans le code :
1. **Performance** : présence d'un debounce sur les champs de recherche (`Annuaire`, listes filtrables, `Ctrl+K`), préchargement des polices (`next/font`), préchargement des liens de navigation principaux, et endroits où un skeleton loader manque.
2. **Design (60/30/10 & mode sombre)** : recense les dégradés/effets glow trop agressifs sur les boutons/cartes, les écrans où plus d'un bouton principal est mis en avant, les incohérences d'arrondis/ombres, et les cartes avec trop de badges empilés (ex. `Recrutement > Offres`, `Entretiens`).
3. **Ergonomie** : vérifie si `Ctrl+K` est tolérant aux accents/fautes simples, si les longs formulaires (`Nouvelle embauche`, `Paramétrage > Entreprise`) ont un bouton d'enregistrement toujours accessible (sticky), et si les messages d'erreur de champs sont clairs et en français.

Ne propose PAS : d'optimistic updates, de virtualisation de listes (98 salariés), de cache agressif sur les données métier, d'API d'adresse auto-remplie ni de changement d'images/blur placeholder.

### Étape 2 — Plan d'action court
Présente-moi une liste priorisée de petites corrections à fort impact visuel/UX (uniquement CSS/Tailwind, skeleton loaders, debounce et recherche tolérante `Ctrl+K`), en précisant les fichiers touchés, puis attends ma validation avant d'appliquer.
`````

**Résumé :**
Branche locale `feat/polissage-ux-performance` créée depuis `main` (`eb51a32`) ; audit en lecture seule et plan priorisé présentés, en attente de validation.
Aucun changement de l'application, aucune migration, aucun commit ni push.

## 281. 2026-12-26 — Audit de la page d'accueil (grille des espaces)

**Auteur :** Maxime

**Prompt :**

`````text
4. **Page d'accueil (`/`)** :
   - La grille tout en bas qui liste tous les modules SIRH fait doublon avec la barre de navigation à gauche.
   - Dans ton audit et ton plan d'action, propose soit de la supprimer complètement pour aérer la page, soit de la remplacer par un bloc réellement utile selon le rôle connecté (ex. actions à traiter / alertes prioritaires / raccourcis du quotidien) — dis-moi ce qui est déjà présent sur l'accueil avant de modifier.
`````

**Résumé :**
Contenu de l'accueil recensé par rôle ; suppression de la grille « Tous les espaces SIRH » recommandée et ajoutée au plan de l'entrée 280, en attente de validation.
Aucun changement de l'application, aucune migration, aucun commit ni push.

## 282. 2026-12-26 — Application des 10 points de polissage

**Auteur :** Maxime

**Prompt :**

`````text
Oui, c'est validé : applique les **10 points** en local sur `feat/polissage-ux-performance`, suppression de la grille « Tous les espaces SIRH » comprise.

Quelques précisions :
1. Garde le ton actuel pour les boutons principaux (dégradé bleu-violet unifié sans aller vers le jaune), et assure un bon contraste en mode clair comme en mode sombre.
2. Pour `Ctrl+K`, garde la priorité aux résultats exacts et n'active la tolérance aux fautes que si aucun résultat exact ne correspond.
3. Lance `tsc`, `lint`, `build`, `test:assistant` et vérifie visuellement dans Chrome (mode clair, mode sombre, mobile et visites guidées impactées, hors base commune).
4. Ne commite et ne pousse rien avant de m'avoir montré le résumé des changements et des vérifications.
`````

**Résumé :**
Boutons, statuts, éléments sélectionnés, titres et ombres harmonisés ; `Ctrl+K` tolérant aux fautes ; barres d'enregistrement collantes (Nouvelle embauche, Entreprise) ; squelettes d'entretien et de bulletin ; offres allégées.
Grille « Tous les espaces SIRH » retirée de l'accueil (visite, fiches SIRH et miroir à jour) ; aucune migration, aucun commit ni push.

## 283. 2026-12-26 — Commit, push et PR du polissage UX

**Auteur :** Maxime

**Prompt :**

`````text
Oui, c'est validé :
1. Commite ces changements en local sur `feat/polissage-ux-performance`.
2. Pousse la branche et ouvre la PR vers `main` avec un résumé clair en français des 10 points (boutons bleu-violet, contrastes en mode clair, `Ctrl+K` tolérant aux fautes, barres d'enregistrement fixes, titres à 20 px, allègement de `Recrutement > Offres`, ombres adoucies, squelettes de fiche, suppression de la grille « Tous les espaces SIRH » de l'accueil, mise à jour de la documentation et de l'historique).
3. Ne fusionne pas encore la PR et n'active pas Auto-fix ni la fusion automatique.
`````

**Résumé :**
Lot des entrées 280 à 282 commité sur `feat/polissage-ux-performance`, poussé, et PR ouverte vers `main` ; ni fusion, ni Auto-fix, ni fusion automatique.
Aucun changement de l'application depuis la validation, aucune migration.

## 284. 2026-12-26 — Serveur local laissé ouvert pour la vérification visuelle

**Auteur :** Maxime

**Prompt :**

`````text
Lance l'application en local sur la branche `feat/polissage-ux-performance` (sur la base jetable en mémoire pour ne rien risquer sur la base commune) et donne-moi l'URL locale (ex. `http://localhost:3000`) ainsi que les identifiants de démo pour que je puisse vérifier moi-même dans mon navigateur :
- GTA, Paie et Entretiens en mode sombre
- la sélection dans la régularisation GTA
- les statuts de tickets
- les messages d'erreur de « Paramétrage > Entreprise »

Laisse le serveur tourner le temps que je fasse ma vérification, puis je te dirai quand l'arrêter.
`````

**Résumé :**
Application lancée sur `http://localhost:3000` avec une base en mémoire (98 salariés fictifs, tickets, demandes, entretiens, paie de novembre 2026 validée) et laissée ouverte.
Aucun fichier applicatif modifié, base commune non touchée.

## 285. 2026-12-26 — Bouton « Nouvelle demande » dans Communication

**Auteur :** Maxime

**Prompt :**

`````text
Dans le module **Communication** (`/communication`), ajoute un bouton **« Nouvelle demande »** en haut à droite (à côté de « Visite guidée ») pour permettre de créer une demande RH sans avoir à deviner qu'il faut passer par « Mes échanges » en bas du menu.

Consignes :
1. Réutilise le formulaire ou la route de création de ticket déjà existante dans « Mes échanges » (aucune nouvelle table ni règle métier).
2. Garde un seul bouton principal mis en avant par écran et respecte le style bleu-violet unifié en mode clair comme en mode sombre.
3. Si pertinent, mets à jour la visite guidée de Communication et les fiches d'utilisation associées, puis vérifie avec `tsc`, `lint`, `build` et `test:assistant` avant tout commit.
`````

**Résumé :**
Bouton « Nouvelle demande » dans l'en-tête de Communication, principal sur « Suivi ticket » et secondaire ailleurs : ouvre le formulaire existant de « Mes tickets » (`?nouveau=demande`, page servie par l'ADP).
Visite guidée (une étape de plus), fiches Communication et SIRH et miroirs à jour ; aucune table, aucune règle métier, aucun commit.

## 286. 2026-12-26 — Commit et push du bouton « Nouvelle demande »

**Auteur :** Maxime

**Prompt :**

`````text
Oui, c'est validé : commite ce lot (avec l'entrée 284 de l'historique) et pousse-le sur `feat/polissage-ux-performance` pour mettre à jour la PR #16, sans la fusionner.
`````

**Résumé :**
Lot de l'entrée 285 commité avec les entrées 284 à 286, poussé sur `feat/polissage-ux-performance` ; description de la PR complétée, sans fusion.
Aucun changement de l'application depuis la validation, aucune migration.

## 287. 2026-12-26 — Fusion de la PR 16 dans `main`

**Auteur :** Maxime

**Prompt :**

`````text
Tu peux arrêter le serveur local.
Si les contrôles Vercel de la PR #16 sont au vert et sans conflit, fusionne-la dans `main` (sans activer Auto-fix ni la fusion automatique), mets à jour mon `main` local (`git checkout main && git pull`) et confirme-moi quand le déploiement Vercel de `main` est terminé.
`````

**Résumé :**
PR 16 fusionnée dans `main` (`b4cc09c`) après contrôles Vercel au vert, `main` local à jour, déploiement Vercel de `main` terminé ; serveur local et base jetable arrêtés.
Aucun fichier applicatif modifié, aucune migration.

## 288. 2026-12-26 — Fluidité du sélecteur de motif GTA

**Auteur :** Maxime

**Prompt :**

`````text
### Contexte
On travaille sur le dépôt **Leonida SIRH** (`feat/polissage-ux-performance`, liée à la PR #16 déjà ouverte). Avant toute modification, vérifie la branche active et crée une branche dédiée pour ce lot si on ne doit pas l'ajouter à `feat/polissage-ux-performance`.

### Garde-fous du projet (à respecter strictement)
- Jamais d'import direct entre deux modules → passer par `src/workflows/` (sinon `npm run lint` échoue).
- `src/app/` = réexports uniquement • Menu : `src/core/navigation/menu.ts`.
- Toute écriture dans `collaborateurs` passe par `administration-personnel/donnees/collaborateurs.ts`.
- Nouvelle table : FK vers `collaborateurs` avec `on delete cascade` ou `set null`, RLS + `revoke all … from anon, authenticated`, ajout dans `src/core/securite/portabilite.ts`.
- Base Supabase commune : ne jamais lancer `npm run db:migrate`. Seulement `node scripts/migrate.mjs 00XX_nom.sql`, annoncé avant.
- Une branche par lot (`feat/adp-lot4`, `feat/recrutement-lot3`…), aucun push sans validation.

### Objectif du lot — Fluidité du sélecteur de motif GTA
Dans la modale **« Nouvelle demande »** du module **GTA** (composant du sélecteur de motif), rends l'ouverture et le choix des motifs d'absence plus fluides, sans changer aucune règle métier ni la base de données :

1. **Liste déroulante flottante** : fais passer la liste des motifs en popover/menu flottant au-dessus du formulaire (ne plus pousser les champs Dates / Commentaire), avec une hauteur confortable et une fermeture au clic extérieur ou avec `Échap`.
2. **Recherche rapide** : ajoute un petit champ de recherche en haut de la liste des motifs pour filtrer instantanément (insensible aux accents et aux majuscules).
3. **Stabilité de « MES FAVORIS »** : garde le bandeau des favoris sur une seule ligne (défilement horizontal discret si nécessaire) pour éviter que tout le contenu de la modale ne saute quand on ajoute ou retire une étoile.

### Vérifications et documentation
- Vérifie le rendu en mode clair, mode sombre et mobile (sur une base jetable en mémoire, sans toucher à la base commune).
- Lance `tsc`, `lint`, `build` et `test:assistant`.
- Présente-moi le résumé complet avant tout commit ou push.

Si ce lot ajoute, renomme ou retire un onglet, un écran, une action clé ou une règle métier, mets aussi à jour dans le même lot les repères data-tour, le fichier fichesUtilisation.ts concerné, son miroir docs/FICHESUTILISATION*.md et les entrées de la barre de recherche globale (Ctrl + K).
`````

**Résumé :**
`SelecteurMotif.tsx` (GTA) : liste des motifs flottante (clic extérieur ou Échap pour fermer), recherche sans accents ni majuscules, « Mes favoris » sur une ligne de hauteur fixe.
Fiche GTA et son miroir `docs/` à jour ; ni règle métier, ni base de données, ni migration modifiées.

## 289. 2026-12-27 — Retrait du bouton « Nouvelle demande » de l'en-tête « Planning »

**Auteur :** Maxime

**Prompt :**

`````text
Supprime aussi le bouton doublon « + Nouvelle demande » dans la barre d'en-tête de la section « Planning » (module GTA) : le bouton principal en haut dans « Mes compteurs » et le clic direct sur un jour libre du calendrier suffisent largement.
Mets à jour les repères `data-tour`, la fiche `fichesUtilisation.ts` du module GTA et son miroir `docs/FICHES_UTILISATION_GTA.md` si l'un d'eux pointe vers ce bouton.
`````

**Résumé :**
`PlanningUtilisateur.tsx` et `DemandesInteractives.tsx` (GTA) : bouton doublon retiré ; le bouton de « Mes compteurs », qui porte le repère `data-tour`, et le clic sur un jour libre restent.
Fiche GTA et son miroir `docs/` corrigés ; aucune migration.

## 290. 2026-12-27 — Commit, push et PR du sélecteur de motif GTA

**Auteur :** Maxime

**Prompt :**

`````text
Oui, c'est validé :
1. Commite ce lot en local sur `feat/gta-selecteur-motif` (avec les entrées 287, 288 et 289 de `HISTORIQUE_PROMPTS.md`).
2. Pousse la branche et ouvre la PR vers `main` avec un résumé clair en français (sélecteur de motif GTA flottant avec recherche rapide et favoris stables sur une ligne, suppression du bouton doublon « + Nouvelle demande » dans Planning, mise à jour de la fiche GTA et de son miroir `docs/`).
3. Ne fusionne pas encore la PR et n'active pas Auto-fix ni la fusion automatique.
`````

**Résumé :**
Lot commité (`bbfd0b1`) avec les entrées 287 à 289, poussé sur `feat/gta-selecteur-motif` ; PR 17 ouverte vers `main`, sans fusion, Auto-fix ni fusion automatique.
Aucun changement de l'application depuis la validation, aucune migration.

## 291. 2026-12-27 — Fusion de la PR 17 dans `main`

**Auteur :** Maxime

**Prompt :**

`````text
Fusionne la PR #17 dans `main` (si les contrôles sont au vert et sans conflit, sans activer Auto-fix ni la fusion automatique), mets à jour mon `main` local (`git checkout main && git pull`) et confirme-moi quand le déploiement Vercel de `main` est terminé.
`````

**Résumé :**
PR 17 fusionnée dans `main` (`0c61e41`) après contrôles Vercel au vert, `main` local à jour, déploiement Vercel de `main` terminé.
Aucun fichier applicatif modifié, aucune migration.

## 292. 2026-12-27 — Placement de la liste des motifs et favoris stables (GTA)

**Auteur :** Maxime

**Prompt :**

`````text
Suite au test en ligne de la PR #17, corrige deux petits défauts visuels dans la modale **« Nouvelle demande »** (module **GTA**, `SelecteurMotif.tsx`) sans toucher aux règles métier ni à la base commune :

1. **Hauteur et placement de la liste flottante** : réduis la hauteur max de la liste des motifs (ou ouvre-la à l'intérieur de l'espace disponible) pour qu'elle ne recouvre **jamais** les boutons **« Annuler »** et **« Enregistrer en brouillon »** en bas de la modale.
2. **Défilement stable de « MES FAVORIS »** : quand on ajoute ou retire une étoile, ne fais pas sauter le bandeau `MES FAVORIS` vers la droite/gauche de façon brusque (garde la position de scroll actuelle, ou utilise une animation fluide discrète).

Crée une petite branche depuis `main` à jour (`0c61e41`), vérifie dans le navigateur en clair/sombre et mobile, lance `tsc`, `lint`, `build` et `test:assistant`, puis montre-moi le résumé avant commit et push (pense à embarquer les entrées 290 et 291 de `HISTORIQUE_PROMPTS.md` restées en local).
`````

**Résumé :**
`SelecteurMotif.tsx` et `NouvelleDemande.tsx` (GTA) : la liste des motifs s'arrête au-dessus des boutons du bas de la modale ; « Mes favoris » garde sa position quand une étoile change ; champ de recherche plus jamais rogné à l'ouverture.
Correctif visuel, sans changement de la fiche GTA, de règle métier, de base ni de migration.

## 293. 2026-12-27 — Commit, push et PR du placement de la liste des motifs

**Auteur :** Maxime

**Prompt :**

`````text
Oui, c'est validé :
1. Commite ce lot en local sur `fix/gta-selecteur-motif-placement` (avec les entrées 290, 291 et 292 de `HISTORIQUE_PROMPTS.md`).
2. Pousse la branche et ouvre la PR vers `main` avec un résumé clair en français (liste des motifs bornée au-dessus des boutons du bas à 384 px max, défilement stable de « Mes favoris » sans saut, correction du champ de recherche rogné).
3. Ne fusionne pas encore la PR et n'active pas Auto-fix ni la fusion automatique.
`````

**Résumé :**
Lot commité (`a327065`) avec les entrées 290 à 292, poussé sur `fix/gta-selecteur-motif-placement` ; PR 18 ouverte vers `main`, sans fusion, Auto-fix ni fusion automatique.
Aucun changement de l'application depuis la validation, aucune migration.

## 294. 2026-12-27 — Fusion de la PR 18 dans `main`

**Auteur :** Maxime

**Prompt :**

`````text
Fusionne la PR #18 dans `main` (sans activer Auto-fix ni la fusion automatique), mets à jour mon `main` local (`git checkout main && git pull`) et confirme-moi quand le déploiement Vercel de `main` est terminé.
`````

**Résumé :**
PR 18 fusionnée dans `main` (`63d1be1`) après contrôles Vercel au vert, `main` local à jour, déploiement Vercel de `main` terminé.
Aucun fichier applicatif modifié, aucune migration.

## 295. 2026-12-27 — « Nouvelle demande » ouverte sur place dans Communication, diagnostic des lenteurs

**Auteur :** Maxime

**Prompt :**

`````text
### 1. Bug : « + Nouvelle demande » dans Communication redirige vers « Mes échanges »
Aujourd'hui, depuis **Communication** (`/communication`), qu'on soit sur l'onglet **`Suivi ticket`** ou **`Suivi document`**, cliquer sur **« + Nouvelle demande »** bascule la page vers **`Mes échanges > Mes tickets`** (`/mes-echanges/tickets?nouveau=demande`) avant d'ouvrir la modale **« Nouveau ticket »**. Quand on clique sur **« Annuler »**, on reste bloqué sur « Mes échanges » et on perd son onglet d'origine.

**Comportement attendu :**
- Au clic sur **« + Nouvelle demande »** depuis `/communication` (`Suivi ticket` **et** `Suivi document`), la modale **« Nouveau ticket »** doit s'ouvrir **directement sur place dans Communication**, sans aucune navigation vers `/mes-echanges`.
- L'URL reste sur `/communication` et l'onglet actif (`Suivi ticket` ou `Suivi document`) reste intact à l'ouverture, à l'annulation (`Annuler`, `Échap`, croix) et après création.
- Après envoi réussi d'une demande : ferme la modale, affiche une confirmation claire et rafraîchis la liste courante dans Communication si applicable.
- **Réutilisation sans duplication :** réutilise le composant de formulaire et la logique serveur déjà existants pour la création de ticket (`src/modules/administration-personnel/` ou l'emplacement réel). Ne casse pas le fonctionnement de `/mes-echanges/tickets` de son côté.
- Respecte la charte « Aurore Numérique » (modes clair et sombre, un seul bouton principal mis en avant par écran, accessibilité `Échap` / focus).
- Mets à jour si nécessaire la visite guidée de Communication (100 % lecture seule), `fichesUtilisation.ts`, `docs/FICHES_UTILISATION_COMMUNICATION.md` et `fichesUtilisationSirh.ts` s'ils mentionnaient la redirection vers « Mes échanges ».

### 2. Diagnostic rapide des lenteurs de navigation (lecture seule)
Lors de la navigation entre les pages du menu (ex. `Communication` ↔ `Mes échanges`), les squelettes de chargement restent visibles ~1 seconde.
- Vérifie en **lecture seule** ce qui ralentit le chargement lors des transitions (`Communication`, `Mes échanges`, layout commun, requêtes Supabase répétées, prefetching désactivé ou absent, appels séquentiels dans les Server Components).
- Donne-moi un **bilan court et clair** : est-ce lié à l'environnement local (`npm run dev`), à la latence Supabase ou à des requêtes redondantes dans le code ? Liste les 2 ou 3 optimisations les plus rentables **sans les appliquer pour l'instant**.

### 3. Vérifications & journal
- Pour le point 1, lance `npx tsc --noEmit`, `npm run lint`, `npm run build` et `npm run test:assistant`.
- Teste dans le navigateur depuis `/communication` (sur `Suivi ticket` et `Suivi document` : ouverture de la modale, vérification que l'URL ne bascule plus vers `/mes-echanges`, annulation, modes clair/sombre).
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md` et arrête-toi sans faire de `git commit` ni de `git push`.
`````

**Résumé :**
Formulaire de ticket extrait dans `ModaleNouveauTicket.tsx` (ADP) et ouvert sur place par `BoutonNouvelleDemande.tsx` depuis `Communication.tsx`, avec croix, focus rendu au bouton et confirmation ; fiches de Communication et `CLAUDE.md` à jour.
Lenteurs mesurées sans rien modifier (reconnexion à Supabase après 10 s, requêtes en série et répétées) ; aucune migration, ni commit ni push.

## 296. 2026-12-27 — Commit et push de « Nouvelle demande » sur place

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite et pousse ce lot directement sur `origin/main` :

1. Vérifie avec `git status` qu'aucun fichier temporaire ni secret n'est inclus.
2. Commite les modifications (avec l'entrée 295 d'`HISTORIQUE_PROMPTS.md`) avec le message :
   `fix(communication): ouvrir la modale Nouvelle demande sur place sans rediriger vers Mes echanges`
3. Pousse directement sur `origin/main` et donne-moi le hash du commit poussé.
`````

**Résumé :**
Lot commité (`2a2bd61`) avec les entrées 294 et 295, et poussé directement sur `origin/main`, après contrôle des 11 fichiers (aucun fichier temporaire ni secret).
Aucun changement de l'application depuis la validation, aucune migration.

## 297. 2026-12-27 — « Nouvelle demande » masquée sur « Suivi document »

**Auteur :** Maxime

**Prompt :**

`````text
Dans le module Communication (`/communication`), masque le bouton « + Nouvelle demande » dans l'en-tête lorsque l'onglet actif est « Suivi document ».

Comportement attendu :
- Sur l'onglet « Suivi ticket » : garde les boutons « Visite guidée » et « + Nouvelle demande » tels quels.
- Sur l'onglet « Suivi document » : affiche uniquement « Visite guidée » dans l'en-tête (le bouton principal reste « Demander un document » dans la section « Demandes de documents »).
- Vérifie que le texte de la visite guidée de Communication et les fiches d'utilisation (`fichesUtilisation.ts` / `docs/FICHES_UTILISATION_COMMUNICATION.md`) ne disent pas que « + Nouvelle demande » est accessible depuis « Suivi document ».
- Ne touche à aucune migration SQL, règle métier, ni au comportement de `ModaleNouveauTicket.tsx` / `/mes-echanges/tickets`.

Vérifications :
- Lance `npx tsc --noEmit`, `npm run lint`, `npm run build` et `npm run test:assistant`.
- Ajoute l'entrée correspondante dans `HISTORIQUE_PROMPTS.md` (à la suite de l'entrée 296 restée en local) sans faire de `git commit` ni de `git push`.
`````

**Résumé :**
`Communication.tsx` : « Nouvelle demande » n'est affichée que sur « Suivi ticket » ; son étape de visite guidée est rattachée à cet onglet, fiches Communication et SIRH, miroirs `docs/` et `CLAUDE.md` alignés.
Aucune migration, règle métier ni modification du formulaire de ticket ; ni commit ni push.

## 298. 2026-12-27 — Vérification de la visite depuis un ticket, commit et push

**Auteur :** Maxime

**Prompt :**

`````text
Avant de commiter, vérifie rapidement la visite guidée lancée depuis le détail d'un ticket (et éventuellement en mode clair) ainsi que le git status. Si tout est bon, commite et pousse sur origin/main.
`````

**Résumé :**
Visite guidée parcourue en entier depuis un ticket ouvert (5 étapes, mode clair) et un ticket clôturé (4 étapes, mode sombre), sans anomalie ; lot commité avec les entrées 296 à 298 et poussé sur `origin/main`.
Aucun changement de l'application depuis l'entrée 297, aucune migration.

## 299. 2026-12-27 — Parcours : onglet « Sortie » (fin de contrat, sortie en cours, préavis dans la GTA)

**Auteur :** Naoufel

**Prompt :**

`````text
Implémente l'onglet "Sortie" dans le module existant "Parcours" (src/modules/parcours/).
Pour limiter les conflits Git avec le travail de Maxime sur "Embauche", crée des fichiers dédiés et séparés pour la partie Sortie (ex. composants/Sortie*.tsx, donnees/sorties.ts, donnees/actionsSortie.ts) et ne modifie que le strict nécessaire dans Parcours.tsx.

### 1. Base de données & Migration (numéro réservé : 0063)
- Utilise exclusivement le numéro de migration `0063`.
- Ne crée PAS de deuxième date de sortie concurrente : appuie-toi sur la date de fin déjà existante dans le contrat (ADP) et sur `collaborateurs.date_fin_contrat`.
- Stocke le suivi métier de la sortie (motif, statut en cours / annulée / effective, date de saisie, auteur, ancienne date de fin éventuelle pour pouvoir la restaurer en cas d'annulation) dans une table dédiée (ex. `parcours_sorties`) reliée au salarié et à la période de contrat.
- Si tu ajoutes une nouvelle action dans le journal d'audit, n'oublie pas de la déclarer proprement sans casser les anciennes migrations.

### 2. Bouton principal « Effectuer une fin de contrat »
- Dans l'onglet "Sortie", affiche un bouton bien visible **« Effectuer une fin de contrat »**.
- Au clic, ouvre un formulaire/modale qui permet de :
  1. **Sélectionner un salarié** par *Nom*, *Prénom* ou *Matricule*.
     - **Règle d'inclusion / exclusion stricte :**
       - Exclure tous les salariés déjà sortis (date de fin dépassée).
       - Exclure les salariés ayant déjà une date de sortie renseignée, **SAUF** ceux en contrat **CDD**, **apprentissage** ou **professionnalisation** (car leur date de fin est connue dès l'embauche, ils doivent rester sélectionnables pour une rupture anticipée).
  2. **Choisir un motif de sortie** parmi la liste exacte suivante (sans "Fin de CDD", "Fin d'apprentissage", "Fin de professionnalisation" ni "Fin de stage") :
     - `Licenciement`
     - `Rupture conventionnelle`
     - `Fin de période d'essai`
     - `Démission`
     - `Rupture anticipée`
     - `Départ à la retraite`
     - `Mise à la retraite`
     - `Décès`
  3. **Saisir la date de fin de contrat**.

### 3. Impacts automatiques à la validation (dans la même transaction)
- **Données contrat / ADP :** renseigne (ou met à jour, dans le cas d'une rupture anticipée) la date de fin saisie dans `collaborateurs.date_fin_contrat` ET sur la période de contrat active (`adp_periodes_contrat`).
- **Impact GTA (Préavis en cours) :**
  - Si le motif est **`Licenciement`**, **`Rupture conventionnelle`** ou **`Démission`**, génère automatiquement dans la **GTA** un motif de présence intitulé **« Préavis en cours »** sur toute la période allant **de la date de saisie jusqu'à la date de fin** incluse.
- **Journalisation :** trace l'action dans le journal d'audit.

### 4. Sous-onglet « Sortie en cours »
Dans l'onglet `Sortie`, ajoute un sous-onglet **`Sortie en cours`** :
- Affiche la liste des salariés ayant une sortie prévue (nom/prénom, matricule, motif, date de saisie, date de fin, statut).
- **Filtre de période sélectionnable :** permet de filtrer par **mois** (ex. Janvier, Février... de l'année sélectionnée) ou d'afficher **Toute l'année**.
- **Annulation d'une sortie :**
  - Ajoute un bouton **« Annuler la sortie »** sur chaque ligne concernée (avec confirmation).
  - **Restriction stricte :** l'annulation est **impossible** (bouton masqué ou désactivé + contrôle côté Server Action) pour les salariés déjà effectivement sortis (date de fin dépassée).
  - Lorsqu'une sortie est annulée : retire la date de fin (ou restaure l'ancienne date de fin du contrat s'il s'agissait d'une rupture anticipée sur CDD/apprentissage/pro) dans `collaborateurs` et `adp_periodes_contrat`, supprime les entrées GTA « Préavis en cours » générées pour cette sortie, et journalise l'annulation.

### 5. Droits & Vérifications
- Accès réservé aux **RH** (`RH_ADMIN`, service `RH`), avec contrôle côté Server Action.
- À la fin, fais-moi un court résumé des fichiers créés/modifiés et de ce que contient la migration `0063` (sans l'appliquer sur la base partagée sans mon accord).
`````

**Résumé :**
Onglet « Sortie » de Parcours (`composants/Sortie*.tsx`, `donnees/reglesSortie.ts`, `sorties.ts`, `actionsSortie.ts`, `src/workflows/sortie.ts`) : fin de contrat, liste par mois ou par année, annulation ; date écrite par l'ADP (`donnees/sortie.ts`), motif GTA `PREAVIS` (`donnees/preavis.ts`), traces `EMPLOYEE_EXIT_*`, fiches et visite guidée à jour.
Migration 0063 (table `parcours_sorties`, listes GTA et audit) essayée dans une transaction annulée, puis appliquée seule à la base partagée après accord (« Oui, applique la 0063 ») ; listes alignées dans les migrations rejouées 0018 et 0045 à 0062.

## 300. 2026-12-27 — Parcours : ajustements de l'onglet « Sortie » (liste complète, rupture anticipée, « Salarié sortie »)

**Auteur :** Naoufel

**Prompt :**

`````text
Fais les 3 ajustements suivants sur l'onglet "Sortie" du module "Parcours" (src/modules/parcours/) :

### 1. Afficher tous les salariés éligibles dans la recherche (retirer la limite de 10)
- Dans la modale « Effectuer une fin de contrat », retire la limite d'affichage des 10 premiers salariés et supprime le message demandant de préciser la recherche.
- Affiche l'ensemble des salariés éligibles (avec un scroll interne propre dans la liste) tout en conservant le filtre instantané par Nom, Prénom ou Matricule.

### 2. Restreindre le motif « Rupture anticipée » aux contrats avec date de fin prévue
- Dans le choix du motif de sortie :
  - **« Rupture anticipée »** ne doit être proposé (et accepté côté Server Action) **QUE** si le salarié sélectionné possède déjà une date de fin de contrat prévue (CDD, apprentissage ou professionnalisation).
  - Pour les salariés sans date de fin prévue (ex. CDI), masque/désactive ce motif et refuse-le côté serveur si envoyé manuellement.

### 3. Ajouter un 3e sous-onglet « Salarié sortie »
- Ajoute un **3e sous-onglet** nommé exactement **« Salarié sortie »** dans l'onglet `Sortie`.
- Reprends strictement la **même disposition** (tableau, colonnes, filtre par mois / toute l'année) que le sous-onglet **« Sortie en cours »**.
- Affiche **uniquement les salariés déjà effectivement sortis** (date de fin dépassée), sans bouton d'annulation (puisque l'annulation est interdite pour une sortie effective).

Garde les fichiers dédiés à la partie Sortie pour éviter tout conflit avec le travail de Maxime sur "Embauche", et ne touche pas aux autres modules.
`````

**Résumé :**
Formulaire de fin de contrat : tous les salariés éligibles dans une liste défilante ; « Rupture anticipée » réservée aux contrats à date de fin prévue, à l'écran et côté serveur (`motifPossible`, `reglesSortie.ts`).
3e sous-onglet « Salarié sortie » (`&sous=sortis`, `lireSalariesSortis`), même tableau et même filtre, sans annulation ; fiches, visite guidée et recherche à jour. Aucune migration.

## 301. 2026-12-27 — Parcours : recherche du salarié vide au départ dans « Effectuer une fin de contrat »

**Auteur :** Naoufel

**Prompt :**

`````text
Fais l'ajustement suivant dans la modale « Effectuer une fin de contrat » de l'onglet "Sortie" (module "Parcours") :

- **Au chargement (champ de recherche vide) :** n'affiche **aucun** salarié dans la liste (liste masquée/vide tant que rien n'est saisi).
- **Dès que l'utilisateur commence à taper** dans le champ de recherche (par Nom, Prénom ou Matricule) : affiche dynamiquement les salariés éligibles correspondants (en conservant les règles d'exclusion/inclusion existantes : pas de salariés déjà sortis, et exception CDD/apprentissage/pro pour rupture anticipée).
- Retire toute limite artificielle de 10 résultats et tout message demandant de préciser la recherche : affiche toutes les correspondances trouvées (avec scroll interne si la liste est longue).

Ne touche pas aux autres onglets ni aux règles de motif / annulation déjà en place.
`````

**Résumé :**
`SortieFinContrat.tsx` : aucun salarié listé tant que rien n'est saisi, puis toutes les correspondances par nom, prénom ou matricule, dans une liste défilante.
Étape de la fiche « Sortie > Fin de contrat » et son miroir `docs/` mis à jour ; règles de sélection, de motif et d'annulation inchangées.

## 302. 2026-12-27 — Vue globale : sorties dans l'import, l'export et le tableau de bord

**Auteur :** Naoufel

**Prompt :**

`````text
Dans le module "Vue globale", ajoute la gestion des sorties sur les 3 écrans existants (Import de masse, Export, Tableau de bord), en réutilisant la logique métier et la table `parcours_sorties` du module "Parcours > Sortie" :

### 1. Import de masse (Vue globale > Import)
- Ajoute une nouvelle catégorie **`Sortie`** dans le filtre multi-sélection des catégories (à côté des catégories existantes).
- Ajoute un champ sélectionnable intitulé **`Sortie`** avec :
  - **Infobulle `i` :** `"Date de sortie en JJ/MM/AAAA"`
  - **Matrice Excel :** génère la colonne `Sortie` lorsque la case est cochée (en conservant la clé obligatoire `Matricule`, les en-têtes verts et les bordures).
- **Traitement à l'import en masse :**
  - Pour chaque ligne où la colonne `Sortie` est renseignée au format `JJ/MM/AAAA`, enregistre automatiquement une sortie avec le **motif forcé à `Licenciement`** (inutile de demander le motif dans le fichier).
  - Réutilise exactement les mêmes impacts métier que `Parcours > Sortie` : mise à jour de `collaborateurs.date_fin_contrat` et `adp_periodes_contrat`, création dans `parcours_sorties`, génération du motif GTA **« Préavis en cours »** (de la date de saisie à la date de fin), et journalisation.
  - **Blocage strict :** si une sortie est **déjà enregistrée / effectuée** pour le matricule concerné, bloque et rejette la ligne dans le rapport de contrôle d'import (sans écraser l'existant).

### 2. Export (Vue globale > Export)
- Ajoute également la catégorie **`Sortie`** et la case sélectionnable correspondante dans l'écran Export (même sélecteur de colonnes que l'Import).
- Lorsque la catégorie/case `Sortie` est cochée, le fichier Excel exporté doit afficher **2 colonnes** :
  - **Date de sortie** (format `JJ/MM/AAAA`)
  - **Motif de sortie** (ex. `Licenciement`, `Rupture conventionnelle`, `Démission`, etc., récupéré depuis `parcours_sorties`).

### 3. Tableau de bord (Vue globale > Tableau de bord)
- Ajoute un **6e indicateur** dans la liste déroulante de la catégorie *Indicateur* : **`Nombre de sorties`**.
- **Données affichées :** nombre de sorties réparties par **type de contrat** des salariés sortis (CDI, CDD, Apprentissage, Professionnalisation, Stage, etc.), en tenant compte des filtres URL actifs (service, site, dates `du`/`au`, etc.).
- **Types de graphiques disponibles :** affichable directement en **Donut**, **Barres** ou **Courbe** (en SVG maison, comme les autres indicateurs du Tableau de bord).
- Assure-toi que cet indicateur fonctionne aussi avec les **exports PDF (image PNG), Excel (graphique natif dynamique) et CSV**.

Ne casse aucune règle de droit d'accès, de filtre URL ni de journalisation existante. À la fin, fais-moi un court résumé des fichiers modifiés.
`````

**Résumé :**
Catégorie et champ « Sortie » de `configImportMasse.ts` : à l'import, sortie au motif Licenciement écrite par Parcours (`donnees/enregistrement.ts`, `src/workflows/sortie-masse.ts`), sortie déjà enregistrée rejetée ; à l'export, « Date de sortie » et « Motif de sortie ».
6e indicateur « Nombre de sorties » du tableau de bord (donut, barres, courbe cumulée ; exports PDF, Excel et CSV) ; fiches, assistant et recherche à jour. Aucune migration.

## 303. 2026-12-28 — Retrait du module Paie simulé et de la DSN (hors périmètre, paie externalisée)

**Auteur :** Maxime

**Prompt 1 (audit en lecture seule) :**

`````text
Je reprends le projet Leonida SIRH. Commence par :
1. Vérifier `git status`, `git branch` et faire un `git pull` sur `main` (vérifie que `.env.local` n'est pas écrasé).
2. Faire un audit STRICTEMENT EN LECTURE SEULE (ne modifie aucun fichier pour l'instant) de l'ensemble du dépôt pour recenser absolument tout ce qui est lié au module **Paie** et à la **DSN**, en vue de sa suppression complète (module simulatif non retenu).

Inspecte :
- `src/modules/` (notamment `paie/`, `gta/`, `parametrage/`, `vue-globale/`, `administration-personnel/`, `communication/`, `recrutement/`, `parcours/`, `entretiens/`, `formation/`)
- `src/app/` (routes `/paie`, routes API `/api/...` liées à la paie ou la DSN)
- `src/core/` (menu latéral `menu.ts`, raccourcis d'accueil, tableau de bord, recherche globale `Ctrl + K`, registre des visites guidées `src/core/visiteGuidee/registre.ts`, `fichesUtilisationSirh.ts`, assistant/chatbot, alertes/notifications, export RGPD)
- `docs/` (`FICHES_UTILISATION_*.md`, `README.md`, `CLAUDE.md`)
- `supabase/migrations/` (tables, vues, triggers, RLS, seeds liés à la paie ou à la DSN)
- `HISTORIQUE_PROMPTS.md` (liste tous les numéros d'entrées dédiées uniquement à la Paie/DSN, et ceux qui sont mixtes)

Points d'attention déjà repérés à vérifier obligatoirement :
- Dans **GTA > Infos utiles**, la carte « Convention collective : repères IDCC 1513 » mentionne encore « la simulation Paie ».
- Dans la **recherche globale (`Ctrl + K`)**, apparaissent encore : `Paie`, `Préparation & Variables`, `Mes bulletins`, `Masse salariale`, `DSN`, `Réglages Paie`, `Variables & soldes`.
- Dans **l'accueil / visite guidée**, apparaissent encore : le raccourci `Mes bulletins de paie` et l'entrée `Paie`.
- Attention : ne PAS inclure dans la suppression ce qui appartient légitimement à l'ADP (`salaire_brut_mensuel`, `methode_remuneration` RIB/Chèque/Espèce, fiche contrat).

Rends-moi un tableau clair en 4 catégories :
1. Fichiers/dossiers à supprimer intégralement
2. Fichiers à modifier (ligne / mention exacte à retirer)
3. Migrations/tables SQL (à supprimer via une nouvelle migration `DROP ... IF EXISTS` rejouable, sans éditer les anciennes migrations déjà appliquées)
4. Entrées de `HISTORIQUE_PROMPTS.md` (100 % Paie vs mixtes)

Arrête-toi après cet audit et attends mon feu vert avant de supprimer quoi que ce soit.
`````

**Prompt 2 (feu vert) :**

`````text
Feu vert pour lancer la suppression en local sur une branche dédiée (ex. `chore/suppression-module-paie`), sans `git push`.

Voici mes validations sur tes points :
- **Choix A** : OUI, retire les hypothèses de simulation IDCC 1513 de la GTA (et les 4 dernières colonnes du CSV des variables).
- **Choix B** : OUI, garde l'historique tel quel et ajoute l'entrée 303 expliquant le retrait du module Paie simulé (hors périmètre / paie externalisée).
- **Choix C** : OUI, écris la migration `0064` sans l'appliquer en base. Inclus aussi le `DELETE` ciblé des 4 alertes de démo « Bulletin de paie disponible ». Je l'exécuterai après le déploiement du code.
- **Choix D** : OUI, laisse le PDF de démonstration comme archive.
- **Codes d'audit `PAYROLL_*`** : garde-les dans `types.ts` pour ne pas casser `test:migrations`, et masque-les simplement du filtre de l'interface du journal d'audit.

Conserve bien tout ce que tu as listé dans « À conserver » (ADP, GTA Variables & soldes, Paramétrage convention collective, Formation, durée légale RGPD). Ajoute aussi une phrase claire dans le `README.md` précisant que la production de la paie et de la DSN est volontairement hors périmètre (externalisée) et que Leonida prépare le récapitulatif mensuel des variables prêt à l'export.

Termine par `npx tsc --noEmit`, `npm run lint`, `npm run build`, `test:migrations` (si disponible en local), puis affiche `git status` et `git diff --stat`. Aucun `git push`.
`````

**Résumé :**
Module Paie simulé et DSN retirés, car hors périmètre (paie externalisée) : `src/modules/paie/`, routes, « Paramétrage > Paie », menu, recherche, raccourcis, visites, assistant, export RGPD, fiches et miroirs ; hypothèses IDCC 1513 retirées de la GTA (écran, relevé, PDF, 4 colonnes du CSV). « Variables & soldes » prépare toujours le récapitulatif mensuel à exporter.
Migration `0064_retrait_paie.sql` écrite, non appliquée (à lancer après le déploiement du code) ; codes d'audit `PAYROLL_*` gardés mais masqués du filtre ; entrées précédentes et PDF de démonstration conservés comme archives.

## 304. 2026-12-28 — GTA : Espace Manager et Espace Expert séparés, validation en un clic

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite ce lot en local sur la branche `chore/suppression-module-paie` (sans `git push`) avec un message clair (ex. `chore: suppression du module Paie/DSN et des hypothèses de simulation IDCC 1513`).

Ensuite, enchaîne directement avec la tâche suivante sur la GTA :
En respectant strictement la charte graphique « Aurore Numérique » de Leonida (`#0C1127`, dégradés signature, cartes verre dépoli, compatible mode clair/sombre) et les conventions du dépôt (`db()`, `exigerUtilisateur()`, requêtes SQL paramétrées `$1, $2`), interviens **uniquement dans `src/modules/gta/`** (plus `docs/FICHES_UTILISATION_GTA.md` et `HISTORIQUE_PROMPTS.md`).

### 1. Dissocier « Espace Manager » et « Espace Expert (Backup RH) »
Aujourd'hui, pour un `RH_ADMIN`, ses propres subordonnés directs et toutes les autres demandes de l'entreprise sont mélangés dans le même « Espace Expert ». Sépare clairement les deux espaces :
- **COLLABORATEUR** : voit uniquement `Espace Utilisateur` + `Infos utiles`.
- **MANAGER** (ayant au moins un subordonné direct `id_manager`) : voit `Espace Utilisateur` + `Espace Manager` (uniquement son équipe directe) + `Infos utiles`.
- **RH_ADMIN** : voit :
  1. `Espace Utilisateur` (ses propres demandes et son planning)
  2. **`Espace Manager`** : limité strictement à **son équipe directe** (`id_manager = utilisateur connecté`) pour qu'il se repère immédiatement.
  3. **`Espace Expert`** : rôle de **« Backup RH »** pour visualiser et traiter les **autres demandes de l'entreprise** (hors de son équipe directe, avec un filtre clair « Hors mon équipe (par défaut) / Toute l'entreprise ») afin d'améliorer la visibilité sans doublon visuel avec l'Espace Manager.
  4. `Infos utiles`
- Sécurise strictement les onglets et les Server Actions côté serveur (redirection automatique si un utilisateur force un `?onglet=` interdit dans l'URL).

### 2. QoL — Validation / Refus directement cliquable dans l'Espace Manager (et Expert)
Dans l'Espace Manager (sur le même principe ergonomique que le planning interactif de l'Espace Utilisateur) :
- Rendre les demandes en attente **directement cliquables** depuis la vue du haut (encart **« Qui est absent cette semaine ? »** et/ou **planning d'équipe**), afin de pouvoir **Valider** ou **Refuser (avec motif obligatoire)** une demande en 1 clic dans une petite modale/popover, **sans être obligé de scroller tout en bas** jusqu'à la file des demandes.
- Conserve aussi la liste complète en dessous pour le traitement par lots, mais les compteurs et le planning doivent se mettre à jour immédiatement après action.
- Conserve intactes les règles métier existantes (débit/recrédit transactionnel des compteurs, alertes Rouge/Orange/Vert, annulations partielles/totales).

### 3. Documentation & vérifications
- Mets à jour `src/modules/gta/donnees/fichesUtilisation.ts`, `docs/FICHES_UTILISATION_GTA.md` et la visite guidée GTA (`VisiteGuidee.tsx`) pour refléter les deux espaces distincts (`Espace Manager` et `Espace Expert`) et la validation directe.
- Vérifie `npx tsc --noEmit`, `npm run lint` et `npm run build` (sans lancer de navigateur automatique et sans `git push`).
- Ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
`````

**Résumé :**
Onglets GTA séparés : « Espace Manager » (équipe directe, RH / Admin compris) et « Espace Expert (Backup RH) » (RH / Admin : « Hors mon équipe » par défaut ou « Toute l'entreprise ») ; droits et périmètres côté serveur, anciens liens d'un manager redirigés, liens des alertes adaptés, périmètre rappelé dans les exports.
Demandes et annulations à traiter cliquables depuis « Qui est absent cette semaine ? » et le planning (modale : valider, refuser avec motif), file complète conservée ; visite guidée, fiches et miroir `docs/FICHES_UTILISATION_GTA.md` à jour.

## 305. 2026-12-28 — Espaces Manager et Expert : assistant, accueil, recherche et documentation alignés ; audit du pilotage transverse

**Auteur :** Maxime

**Prompt :**

`````text
Oui, aligne tous ces fichiers hors GTA pour que tout soit cohérent et que `test:assistant` repasse à 0 échec :
- `src/workflows/assistant-fiches.ts` et `tester-assistant.mjs` (adapter l'accès Espace Manager vs Espace Expert et la bonne URL)
- Accueil et recherche globale (`Ctrl + K`) : faire pointer « Planning de mon équipe » et les raccourcis managers vers le nouvel **Espace Manager**
- `src/core/home/fichesUtilisationSirh.ts` et son miroir `docs/FICHES_UTILISATION_SIRH.md`
- `CLAUDE.md` et `README.md`

Vérifie ensuite `npx tsc --noEmit`, `npm run lint`, `npm run build` et `npm run test:assistant` (0 échec attendu), puis **commite en local** l'ensemble sur `feat/gta-espace-manager` (sans `git push`).

Dans la foulée, fais un **audit rapide en lecture seule** de tous les modules existants (`gta`, `administration-personnel`, `communication`, `vue-globale`, `entretiens`, `recrutement`, `formation`, `parcours`) pour identifier les fonctionnalités de **pilotage transverse** (imports, exports, récapitulatifs mensuels, KPI globaux) qui auraient davantage leur place dans **`Vue globale`**.
En particulier, étudie le déplacement du **« Récapitulatif mensuel des variables »** (actuellement dans `GTA > Espace Expert > Variables & soldes`) vers **`Vue globale`** :
- Propose une organisation claire des sous-onglets de `Vue globale` (avec cases sélectionnables pour choisir les colonnes/services à inclure dans l'export et les KPI).
- Indique ce qui doit rester dans `GTA` (ex. régularisation manuelle de soldes).
- Respecte le cloisonnement défini dans `CLAUDE.md` (workflow explicite dans `src/workflows/` ou lecture SQL documentée).

Arrête-toi après cette proposition d'architecture et attends ma validation avant de déplacer le code.
`````

**Résumé :**
Assistant (adresses et droits `gta:manager` / `gta:expert`) et son test, tableau de bord et raccourcis de l'accueil, recherche Ctrl + K, fiche SIRH et miroir, `CLAUDE.md` et `README.md` : liens et textes alignés sur l'Espace Manager et l'Espace Expert.
Audit en lecture seule des imports, exports et indicateurs des 8 modules, avec une proposition d'architecture pour « Vue globale » (récapitulatif mensuel des variables) : aucun code déplacé, en attente de validation.

## 306. 2026-12-28 — Vue globale : récapitulatif mensuel des variables (lot 1)

**Auteur :** Maxime

**Prompt :**

`````text
Reprise du projet Leonida SIRH dans un nouveau contexte.

### État actuel du dépôt (à vérifier avant d'agir)
- Branche active : `feat/gta-espace-manager` (commit local `19b15fc`), basée sur `chore/suppression-module-paie` (commit local `71dcb30`). Aucun `git push` n'a été effectué.
- Migration `0064_retrait_paie.sql` écrite mais **non appliquée** en base (ne pas l'exécuter).
- `.env.local` inchangé.
- Vérifications au vert : `tsc`, `lint`, `build`, `test:migrations`, `test:assistant`.

### Architecture validée pour le Lot 1 — Migrer le « Récapitulatif mensuel des variables » vers `Vue globale`
Je valide ton architecture précédente. Lance maintenant le **Lot 1** sur une nouvelle branche dédiée (ex. `feat/vue-globale-recap-mensuel`, créée depuis `feat/gta-espace-manager`), sans `git push`.

1. **Accès** : ouvre le « Récapitulatif mensuel » à **tout le service RH et aux `RH_ADMIN`** (comme les onglets Import et Export de `Vue globale`). Les directeurs n'y ont pas accès. Droits revérifiés côté serveur.
2. **Cloisonnement (règles `CLAUDE.md`)** :
   - La GTA expose `lireRecapitulatifMensuel` via son `index.ts` (seule source de calcul, partagée entre l'Espace Manager et Vue globale).
   - Crée `src/workflows/variables-mensuelles.ts` pour relier `gta` et `vue-globale`. `vue-globale` gère l'écran, les filtres et les exports **sans lire directement les tables `gta_*`**.
3. **Nouvel onglet `Récapitulatif mensuel` dans `Vue globale`** :
   - Choix du mois (conservé dans l'URL).
   - Cases à cocher pour les **services** et les **colonnes** (CP, RTT, maladie, absences non rémunérées, autres, total, télétravail, heures sup et ventilation).
   - Exports **Excel, CSV et PDF**, limités aux cases cochées.
4. **Les 4 corrections obligatoires à intégrer** :
   - Inclure les **salariés partis en cours de mois** (ne pas filtrer uniquement sur les salariés actifs aujourd'hui).
   - **Tracer chaque export** au journal d'audit via une nouvelle migration **`0065`** (écrite mais non appliquée en base) ; refuser l'export si la trace échoue.
   - **Compléter le CSV** pour qu'il contienne les mêmes informations que le PDF (« autres absences », total, heures à 25 % et 50 %).
   - Lire les **seuils de majoration d'heures supplémentaires depuis Paramétrage** (ne plus les figer en dur).
5. **Ce qui reste dans `GTA`** :
   - `Espace Manager` : « Variables & soldes » de l'équipe directe, inchangé.
   - `Espace Expert` : validations, planning, régularisation manuelle des soldes et son historique ; renommer la rubrique en **« Soldes & régularisations »** avec un lien vers le récapitulatif dans `Vue globale`.
6. **Documentation & vérifications** :
   - Mets à jour les fiches d'utilisation impactées (`gta`, `vue-globale`, `sirh` et leurs miroirs `docs/`), `CLAUDE.md` si nécessaire et ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
   - Lance `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run test:migrations` et `npm run test:assistant` (sans ouvrir de navigateur et sans `git push`).
   - Affiche `git status` et `git diff --stat`, et attends ma validation avant de commiter ou d'enchaîner sur le Lot 2 (KPI par thème au tableau de bord).
`````

**Résumé :**
Onglet « Récapitulatif mensuel » dans Vue globale (service RH et RH / Admin) : mois, services et colonnes dans l'adresse, exports Excel, CSV et PDF tracés (migration `0065` écrite, non appliquée) ; calcul unique dans la GTA (`recapitulatif.ts`, `majorations.ts`), par `src/workflows/variables-mensuelles.ts`, avec les salariés partis et les seuils du Paramétrage.
Espace Expert : rubrique renommée « Soldes & régularisations », avec un lien vers le récapitulatif ; Espace Manager : même écran, alimenté par ce calcul. Fiches (GTA, Vue globale, SIRH) et miroirs, recherche, assistant et son test, `README.md` et `CLAUDE.md` à jour.

## 307. 2026-12-28 — Commit local du lot 1 et ordre de déploiement des migrations 0064 et 0065

**Auteur :** Maxime

**Prompt :**

`````text
Oui, commite ce lot 1 en local sur `feat/vue-globale-recap-mensuel` (sans `git push`) avec un message clair (ex. `feat(vue-globale): migration du récapitulatif mensuel des variables, audit et salariés partis`).

Garde bien noté dans ton récapitulatif final l'ordre exact pour le jour du déploiement :
1. `node scripts/migrate.mjs 0065_audit_recapitulatif_mensuel.sql` (avant déploiement)
2. Déploiement du code
3. `node scripts/migrate.mjs 0064_retrait_paie.sql` (après déploiement)

Ensuite, arrête-toi après le commit : je vais soit lancer le **Lot 2** (KPI par thème au tableau de bord), soit passer au nettoyage de l'Excel du Journal de Prompts.
`````

**Résumé :**
Lot 1 commité en local sur `feat/vue-globale-recap-mensuel`, sans push ; aucune migration appliquée.
Ordre du déploiement : migration `0065` seule, puis le code, puis la migration `0064` seule (irréversible) ; jamais `npm run db:migrate`, qui les rejouerait toutes.

## 308. 2026-12-28 — Lot 2 : indicateurs par thème au tableau de bord de la Vue globale

**Auteur :** Maxime

**Prompt :**

`````text
Reprise du projet Leonida SIRH dans un nouveau contexte.

### État actuel du dépôt (à vérifier en lecture seule avant d'agir)
- Branche active : `feat/vue-globale-recap-mensuel` (commit local `15e43db`, arbre propre).
- Historique des branches locales non poussées :
  1. `chore/suppression-module-paie` (`71dcb30`) — retrait complet du module Paie/DSN et des hypothèses de simulation IDCC 1513.
  2. `feat/gta-espace-manager` (`19b15fc`) — séparation `Espace Manager` (équipe directe) / `Espace Expert` (Backup RH) et validation en 1 clic.
  3. `feat/vue-globale-recap-mensuel` (`15e43db`) — nouvel onglet `Récapitulatif mensuel` dans `Vue globale` (calcul via `src/workflows/variables-mensuelles.ts`, salariés partis inclus, audit, exports Excel/CSV/PDF).
- Aucun `git push` n'a été effectué. `.env.local` est inchangé.
- Migrations écrites mais **NON appliquées** en base (ne rien exécuter, ne jamais lancer `npm run db:migrate`) :
  - Ordre prévu le jour du déploiement : (1) `node scripts/migrate.mjs 0065_audit_recapitulatif_mensuel.sql`, (2) déploiement du code, (3) `node scripts/migrate.mjs 0064_retrait_paie.sql` (irréversible).
- Derniers contrôles au vert : `tsc`, `lint`, `build`, `test:migrations` (143 contrôles), `test:assistant` (14 821 contrôles).

### Tâche : Lot 2 — KPI par thème dans `Vue globale > Tableau de bord`
Crée une nouvelle branche dédiée (`feat/vue-globale-kpi-themes`, depuis `feat/vue-globale-recap-mensuel`), sans `git push`.

1. **Objectif** : regrouper les indicateurs du tableau de bord de `Vue globale` par thèmes avec **cases à cocher** pour choisir les KPI affichés (choix conservés dans l'URL) et un lien vers le module d'origine :
   - **Effectifs** (indicateurs existants)
   - **Temps et absences**
   - **Recrutement** (3 ou 4 KPI : postes ouverts, délai moyen, sources, etc.)
   - **Formation** (3 ou 4 KPI : budget, taux de réalisation, heures, etc.)
   - **Entretiens** (avancement des campagnes uniquement — la 9-box reste dans `Entretiens` pour `RH_ADMIN`)
2. **Cloisonnement & sécurité (`CLAUDE.md`)** :
   - Crée `src/workflows/indicateurs-globaux.ts` pour réunir des chiffres **agrégés sans nom de salarié** fournis par chaque module via son `index.ts`.
   - Conserve les droits d'accès actuels du tableau de bord, revérifiés côté serveur.
3. **Documentation & vérifications** :
   - Mets à jour les fiches d'utilisation concernées, leurs miroirs `docs/`, et ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.
   - Lance `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run test:migrations` et `npm run test:assistant` (sans ouvrir de navigateur et sans `git push`).
   - Affiche `git status` et `git diff --stat`, et attends ma validation avant de commiter.
`````

**Résumé :**
Tableau de bord : 21 indicateurs en 5 thèmes (effectifs, temps et absences, recrutement, formation, entretiens), cases à cocher dans l'adresse (`kpi`) et lien vers le module d'origine ; totaux sans nom fournis par chaque module, par `src/workflows/indicateurs-globaux.ts`, droit revérifié partout (`src/core/auth/indicateurs.ts`).
Filtres placés en tête, graphiques et exports regroupés dans « Analyse des effectifs », inchangés. Fiches (Vue globale, SIRH) et miroirs, visite guidée, recherche, test de l'assistant, `README.md` des workflows et `CLAUDE.md` à jour ; aucune migration.

## 309. 2026-12-28 — Validation et commit local du lot 2 (indicateurs par thème)

**Auteur :** Maxime

**Prompt :**

`````text
Oui, je valide les 3 points (y compris l'absence de filtre par service hors Effectifs pour la confidentialité, et l'accès agrégé sans nom au budget formation / avancement des campagnes).

Commite ce lot 2 en local sur `feat/vue-globale-kpi-themes` (sans `git push`) avec un message clair (ex. `feat(vue-globale): KPI par thèmes au tableau de bord et workflow indicateurs-globaux`).

Rappelle-moi simplement en fin de message les 3 écrans à tester en priorité dans le navigateur (tableau de bord Vue globale, récapitulatif mensuel GTA, indicateurs Recrutement) et l'ordre exact des migrations pour le jour du déploiement.
`````

**Résumé :**
Lot 2 commité en local sur `feat/vue-globale-kpi-themes`, sans push ; aucune migration appliquée.
Validés : accès agrégé sans nom au budget formation et à l'avancement des campagnes, pas de filtre par service hors effectifs, exports limités à l'analyse des effectifs.

## 310. 2026-12-28 — Journal de prompts L3 (Excel) : retrait de la Paie / DSN et audit des commentaires

**Auteur :** Maxime

**Prompt :**

`````text
@"C:\Users\maxim\Downloads\Journal_de_Prompts_Leonida_L3-v12.xlsx"

Maintenant que les lots code (suppression Paie/DSN, Espace Manager GTA, Récapitulatif mensuel et KPI par thèmes dans Vue globale) sont commités en local, occupe-toi du **Journal de Prompts** (`Journal_de_Prompts_Leonida_L3-v12.xlsx`) et vérifie sa cohérence avec `HISTORIQUE_PROMPTS.md`.

### 1. Nettoyage du module Paie / DSN dans l'Excel (sauvegarde dans `v13`)
- Ne modifie pas `Journal_de_Prompts_Leonida_L3-v12.xlsx` en place : crée une copie **`Journal_de_Prompts_Leonida_L3-v13.xlsx`**.
- Dans l'onglet **`Journal des Prompts`** :
  - **Supprime intégralement** les 8 entrées 100 % Paie / DSN : `JP-117`, `JP-118`, `JP-119`, `JP-120`, `JP-121`, `JP-122`, `JP-134`, `JP-140`.
  - **Nettoie les 2 entrées mixtes** en retirant uniquement ce qui concerne la Paie / DSN : `JP-123` (garde le défilement fluide et le retour au point de départ sur les visites guidées) et `JP-144` (garde l'audit Parcours, la visite guidée Parcours et les correctifs Embauche).
  - **Scanne toutes les autres lignes** (`1. Objectif`, `2. Prompt initial`, `3. Résultat brut`, `4. Problèmes`, `5. Prompt affiné`, `6. Résultat final`, `Statut & Ce qu'on retient`) pour repérer toute mention résiduelle de *paie*, *DSN*, *bulletin*, *masse salariale* ou *cotisations* et liste-moi celles qui méritent un ajustement.
- Recalcule / vérifie les formules, compteurs et textes statiques de l'onglet **`Synthèse & Conformité`** (notamment le total général, le nombre par membre, le sous-titre `148 SESSIONS DOCUMENTÉES` / `148/148`, et la répartition par phase/module) pour qu'aucun total ne reste faux après suppression.
- Vérifie la concordance avec **`HISTORIQUE_PROMPTS.md`** (et signale si les nouvelles entrées 303 à 309 — retrait Paie, dissociation Manager/Expert GTA, Récapitulatif mensuel et KPI Vue globale — doivent être ajoutées à l'Excel).

### 2. Audit « authenticité & pertinence » de toutes les entrées restantes
Passe en revue **chaque entrée conservée** dans l'onglet `Journal des Prompts` et vérifie deux critères :
1. **Ton personnel et authentique** : la colonne **`Statut & Ce qu'on retient`** (et les retours d'expérience) reflète-t-elle bien un vrai ressenti de l'équipe (Maxime, Naoufel, Antoine), concret et naturel, plutôt qu'une phrase générique ou trop « IA / corporate » ?
2. **Lien direct avec ce qu'on voulait faire** : le commentaire retenu répond-il vraiment à **`1. Objectif de la session`** et au résultat effectivement obtenu (`6. Résultat final retenu`), sans hors-sujet ni formulation contradictoire ?

### 3. Restitution attendue
- Génère d'abord `Journal_de_Prompts_Leonida_L3-v13.xlsx` proprement (sans Paie/DSN, compteurs à jour).
- Rends-moi un **rapport d'audit clair** listant :
  1. Le bilan exact des suppressions / modifications effectuées (et si tu conseilles de renuméroter les ID `JP-XX` ou de conserver les ID d'origine).
  2. Les entrées résiduelles où une mention Paie/DSN a été trouvée.
  3. Un tableau des entrées dont le commentaire (`Statut & Ce qu'on retient`) paraît **trop générique, impersonnel ou décalé par rapport à l'objectif**, avec une **proposition de réécriture courte et personnelle** pour chacune.
- **Attends ma validation** avant d'appliquer les réécritures de commentaires ou une éventuelle renumérotation des ID.
`````

**Résumé :**
`Journal_de_Prompts_Leonida_L3-v13.xlsx` créé hors dépôt : 8 entrées Paie / DSN retirées, JP-123 et JP-144 nettoyées, 140 entrées, compteurs et périodes de la Synthèse à jour ; v12 inchangée.
Commentaires des 140 entrées audités ; réécritures, ID et ajout des entrées récentes proposés, non appliqués (en attente de validation). Aucun code modifié, ni commit, ni push.

## 311. 2026-12-28 — Journal de prompts L3 (Excel) : corrections, réécritures et ajout des entrées JP-149 à JP-155

**Auteur :** Maxime

**Prompt :**

`````text
Oui, j'approuve. Applique tout dans `Journal_de_Prompts_Leonida_L3-v13.xlsx` (en gardant les ID d'origine et sans toucher à la `v12`) :

1. **Corrections de la partie 1** :
   - Remplis « Résultat final retenu » de `JP-54` avec ta proposition.
   - Corrige `L4123-1` en `L6315-1` dans `JP-132` et `C27`.
   - Mets à jour `B33` (« sauf passages retirés, signalés par […] »).
   - Ajoute une courte note en `A2` expliquant les 8 numéros manquants (retrait du module Paie / DSN, hors périmètre).
   - Remets dans l'ordre chronologique `JP-57` / `JP-56` et `JP-98` / `JP-97` si ça ne casse aucune formule.

2. **Mentions Paie / DSN résiduelles** :
   - Nettoie toutes les entrées marquées **« À nettoyer »** (`JP-138`, `JP-129`, `JP-142`, `JP-143`, `JP-130`, `JP-131`, `JP-145`).
   - Pour `JP-94` et `JP-95`, ajoute la note « retiré le 28/12 ».
   - Laisse les mentions « À garder » et « Facultatif » telles quelles.

3. **30 réécritures de commentaires (`Statut & Ce qu'on retient`)** :
   - Applique les 30 propositions avec le préfixe `OK — Ce qu'on retient :` (pense aussi à uniformiser `JP-56` qui avait « OK — & Poussé en production — »).

4. **Ajout des dernières entrées depuis `HISTORIQUE_PROMPTS.md`** :
   - Ajoute les 6 entrées proposées (`295–298`, `299–301`, `302`, `304–305`, `306–307`, `308–309`) **ainsi que l'entrée `303`** (retrait volontaire du module Paie simulé / externalisation) en suivant la même numérotation (`JP-149` à `JP-155`).

Recalcule ensuite l'onglet **`Synthèse & Conformité`** dans Excel (totaux, compteurs par membre, phases, périodes, plages de formules, titre et filtre), vérifie qu'il n'y a aucune erreur de formule, puis fais un court bilan final.
`````

**Résumé :**
`Journal_de_Prompts_Leonida_L3-v13.xlsx` (hors dépôt) : corrections de JP-54, JP-132 et de la Synthèse, mentions Paie / DSN nettoyées dans 7 entrées, 30 commentaires réécrits, lignes remises dans l'ordre des dates.
Entrées 295 à 309 ajoutées (JP-149 à JP-155) : 147 entrées, formules recalculées dans Excel sans erreur ; v12 inchangée, aucun code modifié, ni commit, ni push.

## 312. 2026-12-28 — Recette des 3 écrans prioritaires avant envoi de la branche

**Auteur :** Maxime

`````text
J'aimerais éviter de faire la recette manuellement en local. Peux-tu vérifier pour moi les 3 écrans prioritaires en lançant le serveur local (ou via un script de test headless / lecture seule sur la base) :
1. `/vue-globale?onglet=tableau` (cocher/décocher un KPI, vérifier la persistance URL, vérifier qu'un compte directeur n'a pas de lien Effectifs)
2. `/vue-globale?onglet=recapitulatif` et `/gta?onglet=manager&vue=variables` (vérifier qu'il n'y a ni erreur 500 ni erreur console et que les totaux sont cohérents)
3. `/recrutement?vue=production&onglet=tableau` (vérifier la cohérence des indicateurs avec le tableau de bord)

Rends-moi juste un court compte-rendu OK / KO sur chaque écran avant qu'on pousse la branche.
`````

**Résumé :** Recette dans un navigateur du tableau de bord, du récapitulatif mensuel, de l'Espace Manager et des indicateurs Recrutement, sur une base jetable en mémoire à données fictives : tout est conforme.
Aucun code modifié, base commune non touchée ; écart attendu relevé sur « Postes ouverts » (à ce jour dans la Vue globale, filtré par période dans le Recrutement).

## 313. 2026-12-28 — Mise en production : exports, migrations 0065 et 0064, push sur main

**Auteur :** Maxime

`````text
Je veux que tu fasses tout de bout en bout jusqu'à la migration `0064` comprise, sans t'arrêter en route (sauf erreur bloquante).

Enchaîne ces étapes dans l'ordre exact :
1. **Commit de l'historique** : commite `HISTORIQUE_PROMPTS.md` (entrées 310 à 312) sur `feat/vue-globale-kpi-themes` avec le message `docs: mise à jour historique des prompts (v13 Excel et recette des 3 écrans)`.
2. **Dernières vérifications automatiques** :
   - Sur la base jetable en mémoire (sans toucher à la vraie base), teste les **exports Excel, CSV et PDF** du `Récapitulatif mensuel` (zéro erreur 500, colonnes alignées avec les cases cochées, fichiers non vides).
   - Confirme que `npx tsc --noEmit`, `npm run lint` et `npm run build` sont au vert.
   - Si tu trouves une erreur bloquante, arrête-toi immédiatement et préviens-moi.
3. **Migration `0065` (avant le push sur `main`)** :
   - Exécute uniquement : `node scripts/migrate.mjs 0065_audit_recapitulatif_mensuel.sql`
   - Ne lance **jamais** `npm run db:migrate`.
4. **Fusion et push sur `main`** :
   - Bascule sur `main`, fais un `git pull`, fusionne `feat/vue-globale-kpi-themes` dans `main`, puis fais `git push origin main`.
   - Ne touche pas à `.env.local`.
5. **Attente & vérification du déploiement en ligne** :
   - Vérifie le déploiement de production (via la CLI Vercel si disponible, ou en testant régulièrement l'URL de prod jusqu'à ce que `/paie` renvoie `404` et que le nouveau code soit bien actif).
   - Si tu ne peux pas confirmer que le déploiement est bien terminé en ligne, arrête-toi là et préviens-moi avant de lancer la `0064`.
6. **Migration `0064` (uniquement après confirmation que le nouveau code est en ligne)** :
   - Exécute uniquement : `node scripts/migrate.mjs 0064_retrait_paie.sql`

Termine par un court bilan : résultat des exports, migration `0065`, hash du commit poussé sur `main`, statut du déploiement en ligne, et résultat de la migration `0064`.
`````

**Résumé :**
Exports Excel, CSV et PDF du récapitulatif testés sur base jetable, types, lint et build au vert ; migration 0065 appliquée, `main` poussée (`e8e11c2`), déploiement Vercel confirmé.
Migration 0064 appliquée ensuite : 5 tables de la Paie simulée supprimées, journal d'audit intact ; aucun code modifié.

## 314. 2026-12-28 — Points de suspension dans le PDF de la Vue globale

**Auteur :** Maxime

`````text
Oui, corrige le caractère « … » dans le PDF (remplace-le par trois points ASCII `...` ou un libellé complet sans troncature) et commite ce correctif avec l'entrée 313 de `HISTORIQUE_PROMPTS.md` en local (pousse sur `main` uniquement si `tsc`, `lint` et `build` passent au vert).
`````

**Résumé :**
`src/modules/vue-globale/composants/pdf.ts` : « … » devient « ... » dans les PDF du récapitulatif mensuel et du tableau de bord, au lieu de « ? ».
PDF généré et relu, `tsc`, `lint` et `build` au vert ; commité avec l'entrée 313, puis poussé sur `main`.

## 315. 2026-12-28 — Vue globale : date du récapitulatif, accès des managers et boutons principaux

**Auteur :** Maxime

`````text
Fais une passe de correction et de cohérence sur `Vue globale`, `GTA` et les styles de boutons principaux, sur une nouvelle branche dédiée (`fix/ux-vue-globale-manager-boutons`), sans `git push`.

### 1. Corriger le bug de date dans `Vue globale > Récapitulatif mensuel`
- Quand le sélecteur affiche **`décembre 2026`**, le titre du tableau affiche **`Variables de décembre 2025`**. Corrige ce décalage d'année (vérifie le parsing de date / fuseau horaire UTC sur le titre et les exports) pour que le titre et les exports correspondent toujours exactement au mois sélectionné.

### 2. Harmoniser les boutons principaux (design system)
- Homogénéise la classe de bouton primaire (dégradé/bleu signature « Aurore Numérique ») sur les actions principales qui apparaissent actuellement ternes ou incohérentes, en particulier :
  - `Vue globale > Récapitulatif mensuel` : boutons d'export (`Excel`, `CSV`, `PDF`) clairement hiérarchisés (au moins l'action principale bien visible).
  - `GTA > Espace Expert / Manager` : bouton lien `Récapitulatif mensuel →`.
  - Aligne la cohérence entre les boutons d'action principaux (bleu plein vs dégradé signature) sur `GTA`, `Vue globale`, `Entretiens` et `Formation` sans toucher aux actions secondaires (`Annuler`, `Effacer les filtres`, `Tout décocher`).

### 3. Séparation nette `GTA` (opérationnel) vs `Vue globale` (stats & exports) + accès `MANAGER`
- **Dans `GTA > Espace Manager`** :
  - Retire le bloc dupliqué `Récapitulatif mensuel des variables` et ses anciens boutons `Exporter PDF` / `Exporter CSV`.
  - Renomme l'onglet `Variables & soldes` en **`Soldes & régularisations`** (aligné avec `Espace Expert`), en gardant uniquement la régularisation manuelle et l'historique, plus un bouton **`Récapitulatif mensuel →`** redirigeant vers `/vue-globale?onglet=recapitulatif`.
- **Dans `Vue globale` (accès `MANAGER`)** :
  - Ouvre l'entrée `Vue globale` dans la barre latérale aux comptes **`MANAGER`** (ayant au moins un subordonné direct `id_manager`).
  - Restreins strictement leurs onglets côté serveur :
    - **`Récapitulatif mensuel`** : visible, **limité strictement à leur équipe directe** (`id_manager = utilisateur connecté`), avec exports Excel / CSV / PDF tracés et filtrés sur ce même périmètre.
    - **`Tableau de bord`** : visible, avec uniquement les indicateurs autorisés (pas de données confidentielles hors périmètre).
    - **`Import en masse`** et **`Export de données`** : **strictement interdits** aux `MANAGER` (réservés `RH` / `RH_ADMIN`).
- Mets à jour `fichesUtilisation` (`gta`, `vue-globale`, `sirh`), leurs miroirs `docs/`, la recherche globale (`Ctrl + K` : retire aussi le mot-clé `paie` sur `Récapitulatif mensuel` si ce n'est plus souhaité) et ajoute l'entrée dans `HISTORIQUE_PROMPTS.md`.

Termine par `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run test:migrations` et `npm run test:assistant`, puis affiche le bilan avant de commiter ou pousser.
`````

**Résumé :** Récapitulatif mensuel : titre et exports toujours sur le mois choisi ; Vue globale ouverte aux managers d'une équipe (récapitulatif et tableau de bord limités à leurs subordonnés directs, import et export fermés) ; Espace Manager de la GTA réduit à « Soldes & régularisations ».
Fichiers : `src/core/auth/equipe.ts`, menu, recherche et registre des visites, `src/modules/vue-globale/`, `src/modules/gta/` (4 composants retirés), boutons de `formation` et `entretiens`, workflows, fiches et miroirs, `CLAUDE.md`, `README.md`, test de l'assistant.

## 316. 2026-12-28 — Validation, commit et fusion dans main de l'accès manager à la Vue globale

**Auteur :** Maxime

`````text
Oui, c'est validé (y compris les choix sur le tableau de bord des managers et des directeurs). Commite tous ces changements sur `fix/ux-vue-globale-manager-boutons` avec un message clair (ex. `fix(ux): date du récapitulatif, boutons principaux, accès manager Vue globale`), puis fusionne dans `main` et pousse sur GitHub (`git push origin main`).
`````

**Résumé :** Lot 315 validé, choix sur le tableau de bord des managers et des directeurs compris, puis commité sur `fix/ux-vue-globale-manager-boutons`.
Branche fusionnée dans `main` et poussée sur GitHub ; aucun code modifié en plus, seule cette entrée est ajoutée.

## 317. 2026-12-28 — Vue globale : cases vides à l'ouverture, export du mois, catégories du tableau de bord

**Auteur :** Naoufel

**Prompt :**

`````text
Fais les 3 ajustements suivants dans le module "Vue globale" (écrans Import, Export et Tableau de bord) :

### 1. Import & Export : aucun critère présélectionné à l'ouverture
- Sur les pages **Import** et **Export**, au chargement initial de la page, **aucun critère optionnel** (Nom, Prénom, etc.) ne doit être coché par défaut.
- Conserve uniquement la clé obligatoire **`Matricule`** cochée et verrouillée (comme déjà en place).
- Toutes les autres cases démarrent décochées (avec les boutons *Tout sélectionner* / *Tout désélectionner* toujours fonctionnels).

### 2. Export : sélection Année / Mois & export sans sélection manuelle de salariés
- Sur l'écran **Export**, juste **à droite du filtre multi-sélection des catégories**, ajoute deux sélecteurs :
  - **Année** (ex. année en cours par défaut)
  - **Mois** (Janvier à Décembre, mois en cours par défaut)
- **Nouvelle règle d'export :**
  - Le bouton **« Exporter »** devient **actif et utilisable** dès qu'au moins une catégorie/colonne (en plus de Matricule) est cochée, **même si aucun salarié n'est sélectionné** dans la liste de droite.
  - **Si aucun salarié n'est sélectionné manuellement :** l'export inclut automatiquement **tous les salariés présents sur le mois et l'année choisis**, y compris ceux qui ont une **sortie au cours de ce mois** (c.-à-d. `date_embauche <= fin du mois` ET (`date_fin` vide OU `date_fin >= début du mois`)).
  - Si des salariés sont sélectionnés manuellement dans la colonne de droite, conserve le comportement actuel (exporter uniquement ceux-là).

### 3. Tableau de bord : filtre des indicateurs par catégories (même menu déroulant qu'Import/Export)
- Sur l'écran **Tableau de bord**, réutilise le même **menu déroulant multi-sélection** que sur Import et Export pour regrouper et filtrer les **indicateurs par catégorie**.
- **Affichage dynamique :** seules les **catégories sélectionnées** dans le menu déroulant s'affichent à l'écran, permettant ensuite de **cocher les indicateurs** souhaités à l'intérieur de ces catégories (en conservant la synchronisation URL, les types de graphiques SVG et les exports PDF / Excel / CSV existants).

Ne casse aucune règle de droit d'accès, de filtre URL ni de journalisation existante. À la fin, fais-moi un court résumé des fichiers modifiés.
`````

**Résumé :**
Import et export : plus aucune case précochée hors matricule (`configImportMasse.ts`, `SelecteurColonnes.tsx`) ; export : année et mois, et sans salarié choisi tous les présents du mois (`ExportMasse.tsx`, `presentsDuMois`).
Tableau de bord : liste des catégories (`themes` dans l'adresse, `ChoixKpis.tsx`), avec le même composant qu'à l'import et à l'export (`src/core/navigation/FiltreCategories.tsx`) ; fiches et assistant à jour. Aucune migration.

## 318. 2026-12-28 — Export : dates de début et de fin, salariés ayant les critères cochés

**Auteur :** Naoufel

**Prompt :**

`````text
Fais les 2 ajustements suivants sur l'écran "Export" du module "Vue globale" :

### 1. Remplacer les sélecteurs Année / Mois par Date de début / Date de fin
- Juste à droite du menu déroulant multi-sélection des catégories, **retire** les deux sélecteurs `Année` et `Mois`.
- **Remplace-les** par deux champs de saisie de date :
  - **Date de début**
  - **Date de fin**
- **Comportement par défaut / plage libre :** permet de filtrer aussi bien sur un mois précis que sur toute une année (ou n'importe quelle période personnalisée).
- **Règle de présence sur la période (quand aucun salarié n'est sélectionné manuellement) :** sélectionne les salariés présents sur l'intervalle `[date_debut, date_fin]` (c.-à-d. `date_embauche <= date_fin` ET (`date_fin_contrat` vide OU `date_fin_contrat >= date_debut`)).

### 2. Export sans salarié sélectionné : ne retourner que les salariés qui possèdent les critères cochés
- Lorsqu'**aucun salarié n'est sélectionné manuellement** dans la liste de droite, ne renvoie **PAS** aveuglément tous les salariés de la période : filtre pour ne garder **QUE les salariés pour lesquels les critères/colonnes sélectionnés sont renseignés**.
- **Cas particulier important (`Sortie`) :** si la catégorie/colonne **`Sortie`** est cochée (et qu'aucun salarié n'est sélectionné manuellement), n'exporte **uniquement les salariés qui ont effectivement une sortie** (dont la date de sortie est renseignée / tombe dans la période `[date_debut, date_fin]`), en excluant les salariés non sortis.
- **Autres critères :** de façon générale, si une colonne optionnelle est cochée sans sélection manuelle de salariés, exclus les lignes où cette donnée est vide pour ne conserver que les salariés concernés par le critère.
- Si des salariés sont sélectionnés manuellement dans la liste de droite, conserve le comportement actuel (exporter les salariés sélectionnés).

Ne casse aucune règle de droit d'accès, de format Excel ni de journalisation existante. À la fin, fais-moi un court résumé des fichiers modifiés.
`````

**Résumé :**
Export de la Vue globale : « Date de début » et « Date de fin » remplacent l'année et le mois (`ExportMasse.tsx`, `periodeExport.ts`), mois en cours par défaut.
Sans salarié choisi, seuls les présents de la période dont toutes les informations cochées sont renseignées sont exportés ; « Sortie » : date de sortie dans la période (`actionsExportMasse.ts`). Fiches à jour, aucune migration.

## 319. 2026-12-28 — Export : date de début ajustée et clé « Identité »

**Auteur :** Naoufel

**Prompt :**

`````text
Fais les 2 ajustements suivants sur l'écran "Export" du module "Vue globale" :

### 1. Ajustement automatique de la date de début
- Si l'utilisateur sélectionne une **Date de fin** strictement inférieure à la **Date de début**, mets automatiquement à jour la **Date de début** pour qu'elle devienne égale à la **Date de fin**.
  - Exemple : Date de début = `01/12/2026`, l'utilisateur choisit Date de fin = `20/08/2026` → Date de début passe automatiquement à `20/08/2026`.

### 2. Clé obligatoire « Identité » (Matricule + Nom + Prénom)
- Sur l'écran **Export**, retire les cases optionnelles individuelles **`Nom`** et **`Prénom`**.
- Remplace la clé obligatoire affichée (`Matricule`) par une clé obligatoire unique et verrouillée intitulée **`Identité`** (cochée par défaut et non décochable).
- Dans le fichier Excel exporté, la clé **`Identité`** inclut systématiquement et automatiquement les 3 colonnes de base : **`Matricule`**, **`Nom`** et **`Prénom`**.
- Ne modifie pas le comportement de l'écran **Import** (sauf si le sélecteur est partagé, auquel cas conditionne le renommage/regroupement à l'écran **Export** uniquement).

À la fin, fais-moi un court résumé des fichiers modifiés.
`````

**Résumé :**
Export de la Vue globale : une date de fin antérieure au début ramène le début à la même date (`ExportMasse.tsx`).
Clé obligatoire « Identité » (matricule, nom, prénom), à l'export seulement (`SelecteurColonnes.tsx`, `reglesImportMasse.ts`, `actionsExportMasse.ts`) ; import inchangé, fiches à jour.

## 320. 2026-12-28 — Parcours : Intégration, ajustements d'Embauche et « Mon espace »

**Auteur :** Naoufel

**Prompt :**

`````text
Implémente le sous-onglet "Intégration" dans le module "Parcours" (src/modules/parcours/), les ajustements demandés sur "Embauche", et le sous-onglet "Mon espace" côté salarié.
Pour limiter les conflits Git avec le travail de Maxime sur "Embauche", crée des fichiers dédiés pour l'Intégration (composants/Integration*.tsx, donnees/integration.ts, donnees/actionsIntegration.ts) et ne modifie "Embauche" que sur les champs explicitement demandés.

### 1. Base de données & Migration (numéro réservé : 0064)
- Utilise exclusivement le numéro de migration `0064`.
- Crée les tables nécessaires au suivi d'intégration :
  - Checklist d'arrivée & matériel par salarié (libellé, statut, date de remise, coché par RH ou salarié, horodatage de validation).
  - Entretiens de période d'essai (type : mi-parcours / fin -14j / renouvellement -21j, date prévue, créneau matin/après-midi, statut de validation manager, date validée).
  - Journée d'intégration (date, créneau, attribuée au planning).
- Si tu ajoutes de nouvelles actions dans le journal d'audit, déclare-les proprement sans casser les anciennes migrations.

### 2. Ajustements sur « Parcours > Embauche »
- **Section Protection sociale :** ajoute le bloc / les champs de protection sociale dans le formulaire d'embauche (en plus d'Identité et Contrat).
- **Date d'ancienneté :**
  - En plus de **`Date d'arrivée`**, ajoute le champ **`Date d'ancienneté`**.
  - Par défaut, `Date d'ancienneté` est automatiquement égale à `Date d'arrivée`.
  - Elle reste **modifiable manuellement** et alimentera la date d'ancienneté manuelle de la partie **Contrat (ADP)**.
- **Calcul automatique de la période d'essai :**
  - Vérifie si le calcul automatique existe déjà ; s'il n'existe pas ou est incomplet, implémente-le lors de la création de l'embauche selon le type de contrat et la catégorie (Ouvrier/Employé, TAM, Cadre, etc.).

### 3. Onglet « Parcours > Intégration » (Vue principale RH)
- Affiche la **liste paginée des salariés dont la période d'essai est en cours** (tableau avec Identité, Matricule, Type de contrat, Service / Manager, **Date de fin de période d'essai**).
- Ajoute une **recherche instantanée** par *Nom*, *Prénom* ou *Matricule*.
- Ajoute un bouton **« Renouveler la période d'essai »** :
  - **Règle légale stricte :** disponible et accepté (côté interface ET côté Server Action) **uniquement pour les CDI**. Bloquer/masquer pour tout contrat non-CDI (CDD, apprentissage, professionnalisation, stage).
  - **Impact automatique :** met à jour la nouvelle date de fin de période d'essai directement côté **Contrat (ADP)** et déclenche la programmation automatique du **3e entretien** (voir point 5).
- Au clic sur un salarié dans la liste, ouvre sa **fiche de suivi d'intégration**.

### 4. Fiche d'intégration : Checklist d'arrivée & Journée d'intégration
- **Liste d'éléments par défaut** pour chaque nouvel arrivant :
  - `Badge`
  - `PC`
  - `Accès`
  - `Souris`
  - `Casque`
  - `EPI`
- Pour chaque élément :
  - **Statut** (ex. *En attente*, *À commander*, *Prêt*, *Remis*).
  - **Checkbox / statut « À commander »**.
  - **Champ « Remis le »** (date de remise).
- **Journée d'intégration :**
  - Intègre une ligne dédiée **« Journée d'intégration »** dans la checklist avec un sélecteur de date (en affichant la visibilité sur le planning du salarié).
  - Une fois la date saisie, elle est **attribuée automatiquement** au planning du salarié et déclenche une **alerte verte**.

### 5. Entretiens de période d'essai & Automatisation Planning / Alertes
- **Exclusion stricte :** pour les contrats **CDD**, **aucun** entretien de période d'essai n'est programmé.
- **Dates calculées automatiquement (hors CDD) :**
  1. **1er entretien (mi-parcours) :** à la **moitié de la période d'essai**. Si cette date tombe un samedi ou un dimanche, décale automatiquement au **1er jour ouvré suivant (lundi)**.
  2. **2e entretien :** **14 jours avant la fin** de la période d'essai.
  3. **3e entretien (en cas de renouvellement CDI uniquement) :** **21 jours avant la nouvelle fin** de la période d'essai.
- **Planning (demi-journée) :**
  - Chaque rendez-vous est positionné sur une **demi-journée** (*Matin* ou *Après-midi*) sur le planning du **manager** et du **salarié**.
- **Circuit de validation & Alertes :**
  1. À la création : envoi d'une **alerte orange** au **manager** pour qu'il valide ou modifie la date/le créneau de l'entretien.
  2. Une fois **validé par le manager** :
     - Le rendez-vous est **attribué automatiquement** sur le planning du **salarié**.
     - Envoi d'une **alerte verte** côté **RH** (confirmation de la validation manager) et confirmation de la journée d'intégration si saisie.

### 6. Côté Salarié : « Mon dossier > Mon espace »
- Ajoute un sous-onglet **`Mon espace`** dans **`Mon dossier`** (menu Profil).
- Affiche la **checklist d'intégration** du salarié (synchronisée en temps réel avec celle du RH dans `Parcours > Intégration`).
- Le salarié peut **cocher / valider** les éléments qu'il a bien reçus ou réalisés : la mise à jour se reflète immédiatement côté RH et côté salarié.
- **Tableau récapitulatif en bas de page :** une fois qu'un élément est coché/validé, il vient se répertorier dans un **tableau d'historique en bas de page** (élément, statut, date de remise / validation, validé par).

### 7. Droits & Compte-rendu
- Respecte strictement les droits existants (RH sur `Parcours > Intégration`, Manager uniquement sur ses collaborateurs directs pour la validation des entretiens, Salarié uniquement sur son propre `Mon espace`).
- Ne touche pas à l'onglet `Sortie`.
- À la fin, fais-moi un court résumé des fichiers créés/modifiés et de ce que contient la migration `0064` (sans l'appliquer sur la base partagée sans mon accord).
`````

**Résumé :**
Parcours : liste et fiche d'intégration (checklist, journée, entretiens validés par le manager, renouvellement d'un CDI), protection sociale et ancienneté dans Embauche, essai calculé selon le contrat (ADP).
« Mon dossier > Mon espace », rendez-vous dans « Mon planning » (GTA), alertes, export RGPD, fiches et docs ; migration 0064_parcours_integration.sql, appliquée le 2026-12-28 après accord.

## 321. 2026-12-28 — Embauche : Mutuelle et Prévoyance sur 2 lignes, recette d'Intégration

**Auteur :** Naoufel

**Prompt :**

`````text
Fais l'ajustement suivant puis exécute une recette complète des points non encore vérifiés :

### 1. Ajustement dans « Parcours > Embauche »
- Dans la section **Protection sociale** du formulaire d'embauche, sépare **Mutuelle** et **Prévoyance** sur **2 lignes distinctes** (au lieu d'une seule ligne commune).
- Assure-toi que l'enregistrement, la validation et l'affichage restent identiques et propres.

### 2. Recette complète (vérification code + tests / base)
Exécute et vérifie de façon concrète (lecture du code, requêtes/contrôles en base, tests unitaires ou d'intégration / simulation des actions si possible) chacun des points suivants, puis fais-moi un rapport clair ✅ / ❌ avec le détail des preuves ou des bugs trouvés :

1. **Embauche — Calcul automatique de la période d'essai** : vérifie qu'elle est calculée automatiquement à la création de l'embauche selon le type de contrat et la catégorie professionnelle.
2. **Parcours > Intégration (RH)** :
   - Liste paginée affichant uniquement les salariés dont la période d'essai est en cours (avec date de fin de période d'essai).
   - Recherche instantanée par Nom, Prénom, Matricule.
   - Bouton « Renouveler la période d'essai » accessible et accepté côté serveur **uniquement pour les CDI** (bloqué/masqué pour CDD, apprentissage, pro, stage).
   - Mise à jour automatique de la nouvelle date de fin côté Contrat (ADP) lors du renouvellement.
3. **Checklist d'arrivée & Journée d'intégration** :
   - Présence des 6 éléments par défaut (`Badge`, `PC`, `Accès`, `Souris`, `Casque`, `EPI`) avec Statut, option « À commander » et date « Remis le ».
   - Journée d'intégration : la saisie de la date l'attribue automatiquement au planning visible du salarié et déclenche une **alerte verte**.
4. **Salarié — « Mon dossier > Mon espace »** :
   - Sous-onglet présent dans `Mon dossier` et synchronisé en temps réel avec le RH (`Parcours > Intégration`).
   - Cocher un élément côté salarié met immédiatement à jour la vue RH.
   - Tableau d'historique en bas de page répertoriant les éléments cochés/validés.

### 3. Rapport attendu
Présente le résultat sous forme de tableau synthétique :
`Point testé | Statut (OK / KO / À corriger) | Détail / Fichier vérifié`
Et si tu repères un bug ou un oubli sur un point **KO**, signale-le clairement sans modifier d'autres modules sans mon accord.
`````

**Résumé :**
`NouvelleEmbauche.tsx` : Mutuelle et Prévoyance sur deux lignes distinctes ; recette d'Embauche, Intégration, planning et « Mon espace » dans une transaction annulée.
Corrigé pendant la recette (Parcours) : la liste d'Intégration se relit aussi toute seule (`Integration.tsx`), noms des valideurs sans majuscules (`integration.ts`).

## 322. 2026-12-28 — Fin de période d'essai reportée au jour ouvré suivant

**Auteur :** Naoufel

**Prompt :**

`````text
Non il doit finir le jour ouvré suivant
`````

**Résumé :**
Fin d'essai calculée (embauche, contrat, import, renouvellement) reportée au jour ouvré suivant si elle tombe un week-end, un jour férié ou une fermeture : `reglesContrat.ts` et `finEssai.ts` (ADP).
Calendrier de la GTA lu par `src/workflows/jours-ouvres.ts` ; fiches d'utilisation, documentation et `CLAUDE.md` à jour.

## 323. 2026-12-29 — Contrats de travail et avenants en PDF, suivi de signature, Suivi des documents

**Auteur :** Naoufel

**Prompt :**

`````text
Implémente la génération automatique des contrats de travail et avenants (avec modèles Word modifiables et génération PDF), le suivi de signature dans "Parcours > Intégration", et l'amélioration de "Communication > Suivi des documents".

### 1. Base de données & Migration (numéro réservé : 0065)
- Utilise exclusivement le numéro de migration `0065`.
- Crée les tables nécessaires pour :
  - **Modèles Word** (`modeles_documents`) : type (`contrat_cdi`, `contrat_cdd`, `avenant_temps_travail`), nom du fichier, contenu/chemin de stockage, auteur et date de dernière mise à jour.
  - **Documents générés & suivi de signature** (`documents_generes`) : salarié, type de document, période de contrat / avenant lié, fichier PDF généré, statut (`En attente`, `Envoyé pour signature`, `Reçu / Signé`), date de génération, généré par (nom & prénom), date de signature.
- Si tu ajoutes de nouvelles actions dans le journal d'audit, déclare-les proprement sans casser les anciennes migrations.

### 2. Paramétrage > Sous-onglet « Document » (Modèles Word)
- Ajoute un sous-onglet **`Document`** dans le module **`Paramétrage`** (avec le même visuel horizontal que les autres onglets).
- Affiche la liste des **3 modèles Word (.docx)** par défaut (hors Apprentissage / Professionnalisation — exclus car Cerfa) :
  1. **Contrat de travail — CDI**
  2. **Contrat de travail — CDD**
  3. **Avenant — Changement de temps de travail**
- Pour chaque modèle :
  - **Télécharger (.docx)** : permet de récupérer le modèle Word actuel (avec un modèle de base propre pré-généré contenant des balises dynamiques ex. `{{entreprise_raison_sociale}}`, `{{entreprise_siret}}`, `{{salarie_nom}}`, `{{salarie_prenom}}`, `{{signataire_nom_prenom}}`, etc.).
  - **Importer / Remplacer (.docx)** : permet de réimporter le fichier Word modifié qui servira pour toutes les générations suivantes.
  - Affiche un petit encart / aide listant les **variables disponibles** utilisables dans les Word.

### 3. Génération PDF à la fin de l'Embauche ou d'un Avenant
- **Source des données :**
  - **Entreprise :** reprend tous les champs de la fiche `Paramétrage > Entreprise` (raison sociale, forme juridique, SIREN, SIRET, secteur d'activité, code NAF, convention collective, typologie PME, adresse du siège, code postal, ville).
  - **Salarié & Contrat :** reprend les infos de l'embauche / de l'avenant (identité, adresse, type de contrat, poste, dates, rémunération, durée/temps de travail, période d'essai, etc.).
  - **Représentant de l'entreprise (signataire) :** renseigne automatiquement le **Nom et Prénom de l'utilisateur / compte connecté** qui génère le document.
- **Déclenchement :**
  - **Fin d'embauche** (uniquement `CDI` et `CDD` — pas d'apprentissage ni de professionnalisation) : une fois l'embauche validée, affiche une confirmation proposant un bouton **« Générer le contrat de travail »**.
  - **Avenant changement de temps de travail** (uniquement ce motif) : une fois l'avenant validé, propose un bouton **« Générer l'avenant »**.
- **Sortie :** fusionne les données dans le modèle `.docx` actif, convertit/génère le document final en **PDF** et l'enregistre dans `documents_generes`.

### 4. Suivi dans « Parcours > Intégration » & Stockage « Mes documents »
- Dans **`Parcours > Intégration`** (fiche d'intégration du salarié), pour les salariés ayant un contrat ou un avenant généré :
  - Ajoute les lignes correspondantes (**Contrat de travail** / **Avenant changement de temps de travail**) dans le suivi.
  - Ajoute le statut / suivi de signature : **`Envoyé pour signature`** / **`Reçu`** (avec action pour marquer comme reçu/signé + import du PDF signé si besoin).
- **Archivage automatique :** une fois le document marqué comme **signé / reçu**, il est automatiquement stocké et visible côté salarié dans **`Mon dossier > Mes documents`**.

### 5. Amélioration « Communication > Suivi des documents »
- Ajoute une **barre de recherche de salarié** (par Nom, Prénom ou Matricule) dans `Communication > Suivi des documents`.
- Une fois un salarié sélectionné, affiche clairement la **liste de ses documents** regroupés ou filtrables par statut :
  - **En attente**
  - **Refusé**
  - **Validé**
- Affiche la **date d'expiration** à côté de chaque document (si renseignée).
- Ajoute un bouton **« Relancer »** sur les documents en attente ou refusés : au clic, cela envoie une **notification / alerte orange** directement au salarié.

### 6. Droits & Compte-rendu
- Respecte les droits existants (RH / Admin sur `Paramétrage > Document`, `Parcours > Intégration` et `Communication > Suivi des documents`).
- À la fin, fais-moi un court résumé des fichiers créés/modifiés et de ce que contient la migration `0065` (sans l'appliquer sur la base partagée sans mon accord).
`````

**Résumé :**
Paramétrage > « Document » (3 modèles Word, variables, aperçu), génération en PDF après l'embauche ou un avenant de temps de travail, suivi de signature dans Parcours > Intégration et rangement dans « Mes documents » (`documents_generes`, ADP).
« Suivi document » : recherche d'un salarié, documents par statut, date d'expiration et relance ; migration `0065_documents_contractuels.sql` appliquée le 2026-12-29 ; fiches, recherche globale et `CLAUDE.md` à jour.

## 324. 2026-12-29 — Recette complète du lot Contrats, avenants et Suivi des documents

**Auteur :** Naoufel

**Prompt :**

`````text
Exécute une recette technique et fonctionnelle complète sur tout le lot "Contrats, Avenants & Suivi des documents" (migration 0065) que tu viens d'implémenter.
Vérifie chaque point concrètement dans le code, la structure BDD et via des tests/simulations d'actions si possible, sans modifier d'autres modules sans mon accord.

### Points à tester et vérifier

1. **Migration `0065` & BDD**
   - Présence et validité des tables `modeles_documents` et `documents_generes` (ainsi que des nouvelles actions d'audit si ajoutées).
   - Aucune régression sur les migrations précédentes (`0063`, `0064`).

2. **Paramétrage > Sous-onglet « Document » (Modèles Word)**
   - Présence de l'onglet horizontal **`Document`** dans `Paramétrage` (droits RH / Admin respectés).
   - Affichage exact des **3 modèles Word (.docx)** : `Contrat CDI`, `Contrat CDD`, `Avenant changement de temps de travail` (absence d'Apprentissage et Professionnalisation).
   - Téléchargement `.docx` fonctionnel (avec variables dynamiques présentes) + réimport/remplacement d'un modèle `.docx` opérationnel.
   - Affichage de l'aide listant les variables utilisables.

3. **Génération PDF (Fin d'embauche & Avenant)**
   - **Fin d'embauche :** bouton **« Générer le contrat de travail »** affiché uniquement après validation d'une embauche **CDI ou CDD** (absent pour Apprentissage / Pro).
   - **Avenant :** bouton **« Générer l'avenant »** affiché uniquement après validation d'un avenant de **changement de temps de travail**.
   - **Contenu du PDF généré :** vérifie l'injection effective des champs de `Paramétrage > Entreprise`, des données du salarié/contrat, et du **Nom + Prénom du compte connecté** comme signataire employeur.

4. **Parcours > Intégration & Archivage « Mes documents »**
   - Le contrat ou l'avenant généré apparaît automatiquement dans la fiche d'intégration du salarié (`Parcours > Intégration`) avec les statuts **`Envoyé pour signature`** / **`Reçu`**.
   - Action pour marquer le document comme signé/reçu : vérifie qu'il est bien archivé et visible automatiquement côté salarié dans **`Mon dossier > Mes documents`**.

5. **Communication > Suivi des documents**
   - Recherche de salarié par **Nom**, **Prénom** ou **Matricule**.
   - Affichage des documents du salarié sélectionnés par statut (**`En attente`**, **`Refusé`**, **`Validé`**) avec leur **date d'expiration** à côté.
   - Bouton **« Relancer »** disponible sur les documents en attente ou refusés : vérifie qu'il déclenche bien une **notification / alerte orange** côté salarié.

6. **Qualité & Non-régression**
   - Vérifie qu'il n'y a aucune erreur TypeScript / ESLint / build sur les fichiers créés ou modifiés.

### Format du rapport attendu
Présente le résultat sous forme de tableau synthétique :
`# | Point testé | Statut (OK / KO / À corriger) | Détail / Preuve (fichier, test, ligne)`

Liste ensuite clairement les éventuels bugs ou oublis repérés sur les points **KO**, avec ta proposition de correctif avant toute modification supplémentaire.
`````

**Résumé :**
Recette en transaction annulée et à l'écran (envois interceptés), sans modification du code ni de la base.
À corriger, en attente d'accord : civilité imprimée sous son code, secteur d'activité et typologie PME absents des modèles d'origine, contrat non signé signalé « modifié » à tort après un avenant.

## 325. 2026-12-29 — Correctifs de la recette Contrats et avenants

**Auteur :** Naoufel

**Prompt :**

`````text
Applique les correctifs
`````

**Résumé :**
ADP (`contractuels.ts`, `actionsContrats.ts`) : civilité imprimée « M. » / « Mme » ; un avenant enregistré ou annulé ne signale plus le contrat non signé comme modifié.
Paramétrage (`origine.ts`) : secteur d'activité et typologie PME dans les 3 modèles d'origine, convention collective dans l'avenant.

## 326. 2026-12-29 — Certificat de travail automatique à la sortie et à J-7

**Auteur :** Naoufel

**Prompt :**

`````text
Implémente la génération automatique du **Certificat de travail** en PDF en cas de sortie du salarié, en t'appuyant sur le système de modèles et de documents déjà mis en place (`Paramétrage > Document`, `documents_generes`, `parcours_sorties`, `Mon dossier > Mes documents`).

### 1. Modèle & Structure du PDF (reprendre la mise en page exacte)
Reproduis proprement la structure suivante (en utilisant les données de `Paramétrage > Entreprise` et du dossier salarié) :
- **Titre centré :** `CERTIFICAT DE TRAVAIL`
- **Bloc EMPLOYEUR :** Raison sociale, Adresse du siège, Code postal & Ville.
- **Bloc SALARIÉ :** `Nom`, `Prénom`, `Adresse` (voie + code postal + ville).
- **Phrase de présence :** `A été salarié de notre société du JJ/MM/AAAA au JJ/MM/AAAA` (du début de la séquence continue d'embauche à la date de fin de contrat).
- **Tableau à 2 colonnes :**
  - `Périodes` | `Emplois successivement occupés`
  - Liste chronologique de toutes les périodes de contrat et intitulés de poste occupés sur la séquence.
- **Paragraphe de portabilité (CONDITIONNEL STRICT — voir point 2) :**
  > `{NOM}, {Prénom} bénéficie, à compter de la date de cessation de son contrat de travail, du maintien à titre gratuit de ses garanties santé et prévoyance prévues par le contrat de prévoyance conclu par l'entreprise (article L. 911-8 du Code de sécurité sociale).`
  > `Cette couverture s'étendra pendant toute la durée d'indemnisation du chômage de l'ancien salarié, dans la limite de la durée de son dernier contrat de travail (ou de ses derniers contrats de travail consécutifs dans l'entreprise), sans pouvoir excéder 12 mois.`
  > `Les garanties maintenues au titre de cette portabilité seront identiques à celles en vigueur dans l'entreprise et seront applicables dans les mêmes conditions à ses ayants droit, sous réserve qu'ils en bénéficiaient effectivement à la date de la cessation du contrat.`
- **Bloc signature en bas à droite :**
  - `Fait à {VILLE_ENTREPRISE}, le {DATE_DE_SORTIE}`
  - `{Nom Prénom}` du compte connecté (ou du signataire / RH) et son `Intitulé de poste` / fonction.

*(Ajoute également le modèle `certificat_travail` dans `Paramétrage > Document` s'il n'y est pas encore, afin qu'il reste téléchargeable/modifiable comme les autres.)*

### 2. Règle conditionnelle stricte sur la portabilité (L. 911-8)
Le paragraphe de portabilité ne doit être **inclus dans le PDF QUE SI** les **2 conditions** suivantes sont réunies :
1. Le motif de sortie **n'est PAS** une **`Démission`** (ex. inclus pour Licenciement, Rupture conventionnelle, Fin de CDD/apprentissage, etc. ; exclu pour Démission).
2. Le salarié est **adhérent** à la **mutuelle / prévoyance** lors de sa sortie (vérifie la section Protection sociale du dossier salarié).
- Si l'une de ces deux conditions n'est pas remplie, **masque complètement** les 3 phrases de portabilité (aucun espace vide disgracieux).

### 3. Les 2 déclencheurs automatiques
1. **Sortie manuelle (`Parcours > Sortie` ou import de masse) :**
   - Dès qu'une sortie est enregistrée manuellement (ou importée), génère automatiquement le **Certificat de travail** en PDF et l'ajoute directement dans **`Mon dossier > Mes documents`** du salarié (et dans `documents_generes`).
   - En cas d'annulation d'une sortie future, supprime / annule le certificat de travail associé.
2. **Fin de CDD ou Contrat d'apprentissage arrivant à son terme (J-7) :**
   - Mets en place une tâche planifiée / job automatique (ex. vérification quotidienne côté serveur ou endpoint cron idempotent) qui détecte les contrats **`CDD`** et **`Apprentissage`** dont la date de fin arrive dans **7 jours (1 semaine avant le terme)**.
   - Génère automatiquement le **Certificat de travail** PDF (en évitant tout doublon si déjà généré pour cette période de contrat) et le dépose dans **`Mon dossier > Mes documents`** du salarié.

### 4. Qualité & Compte-rendu
- Respecte les droits d'accès existants (seul le salarié concerné et les RH peuvent consulter/télécharger son certificat).
- Vérifie qu'il n'y a aucune erreur TypeScript / build.
- À la fin, fais-moi un court résumé des fichiers créés/modifiés et explique comment tester le job J-7 pour les CDD / apprentissage.
`````

**Résumé :**
Parcours et ADP : certificat PDF déposé dans « Mes documents » à chaque sortie (manuelle ou importée), retiré si elle est annulée ; tâche quotidienne `/api/cron/certificats-travail` 7 jours avant le terme d'un CDD ou d'une alternance.
Paramétrage > Document : 4e modèle Word, tableau des emplois et passage conditionnel sur la portabilité ; migration `0066_certificats_travail.sql`, `vercel.json`, fiches et documentation.

## 327. 2026-12-29 — Recette complète : certificat, contrats et avenants, Parcours et Vue globale

**Auteur :** Naoufel

**Prompt (reçu coupé à « Rupture anticipée ») :**

`````text
Exécute une recette technique et fonctionnelle complète sur l'ensemble des fonctionnalités récemment développées qui n'ont pas encore été validées.
Vérifie chaque point concrètement dans le code, la base de données et via des tests/simulations d'actions, sans modifier d'autres modules sans mon accord.

### 1. Certificat de travail (PDF & Automatisations)
- Modèle `certificat_travail` présent dans `Paramétrage > Document` (téléchargeable / modifiable).
- Structure du PDF conforme (titre centré `CERTIFICAT DE TRAVAIL`, bloc Employeur, bloc Salarié, phrase de présence, tableau 2 colonnes `Périodes` | `Emplois successivement occupés`, signature en bas à droite).
- **Portabilité L. 911-8 :**
  - Motif éligible + adhérent mutuelle/prévoyance → les 3 phrases de portabilité sont présentes.
  - Démission + adhérent → les 3 phrases sont masquées.
  - Motif éligible + non adhérent → les 3 phrases sont masquées.
- **Déclencheur sortie manuelle / import de masse :** génère le PDF dans `documents_generes` et `Mon dossier > Mes documents` ; l'annulation d'une sortie future le supprime/annule.
- **Job automatique J-7 (CDD & Apprentissage) :** détecte les fins à J-7, est idempotent (pas de doublon), et ignore les CDI / autres contrats.

### 2. Contrats, Avenants & Suivi des documents (Migration `0065`)
- Tables `modeles_documents` et `documents_generes` présentes et valides (sans régression sur `0063` et `0064`).
- `Paramétrage > Document` : 3 modèles Word (.docx) présents (`Contrat CDI`, `Contrat CDD`, `Avenant changement de temps de travail`, hors Apprentissage/Pro), téléchargement/réimport fonctionnels, aide des variables visible.
- Fin d'embauche : bouton « Générer le contrat de travail » uniquement pour CDI/CDD.
- Avenant : bouton « Générer l'avenant » uniquement pour changement de temps de travail.
- PDF généré : injection des données `Paramétrage > Entreprise`, salarié/contrat, et Nom/Prénom du compte connecté en signataire.
- Suivi dans `Parcours > Intégration` (statuts `Envoyé pour signature` / `Reçu`) et archivage automatique dans `Mon dossier > Mes documents` une fois signé.
- `Communication > Suivi des documents` : recherche par Nom/Prénom/Matricule, statuts `En attente` / `Refusé` / `Validé` avec date d'expiration, bouton `Relancer` envoyant une notification orange.

### 3. Points restants sur Parcours (Intégration / Embauche / Sortie) & Vue globale
- **Embauche :** calcul automatique de la période d'essai selon le type de contrat et la catégorie pro.
- **Intégration (RH) :** liste paginée des périodes d'essai en cours, recherche Nom/Prénom/Matricule, bouton « Renouveler la période d'essai » bloqué aux non-CDI, mise à jour auto côté Contrat (ADP).
- **Checklist & Journée d'intégration :** 6 items par défaut (`Badge`, `PC`, `Accès`, `Souris`, `Casque`, `EPI`) avec statut, `À commander`, `Remis le` ; Journée d'intégration attribuée au planning + alerte verte.
- **Mon dossier > Mon espace (Salarié) :** synchronisation temps réel avec le RH et tableau d'historique en bas de page.
- **Sortie (ajustements) :** modale sans limite de 10 salariés, sans message « précisez la recherche », motif `Rupture anticipée
`````

**Résumé :**
Recette sans modification de code : 154 contrôles sur les actions serveur dans des transactions annulées, migrations 0063 à 0066 rejouées sans effet, écrans relus dans le navigateur.
Aucun point KO ; restent signalés la portabilité en cas de retraite ou de décès, et `CRON_SECRET` à définir sur Vercel.

## 328. 2026-12-29 — Certificat de travail : pas de portabilité en cas de retraite ou de décès

**Auteur :** Naoufel

**Prompt :**

`````text
Oui, exclus-les
`````

**Résumé :**
Le passage sur la portabilité disparaît aussi du certificat en cas de départ ou mise à la retraite et de décès : `ouvrePortabilite` (`reglesSortie.ts` de Parcours), transmis à l'ADP (`certificat.ts`).
Textes du modèle Word (Paramétrage), fiches d'utilisation, miroirs `docs/` et `CLAUDE.md` à jour. Aucune migration.
