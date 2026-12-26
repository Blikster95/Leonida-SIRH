# Fiches d'utilisation du module Recrutement

Miroir lisible de `src/modules/recrutement/donnees/fichesUtilisation.ts`, source unique de la « Visite guidée » et de la base de
connaissances du futur assistant. Toute modification se fait d'abord dans ce fichier source.

## Présentation générale du module

- **Identifiant :** `recrutement`
- **Onglet :** tous
- **Où le trouver :** Menu latéral > Recrutement
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Recruter du besoin à l'embauche : demandes des managers, offres, candidatures et cooptation par les salariés.

### Prérequis

- Être connecté : la cooptation est ouverte à tous les salariés.
- Pour piloter les recrutements : appartenir à l'équipe recrutement. Le profil RH / Admin seul ne suffit pas.

### Procédures

**Suivre un recrutement du besoin à l'embauche**

1. Le manager crée une demande et l'envoie à l'équipe recrutement.
2. L'équipe recrutement valide la demande, la refuse ou demande un complément.
3. Une demande validée devient une offre, publiée puis éventuellement ouverte à la cooptation.
4. Les candidatures avancent étape par étape, jusqu'au recrutement finalisé ou au refus.

### Règles et blocages

- Les onglets affichés dépendent de vos droits réels, relus à chaque page.
- L'équipe recrutement a deux espaces, « Cooptation » et « Pilotage recrutement » ; les autres profils ont un seul rang d'onglets.
- Une adresse de pilotage ouverte sans en avoir le droit ramène à l'accueil du module.
- Selon le paramétrage, un chargé de recrutement peut être limité à son portefeuille d'offres.
- Aucune décision n'est prise par un traitement automatisé : une personne la valide toujours (RGPD, art. 22).

### Actions disponibles

- **Rechercher** : Cherche une demande, une offre ou une candidature dans votre périmètre. Managers et équipe recrutement.
- **Visite guidée** : Présente les écrans ouverts à votre compte, sans rien enregistrer.

### Questions fréquentes

**Je suis RH / Admin et je ne vois pas le pilotage. Pourquoi ?**

Il est réservé aux salariés inscrits dans l'équipe recrutement, quel que soit leur profil.

**Où arrivent les réponses de l'équipe recrutement ?**

Dans « Mes échanges », et dans les notifications de la barre du haut.

### Source des données

- Équipe recrutement et paramètres (recrutement_equipe, recrutement_parametres)
- Salariés, services et managers (collaborateurs)

### Droits d'accès

- **Collaborateur** : Offres à coopter et ses propres cooptations.
- **Manager** : En plus : demandes et recrutements de son périmètre hiérarchique, direct et indirect.
- **Manager d'un poste à pourvoir** : En plus : cooptations reçues sur ses postes.
- **Équipe recrutement** : Cooptations reçues, demandes, offres, candidatures et indicateurs.

### Visite guidée

1. **Deux espaces** (équipe recrutement (responsable ou chargé de recrutement)) : « Cooptation » réunit les recommandations des salariés. « Pilotage recrutement » réunit les demandes, les offres et les candidatures.
2. **Les onglets du Recrutement** : Seuls les onglets ouverts par vos droits sont affichés.

**Mots-clés :** recrutement, cooptation, offre, candidature, embauche, équipe recrutement

## Accueil

- **Identifiant :** `recrutement-accueil-manager`
- **Onglet :** Accueil
- **Où le trouver :** Recrutement > Accueil
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** manager qui n'appartient pas à l'équipe recrutement

**Objectif :** Voir en un coup d'œil ce qui attend votre action et où en sont vos recrutements.

### Prérequis

- Avoir le profil Manager ou au moins un collaborateur rattaché.

### Procédures

**Traiter ce qui vous attend**

1. Lisez « Ce qui attend votre action ».
2. Cliquez sur la ligne : la demande ou le poste s'ouvre.
3. Répondez, complétez ou terminez votre brouillon.

### Règles et blocages

- Une demande refusée ou à compléter attend la réponse de son auteur seul.
- Les six premiers recrutements en cours sont affichés ; les autres sont dans « Mon équipe ».

### Actions disponibles

- **Créer une demande de recrutement** : Ouvre le formulaire d'une nouvelle demande. Bouton présent sur tous vos onglets.
- **Tout le suivi de mon équipe** : Ouvre l'onglet « Mon équipe ».

### Questions fréquentes

**Pourquoi une ligne est-elle encadrée en orange ?**

Une action est attendue de votre part sur cette demande ou ce poste.

### Source des données

- Demandes (recrutement_demandes)
- Offres et candidatures (recrutement_offres, recrutement_candidatures)

### Droits d'accès

- **Manager** : Son périmètre hiérarchique, direct et indirect.

### Visite guidée

1. **Rechercher** : Retrouvez une demande, une offre ou une candidature de votre périmètre, à partir de deux caractères.
2. **Créer une demande** : Tout recrutement commence ici. Vous pourrez enregistrer un brouillon et le terminer plus tard.
3. **Ce qui attend votre action** : Demandes à compléter, refus auxquels répondre, avis à donner et brouillons à envoyer.
4. **Vos recrutements en chiffres** : Recrutements en cours, demandes en traitement par l'équipe recrutement, candidatures et actions attendues.
5. **Mes recrutements en cours** : Chaque carte donne l'étape, le chargé de recrutement et la prochaine action.

**Mots-clés :** accueil, action attendue, brouillon, recrutements en cours, manager

## Pilotage recrutement > Vue d'ensemble

- **Identifiant :** `recrutement-vue-ensemble`
- **Onglet :** Pilotage recrutement > Vue d'ensemble
- **Où le trouver :** Recrutement > Pilotage recrutement > Vue d'ensemble
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Repérer les urgences et les retards, puis lancer les actions courantes.

### Prérequis

- Appartenir à l'équipe recrutement.

### Procédures

**Commencer sa journée**

1. Lisez les compteurs, puis cliquez sur celui qui vous intéresse.
2. Ouvrez les demandes qui attendent une action.
3. Traitez les processus bloqués ou en retard.

### Règles et blocages

- Par défaut, une demande est en retard après 5 jours sans traitement, un processus ou une candidature après 10 jours. Ces seuils sont paramétrables.
- Chaque liste affiche au plus huit lignes ; le reste se trouve dans l'onglet concerné.

