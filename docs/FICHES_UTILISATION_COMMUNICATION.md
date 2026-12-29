# Fiches d'utilisation du module Communication

Miroir lisible de `src/modules/communication/donnees/fichesUtilisation.ts`, source unique de la « Visite guidée » et de la base de
connaissances du futur assistant. Toute modification se fait d'abord dans ce fichier source.

## Présentation générale du module

- **Identifiant :** `communication`
- **Onglet :** tous
- **Où le trouver :** Menu latéral > Communication
- **Rôles autorisés :** RH / Admin, service RH

**Objectif :** Répondre aux questions des salariés, et leur demander ou vérifier des documents.

### Prérequis

- Avoir le profil RH / Admin ou appartenir au service RH.
- Être RH référent ou RRH référent de salariés, sur leur contrat en vigueur, pour voir leurs tickets et leurs documents.

### Procédures

**Traiter ce qui attend une action**

1. Repérez la pastille orange sur « Suivi ticket » ou « Suivi document ».
2. Ouvrez l'onglet, puis la ligne sur fond orange.
3. Répondez au ticket, ou validez ou refusez le document.

**Faire une demande pour vous-même**

1. Ouvrez « Suivi ticket », puis cliquez sur « Nouvelle demande », en haut à droite.
2. Choisissez la catégorie, puis saisissez l'objet et le message.
3. Cliquez sur « Ouvrir le ticket ».

### Règles et blocages

- Par défaut, chacun voit les salariés dont il est RH référent ou RRH référent sur le contrat en vigueur. Si le référent change, l'accès change aussi.
- La pastille orange compte vos notifications non lues, pas tous les éléments à traiter.
- Un salarié sans référent ne déclenche aucune notification : un RH / Admin le retrouve avec « Tous ».
- Un message de collègue n'arrive pas ici, mais dans « Mes échanges ».
- « Nouvelle demande » se trouve dans « Suivi ticket » seulement. Elle ouvre un ticket en votre nom, jamais à la place d'un salarié.

### Actions disponibles

- **Suivi ticket** : Ouvre les tickets des salariés suivis.
- **Suivi document** : Ouvre les demandes de documents et les justificatifs déposés.
- **Nouvelle demande** : Dans « Suivi ticket » : ouvre le formulaire de ticket sur place, pour votre propre demande au service RH.
- **Visite guidée** : Présente les écrans ouverts à votre compte, sans rien enregistrer ni marquer comme lu.

### Questions fréquentes

**Où est mon propre ticket ?**

Dans « Mes échanges > Mes tickets », même s'il a été créé avec « Nouvelle demande ». Il n'apparaît jamais dans « Suivi ticket ».

**Pourquoi un salarié n'apparaît-il pas ?**

Vous n'êtes pas son RH référent ni son RRH référent. Vérifiez son contrat ; un RH / Admin peut aussi choisir « Tous ».

### Source des données

- Tickets (adp_tickets)
- Documents et demandes (adp_documents, adp_demandes_documents)
- Pastilles : notifications non lues (alertes)
- Référents : période de contrat en vigueur (adp_periodes_contrat)

### Droits d'accès

- **Service RH** : Salariés dont il est RH référent ou RRH référent.
- **RH / Admin** : En plus : toute l'entreprise, avec « Tous ».
- **Autres salariés et managers** : Aucun accès : ils sont renvoyés à l'accueil.

### Visite guidée

1. **Les deux onglets** : « Suivi ticket » pour les questions des salariés, « Suivi document » pour leurs pièces. Une pastille orange compte vos notifications non lues.

**Mots-clés :** communication, ticket, document, RH référent, RRH référent, pastille orange, notification, nouvelle demande

## Suivi ticket > En cours

- **Identifiant :** `communication-tickets`
- **Onglet :** Suivi ticket > En cours
- **Où le trouver :** Communication > Suivi ticket > En cours
- **Rôles autorisés :** RH / Admin, service RH

**Objectif :** Trouver les tickets ouverts des salariés et repérer ceux qui attendent une réponse.

### Prérequis

- Avoir le profil RH / Admin ou appartenir au service RH.
- Être référent du salarié, ou être RH / Admin et choisir « Tous ».

