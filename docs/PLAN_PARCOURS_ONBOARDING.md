# Plan : module Parcours, de « Recrutement finalisé » au premier jour

> Plan rédigé et validé le 26/12/2026 (décisions D1 à D10). Lots 0 à 4 réalisés sur `feat/parcours-onboarding` et testés sur une base jetable.
> Reste à faire : appliquer `0060` et `0061` à la base commune, sur accord explicite, **avant** de déployer le code. Les § 1 à 4 décrivent l'état d'origine.

## 1. Résultat visé

1. `/parcours` (onglet « Embauche ») liste les candidats au statut « Recrutement finalisé » qui n'ont pas encore de fiche salarié.
2. Le RH clique sur « Préparer l'embauche » (formulaire prérempli) ou « Nouvelle embauche » (formulaire vide, hors Recrutement).
3. À la validation, la fiche salarié et sa première période de contrat sont créées ensemble, ou pas du tout.
4. Le RH remet au salarié un lien d'activation à usage unique ; le salarié choisit son mot de passe et accède à l'application à partir de sa date d'embauche.

## 2. Existant réutilisable

| Besoin | Existant | À ajouter |
| --- | --- | --- |
| Écran | `src/modules/parcours/pages/Parcours.tsx` : 3 onglets vides, accès RH et `RH_ADMIN` | Liste, formulaire, suivi de l'activation |
| Candidat retenu | `recrutement_candidatures` : nom, prénom, e-mail personnel, téléphone, `date_prise_poste` ; offre : poste, service, lieu, type de contrat, manager | Lecture « à embaucher » exportée par l'`index.ts` du Recrutement |
| Contrat | `valider` et `synchroniserSalarie` de l'ADP (`actionsContrats.ts`, `contrats.ts`), référentiels de services, postes et sites | Fonction de création exportée par l'`index.ts` de l'ADP |
| Protection sociale | Déclencheur `adp_protection_par_defaut_trg` : mutuelle et prévoyance standard dès l'insertion | Rien |
| Compteurs GTA | RTT / JDR calculés depuis les périodes ; lignes de récupération et de CET créées au besoin | Rien |
| Mot de passe | Hachage `scrypt`, politique de 12 caractères, blocage après 5 échecs (`src/core/auth/`) | Création du compte : aujourd'hui, seul `scripts/creer-comptes.mjs` sait le faire |
| Audit | `logSecurityEvent`, `journaliserAction` | 3 actions |

**Répartition du code** (cloisonnement) : l'écran dans `parcours`, l'écriture de la fiche dans l'ADP, l'activation dans `src/core/auth/`, et un workflow `src/workflows/embauche.ts` qui relie le tout.

**Ce que le candidat n'apporte pas** : date de naissance, salaire, classification, cycle, temps de travail, statut cadre. Les trois premières sont obligatoires en base, le RH les saisit donc. L'intitulé de l'offre est un texte libre : s'il n'existe pas dans les postes du Paramétrage, le RH choisit le bon.

## 3. Décisions à prendre

| N° | Question | Recommandation | Pourquoi |
| --- | --- | --- | --- |
| D1 | Matricule | Automatique, numéro suivant le plus élevé, non modifiable, jamais réutilisé | Aucune numérotation n'existe en base. Reprendre le numéro d'un salarié purgé mélangerait les journaux d'audit |
| D2 | E-mail professionnel | `prenom.nom@leonida.fr`, sans accent ; homonyme : `prenom.nom2`. Proposé, modifiable par le RH avant création | C'est le format des 98 fiches actuelles, et l'identifiant de connexion |
| D3 | Activation du compte | Lien à usage unique, copié par le RH et remis au salarié. Valable 7 jours à partir de l'embauche, ou de sa création si elle est plus tardive | Personne d'autre ne connaît le mot de passe. L'application n'envoie aucun e-mail, et la boîte professionnelle n'est pas encore accessible |
| D4 | Premier accès | Le jour de l'embauche, pas avant | Évite les demandes et lectures avant le contrat |
| D5 | Déclenchement | Semi-automatique : le candidat apparaît seul dans la liste, le RH complète et valide | Il manque des données obligatoires : une création automatique serait impossible ou fausse |
| D6 | Qui crée, avec quel rôle | RH et `RH_ADMIN` créent des profils `COLLABORATEUR` ; `MANAGER` et `RH_ADMIN` attribués par un `RH_ADMIN` seulement | Un RH ne doit pas pouvoir créer un administrateur |
| D7 | Embauche annulée avant l'arrivée | Bouton « Annuler l'embauche », jusqu'à la veille : supprime la fiche et garde la candidature | L'effacement RGPD refuse un salarié présent, et une sortie ne peut pas précéder le début du contrat |
| D8 | Ancien salarié qui revient | Alerte si même nom et même date de naissance ; nouvelle période sur l'ancienne fiche | Évite deux fiches pour une personne |
| D9 | Freelance | Hors de ce lot | Le contrat ADP n'accepte que CDI, CDD, alternance et stage |
| D10 | Solde de congés payés initial | 0, modifiable par le RH à la création | Voir la limite connue au § 6 |