### Actions disponibles

- **Créer une demande** : Ouvre le formulaire d'une demande de recrutement.
- **Créer une offre** : Ouvre la création d'une offre, depuis une demande validée ou par exception.
- **Saisir une candidature** : Ouvre la saisie d'une candidature reçue hors de l'outil.

### Questions fréquentes

**Que veut dire « Offres à créer » ?**

Des demandes ont été validées, mais aucune offre n'en a encore été tirée.

### Source des données

- Demandes, offres et candidatures (recrutement_demandes, recrutement_offres, recrutement_candidatures)
- Cooptations (recrutement_cooptations)

### Droits d'accès

- **Responsable** : Tous les recrutements.
- **Chargé de recrutement** : Tous les recrutements, ou son seul portefeuille selon le paramétrage.

### Visite guidée

1. **Rechercher** : Retrouvez une demande, une offre ou une candidature, à partir de deux caractères.
2. **Actions rapides** : Créez une demande ou une offre, ou saisissez une candidature reçue par un autre canal.
3. **Ce qui reste à traiter** : Chaque compteur ouvre la liste correspondante, déjà filtrée.
4. **Demandes en attente et retards** : À gauche, les demandes qui attendent une action. À droite, les processus restés trop longtemps sans suite.

**Mots-clés :** vue d'ensemble, urgence, retard, bloqué, indicateurs, pilotage

## Pilotage recrutement > Demandes

- **Identifiant :** `recrutement-demandes`
- **Onglet :** Pilotage recrutement > Demandes
- **Où le trouver :** Recrutement > Pilotage recrutement > Demandes > Demandes des managers
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Suivre et traiter les demandes de recrutement envoyées par les managers.

### Prérequis

- Appartenir à l'équipe recrutement.

### Procédures

**Trouver une demande**

1. Choisissez un service, un manager, un statut, une priorité ou des dates.
2. Cliquez sur « Filtrer ».
3. Cliquez sur l'intitulé du poste.

### Règles et blocages

- Statuts : Brouillon, Soumise, En cours d'analyse RH, En attente de validation, Validée, Refusée, En attente de complément.
- Un brouillon n'apparaît jamais ici : seul son auteur le voit.
- Les demandes à traiter sont affichées en premier.

### Actions disponibles

- **Bloqués ou en retard seulement** : Ne garde que les lignes au-delà du seuil de retard.
- **Exporter (Excel / CSV)** : Télécharge les demandes filtrées par les champs de l'écran. L'export est tracé.
- **Créer une demande** : Ouvre le formulaire d'une demande de recrutement.

### Questions fréquentes

**Où modifier le délai de retard ?**

Dans les paramètres du recrutement ; les seuils appliqués sont rappelés au-dessus des filtres.

### Source des données

- Demandes (recrutement_demandes)
- Salariés et services (collaborateurs)

### Droits d'accès

- **Équipe recrutement** : Toutes les demandes envoyées, ou celles du portefeuille selon le paramétrage.

### Visite guidée

1. **Demandes ou processus** : Passez des demandes des managers aux processus en cours, ou ne gardez que les retards.
2. **Filtrer et exporter** : Service, manager, statut, priorité et dates se combinent. Chaque export est tracé.
3. **Les demandes** : Cliquez sur un poste pour lire la demande et la traiter. L'ouverture de la fiche est tracée : la visite ne l'ouvre pas.

**Mots-clés :** demande, besoin, statut, priorité, retard, export

## Pilotage recrutement > Demandes > Processus en cours

- **Identifiant :** `recrutement-processus`
- **Onglet :** Pilotage recrutement > Demandes > Processus en cours
- **Où le trouver :** Recrutement > Pilotage recrutement > Demandes > Processus en cours
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Suivre chaque recrutement en cours, de la demande validée à l'embauche.

### Prérequis

- Appartenir à l'équipe recrutement.

### Procédures

**Débloquer un recrutement**

1. Activez « Bloqués ou en retard seulement ».
2. Lisez la colonne « Prochaine action ».
3. Ouvrez l'offre ou ses candidatures depuis la ligne.

### Règles et blocages

- Un processus sans offre renvoie vers sa demande.
- Un processus sans action depuis le délai paramétré (10 jours par défaut) est signalé.

### Actions disponibles

- **Nombre de candidatures** : Ouvre les candidatures de l'offre.
- **Exporter (Excel / CSV)** : Télécharge les processus. L'export est tracé.

### Questions fréquentes

**Pourquoi une ligne n'a-t-elle pas d'offre ?**

La demande est validée, mais l'offre reste à créer dans l'onglet « Offres ».

### Source des données

- Demandes, offres et candidatures (recrutement_demandes, recrutement_offres, recrutement_candidatures)

### Droits d'accès

- **Équipe recrutement** : Tous les processus, ou ceux du portefeuille selon le paramétrage.

### Visite guidée

1. **Les processus en cours** : Une ligne par recrutement : étape, candidatures, urgence, ancienneté et prochaine action.

**Mots-clés :** processus, étape, prochaine action, bloqué, ancienneté

## Pilotage recrutement > Demandes > fiche d'une demande

- **Identifiant :** `recrutement-demande-fiche`
- **Onglet :** Pilotage recrutement > Demandes > fiche d'une demande
- **Où le trouver :** Recrutement > Pilotage recrutement > Demandes > intitulé du poste
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Étudier une demande, l'affecter et décider de sa suite.

### Prérequis

- Appartenir à l'équipe recrutement.
- La demande doit avoir été envoyée par son auteur.

### Procédures

**Traiter une demande**

1. Lisez le besoin et sa justification.
2. Dans « Traitement », prenez la demande en charge ou affectez un chargé de recrutement.
3. Validez, refusez ou demandez un complément, avec un commentaire si besoin.

**Passer à l'offre**

1. Une fois la demande validée, cliquez sur « Créer l'offre préremplie depuis cette demande ».

### Règles et blocages

- Un refus exige un motif, visible du manager. Une demande de complément exige un commentaire.
- Nul ne décide de sa propre demande.
- Selon le circuit paramétré, un chargé propose la validation et le responsable décide.
- L'ouverture de cette fiche est tracée.

### Actions disponibles