### Procédures

**Trouver un ticket à traiter**

1. Restez sur « En cours ».
2. Repérez les lignes sur fond orange : elles contiennent un message non lu.
3. Cliquez sur la ligne pour ouvrir l'échange.

### Règles et blocages

- « Ouvert » : aucune réponse du service RH. « En attente de réponse » : le service RH a répondu. « En cours » : le salarié a répondu à son tour.
- Le statut change seul, à chaque réponse : il ne se choisit pas à la main.
- Le ticket mis à jour en dernier est en tête. La liste affiche 10 tickets par page.
- Votre propre ticket n'apparaît jamais ici.
- Le service RH n'ouvre pas de ticket à la place d'un salarié.

### Actions disponibles

- **En cours / Clôturés** : Change de liste. Le nombre indique le total dans le périmètre affiché.
- **Mes salariés / Tous** : RH / Admin seulement : élargit la liste à toute l'entreprise.
- **Clic sur une ligne** : Ouvre le ticket et marque ses notifications comme lues, pour vous seul.

### Questions fréquentes

**Que veut dire le fond orange ?**

Un message n'a pas encore été lu par vous. Il disparaît quand vous ouvrez le ticket.

**Comment changer le statut d'un ticket ?**

Répondez : il passe à « En attente de réponse ». Seule la clôture se décide à la main.

**Peut-on ajouter une catégorie ?**

Oui, un RH / Admin la crée dans « Paramétrage ».

### Source des données

- Tickets (adp_tickets)
- Messages non lus : notifications (alertes)
- Catégories : Paramétrage
- Référents : période de contrat en vigueur (adp_periodes_contrat)
- Salariés et services (collaborateurs)

### Droits d'accès

- **Service RH** : Tickets des salariés dont il est RH référent ou RRH référent sur le contrat en vigueur.
- **RH / Admin** : En plus : tickets de toute l'entreprise, avec « Tous ».
- **Autres salariés et managers** : Aucun accès : ils sont renvoyés à l'accueil.

### Visite guidée

1. **Nouvelle demande** : Pour poser votre propre question au service RH. Le formulaire s'ouvre ici même ; vous suivez ensuite la réponse dans « Mes échanges ».
2. **En cours ou clôturés** : Les tickets à suivre sont dans « En cours ». Un ticket clôturé change de liste.
3. **Mes salariés ou tous** (RH / Admin) : « Mes salariés » montre ceux dont vous êtes référent. « Tous » élargit à l'entreprise.
4. **Les tickets à suivre** : Un fond orange signale un message non lu. Cliquer sur une ligne ouvre l'échange et le marque comme lu : la visite ne l'ouvre donc pas.

**Mots-clés :** ticket, question, en cours, ouvert, en attente de réponse, statut, non lu, catégorie

## Suivi ticket > Clôturés

- **Identifiant :** `communication-tickets-clotures`
- **Onglet :** Suivi ticket > Clôturés
- **Où le trouver :** Communication > Suivi ticket > Clôturés
- **Rôles autorisés :** RH / Admin, service RH

**Objectif :** Relire les échanges terminés.

### Prérequis

- Avoir le profil RH / Admin ou appartenir au service RH.
- Être référent du salarié, ou être RH / Admin et choisir « Tous ».

### Procédures

**Relire un ancien échange**

1. Cliquez sur « Clôturés ».
2. Cliquez sur la ligne du ticket.
3. Relisez les messages et ouvrez les pièces jointes si besoin.

### Règles et blocages

- Un ticket clôturé est en lecture seule et ne peut pas être rouvert.
- Le ticket clôturé en dernier est en tête. La liste affiche 10 tickets par page.

### Actions disponibles

- **Clic sur une ligne** : Ouvre l'historique du ticket, en lecture seule.

### Questions fréquentes

**Comment rouvrir un ticket clôturé ?**

Ce n'est pas possible. Le salarié ouvre un nouveau ticket dans « Mes échanges > Mes tickets ».

**Qui a pu clôturer le ticket ?**

Le salarié lui-même, ou le service RH.

### Source des données

- Tickets (adp_tickets)
- Référents : période de contrat en vigueur (adp_periodes_contrat)
- Salariés et services (collaborateurs)