**D3, alternative écartée** : un mot de passe temporaire serait connu du RH et demanderait en plus un écran de changement obligatoire, qui n'existe pas.

## 4. Effets de bord à éviter

| Risque constaté dans le code | Parade | Lot |
| --- | --- | --- |
| La connexion ne vérifie que la date de sortie (`PRESENT`), pas la date d'embauche | Condition `EN_POSTE` (embauche atteinte et non sorti) à la connexion, à chaque requête et en mode proxy | 0 |
| La GTA accepte une absence datée d'avant l'embauche | Refus côté serveur, brouillon compris | 0 |
| Un futur salarié compterait dans l'effectif de l'accueil et apparaîtrait dans la messagerie, le planning, l'espace Expert et la Formation | Passer ces lectures à `EN_POSTE`, une par une. Ne pas changer `PRESENT` lui-même : le Paramétrage afficherait « Sorti » pour un futur salarié | 0 |
| `npm run db:comptes` donne le mot de passe commun à toute fiche sans compte | Exclure les fiches créées par Parcours | 3 |
| Double clic, ou deux RH en même temps | Une seule embauche par candidature, garantie en base | 1 et 2 |
| Candidature rouverte ou refusée après la création de la fiche | Alerte dans Parcours ; la fiche n'est jamais supprimée toute seule | 2 |
| Date d'arrivée reportée : l'écran Contrat ne modifie pas `date_embauche` | Action « Reporter l'arrivée », qui change la fiche, la première période et la protection sociale ensemble | 1 |
| Le salaire, le temps de travail et la classification de la fiche ne sont pas remplis par la synchronisation du contrat | Les écrire à la création | 1 |

Déjà corrects, à vérifier en recette seulement : Paie et DSN, Entretiens et tableau de bord RH tiennent compte de la date de début.

## 5. Lots

Deux migrations sont nécessaires. Elles n'ajoutent que des objets : l'ancienne version de l'application continue de fonctionner. Chaque lot se teste sur une base jetable, puis se valide avant le suivant. Fiches d'utilisation, miroirs `docs/`, Ctrl + K et historique sont mis à jour dans chaque lot.

| Lot | Contenu | Migration | Validé quand |
| --- | --- | --- | --- |
| **0. Garde d'embauche** | `EN_POSTE`, refus GTA, listes et effectif | Aucune | Un salarié fictif embauché demain ne se connecte pas et n'est compté nulle part ; il l'est le jour J. Rien ne change pour les 98 fiches (aucune embauche future aujourd'hui) |
| **1. Créer un salarié** | « Nouvelle embauche », report, annulation | `0060_parcours_embauches.sql` | Fiche, contrat et protection cohérents ; deux créations simultanées donnent deux matricules ; une erreur n'enregistre rien |
| **2. Pont Recrutement** | Liste « à embaucher », préremplissage, alerte de réouverture | Aucune | Le candidat retenu passe en fiche une seule fois, depuis une candidature directe ou une cooptation |
| **3. Compte et activation** | Lien, page publique d'activation, renvoi et annulation du lien | `0061_comptes_activation.sql` | Lien expiré, déjà utilisé, remplacé ou ouvert trop tôt : refusé. Le bon lien ouvre l'accès le jour J |
| **4. Recette complète** | Parcours de A à Z, guide PDF de démonstration | Aucune | Les 3 points bloquants sont retirés du guide |

**`0060`** : numérotation des matricules (démarre après le plus élevé), unicité de l'e-mail sans tenir compte des majuscules (aucun doublon aujourd'hui), table `parcours_embauches` (salarié, numéro de candidature unique et facultatif, auteur, dates).

**`0061`** : table `comptes_activations` (empreinte du lien, jamais le lien ; expiration ; utilisation ; auteur) et 3 actions d'audit : salarié créé, lien d'activation créé, compte activé. La contrainte d'audit est aussi complétée dans `0045`, qui la repose à chaque rejeu. `comptes_acces` ne change pas : sa ligne n'est créée qu'à l'activation.

Les deux tables respectent les règles RGPD du projet : suppression en cascade avec le salarié, accès direct fermé (RLS), ajout à l'export des données personnelles.

**Mise en production, par migration** : accord explicite, contrôle préalable en lecture seule, migration, vérification, puis déploiement du code.

**Modules touchés** : `parcours`, `administration-personnel`, `recrutement` (lecture seule), `gta`, `formation`, `src/core/` (`auth`, `home`, `alertes`, `securite`) et `src/workflows/`. Ce périmètre dépasse Parcours et demande votre accord.

## 6. Hors périmètre et limite connue

- **Congés payés** : aucun calcul automatique n'alimente `solde_cp`. Un nouveau salarié reste donc à son solde initial tant qu'un RH ne le régularise pas dans la GTA. À traiter dans un chantier séparé.
- Envoi automatique d'e-mails, freelances, contenu des onglets « Sortie » et « Intégration », reprise du CV dans le dossier salarié.