- **Traitement** : Enregistre la prise en charge, l'affectation ou la décision, et prévient le manager.
- **Pièces jointes** : Ajoute ou télécharge un document. Chaque téléchargement est tracé.

### Questions fréquentes

**Pourquoi ne puis-je pas valider ma demande ?**

Un autre membre de l'équipe recrutement doit la décider.

### Source des données

- Demande et historique (recrutement_demandes, recrutement_historique)
- Pièces jointes (recrutement_pieces_jointes)

### Droits d'accès

- **Équipe recrutement** : Lecture et traitement, dans la limite du portefeuille.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **Le besoin du manager** : Poste, équipe, contrat, missions, compétences et justification, avec les derniers commentaires échangés.
2. **Traiter la demande** : Affectez un chargé, validez, refusez ou demandez un complément. Un refus ou un complément s'explique toujours.
3. **L'historique** : Chaque action est datée et signée.

**Mots-clés :** valider, refuser, complément, affecter, chargé de recrutement

## Besoin

- **Identifiant :** `recrutement-besoin`
- **Onglet :** Besoin
- **Où le trouver :** Recrutement > Besoin ; pour l'équipe recrutement : retour « Mes demandes » du formulaire de demande
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** profil Manager ou au moins un collaborateur rattaché ; ou équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Suivre ses demandes de recrutement et reprendre celles qui attendent une réponse.

### Prérequis

- Être manager ou membre de l'équipe recrutement.

### Procédures

**Suivre une demande**

1. Repérez le statut sur la ligne.
2. Cliquez sur la demande pour lire la décision et l'historique.

**Répondre à un refus ou à un complément**

1. Ouvrez la demande encadrée en orange.
2. Cliquez sur « Répondre et renvoyer ».
3. Corrigez la demande, écrivez votre réponse, puis envoyez.

### Règles et blocages

- Vous voyez les demandes de votre périmètre hiérarchique.
- Un brouillon n'est visible que de son auteur.
- Seul l'auteur peut répondre et renvoyer.

### Actions disponibles

- **Créer une demande de recrutement** : Ouvre le formulaire d'une nouvelle demande.

### Questions fréquentes

**Ma demande est validée. Que se passe-t-il ?**

L'équipe recrutement crée l'offre. Vous suivez la suite dans « Mon équipe ».

### Source des données

- Demandes (recrutement_demandes)

### Droits d'accès

- **Manager** : Demandes de son périmètre ; modification de ses propres demandes.
- **Équipe recrutement** : Ses propres demandes et celles de son périmètre hiérarchique.

### Visite guidée

1. **Exprimer un besoin** : Ce bouton ouvre le formulaire. Rien n'est enregistré tant que vous ne l'avez pas demandé.
2. **Mes demandes** : Statut et priorité de chaque demande. Un cadre orange signale que votre réponse est attendue.

**Mots-clés :** besoin, mes demandes, statut, complément, refus, brouillon

## Besoin > Créer une demande de recrutement

- **Identifiant :** `recrutement-besoin-saisie`
- **Onglet :** Besoin > Créer une demande de recrutement
- **Où le trouver :** Recrutement > bouton « Créer une demande de recrutement »
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** profil Manager ou au moins un collaborateur rattaché ; ou équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Décrire le poste à pourvoir et transmettre la demande à l'équipe recrutement.

### Prérequis

- Être manager ou membre de l'équipe recrutement.
- Connaître le contrat, la date de prise de poste, les missions et les compétences attendues.

### Procédures

**Envoyer une demande**

1. Décrivez le poste : équipe, lieu, contrat, nombre de postes et date.
2. Précisez les missions, les compétences et l'expérience.
3. Indiquez la priorité et la justification.
4. Cliquez sur « Envoyer aux RH ».

**Garder un brouillon**

1. Saisissez au moins l'intitulé.
2. Cliquez sur « Enregistrer le brouillon ».

### Règles et blocages

- Les champs marqués d'un astérisque sont obligatoires à l'envoi. Un brouillon ne demande que l'intitulé (3 caractères au moins).
- De 1 à 50 postes, et une date de prise de poste qui n'est pas passée.
- De 1 à 15 compétences, choisies dans le référentiel.
- Le service découle de l'équipe choisie et ne se modifie pas.
- Le motif « Autre » demande une précision.
- Pièces jointes : PDF, DOCX, XLSX, PNG ou JPG, 900 Ko par envoi et 10 au maximum par défaut.

### Actions disponibles

- **Envoyer aux RH** : Contrôle la demande, la transmet et prévient l'équipe recrutement.
- **Enregistrer le brouillon** : Garde la saisie, visible de vous seul.
- **Supprimer le brouillon** : Efface le brouillon définitivement, après confirmation.

### Questions fréquentes

**Puis-je choisir une autre équipe que la mienne ?**

Oui, celle d'un manager de votre périmètre. L'équipe recrutement peut choisir toutes les équipes.

### Source des données

- Demandes et pièces jointes (recrutement_demandes, recrutement_pieces_jointes)
- Équipes et services (collaborateurs)

### Droits d'accès

- **Manager** : Demandes pour les équipes de son périmètre.
- **Équipe recrutement** : Demandes pour toutes les équipes.

### Visite guidée

1. **Le poste** : Équipe, lieu, contrat, nombre de postes et date. Le service se déduit de l'équipe choisie.
2. **Le besoin** : Motif du recrutement, priorité, expérience attendue et justification.
3. **Missions et profil** : Décrivez les missions, puis choisissez de 1 à 15 compétences dans le référentiel.
4. **Envoyer ou garder un brouillon** : Un brouillon peut rester incomplet. L'envoi contrôle tous les champs obligatoires. La visite ne clique sur aucun des deux.

**Mots-clés :** formulaire, demande, brouillon, missions, compétences, justification, pièce jointe

## Besoin > une demande

- **Identifiant :** `recrutement-besoin-demande`
- **Onglet :** Besoin > une demande
- **Où le trouver :** Recrutement > Besoin > ligne d'une demande
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** profil Manager ou au moins un collaborateur rattaché ; ou équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Lire une demande et sa décision, reprendre un brouillon ou répondre à l'équipe recrutement.

### Prérequis

- La demande doit être dans votre périmètre.

### Procédures

**Renvoyer une demande**