### Droits d'accès

- **Service RH** : Tickets des salariés dont il est RH référent ou RRH référent sur le contrat en vigueur.
- **RH / Admin** : En plus : tickets de toute l'entreprise, avec « Tous ».
- **Autres salariés et managers** : Aucun accès : ils sont renvoyés à l'accueil.

### Visite guidée

1. **Les tickets clôturés** : L'historique reste consultable, en lecture seule. Un ticket clôturé ne peut pas être rouvert.

**Mots-clés :** ticket clôturé, archive, historique, rouvrir, lecture seule

## Suivi ticket > Détail d'un ticket

- **Identifiant :** `communication-ticket`
- **Onglet :** Suivi ticket > Détail d'un ticket
- **Où le trouver :** Communication > Suivi ticket > clic sur un ticket
- **Rôles autorisés :** RH / Admin, service RH

**Objectif :** Lire l'échange avec le salarié, lui répondre et clôturer son ticket.

### Prérequis

- Avoir le profil RH / Admin ou appartenir au service RH.
- Être RH référent ou RRH référent du salarié, ou RH / Admin.

### Procédures

**Répondre à un salarié**

1. Lisez l'échange.
2. Saisissez votre message sous « Répondre ».
3. Ajoutez un fichier avec « Joindre un fichier », si besoin.
4. Cliquez sur « Envoyer ».

**Clôturer un ticket**

1. Vérifiez que la question est réglée.
2. Cliquez sur « Clôturer le ticket ».
3. Confirmez avec « Oui, clôturer ».

### Règles et blocages

- Le message est obligatoire, même avec une pièce jointe. Il compte 5 000 caractères au plus.
- Une seule pièce jointe par réponse, en PDF, JPG ou PNG, de 10 Mo au plus.
- Un message envoyé ne peut être ni modifié ni supprimé.
- La clôture est définitive. Le salarié n'en reçoit pas de notification : prévenez-le dans votre dernière réponse.
- Votre réponse, ou la clôture, marque les notifications du ticket comme lues pour tous les RH concernés.

### Actions disponibles

- **Envoyer** : Ajoute la réponse à l'échange, notifie le salarié et passe le ticket à « En attente de réponse ».
- **Joindre un fichier** : Choisit le fichier envoyé avec la réponse.
- **Clôturer le ticket** : Demande confirmation, puis déplace le ticket dans « Clôturés ».
- **Consulter / Télécharger** : Affiche la pièce jointe sous le message, ou l'enregistre sur votre poste.
- **Retour aux tickets** : Revient à la liste « En cours ». Une réponse non envoyée est perdue.

### Questions fréquentes

**Pourquoi « Envoyer » est-il grisé ?**

Le message est vide, ou le fichier joint n'est pas accepté (format ou taille).

**Le salarié est-il prévenu de ma réponse ?**

Oui, par une notification. Il la retrouve dans « Mes échanges > Mes tickets ».

**Pourquoi le ticket est-il introuvable ?**

Vous n'êtes plus référent de ce salarié, ou le ticket n'existe pas.

### Source des données

- Ticket et messages (adp_tickets, adp_tickets_messages)
- Pièces jointes (adp_tickets_pieces)
- Référents : période de contrat en vigueur (adp_periodes_contrat)

### Droits d'accès

- **Service RH** : Lit, répond et clôture pour les salariés dont il est référent.
- **RH / Admin** : Lit, répond et clôture pour toute l'entreprise.
- **Salarié demandeur** : Suit son ticket dans « Mes échanges > Mes tickets », pas ici.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **Le ticket** : Numéro, objet, catégorie, salarié et statut. Le statut change seul, à chaque réponse.
2. **L'échange** : Les messages se lisent du plus ancien au plus récent, avec leurs pièces jointes.
3. **Répondre** : Écrivez votre message et joignez un fichier si besoin. « Envoyer » notifie le salarié.
4. **Clôturer** : À utiliser quand la question est réglée. Une confirmation est demandée, car la clôture est définitive.
5. **Ticket clôturé** : L'historique reste lisible, mais aucune réponse n'est plus possible.

