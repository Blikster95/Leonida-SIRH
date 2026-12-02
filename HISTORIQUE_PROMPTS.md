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