1. Lisez le commentaire de l'équipe recrutement.
2. Cliquez sur « Répondre et renvoyer ».
3. Écrivez votre réponse, obligatoire, puis envoyez.

### Règles et blocages

- Un brouillon s'ouvre directement en modification.
- Une demande envoyée n'est plus modifiable, sauf si elle est refusée ou à compléter.
- Une demande hors de votre périmètre s'affiche comme introuvable.

### Actions disponibles

- **Répondre et renvoyer** : Rouvre le formulaire, avec une réponse obligatoire.
- **Voir les candidatures** : Ouvre le poste dans « Mon équipe », une fois l'offre créée.

### Questions fréquentes

**Où lire le motif d'un refus ?**

En haut de la demande, sous « Motif du refus ».

### Source des données

- Demande et historique (recrutement_demandes, recrutement_historique)

### Droits d'accès

- **Manager** : Lecture sur son périmètre ; réponse pour ses propres demandes.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **Le poste** : Votre demande est ouverte en modification : équipe, lieu, contrat et date.
2. **Le besoin** : Motif du recrutement, priorité, expérience attendue et justification.
3. **Missions et profil** : Complétez les missions et les compétences attendues.
4. **Envoyer la demande** : Vos changements ne sont gardés qu'après un envoi ou un enregistrement.
5. **La demande** : Poste, équipe, missions et compétences, avec les commentaires de l'équipe recrutement.
6. **Votre réponse est attendue** : Complétez la demande, puis renvoyez-la avec une réponse.
7. **L'historique** : Chaque action est datée et signée.

**Mots-clés :** demande, répondre, renvoyer, motif du refus, historique

## Pilotage recrutement > Offres

- **Identifiant :** `recrutement-offres`
- **Onglet :** Pilotage recrutement > Offres
- **Où le trouver :** Recrutement > Pilotage recrutement > Offres
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Suivre les offres, leur statut et leur ouverture à la cooptation.

### Prérequis

- Appartenir à l'équipe recrutement.

### Procédures

**Ouvrir une offre**

1. Filtrez par statut si besoin.
2. Cliquez sur l'offre : son détail s'affiche à droite, ou dessous sur téléphone.

### Règles et blocages

- Cycle d'une offre : Brouillon, Publiée, Suspendue, Clôturée.
- Seule une offre publiée peut être ouverte à la cooptation.
- Une offre clôturée ne se modifie plus.

### Actions disponibles

- **Créer une offre** : Ouvre la création d'une offre.
- **Créer depuis une demande** : Apparaît quand des demandes validées attendent leur offre.

### Questions fréquentes

**Que signifie « Exception sans demande » ?**

L'offre a été créée sans demande validée, avec un motif écrit et tracé.

### Source des données

- Offres (recrutement_offres)
- Demandes validées (recrutement_demandes)

### Droits d'accès

- **Équipe recrutement** : Toutes les offres, ou celles du portefeuille selon le paramétrage.

### Visite guidée

1. **Créer une offre** : Partez d'une demande validée : ses informations sont reprises. Une création sans demande doit être motivée.
2. **Filtrer par statut** : Brouillon, Publiée, Suspendue ou Clôturée.
3. **Les offres** : Candidatures reçues, chargé de recrutement et ouverture à la cooptation. Cliquez pour gérer l'offre.

**Mots-clés :** offre, brouillon, publiée, suspendue, clôturée, cooptation

## Pilotage recrutement > Offres > Créer une offre

- **Identifiant :** `recrutement-offre-creation`
- **Onglet :** Pilotage recrutement > Offres > Créer une offre
- **Où le trouver :** Recrutement > Pilotage recrutement > Offres > Créer une offre
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Créer une offre à partir d'une demande validée, ou par exception motivée.

### Prérequis

- Une demande validée sans offre, ou un motif d'exception.

### Procédures

**Créer l'offre**

1. Choisissez « Demande validée » ou « Exception sans demande ».
2. Sélectionnez la demande, ou renseignez le poste et le motif.
3. Validez : l'offre est créée en brouillon.

### Règles et blocages

- Une exception sans demande est motivée et tracée.
- L'offre créée reste en brouillon jusqu'à sa publication.

### Actions disponibles

- **Créer l'offre** : Crée l'offre en brouillon, préremplie depuis la demande choisie.

### Questions fréquentes

**Ma demande n'est pas dans la liste. Pourquoi ?**

Elle n'est pas encore validée, ou elle a déjà une offre.

### Source des données

- Demandes validées (recrutement_demandes)
- Offres (recrutement_offres)

### Droits d'accès

- **Équipe recrutement** : Création d'offres.

### Visite guidée

1. **Le point de départ de l'offre** : Une demande validée préremplit l'offre. Une exception demande un motif. L'offre naît en brouillon : rien n'est publié.

**Mots-clés :** créer une offre, demande validée, exception

## Pilotage recrutement > Offres > une offre

- **Identifiant :** `recrutement-offre-gestion`
- **Onglet :** Pilotage recrutement > Offres > une offre
- **Où le trouver :** Recrutement > Pilotage recrutement > Offres > intitulé de l'offre
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Rédiger, publier, ouvrir à la cooptation puis clôturer une offre.

### Prérequis

- Appartenir à l'équipe recrutement.

### Procédures

**Publier une offre**

1. Complétez « Fiche de l'offre et diffusion », missions comprises.
2. Dans « Cycle de vie », publiez l'offre.

**Ouvrir à la cooptation**

1. Publiez d'abord l'offre.
2. Dans « Cooptation (Lot 1) et responsables », ouvrez-la et fixez des dates si besoin.
3. Désignez le chargé de recrutement et le manager du poste.

### Règles et blocages

- La publication exige des missions, et une demande validée ou une exception motivée.
- Suspendre ou clôturer exige une raison et retire l'offre de la cooptation.
- La diffusion externe est une simple intention : aucun site d'emploi n'est connecté.
- Une offre clôturée n'est plus modifiable.

### Actions disponibles

- **Cycle de vie** : Publie, suspend, reprend ou clôture l'offre.
- **Voir dans l'espace salariés** : Affiche l'offre telle que les salariés la voient.

### Questions fréquentes

**L'offre est publiée, mais les salariés ne la voient pas. Pourquoi ?**