**Mots-clés :** répondre, envoyer, pièce jointe, clôturer, échange, message, ticket introuvable

## Suivi document > Documents d'un salarié

- **Identifiant :** `communication-documents-salarie`
- **Onglet :** Suivi document > Documents d'un salarié
- **Où le trouver :** Communication > Suivi document > Documents d'un salarié
- **Rôles autorisés :** RH / Admin, service RH

**Objectif :** Voir tous les documents d'un salarié, déposés ou demandés, et le relancer.

### Prérequis

- Avoir le profil RH / Admin ou appartenir au service RH.

### Procédures

**Voir les documents d'un salarié**

1. Ouvrez « Suivi document ».
2. Dans « Documents d'un salarié », saisissez un nom, un prénom ou un matricule, puis choisissez le salarié.
3. Filtrez avec « En attente », « Refusé » ou « Validé ».

**Relancer un salarié pour un document**

1. Ouvrez les documents du salarié.
2. Sur un document en attente ou refusé, cliquez sur « Relancer ».

**Indiquer une date d'expiration**

1. Ouvrez les documents du salarié.
2. Saisissez la date dans « Expire le », puis quittez le champ : elle est enregistrée.

### Règles et blocages

- La recherche porte sur tous les salariés, y compris ceux déjà sortis, et pas seulement sur les vôtres. Elle affiche huit résultats au plus.
- « En attente » réunit les demandes sans réponse et les documents à vérifier. Un document se valide ou se refuse dans les listes de « Suivi document ».
- Relancer envoie une alerte orange au salarié, qui remplace la précédente si elle n'est pas lue.
- Pas de relance pour un document validé, pour un refus déjà remplacé par un envoi plus récent, pour un salarié sorti, ni pour vous-même.
- La date d'expiration s'affiche à côté du document, en rouge une fois passée. Le salarié voit alors son document validé comme « Expiré ».

### Actions disponibles

- **Consulter** : Affiche le fichier du document.
- **Relancer** : Envoie une alerte orange au salarié.
- **Expire le** : Enregistre ou retire la date d'expiration du document.
- **Tous les documents à suivre** : Revient aux demandes et aux justificatifs à traiter.

### Questions fréquentes

**Comment retrouver les documents d'un salarié ?**

Avec la recherche en haut de « Suivi document » : son nom, son prénom ou son matricule.

### Source des données

- Documents et demandes (adp_documents, adp_demandes_documents)
- Salariés et services (collaborateurs)

### Droits d'accès

- **Service RH et RH / Admin** : Documents de tous les salariés, comme dans « Administration du personnel ».
- **Autres salariés et managers** : Aucun accès : ils sont renvoyés à l'accueil.

### Visite guidée

1. **Les documents par statut** : « En attente », « Refusé » ou « Validé » : choisissez un statut pour ne garder que ces documents.
2. **Relancer le salarié** : Consultez chaque document et sa date d'expiration. « Relancer » envoie une alerte orange au salarié.

**Mots-clés :** rechercher un salarié, documents d'un salarié, relancer un salarié, relance, date d'expiration, expiré, en attente, refusé, validé

## Suivi document > Demandes de documents > À vérifier

- **Identifiant :** `communication-demandes`
- **Onglet :** Suivi document > Demandes de documents > À vérifier
- **Où le trouver :** Communication > Suivi document > Demandes de documents > À vérifier
- **Rôles autorisés :** RH / Admin, service RH

**Objectif :** Demander un document à un salarié, puis vérifier sa réponse.

### Prérequis

- Avoir le profil RH / Admin ou appartenir au service RH.
- Pour demander un document : le salarié est encore présent, et le type de document est actif dans « Paramétrage ».

### Procédures

**Demander un document**

1. Cliquez sur « Demander un document ».
2. Cherchez le salarié par nom, prénom ou matricule, puis choisissez-le.
3. Choisissez le type de document. Pour « Autre justificatif », précisez lequel.
4. Ajoutez vos instructions si besoin, puis cliquez sur « Envoyer la demande ».

**Vérifier une réponse**

1. Dans « À vérifier », lisez la réponse du salarié.
2. Cliquez sur « Prévisualiser » si un fichier est joint.
3. Cliquez sur « Valider », ou sur « Refuser » en indiquant le motif.

### Règles et blocages

- Salarié et type de document sont obligatoires. Les instructions sont facultatives (1 000 caractères au plus).
- Vous ne pouvez pas vous adresser une demande, ni traiter une demande qui vous concerne.
- Le salarié répond par un fichier, par écrit, ou les deux.
- Le motif est obligatoire pour refuser (1 000 caractères au plus). Le salarié le voit et peut répondre à nouveau.
- Une demande envoyée ne peut être ni modifiée ni annulée.
- La réponse la plus ancienne est en tête. La liste affiche 10 demandes par page.

### Actions disponibles

- **Demander un document** : Ouvre le formulaire. À l'envoi, le salarié est notifié et la demande passe dans « En attente du salarié ».
- **Prévisualiser / Télécharger** : Affiche ou enregistre le fichier, et marque la notification comme lue.
- **Marquer lu** : Pour une réponse écrite sans fichier : retire le fond orange, sans traiter la demande.
- **Valider** : Accepte la réponse et notifie le salarié.
- **Refuser** : Ouvre la saisie du motif ; « Confirmer le refus » notifie le salarié.
- **Mes salariés / Tous** : RH / Admin seulement : élargit la liste à toute l'entreprise.

### Questions fréquentes

**Pourquoi « Valider » est-il grisé ?**

La demande vous concerne : un autre gestionnaire doit la traiter.

**Où le salarié répond-il ?**

Dans « Mon dossier > Mes documents ».

**Je ne trouve pas un salarié dans la recherche. Pourquoi ?**

Il a quitté l'entreprise, ou il s'agit de vous. La recherche affiche huit résultats au plus : précisez le nom.

### Source des données

- Demandes et réponses (adp_demandes_documents)
- Fichiers joints (adp_documents)
- Référents : période de contrat en vigueur (adp_periodes_contrat)
- Salariés et services (collaborateurs)
- Types de documents : Paramétrage

### Droits d'accès

- **Service RH** : Ses propres demandes, et celles des salariés dont il est RH référent ou RRH référent.
- **RH / Admin** : En plus : demandes de toute l'entreprise, avec « Tous ».
- **Autres salariés et managers** : Aucun accès : ils sont renvoyés à l'accueil.

### Visite guidée

1. **Documents d'un salarié** : Un nom, un prénom ou un matricule ouvre tous les documents d'un salarié, avec leur statut et leur date d'expiration.
2. **Demander un document** : Choisissez un salarié, un type de document et vos instructions. Le salarié est notifié à l'envoi.
3. **Où en sont vos demandes** : « À vérifier » : le salarié a répondu. Les deux autres listes montrent les demandes sans réponse et celles déjà traitées.
4. **Mes salariés ou tous** (RH / Admin) : « Mes salariés » comprend aussi les demandes que vous avez envoyées. « Tous » élargit à l'entreprise.
5. **Vérifier une réponse** : Lisez la réponse, ouvrez le fichier, puis validez ou refusez. Un refus demande un motif, que le salarié verra.

**Mots-clés :** demander un document, à vérifier, valider, refuser, motif, réponse, instructions, marquer lu

## Suivi document > Demandes de documents > En attente du salarié

- **Identifiant :** `communication-demandes-attente`
- **Onglet :** Suivi document > Demandes de documents > En attente du salarié
- **Où le trouver :** Communication > Suivi document > Demandes de documents > En attente du salarié
- **Rôles autorisés :** RH / Admin, service RH

**Objectif :** Voir les demandes auxquelles les salariés n'ont pas encore répondu.

### Prérequis

- Avoir le profil RH / Admin ou appartenir au service RH.
- Avoir envoyé une demande, ou être référent du salarié.

### Procédures

**Relancer un salarié**

1. Ouvrez « En attente du salarié ».
2. Repérez les demandes les plus anciennes, en tête de liste.
3. Écrivez au salarié dans « Mes échanges » : il n'y a pas de bouton de relance.

### Règles et blocages

- La demande la plus ancienne est en tête. La liste affiche 10 demandes par page.
- Aucune relance automatique n'est envoyée.
- Rien à valider ici : la demande passe dans « À vérifier » dès que le salarié répond.