Elle doit aussi être ouverte à la cooptation, et la date du jour comprise dans la période choisie.

### Source des données

- Offre et historique (recrutement_offres, recrutement_historique)
- Pièces jointes (recrutement_pieces_jointes)

### Droits d'accès

- **Équipe recrutement** : Lecture et modification, dans la limite du portefeuille.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **L'offre en bref** : Statut et responsables, avec les liens vers la demande, les candidatures et les cooptations.
2. **Le cycle de vie** : Publiez, suspendez ou clôturez. Suspendre ou clôturer demande une raison et ferme la cooptation.
3. **Cooptation et responsables** : Une offre publiée peut s'ouvrir à la cooptation, avec des dates facultatives.
4. **La fiche de l'offre** : Intitulé, missions, compétences et diffusion. Vos changements ne sont gardés qu'après enregistrement.

**Mots-clés :** publier, suspendre, clôturer, ouvrir à la cooptation, prime, diffusion

## Pilotage recrutement > Candidatures

- **Identifiant :** `recrutement-candidatures`
- **Onglet :** Pilotage recrutement > Candidatures
- **Où le trouver :** Recrutement > Pilotage recrutement > Candidatures
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Suivre toutes les candidatures, étape par étape.

### Prérequis

- Appartenir à l'équipe recrutement.

### Procédures

**Retrouver un candidat**

1. Filtrez par offre, étape, origine, repérage ou nom.
2. Cliquez sur « Filtrer ».
3. Ouvrez la fiche du candidat.

### Règles et blocages

- Étapes : Candidature reçue, Présélection RH, Entretien RH, Entretien manager, Entretien complémentaire, Décision finale, Proposition d'embauche, Recrutement finalisé, Candidature refusée.
- Un recrutement finalisé apparaît dans le module « Parcours », où le service RH crée la fiche salarié.
- Sans filtre d'étape, seules les candidatures en cours sont affichées.
- Un doublon possible est signalé, sans bloquer la candidature.
- Les données sont anonymisées après 24 mois sans contact, par défaut.

### Actions disponibles

- **Saisir une candidature** : Ouvre la saisie au-dessus de la liste.
- **Colonnes du parcours / Liste** : Change la présentation, sans changer les filtres.
- **Exporter (Excel / CSV)** : Télécharge les candidatures filtrées. L'export est tracé.

### Questions fréquentes

**Où sont les candidatures terminées ?**

Choisissez « Processus clôturés » dans « Repérage ».

### Source des données

- Candidatures et entretiens (recrutement_candidatures, recrutement_entretiens)

### Droits d'accès

- **Équipe recrutement** : Toutes les candidatures, ou celles du portefeuille selon le paramétrage.

### Visite guidée

1. **Saisir ou exporter** : Ajoutez une candidature reçue par un autre canal, ou exportez la liste filtrée. Chaque export est tracé.
2. **Filtrer les candidatures** : « Repérage » isole les candidatures en attente, les doublons possibles ou les processus clôturés.
3. **Colonnes ou liste** : Les colonnes suivent le parcours. La liste ajoute les dates et l'ancienneté.
4. **Les candidats** : Cliquez sur un candidat pour ouvrir sa fiche. Cette consultation est tracée : la visite ne l'ouvre pas.

**Mots-clés :** candidature, candidat, étape, colonnes, doublon, spontanée

## Pilotage recrutement > Candidatures > Saisir une candidature

- **Identifiant :** `recrutement-candidature-saisie`
- **Onglet :** Pilotage recrutement > Candidatures > Saisir une candidature
- **Où le trouver :** Recrutement > Pilotage recrutement > Candidatures > Saisir une candidature
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Enregistrer une candidature reçue hors de l'outil.

### Prérequis

- Connaître l'origine des données du candidat.

### Procédures

**Saisir une candidature**

1. Choisissez l'offre, ou « Candidature spontanée ».
2. Renseignez le prénom, le nom et l'e-mail.
3. Indiquez l'origine des données et l'information donnée au candidat.
4. Validez.

### Règles et blocages

- Prénom, nom, e-mail et origine des données sont obligatoires.
- Une offre clôturée n'est pas proposée.
- Le candidat doit être informé de l'usage de ses données (RGPD, art. 13 et 14).

### Actions disponibles

- **Fermer la saisie** : Replie le formulaire, sans rien enregistrer.

### Questions fréquentes

**Comment saisir un candidat venu d'une cooptation ?**

Ouvrez la cooptation, puis « Transformer en candidature » : les données sont reprises.

### Source des données

- Candidatures et documents (recrutement_candidatures, recrutement_documents)

### Droits d'accès

- **Équipe recrutement** : Création de candidatures.

### Visite guidée

1. **Saisir une candidature** : Choisissez l'offre, identifiez la personne et indiquez d'où viennent ses données. Rien n'est créé avant la validation.

**Mots-clés :** saisir une candidature, spontanée, CV, origine des données, RGPD

## Pilotage recrutement > Candidatures > fiche d'un candidat

- **Identifiant :** `recrutement-candidature-fiche`
- **Onglet :** Pilotage recrutement > Candidatures > fiche d'un candidat
- **Où le trouver :** Recrutement > Pilotage recrutement > Candidatures > nom du candidat
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Suivre un candidat : documents, entretiens, commentaires et décision.

### Prérequis

- Appartenir à l'équipe recrutement.

### Procédures

**Faire avancer une candidature**

1. Dans « Parcours », choisissez la nouvelle étape.
2. Ajoutez un commentaire pour un retour en arrière, ou un motif pour un refus.
3. Enregistrez.

**Programmer un entretien**

1. Ouvrez « Programmer un entretien ».
2. Choisissez le type, la date, la durée et les intervenants.
3. Validez : les intervenants sont prévenus.

### Règles et blocages

- Un refus exige un motif de la liste ; « Autre » demande une précision.
- La décision finale exige de cocher la validation humaine (RGPD, art. 22).
- Un entretien est à venir, dure de 15 à 480 minutes et compte de 1 à 10 intervenants.
- La fusion de deux candidatures garde toutes les données. Elle est impossible si les deux viennent d'une cooptation.
- Les commentaires internes et le motif de refus ne sont jamais montrés aux managers.
- Consultation de la fiche et téléchargement des documents sont tracés.

### Actions disponibles

- **Parcours** : Change l'étape de la candidature.
- **Programmer un entretien** : Crée l'entretien, fait avancer l'étape et prévient les intervenants.
- **Fusionner** : Réunit un doublon avec la candidature affichée.
- **Consigner l'information de la personne** : Enregistre la date et le moyen de l'information RGPD.

### Questions fréquentes

**Le manager voit-il mes commentaires ?**

Non. Sa vue se limite aux coordonnées, au CV, à la lettre et aux entretiens.

### Source des données

- Candidature, notes et documents (recrutement_candidatures, recrutement_candidature_notes, recrutement_documents)
- Entretiens (recrutement_entretiens, recrutement_entretien_intervenants)
- Historique (recrutement_historique)

### Droits d'accès

- **Équipe recrutement** : Lecture et suivi, dans la limite du portefeuille.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **Le candidat** : Coordonnées, origine, documents et suivi RGPD : date limite de conservation et information de la personne.
2. **Entretiens et évaluations** : Programmez un entretien, puis suivez les avis et le compte rendu.
3. **Commentaires internes** : Réservés à l'équipe recrutement : les managers ne les voient jamais.
4. **Le parcours** : Changez l'étape. Un refus demande un motif ; une décision finale, votre validation explicite.

**Mots-clés :** candidat, entretien, étape, refus, fusion, commentaire interne, RGPD

## Pilotage recrutement > Indicateurs

- **Identifiant :** `recrutement-indicateurs`
- **Onglet :** Pilotage recrutement > Indicateurs
- **Où le trouver :** Recrutement > Pilotage recrutement > Indicateurs
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Mesurer l'activité de recrutement sur une période.

### Prérequis

- Appartenir à l'équipe recrutement.

### Procédures

**Analyser une période**

1. Choisissez les dates, le service, le chargé ou le statut de l'offre.
2. Cliquez sur « Appliquer ».
3. Exportez les indicateurs si besoin.

### Règles et blocages

- Délai moyen : jours entre l'envoi de la demande, ou la création de l'offre, et le recrutement finalisé.
- Recrutements abandonnés : offres clôturées sans recrutement finalisé.
- Le filtre par chargé n'apparaît pas si vous êtes limité à votre portefeuille.

### Actions disponibles

- **Exporter les indicateurs** : Télécharge les chiffres affichés. L'export est tracé.

### Questions fréquentes

**Pourquoi le délai moyen affiche-t-il un tiret ?**

Aucun recrutement n'est finalisé avec les filtres choisis.

### Source des données

- Demandes, offres, candidatures et cooptations (recrutement_demandes, recrutement_offres, recrutement_candidatures, recrutement_cooptations)

### Droits d'accès

- **Équipe recrutement** : Vision consolidée, ou limitée au portefeuille selon le paramétrage.

### Visite guidée

1. **Choisir la période** : Dates, service, chargé de recrutement et statut de l'offre s'appliquent à tout l'écran.
2. **Les chiffres clés** : Demandes, offres, candidatures, recrutements finalisés et délai moyen.
3. **Les répartitions** : Candidatures par source et par étape, puis activité par service et par type de contrat.

**Mots-clés :** indicateurs, tableau de bord, délai moyen, source, répartition

## Mon équipe

- **Identifiant :** `recrutement-mon-equipe`
- **Onglet :** Mon équipe
- **Où le trouver :** Recrutement > Mon équipe ; pour l'équipe recrutement : Pilotage recrutement > Mon équipe
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** profil Manager ou au moins un collaborateur rattaché

**Objectif :** Suivre les recrutements de vos équipes.

### Prérequis

- Avoir le profil Manager ou au moins un collaborateur rattaché.

### Procédures

**Suivre un poste**

1. Filtrez par statut ou par équipe.
2. Cliquez sur la carte du poste.
3. Consultez ses candidatures.

### Règles et blocages

- Vous voyez votre périmètre hiérarchique, direct et indirect.
- Un recrutement sans offre renvoie vers la demande.
- Le filtre par équipe apparaît si vous encadrez d'autres managers.

### Actions disponibles

- **Filtrer** : Affiche les recrutements en cours, clôturés, ou qui attendent votre action.

### Questions fréquentes

**Pourquoi un recrutement est-il signalé en retard ?**

Aucune action n'a eu lieu depuis le délai paramétré, 10 jours par défaut.

### Source des données

- Demandes, offres et candidatures (recrutement_demandes, recrutement_offres, recrutement_candidatures)
- Hiérarchie (collaborateurs)

### Droits d'accès

- **Manager** : Son périmètre hiérarchique, en lecture.

### Visite guidée

1. **Filtrer les recrutements** : En cours, clôturés, ou seulement ceux qui attendent une action de votre part.
2. **Les recrutements de vos équipes** : Chaque carte donne l'étape, le nombre de candidatures et la prochaine action. Cliquez pour voir le poste.

**Mots-clés :** mon équipe, suivi, poste, manager, périmètre

## Mon équipe > un poste

- **Identifiant :** `recrutement-mon-equipe-poste`
- **Onglet :** Mon équipe > un poste
- **Où le trouver :** Recrutement > Mon équipe > carte d'un poste
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** profil Manager ou au moins un collaborateur rattaché

**Objectif :** Voir l'avancement d'un poste et ses candidatures.

### Prérequis

- Le poste doit être dans votre périmètre.

### Procédures

**Consulter les candidatures**

1. Lisez l'état du poste.
2. Cliquez sur un candidat pour ouvrir sa fiche limitée.

### Règles et blocages

- Selon le paramétrage, vous voyez les candidatures en vue limitée, ou seulement leur nombre.

### Actions disponibles

- **Candidatures d'un autre poste** : Ouvre directement un autre poste de votre périmètre.

### Questions fréquentes

**Pourquoi n'y a-t-il pas de détail ?**

Le paramétrage réserve le détail des candidatures à l'équipe recrutement.

### Source des données

- Offres et candidatures (recrutement_offres, recrutement_candidatures)

### Droits d'accès

- **Manager** : Postes de son périmètre, en lecture.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **L'état du poste** : Étape actuelle, chargé de recrutement et prochaine action.
2. **Les candidatures du poste** : Leur étape et la date du prochain entretien. La fiche d'un candidat est tracée à l'ouverture.