### Actions disponibles

- **Mes salariés / Tous** : RH / Admin seulement : élargit la liste à toute l'entreprise.

### Questions fréquentes

**Puis-je annuler une demande envoyée par erreur ?**

Non. Prévenez le salarié ; il peut répondre par écrit, et vous validerez sa réponse.

### Source des données

- Demandes et réponses (adp_demandes_documents)
- Fichiers joints (adp_documents)
- Référents : période de contrat en vigueur (adp_periodes_contrat)
- Salariés et services (collaborateurs)

### Droits d'accès

- **Service RH** : Ses propres demandes, et celles des salariés dont il est RH référent ou RRH référent.
- **RH / Admin** : En plus : demandes de toute l'entreprise, avec « Tous ».
- **Autres salariés et managers** : Aucun accès : ils sont renvoyés à l'accueil.

### Visite guidée

1. **En attente du salarié** : Les demandes sans réponse, les plus anciennes d'abord. Il n'y a pas de relance automatique.

**Mots-clés :** en attente du salarié, relance, sans réponse, annuler une demande

## Suivi document > Demandes de documents > Terminées

- **Identifiant :** `communication-demandes-terminees`
- **Onglet :** Suivi document > Demandes de documents > Terminées
- **Où le trouver :** Communication > Suivi document > Demandes de documents > Terminées
- **Rôles autorisés :** RH / Admin, service RH

**Objectif :** Retrouver les demandes validées ou refusées.

### Prérequis

- Avoir le profil RH / Admin ou appartenir au service RH.
- Avoir envoyé une demande, ou être référent du salarié.

### Procédures

**Retrouver une décision**

1. Ouvrez « Terminées ».
2. Lisez le statut et sa date.
3. Pour un refus, lisez le motif sous la ligne.

### Règles et blocages

- La demande traitée en dernier est en tête. La liste affiche 10 demandes par page.
- Une demande refusée revient dans « À vérifier » si le salarié répond à nouveau.
- Une décision ne se modifie pas depuis cet écran.

### Actions disponibles

- **Prévisualiser / Télécharger** : Affiche ou enregistre le fichier du salarié.
- **Mes salariés / Tous** : RH / Admin seulement : élargit la liste à toute l'entreprise.

### Questions fréquentes

**J'ai validé par erreur. Que faire ?**

La validation ne s'annule pas. Envoyez une nouvelle demande au salarié.

### Source des données

- Demandes et réponses (adp_demandes_documents)
- Fichiers joints (adp_documents)
- Référents : période de contrat en vigueur (adp_periodes_contrat)
- Salariés et services (collaborateurs)

### Droits d'accès

- **Service RH** : Ses propres demandes, et celles des salariés dont il est RH référent ou RRH référent.
- **RH / Admin** : En plus : demandes de toute l'entreprise, avec « Tous ».
- **Autres salariés et managers** : Aucun accès : ils sont renvoyés à l'accueil.

### Visite guidée

1. **Demandes terminées** : Les réponses validées ou refusées. Après un refus, le salarié peut répondre à nouveau : la demande revient alors dans « À vérifier ».

**Mots-clés :** terminées, validé, refusé, motif du refus, historique

## Suivi document > Justificatifs déposés spontanément > En attente

- **Identifiant :** `communication-justificatifs`
- **Onglet :** Suivi document > Justificatifs déposés spontanément > En attente
- **Où le trouver :** Communication > Suivi document > Justificatifs déposés spontanément > En attente
- **Rôles autorisés :** RH / Admin, service RH

**Objectif :** Vérifier les documents que les salariés déposent sans qu'on les leur demande.

### Prérequis

- Avoir le profil RH / Admin ou appartenir au service RH.
- Être référent du salarié, ou être RH / Admin et choisir « Tous ».

### Procédures

**Vérifier un justificatif**

1. Repérez le document dans « En attente ».
2. Cliquez sur « Consulter » pour le lire sous la ligne.
3. Cliquez sur « Valider », ou sur « Refuser » en indiquant le motif.

### Règles et blocages