**Mots-clés :** poste, candidatures du poste, manager

## Mon équipe > un candidat

- **Identifiant :** `recrutement-mon-equipe-candidat`
- **Onglet :** Mon équipe > un candidat
- **Où le trouver :** Recrutement > Mon équipe > carte d'un poste > nom du candidat
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** profil Manager ou au moins un collaborateur rattaché

**Objectif :** Préparer un entretien avec un candidat de votre périmètre.

### Prérequis

- Le paramétrage doit ouvrir les candidatures aux managers.

### Procédures

**Préparer un entretien**

1. Téléchargez le CV et la lettre.
2. Consultez la date et la modalité de l'entretien.
3. Après l'entretien, donnez votre avis si le formulaire est affiché.

### Règles et blocages

- Commentaires internes, évaluations et motif de refus ne sont pas visibles.
- L'avis n'est proposé qu'aux intervenants de l'entretien, et si le paramétrage le permet (désactivé par défaut).
- Consultation et téléchargements sont tracés.

### Actions disponibles

- **Télécharger un document** : Ouvre le CV ou la lettre. Le téléchargement est tracé.

### Questions fréquentes

**Puis-je refuser un candidat ?**

Non. Vous donnez un avis ; l'équipe recrutement décide.

### Source des données

- Candidatures, documents et entretiens (recrutement_candidatures, recrutement_documents, recrutement_entretiens)

### Droits d'accès

- **Manager** : Vue limitée aux candidats de son périmètre.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **Le candidat** : Coordonnées, CV et lettre. Les commentaires internes de l'équipe recrutement ne sont pas affichés.
2. **Les entretiens** : Date, durée et modalité. Selon le paramétrage, vous donnez votre avis si vous y participez.

**Mots-clés :** candidat, CV, entretien, avis, manager

## Cooptation > Cooptations reçues

- **Identifiant :** `recrutement-cooptations-recues`
- **Onglet :** Cooptation > Cooptations reçues
- **Où le trouver :** Recrutement > Cooptation > Cooptations reçues
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Suivre et traiter les personnes recommandées par les salariés.

### Prérequis

- Appartenir à l'équipe recrutement.

### Procédures

**Trouver une cooptation**

1. Choisissez « En cours » ou « Archives ».
2. Filtrez par offre, statut, dates ou signalement : la liste change aussitôt.
3. Cliquez sur le nom de la personne recommandée.

### Règles et blocages

- Statuts : Reçue, Étudiée, Retenue, Non retenue.
- Une cooptation Retenue ou Non retenue rejoint les archives.
- Un doublon est signalé à l'équipe recrutement seulement, jamais au salarié.

### Actions disponibles

- **Exporter (Excel / CSV)** : Télécharge les cooptations filtrées, en cours et archivées. L'export est tracé.

### Questions fréquentes

**Qui calcule et verse la prime ?**

L'outil affiche seulement son montant. Aucun versement n'y est fait.

### Source des données

- Cooptations (recrutement_cooptations)
- Offres (recrutement_offres)

### Droits d'accès

- **Équipe recrutement** : Toutes les cooptations, ou celles du portefeuille selon le paramétrage.

### Visite guidée

1. **Les cooptations en chiffres** : Reçues, à traiter, transformées en candidature et retenues.
2. **En cours ou archives** : Une cooptation retenue ou non retenue quitte la liste en cours.
3. **Filtrer et exporter** : La liste se met à jour dès qu'un filtre change. L'export est tracé.
4. **Les personnes recommandées** : Cliquez sur un nom pour traiter la cooptation. Cette consultation est tracée : la visite ne l'ouvre pas.

**Mots-clés :** cooptation, recommandation, archives, doublon, prime

## Cooptation > Cooptations reçues > une cooptation

- **Identifiant :** `recrutement-cooptation-fiche`
- **Onglet :** Cooptation > Cooptations reçues > une cooptation
- **Où le trouver :** Recrutement > Cooptation > Cooptations reçues > nom de la personne
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe recrutement (responsable ou chargé de recrutement)

**Objectif :** Étudier une recommandation et informer le salarié de la décision.

### Prérequis

- Appartenir à l'équipe recrutement.

### Procédures

**Poursuivre avec la personne**

1. Cliquez sur « Transformer en candidature ».
2. Informez la personne dans le mois (RGPD, art. 14).
3. Suivez-la ensuite dans « Candidatures ».

**Clôturer la cooptation**

1. Choisissez « Retenue » ou « Non retenue ».
2. Écrivez le message au salarié, et le motif si la personne n'est pas retenue.
3. Cochez la validation humaine, puis enregistrez.

### Règles et blocages

- Le message au salarié est obligatoire pour clôturer ; il arrive dans « Mes échanges ».
- « Non retenue » exige un motif confidentiel, jamais montré au salarié.
- Un retour en arrière exige un commentaire.
- L'évaluation reste réservée à l'équipe recrutement.
- Consultation et téléchargement du CV sont tracés.

### Actions disponibles

- **Transformer en candidature** : Crée la candidature et passe la cooptation à « Étudiée ».
- **Enregistrer** : Garde le statut, le message et l'évaluation.
- **Télécharger le CV** : Récupère le CV joint, avec trace.

### Questions fréquentes

**Que voit le salarié ?**

Seulement « En cours de traitement », puis « Recrutement clôturé » et votre message.

### Source des données

- Cooptation et CV (recrutement_cooptations, recrutement_cv)
- Historique (recrutement_historique)

### Droits d'accès

- **Équipe recrutement** : Lecture et traitement, dans la limite du portefeuille.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **La recommandation** : Personne, offre, relation avec le salarié et motivation, avec l'alerte de doublon éventuelle.
2. **Traiter la cooptation** : Transformez-la en candidature ou clôturez-la. Le salarié reçoit alors votre message, jamais le motif.
3. **L'historique** : Chaque action est datée et signée.

**Mots-clés :** cooptation, transformer, retenue, non retenue, message, évaluation

## Offres à coopter

- **Identifiant :** `recrutement-offres-coopter`
- **Onglet :** Offres à coopter
- **Où le trouver :** Recrutement > Offres à coopter ; pour l'équipe recrutement : Cooptation > Offres à coopter
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Découvrir les postes pour lesquels vous pouvez recommander quelqu'un.