- Le motif est obligatoire pour refuser (1 000 caractères au plus). Le salarié le voit.
- Vous ne pouvez pas traiter un document qui vous concerne.
- Les fichiers envoyés en réponse à une demande se traitent dans « Demandes de documents », pas ici.
- Le dépôt le plus ancien est en tête. La liste affiche 10 documents par page.

### Actions disponibles

- **Consulter / Télécharger** : Affiche ou enregistre le document, et marque la notification comme lue.
- **Valider** : Accepte le document à la date du jour et notifie le salarié.
- **Refuser** : Ouvre la saisie du motif ; « Confirmer le refus » notifie le salarié.
- **Mes salariés / Tous** : RH / Admin seulement : élargit la liste à toute l'entreprise.

### Questions fréquentes

**Consulter un document suffit-il à le traiter ?**

Non. Il reste « En attente » tant que vous ne l'avez pas validé ou refusé.

**Que peut faire le salarié après un refus ?**

Déposer un nouveau document dans « Mon dossier > Mes documents ».

**Un document en attente a disparu. Pourquoi ?**

Un autre RH l'a traité, ou le salarié l'a supprimé avant sa validation.

### Source des données

- Documents et fichiers (adp_documents)
- Référents : période de contrat en vigueur (adp_periodes_contrat)
- Salariés et services (collaborateurs)

### Droits d'accès

- **Service RH** : Documents des salariés dont il est RH référent ou RRH référent sur le contrat en vigueur.
- **RH / Admin** : En plus : documents de toute l'entreprise, avec « Tous ».
- **Autres salariés et managers** : Aucun accès : ils sont renvoyés à l'accueil.

### Visite guidée

1. **Justificatifs déposés** : Ces documents viennent des salariés, sans demande de votre part. « En attente » réunit ceux à vérifier.
2. **Mes salariés ou tous** (RH / Admin) : Ce choix vaut pour toute la page : demandes et justificatifs.
3. **Vérifier un justificatif** : Consultez le document, puis validez ou refusez. Le salarié est notifié de votre décision.

**Mots-clés :** justificatif, dépôt, en attente, pièce d'identité, RIB, consulter, valider, refuser

## Suivi document > Justificatifs déposés spontanément > Terminé

- **Identifiant :** `communication-justificatifs-termines`
- **Onglet :** Suivi document > Justificatifs déposés spontanément > Terminé
- **Où le trouver :** Communication > Suivi document > Justificatifs déposés spontanément > Terminé
- **Rôles autorisés :** RH / Admin, service RH

**Objectif :** Retrouver les justificatifs validés ou refusés.

### Prérequis

- Avoir le profil RH / Admin ou appartenir au service RH.
- Être référent du salarié, ou être RH / Admin et choisir « Tous ».

### Procédures

**Retrouver un document traité**

1. Cliquez sur « Terminé ».
2. Repérez le salarié, le type de document et la date.
3. Cliquez sur « Consulter » ou « Télécharger ».

### Règles et blocages

- Le document traité en dernier est en tête. La liste affiche 10 documents par page.
- Un document déposé par le service RH depuis le dossier personnel est validé d'office : il apparaît directement ici.
- Une décision ne se modifie pas depuis cet écran.

### Actions disponibles

- **Consulter / Télécharger** : Affiche ou enregistre le document.
- **Mes salariés / Tous** : RH / Admin seulement : élargit la liste à toute l'entreprise.

### Questions fréquentes

**Où voir tous les documents d'un seul salarié ?**

Dans « Suivi document » : cherchez le salarié en haut de l'écran.

### Source des données

- Documents et fichiers (adp_documents)
- Référents : période de contrat en vigueur (adp_periodes_contrat)
- Salariés et services (collaborateurs)

### Droits d'accès

- **Service RH** : Documents des salariés dont il est RH référent ou RRH référent sur le contrat en vigueur.
- **RH / Admin** : En plus : documents de toute l'entreprise, avec « Tous ».
- **Autres salariés et managers** : Aucun accès : ils sont renvoyés à l'accueil.

### Visite guidée

1. **Justificatifs traités** : Les documents validés ou refusés, avec leur date et le motif d'un refus. Ils restent consultables.

**Mots-clés :** terminé, document validé, document refusé, historique, télécharger