### Prérequis

- Aucun : l'onglet est ouvert à tous les salariés.

### Procédures

**Recommander une personne**

1. Filtrez par service, contrat ou lieu.
2. Ouvrez l'offre.
3. Remplissez le formulaire de cooptation, puis envoyez.

### Règles et blocages

- Seules les offres publiées, ouvertes à la cooptation et dans leur période sont affichées.
- La liste se met à jour seule.

### Actions disponibles

- **Ouvrir une offre** : Affiche les missions, les compétences et le formulaire.
- **Effacer les filtres** : Affiche de nouveau toutes les offres ouvertes.

### Questions fréquentes

**Une offre a disparu. Pourquoi ?**

Elle a été suspendue ou clôturée, ou sa période de cooptation est terminée.

### Source des données

- Offres ouvertes à la cooptation (recrutement_offres)

### Droits d'accès

- **Tous** : Lecture des offres ouvertes à la cooptation.

### Visite guidée

1. **Filtrer les offres** : Service, type de contrat et lieu : la liste change aussitôt.
2. **Les offres à coopter** : Ouvrez une offre pour lire ses missions et recommander une personne. La prime éventuelle est indiquée sur la carte.

**Mots-clés :** offre, coopter, recommander, prime, catalogue

## Offres à coopter > une offre

- **Identifiant :** `recrutement-offre-coopter`
- **Onglet :** Offres à coopter > une offre
- **Où le trouver :** Recrutement > Offres à coopter > intitulé de l'offre
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Lire une offre, la partager et recommander une personne.

### Prérequis

- Avoir l'accord de la personne recommandée.

### Procédures

**Déposer une cooptation**

1. Renseignez le prénom, le nom et l'e-mail de la personne.
2. Indiquez votre relation, votre motivation et un commentaire.
3. Attestez que la personne est informée.
4. Cliquez sur « Envoyer ma recommandation ».

### Règles et blocages

- Prénom, nom, e-mail, relation, motivation et attestation sont obligatoires. Le commentaire l'est aussi par défaut.
- La relation « Autre » demande une précision.
- Téléphone, profil LinkedIn et CV sont facultatifs. CV en PDF de 900 Ko au plus, par défaut.
- Vous ne pouvez pas vous recommander vous-même.
- Prime par défaut, par personne : 500 € en stage, alternance ou CDD, 1 000 € en CDI, 1 500 € pour un poste de manager. Elle est due après la période d'essai.

### Actions disponibles

- **Envoyer ma recommandation** : Transmet la cooptation à l'équipe recrutement.
- **Copier le lien de l'offre** : Copie l'adresse de l'offre, à envoyer à un collègue.

### Questions fréquentes

**Puis-je modifier ma recommandation après l'envoi ?**

Non. Contactez l'équipe recrutement par « Mes échanges ».

### Source des données

- Offre (recrutement_offres)
- Cooptations et CV (recrutement_cooptations, recrutement_cv)

### Droits d'accès

- **Tous** : Lecture de l'offre et dépôt d'une cooptation.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **L'offre** : Missions, compétences recherchées, prime éventuelle et lien à partager.
2. **Recommander une personne** : Présentez la personne et votre relation avec elle. Elle doit être informée et d'accord avant l'envoi.

**Mots-clés :** coopter, recommander, formulaire, CV, prime, partager

## Mes cooptations

- **Identifiant :** `recrutement-mes-cooptations`
- **Onglet :** Mes cooptations
- **Où le trouver :** Recrutement > Mes cooptations ; pour l'équipe recrutement : Cooptation > Mes cooptations
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Suivre les personnes que vous avez recommandées.

### Prérequis

- Avoir déposé au moins une cooptation.

### Procédures

**Connaître la décision**

1. Regardez l'état de la cooptation.
2. Une fois le recrutement clôturé, lisez le message reçu dans « Mes échanges ».

### Règles et blocages

- Vous voyez « En cours de traitement » ou « Recrutement clôturé », sans autre détail.
- Une cooptation clôturée se trouve dans « Archives ».

### Actions disponibles

- **En cours / Archives** : Sépare les cooptations en cours d'étude de celles qui sont clôturées.

### Questions fréquentes

**Pourquoi le motif n'est-il pas affiché ?**

Il est confidentiel. Seul le message de l'équipe recrutement vous est adressé.

### Source des données

- Vos cooptations (recrutement_cooptations)

### Droits d'accès

- **Tous** : Ses propres cooptations seulement.

### Visite guidée

1. **En cours ou archives** : Une cooptation rejoint les archives quand le recrutement est clôturé.
2. **Vos recommandations** : La décision finale vous parvient par message, dans « Mes échanges ».

**Mots-clés :** mes cooptations, suivi, archives, décision

## Suivi de mon équipe

- **Identifiant :** `recrutement-suivi-equipe`
- **Onglet :** Suivi de mon équipe
- **Où le trouver :** Recrutement > Suivi de mon équipe ; pour l'équipe recrutement : Cooptation > Suivi de mon équipe
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** manager désigné sur au moins une offre

**Objectif :** Suivre les cooptations reçues sur les postes dont vous êtes le manager.

### Prérequis

- Être désigné manager du poste sur au moins une offre.

### Procédures

**Suivre les cooptations d'un poste**

1. Choisissez « En cours » ou « Archives ».
2. Lisez le statut de chaque personne recommandée.

### Règles et blocages

- Lecture seule : l'équipe recrutement traite les cooptations.
- Motif et évaluation ne sont pas affichés.

### Actions disponibles

- **En cours / Archives** : Sépare les cooptations à l'étude de celles qui sont traitées.

### Questions fréquentes

**Pourquoi cet onglet n'apparaît-il pas chez mon collègue manager ?**

Il n'est le manager d'aucune offre.

### Source des données

- Cooptations de vos postes (recrutement_cooptations, recrutement_offres)

### Droits d'accès

- **Manager d'un poste à pourvoir** : Cooptations de ses postes, en lecture.

### Visite guidée

1. **En cours ou archives** : Les cooptations traitées passent dans les archives.
2. **Les cooptations de vos postes** : Personne recommandée, salarié à l'origine et statut. Le traitement reste assuré par l'équipe recrutement.

**Mots-clés :** suivi, équipe, cooptation, manager du poste
