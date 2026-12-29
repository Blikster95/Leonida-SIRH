# Fiches d'utilisation du module Paramétrage

Miroir lisible de `src/modules/parametrage/donnees/fichesUtilisation.ts`, qui alimente la « Visite guidée » du module.
Toute modification se fait d'abord dans ce fichier source.

## Présentation générale du module Paramétrage

- **Identifiant :** `parametrage`
- **Adresse :** `/parametrage`
- **Accès :** RH / Admin

**Objectif :** Régler les référentiels de l'entreprise, communs à tous les modules, et suivre la sécurité du SIRH.

### Actions principales

- Tenir à jour la fiche d'identité de l'entreprise dans « Entreprise ».
- Régler les cycles de travail, les majorations et les jours fériés dans « GTA ».
- Gérer les listes proposées dans les formulaires (services, postes, sites…) dans « Administration du personnel ».
- Régler les compétences, les notes, la matrice 9-box et les délais légaux dans « Entretiens & Performance ».
- Gérer les modèles Word des contrats, avenants et certificats de travail dans « Document ».
- Vérifier le rôle et le compte de chaque salarié dans « Annuaire des accès ».
- Contrôler la sécurité et consulter le journal d'audit dans « Cybersécurité ».
- Retrouver qui a modifié un réglage, et quand, dans « Historique ».
- Lancer la « Visite guidée » en haut de la page pour découvrir les réglages, étape par étape.

### Étapes

1. Ouvrez « Paramétrage » dans le menu, puis choisissez un onglet.
2. Choisissez un sous-onglet si l'onglet en propose.
3. Ajoutez ou modifiez un réglage, puis enregistrez.
4. Vérifiez le message de confirmation ; la modification apparaît dans « Historique ».

### Règles clés

- Module réservé aux RH / Admin : tout autre profil est renvoyé vers l'accueil.
- Un réglage modifié s'applique à tous les modules qui l'utilisent.
- Dans les référentiels, un élément se désactive au lieu de se supprimer : les fiches qui l'utilisent déjà le conservent.
- Depuis l'onglet « Entreprise », la visite guidée parcourt tout le module ; depuis un autre onglet, elle présente cet onglet seulement.

### Visite guidée

1. **Les onglets du Paramétrage** : Chaque onglet regroupe les réglages d'un domaine. Un réglage modifié ici s'applique à tous les modules qui l'utilisent.

**Mots-clés :** paramétrage, réglages, configuration, référentiels, onglets, droits, RH / Admin, visite guidée

## Entreprise

- **Identifiant :** `parametrage-entreprise`
- **Adresse :** `/parametrage?onglet=entreprise`
- **Accès :** RH / Admin

**Objectif :** Tenir à jour la fiche d'identité légale et sectorielle de l'entreprise, reprise par l'ensemble des modules.

### Actions principales

- Modifier l'identité légale : raison sociale, forme juridique, SIREN et SIRET.
- Modifier l'activité : secteur, code NAF, convention collective et typologie PME.
- Modifier l'adresse du siège social.

### Étapes

1. Ouvrez Paramétrage : l'onglet « Entreprise » s'affiche en premier.
2. Modifiez les champs voulus.
3. Cliquez sur « Enregistrer la fiche ».
4. Si des erreurs s'affichent, corrigez les champs signalés et enregistrez de nouveau.

### Règles clés

- Tous les champs sont obligatoires.
- Le SIREN compte 9 chiffres et le SIRET 14 ; le SIRET commence par le SIREN.
- Le bouton d'enregistrement reste grisé tant que rien n'a changé.

### Visite guidée

1. **La fiche de l'entreprise** : Identité légale, activité et siège social. Tous les champs sont obligatoires, et le SIRET doit commencer par le SIREN.
2. **Enregistrer la fiche** : Le bouton s'active dès qu'un champ change. La modification est ensuite inscrite dans l'onglet « Historique ».

**Mots-clés :** entreprise, raison sociale, forme juridique, SIREN, SIRET, code NAF, convention collective, siège social, adresse

## GTA

- **Identifiant :** `parametrage-gta`
- **Adresse :** `/parametrage?onglet=gta`
- **Accès :** RH / Admin

**Objectif :** Régler les règles de la gestion des temps : cycles de travail, majorations et jours non travaillés.

### Actions principales

- Gérer les cycles et les horaires dans « Cycles & Horaires collectifs ».
- Gérer les taux dans « Majorations heures sup ».
- Tenir le calendrier dans « Jours fériés & ponts ».

### Étapes

1. Ouvrez Paramétrage, puis « GTA ».
2. Choisissez un des 3 sous-onglets.
3. Modifiez le réglage et enregistrez.

### Règles clés

- Ces réglages alimentent les compteurs et les contrôles du module GTA.

**Mots-clés :** GTA, temps de travail, cycles, majorations, jours fériés

### GTA > Cycles & Horaires collectifs

- **Identifiant :** `parametrage-gta-cycles`
- **Adresse :** `/parametrage?onglet=gta&sous=cycles`
- **Accès :** RH / Admin

**Objectif :** Définir les régimes horaires de l'entreprise, l'horaire affiché aux salariés, les droits RTT et le forfait annuel.

#### Actions principales

- Ajouter un cycle : code, libellé, heures par semaine et RTT par an.
- Déclarer un forfait jours et son nombre de jours travaillés par an.
- Renseigner l'horaire collectif, la pause déjeuner et une plage fixe de présence facultative.
- Désactiver un cycle qui n'est plus utilisé, en décochant « Cycle actif ».

#### Étapes

1. Pour un nouveau cycle, remplissez « Ajouter un cycle », puis cliquez sur « Ajouter le cycle ».
2. Pour un cycle existant, cliquez sur le crayon de sa carte, modifiez-le, puis cliquez sur « Enregistrer ».
3. Contrôlez sur la carte la durée hebdomadaire, ou le nombre de JDR pour un forfait jours.

#### Règles clés

- Les cycles s'appliquent aux contrats de l'Administration du personnel et aux compteurs de la GTA.
- Le code d'un cycle ne peut plus être modifié après sa création.
- Un avertissement signale un horaire dont la durée sur 5 jours diffère de celle du cycle.
- Les JDR d'un forfait jours ne se saisissent pas : ils sont calculés d'après le forfait annuel et les jours fériés.
- Modifier le forfait annuel recalcule les JDR de l'année en cours des salariés du cycle.

#### Visite guidée

1. **Les cycles de travail** : Chaque carte résume un cycle : durée, RTT ou JDR calculés, et horaire collectif. Le crayon ouvre la modification.
2. **Ajouter ou modifier un cycle** : Choisissez bien le code : il ne pourra plus être modifié. Pour un forfait jours, indiquez seulement les jours travaillés par an.

**Mots-clés :** cycle, horaire collectif, pause déjeuner, plage fixe, 35 heures, RTT, JDR, forfait jours, 218 jours

### GTA > Majorations heures sup

- **Identifiant :** `parametrage-gta-majorations`
- **Adresse :** `/parametrage?onglet=gta&sous=majorations`
- **Accès :** RH / Admin

**Objectif :** Fixer le taux de majoration et le mode de compensation de chaque tranche d'heures supplémentaires.

#### Actions principales

- Ajouter une tranche avec la dernière ligne du tableau.
- Modifier l'intitulé, le taux ou la compensation d'une tranche.
- Supprimer une tranche, après confirmation.

#### Étapes

1. Modifiez les champs directement dans la ligne de la tranche.
2. Cliquez sur l'icône d'enregistrement de cette ligne.
3. Pour une nouvelle tranche, remplissez la dernière ligne, puis cliquez sur « Ajouter ».

#### Règles clés

- Chaque ligne s'enregistre séparément.
- Le taux est compris entre 0 et 300 %.
- Repos compensateur : les heures majorées alimentent le compteur de récupération.
- Paiement : les heures majorées sont versées en paie.

#### Visite guidée

1. **Les heures supplémentaires** : Un taux et une compensation par tranche : repos compensateur ou paiement. Chaque ligne s'enregistre séparément ; la dernière sert à en ajouter une.

**Mots-clés :** majoration, heures supplémentaires, taux, tranche, repos compensateur, récupération, paiement

### GTA > Jours fériés & ponts

- **Identifiant :** `parametrage-gta-feries`
- **Adresse :** `/parametrage?onglet=gta&sous=feries`
- **Accès :** RH / Admin

**Objectif :** Tenir le calendrier des jours non travaillés, exclus du calcul des jours ouvrés des demandes d'absence.

#### Actions principales

- Afficher le calendrier d'une année.
- Ajouter un pont, une fermeture ou un jour férié supplémentaire.
- Supprimer un jour ajouté, après confirmation.

#### Étapes

1. Choisissez l'année en haut du calendrier.
2. Choisissez la nature du jour, sa date et son libellé.
3. Cliquez sur « Ajouter au calendrier ».

#### Règles clés

- Les jours fériés légaux sont verrouillés : ils ne se suppriment pas.
- Un jour qui tombe un week-end ne peut pas être ajouté : il n'est déjà pas travaillé.
- Un jour supprimé redevient un jour ouvré.
- Un jour férié ajouté recalcule les JDR des forfaits jours ; un pont ou une fermeture ne les réduit pas.

#### Visite guidée

1. **Jours fériés et ponts** : Ces jours ne sont pas décomptés des demandes d'absence. Ajoutez vos ponts et fermetures ; les jours fériés légaux, marqués d'un cadenas, sont verrouillés.

**Mots-clés :** jours fériés, pont, fermeture, calendrier, jour férié local, jours ouvrés

## Administration du personnel

- **Identifiant :** `parametrage-adp`
- **Adresse :** `/parametrage?onglet=organisation`
- **Accès :** RH / Admin

**Objectif :** Gérer les listes de choix proposées dans les formulaires de l'Administration du personnel.

### Actions principales

- Ajouter un élément avec le formulaire placé à côté de la liste.
- Modifier un élément avec le crayon.
- Désactiver ou réactiver un élément avec le bouton marche / arrêt.

### Étapes

1. Choisissez un des 6 sous-onglets.
2. Pour un ajout, remplissez le formulaire, puis validez.
3. Pour une modification, cliquez sur le crayon de la ligne, modifiez, puis enregistrez.

### Règles clés

- Aucune suppression : un élément désactivé n'est plus proposé à la saisie, mais reste affiché sur les fiches qui l'utilisent déjà.
- Deux éléments d'une même liste ne peuvent pas porter le même libellé, même avec une casse ou des accents différents.
- Le nombre de fiches qui utilisent un élément est affiché sur sa ligne.

### Visite guidée

1. **Les référentiels du personnel** : 6 listes alimentent les formulaires : services, postes, sites, types de documents, catégories de tickets, mutuelle et prévoyance.

**Mots-clés :** référentiel, liste, désactiver, réactiver, administration du personnel, ADP

### Administration du personnel > Services

- **Identifiant :** `parametrage-adp-services`
- **Adresse :** `/parametrage?onglet=organisation&sous=services`
- **Accès :** RH / Admin

**Objectif :** Gérer les services et départements proposés sur les contrats.

#### Actions principales

- Ajouter un service avec son code et son libellé.
- Modifier le code ou le libellé d'un service.
- Désactiver ou réactiver un service.

#### Étapes

1. Saisissez le code et le libellé du service.
2. Validez l'ajout.
3. Créez ensuite ses postes dans le sous-onglet « Postes ».

#### Règles clés

- Le code compte 2 à 20 caractères : majuscules, chiffres ou « _ ».
- Un changement de code est reporté sur les salariés, les contrats, les postes et le recrutement.
- Le code RH ne peut pas être modifié : il porte les droits d'accès du service RH.

#### Visite guidée

1. **La liste des éléments** : Le crayon modifie un élément, le bouton marche / arrêt le désactive. Rien ne se supprime : les fiches qui utilisent déjà l'élément le conservent.
2. **Ajouter un élément** : Le nouvel élément est aussitôt proposé dans les formulaires. Un libellé déjà utilisé est signalé dès la saisie.

**Mots-clés :** service, département, code service, organisation

### Administration du personnel > Postes

- **Identifiant :** `parametrage-adp-postes`
- **Adresse :** `/parametrage?onglet=organisation&sous=postes`
- **Accès :** RH / Admin

**Objectif :** Gérer les intitulés de poste proposés selon le service choisi.

#### Actions principales

- Ajouter un poste rattaché à un service.
- Renommer un poste ou changer son service.
- Désactiver ou réactiver un poste.

#### Étapes

1. Choisissez le service de rattachement.
2. Saisissez l'intitulé du poste.
3. Validez l'ajout.

#### Règles clés

- Un poste se rattache à un service actif.
- Un renommage est reporté sur les contrats qui portent ce poste.

**Mots-clés :** poste, intitulé, métier, fonction, service de rattachement

### Administration du personnel > Sites

- **Identifiant :** `parametrage-adp-sites`
- **Adresse :** `/parametrage?onglet=organisation&sous=sites`
- **Accès :** RH / Admin

**Objectif :** Gérer les lieux de travail proposés sur les contrats et les avenants.

#### Actions principales

- Ajouter un site, avec sa ville ou son adresse courte.
- Renommer un site.
- Désactiver ou réactiver un site.

#### Étapes

1. Saisissez le nom du site.
2. Complétez la ville ou l'adresse courte.
3. Validez l'ajout.

#### Règles clés

- Un renommage est reporté sur le lieu de travail des contrats.

**Mots-clés :** site, lieu de travail, établissement, ville, adresse

### Administration du personnel > Types de documents

- **Identifiant :** `parametrage-adp-documents`
- **Adresse :** `/parametrage?onglet=organisation&sous=documents`
- **Accès :** RH / Admin

**Objectif :** Gérer les pièces justificatives demandées aux salariés dans « Mon dossier ».

#### Actions principales

- Ajouter un type de document.
- Indiquer si le document est obligatoire.
- Désactiver ou réactiver un type de document.

#### Étapes

1. Saisissez le libellé du document.
2. Cochez « Obligatoire » si nécessaire.
3. Validez l'ajout.

#### Règles clés

- Un document obligatoire porte le badge « Obligatoire » dans « Mon dossier ».

**Mots-clés :** document, pièce justificative, obligatoire, mon dossier

### Administration du personnel > Catégories de tickets

- **Identifiant :** `parametrage-adp-tickets`
- **Adresse :** `/parametrage?onglet=organisation&sous=tickets`
- **Accès :** RH / Admin

**Objectif :** Gérer les thèmes proposés à l'ouverture d'un ticket RH.

#### Actions principales

- Ajouter une catégorie.
- Renommer une catégorie.
- Désactiver ou réactiver une catégorie.

#### Étapes

1. Saisissez le libellé de la catégorie.
2. Validez l'ajout.

#### Règles clés

- Une catégorie désactivée n'est plus proposée aux salariés, mais les tickets existants la conservent.

**Mots-clés :** ticket, catégorie, thème, demande RH

### Administration du personnel > Mutuelle & Prévoyance

- **Identifiant :** `parametrage-adp-protection`
- **Adresse :** `/parametrage?onglet=organisation&sous=protection`
- **Accès :** RH / Admin

**Objectif :** Gérer les régimes de mutuelle et de prévoyance, et les motifs de dispense, de modification et de résiliation.

#### Actions principales

- Ajouter un régime de mutuelle, avec ou sans option, avec ou sans famille.
- Ajouter un régime de prévoyance.
- Ajouter un motif de dispense d'adhésion, de modification ou de résiliation.

#### Étapes

1. Repérez la liste concernée : mutuelle, prévoyance ou motifs.
2. Remplissez le formulaire placé à côté.
3. Validez l'ajout.

#### Règles clés

- Les indicateurs « avec option » et « avec famille » d'un régime, et le type d'un motif, sont fixés à la création.

**Mots-clés :** mutuelle, prévoyance, protection sociale, dispense, résiliation, motif, option, famille

## Entretiens & Performance

- **Identifiant :** `parametrage-entretiens`
- **Adresse :** `/parametrage?onglet=entretiens`
- **Accès :** RH / Admin

**Objectif :** Régler les compétences, les échelles de notes, la matrice 9-box et les délais du parcours professionnel.

### Actions principales

- Gérer les compétences évaluées dans « Compétences ».
- Nommer les niveaux de notes dans « Échelles & libellés ».
- Fixer les seuils de performance dans « Matrice 9-box ».
- Régler les délais dans « Parcours professionnel ».

### Étapes

1. Ouvrez Paramétrage, puis « Entretiens & Performance ».
2. Choisissez un des 4 sous-onglets.
3. Modifiez le réglage et enregistrez.

### Règles clés

- Ces réglages s'appliquent au module Entretiens & Performance.

**Mots-clés :** entretiens, performance, compétences, notes, 9-box, parcours professionnel

### Entretiens & Performance > Compétences

- **Identifiant :** `parametrage-entretiens-competences`
- **Adresse :** `/parametrage?onglet=entretiens&sous=competences`
- **Accès :** RH / Admin

**Objectif :** Gérer les compétences évaluées pendant les entretiens.

#### Actions principales

- Ajouter une compétence et la ranger dans une famille.
- Modifier le libellé ou la famille d'une compétence.
- Désactiver ou réactiver une compétence.

#### Étapes

1. Saisissez le libellé de la compétence.
2. Choisissez une famille existante ou saisissez-en une nouvelle.
3. Cliquez sur « Ajouter ».

#### Règles clés

- Une compétence ne se supprime pas : désactivée, elle reste dans les entretiens qui la contiennent.
- Deux compétences ne peuvent pas porter le même libellé.

#### Visite guidée

1. **Les compétences évaluées** : Cette liste alimente les entretiens. Une compétence désactivée reste dans les entretiens qui la contiennent déjà.

**Mots-clés :** compétence, famille, savoir-être, savoir-faire, référentiel

### Entretiens & Performance > Échelles & libellés

- **Identifiant :** `parametrage-entretiens-echelles`
- **Adresse :** `/parametrage?onglet=entretiens&sous=echelles`
- **Accès :** RH / Admin

**Objectif :** Nommer les niveaux de 1 à 5 des notes de compétence et de l'évaluation globale.

#### Actions principales

- Modifier le libellé de chaque niveau.
- Activer ou couper la conversion des notes sur 10.

#### Étapes

1. Modifiez les libellés, du niveau 1 (le plus bas) au niveau 5 (le plus haut).
2. Activez la conversion sur 10 si vous en avez besoin.
3. Cliquez sur « Enregistrer ».

#### Règles clés

- Deux niveaux d'une même échelle ne peuvent pas porter le même libellé.
- Conversion sur 10 : une note de 4 sur 5 vaut 8 sur 10, pour la comparer aux notes de la Formation et du Recrutement.

#### Visite guidée

1. **Les échelles de notes** : Nommez chaque niveau, de 1 (le plus bas) à 5 (le plus haut), pour les compétences et pour l'évaluation globale.

**Mots-clés :** échelle, note, niveau, libellé, évaluation globale, conversion sur 10

### Entretiens & Performance > Matrice 9-box

- **Identifiant :** `parametrage-entretiens-matrice`
- **Adresse :** `/parametrage?onglet=entretiens&sous=matrice`
- **Accès :** RH / Admin

**Objectif :** Définir à partir de quelle note la performance est faible, moyenne ou élevée dans la matrice 9-box.

#### Actions principales

- Choisir la note maximale du niveau « Faible ».
- Choisir la note maximale du niveau « Moyen ».
- Contrôler l'aperçu de la correspondance.

#### Étapes

1. Choisissez les deux seuils.
2. Vérifiez l'aperçu, mis à jour aussitôt.
3. Cliquez sur « Enregistrer ».

#### Règles clés

- Le seuil « Moyen » doit être supérieur au seuil « Faible ».
- Le potentiel est noté de 1 à 3 : chaque note correspond à un niveau, sans seuil à régler.

#### Visite guidée

1. **La matrice 9-box** : Choisissez les notes qui correspondent à une performance faible, moyenne ou élevée. L'aperçu se met à jour pendant la saisie.

**Mots-clés :** 9-box, matrice, performance, potentiel, seuil, talents

### Entretiens & Performance > Parcours professionnel

- **Identifiant :** `parametrage-entretiens-parcours`
- **Adresse :** `/parametrage?onglet=entretiens&sous=parcours`
- **Accès :** RH / Admin

**Objectif :** Régler les délais de l'entretien de parcours professionnel, qui servent à signaler les entretiens dus.

#### Actions principales

- Régler le délai du premier entretien après l'embauche.
- Régler la fréquence de l'entretien périodique.
- Régler la fréquence de l'état des lieux récapitulatif.

#### Étapes

1. Saisissez les 3 délais.
2. Comparez-les au délai légal rappelé sous chaque champ.
3. Cliquez sur « Enregistrer ».

#### Règles clés

- Délais légaux affichés : 12 mois après l'embauche, puis tous les 4 ans, avec un état des lieux tous les 8 ans (Code du travail, art. L6315-1).
- L'état des lieux ne peut pas être plus fréquent que l'entretien périodique.

#### Visite guidée

1. **Les délais du parcours professionnel** : Ces délais servent à signaler les entretiens dus dans les campagnes. Le délai légal est rappelé sous chaque champ.

**Mots-clés :** parcours professionnel, entretien professionnel, délai légal, état des lieux, L6315-1

## Document

- **Identifiant :** `parametrage-document`
- **Adresse :** `/parametrage?onglet=document`
- **Accès :** RH / Admin

**Objectif :** Gérer les modèles Word qui servent à générer les contrats de travail, les avenants et les certificats de travail en PDF.

### Actions principales

- Télécharger un des 4 modèles : contrat de travail CDI, contrat de travail CDD, avenant de changement de temps de travail, certificat de travail.
- Voir le rendu d'un modèle avec « Aperçu PDF », rempli de valeurs d'exemple.
- Remplacer un modèle par votre fichier Word avec « Remplacer (.docx) ».
- Consulter la liste des variables utilisables dans les modèles.

### Étapes

1. Ouvrez Paramétrage, puis « Document ».
2. Cliquez sur « Télécharger (.docx) » sur le modèle à modifier.
3. Modifiez le fichier dans Word, en gardant les variables entre doubles accolades.
4. Cliquez sur « Remplacer (.docx) » et choisissez votre fichier.
5. Vérifiez le résultat avec « Aperçu PDF ».

### Règles clés

- Le dernier modèle importé sert à toutes les générations suivantes. Les PDF déjà générés ne changent pas.
- Les modèles d'origine sont une base de travail : faites-les relire avant de les utiliser.
- Fichier accepté : Word .docx de 3 Mo au plus. Une variable inconnue, une zone de texte, des colonnes, une note de bas de page ou une modification suivie est refusée, avec l'explication.
- Une information absente du dossier est laissée en pointillés dans le PDF et signalée à la génération.
- Le signataire de l'entreprise est la personne connectée qui génère le document. Pour un certificat déposé automatiquement avant le terme d'un contrat, c'est le RH référent du salarié, sinon un RH / Admin du service RH.
- Certificat de travail : la ligne du tableau des emplois se répète pour chaque période. Le texte placé entre {{si_portabilite}} et {{fin_portabilite}} disparaît du PDF en cas de démission, de retraite ou de décès, ou sans mutuelle ni prévoyance ; un modèle sans ces deux balises autour de la portabilité est refusé.
- L'apprentissage et la professionnalisation passent par un Cerfa : ils n'ont pas de modèle ici.

### Visite guidée

1. **Les modèles Word** : Un modèle par document : téléchargez-le, modifiez-le dans Word, puis remplacez-le. « Aperçu PDF » montre le résultat avec des valeurs d'exemple.
2. **Les variables disponibles** : Recopiez-les dans vos modèles avec leurs accolades : elles sont remplacées par les données de l'entreprise, du salarié et du contrat.

**Mots-clés :** modèle Word, modèle de contrat, docx, variables, balises, contrat de travail, avenant, certificat de travail, CDI, CDD, aperçu PDF, importer un modèle, remplacer un modèle

## Annuaire des accès

- **Identifiant :** `parametrage-acces`
- **Adresse :** `/parametrage?onglet=acces`
- **Accès :** RH / Admin

**Objectif :** Voir qui a accès au SIRH, avec quel rôle et dans quel état se trouve son compte.

### Actions principales

- Rechercher un salarié par nom, e-mail ou matricule.
- Filtrer par rôle, service, état du compte, double authentification ou écart de rôle.
- Ouvrir les événements d'un compte dans le journal d'audit avec « Journal ».
- Ouvrir l'application avec les droits d'un compte avec « Tester ».

### Étapes

1. Ouvrez Paramétrage, puis « Annuaire des accès ».
2. Choisissez un ou plusieurs filtres, puis cliquez sur « Filtrer ».
3. Sur la ligne du salarié, cliquez sur « Journal » pour voir ses événements, ou sur « Tester » pour utiliser l'application avec ses droits.
4. Pour terminer un test, quittez le mode proxy depuis le bandeau affiché en haut de la page.

### Règles clés

- Annuaire des accès en lecture seule : ni le rôle, ni le mot de passe, ni le blocage d'un compte ne s'y modifient.
- Un compte bloqué se débloque seul à l'heure indiquée ; un salarié sorti n'a plus accès, même si son compte existe encore.
- Un salarié « Sans compte » embauché depuis « Parcours » active son compte avec un lien, créé dans « Parcours » par le service RH ou un RH / Admin.
- « Encadre sans le rôle Manager » : des salariés présents lui sont rattachés, mais son rôle est Collaborateur. « Manager sans équipe » : personne ne lui est rattaché.
- Pendant un test, les actions sont réelles, faites au nom du compte testé, et tracées au nom de l'administrateur dans le journal d'audit.
- « Tester » n'est proposé ni pour son propre compte, ni pour un salarié sorti ou sans compte, ni pendant un test déjà en cours.
- En mode proxy, l'annuaire des accès n'est accessible que si le compte testé est lui aussi RH / Admin.
- Les mots de passe, les secrets de double authentification, les salaires, le NIR et l'IBAN n'y figurent jamais.

### Visite guidée

1. **Trouver un compte** : Recherchez un salarié, ou filtrez par rôle, service, état du compte, double authentification ou écart de rôle.
2. **Les accès de chaque salarié** : Rôle, état du compte et double authentification. « Journal » ouvre les événements du compte ; « Tester » ouvre l'application avec ses droits, et tout est tracé à votre nom.

**Mots-clés :** annuaire des accès, accès, compte, rôle, droits, habilitation, compte bloqué, sans compte, double authentification, tester un compte, mode proxy, écart de rôle

## Cybersécurité

- **Identifiant :** `parametrage-cybersecurite`
- **Adresse :** `/parametrage?onglet=cybersecurite`
- **Accès :** RH / Admin

**Objectif :** Contrôler les protections actives, réagir à une cyberattaque, consulter le journal d'audit et protéger son propre compte.

### Actions principales

- Vérifier l'état des protections dans « Synthèse ».
- Suivre la fiche réflexe en cas de cyberattaque dans « Gestion de crise ».
- Rechercher et exporter des événements dans « Journal d'audit ».
- Suivre les garde-fous RGPD, exporter ou effacer les données d'une personne dans « RGPD ».
- Protéger son compte dans « Double authentification ».

### Étapes

1. Ouvrez Paramétrage, puis « Cybersécurité ».
2. Choisissez un des 5 sous-onglets.

### Règles clés

- En mode proxy, cet onglet n'est accessible que si le compte testé est lui aussi RH / Admin.

**Mots-clés :** cybersécurité, sécurité, crise, audit, 2FA, mode proxy

### Cybersécurité > Synthèse

- **Identifiant :** `parametrage-cybersecurite-synthese`
- **Adresse :** `/parametrage?onglet=cybersecurite&sous=synthese`
- **Accès :** RH / Admin

**Objectif :** Voir l'état réel des protections du SIRH.

#### Actions principales

- Contrôler la politique de mot de passe, le verrouillage des comptes et l'expiration des sessions.
- Contrôler le chiffrement du NIR et de l'IBAN, et le blocage de la connexion de démonstration.
- Suivre le nombre de comptes RH / Admin protégés par la double authentification.
- Contrôler les en-têtes HTTP de sécurité reçus par le navigateur.

#### Étapes

1. Parcourez les cartes.
2. Repérez celles qui portent le badge « À vérifier ».
3. Lisez le détail de la carte, puis prévenez la personne qui administre le serveur.

#### Règles clés

- « Actif » : la protection est en place. « À vérifier » : une action est nécessaire. « Facultatif » : simple information.
- Les valeurs sont mesurées sur le serveur, en base ou dans le navigateur ; rien ne se règle sur cet écran.
- La clé de chiffrement n'est jamais affichée.

#### Visite guidée

1. **L'état des protections** : Chaque carte montre l'état réel d'un contrôle. « Actif » : tout va bien. « À vérifier » : une action est nécessaire.

**Mots-clés :** synthèse, contrôle, mot de passe, verrouillage, expiration, chiffrement, NIR, IBAN, en-têtes HTTP

### Cybersécurité > Gestion de crise

- **Identifiant :** `parametrage-cybersecurite-crise`
- **Adresse :** `/parametrage?onglet=cybersecurite&sous=crise`
- **Accès :** RH / Admin

**Objectif :** Savoir quoi faire, qui prévenir et dans quels délais en cas de cyberattaque ou de fuite de données.

#### Actions principales

- Contact, Cybermalveillance.gouv.fr et 17Cyber : Premier réflexe pour une PME : diagnostic en ligne, conseils, mise en relation avec un prestataire et orientation pour porter plainte. En cas d'urgence, appelez le 17. (https://17cyber.gouv.fr/, https://www.cybermalveillance.gouv.fr/)
- Contact, CERT-FR (ANSSI) : Incidents des administrations et des entités réglementées (opérateurs d'importance vitale, entités NIS2). Joignable 24h/24 et 7j/7 ; depuis l'étranger, +33 9 70 83 32 18. (3218, cert-fr@ssi.gouv.fr, https://cert.cyber.gouv.fr/contact/)
- Contact, CNIL : À notifier si des données personnelles sont perdues, divulguées ou inaccessibles, avec un risque pour les personnes. (https://notifications.cnil.fr/notifications/, https://www.cnil.fr/fr/notifier-une-violation-de-donnees-personnelles)
- Imprimer la fiche à l'avance, pour l'avoir sous la main si le SIRH est indisponible.

#### Étapes

1. Préparation et détection. Avant la crise : tenez à jour l'annuaire de crise, la liste des systèmes essentiels et des sauvegardes testées. Repérez les signes : fichiers chiffrés, connexions inhabituelles, comptes bloqués, demande de rançon. Réunissez la cellule de crise : direction, informatique, RH, juridique et communication. Ouvrez un journal de crise : heure, constat, décision et auteur. L'heure de découverte fait courir les délais légaux.
2. Confinement. Débranchez du réseau les machines touchées, sans les éteindre ni les réinstaller, pour garder les preuves. Isolez les sauvegardes et coupez les accès à distance suspects. Bloquez les comptes compromis et changez leurs mots de passe depuis un poste sain. Ne payez pas la rançon. Conservez les preuves et déposez plainte.
3. Éradication et reprise. Trouvez la faille d'entrée, corrigez-la et supprimez tous les accès laissés par l'attaquant. Réinstallez les systèmes touchés et restaurez des sauvegardes antérieures à l'attaque, après les avoir contrôlées. Renouvelez les mots de passe et les clés d'accès. Rouvrez les services par priorité, sous surveillance renforcée.
4. Retour d'expérience. Réunissez les participants et reconstituez le déroulé à partir du journal de crise. Notez ce qui a fonctionné, ce qui a manqué, et fixez des actions avec un responsable et une date. Complétez les notifications officielles et la documentation interne de l'incident. Mettez à jour les procédures et refaites un exercice.

#### Règles clés

- En cas d'attaque : isolez les postes touchés du réseau sans les éteindre, prévenez votre responsable informatique, puis suivez cette fiche. Gardez-en une copie papier : le SIRH peut être indisponible pendant une crise.
- NIS2 : alerte précoce sous 24 h. Premier signalement d'un incident important, même incomplet. Entités soumises à NIS2 uniquement.
- NIS2 : notification sous 72 h. Évaluation de l'incident, de sa gravité et de ses effets. Un rapport final suit, au plus tard un mois après.
- RGPD : notification à la CNIL sous 72 h. Violation de données personnelles présentant un risque. Dossier incomplet : notifiez d'abord, complétez ensuite. Si le risque est élevé, prévenez aussi les personnes concernées.
- Tous ces délais partent du moment où l'entreprise a connaissance de l'incident : les 72 h ne s'ajoutent pas aux 24 h. NIS2 : vérifiez auprès de l'ANSSI si l'entreprise est concernée et la date d'application en France. Toute violation de données se documente en interne, même sans notification.
- Sauvegarde 3-2-1 : 3 copies des données, 2 supports différents, 1 copie hors ligne, conservée sur un autre site. La copie hors ligne échappe aux rançongiciels. Testez régulièrement la restauration : une sauvegarde jamais testée n'est pas une garantie.
- SESSION_SECRET : générez une nouvelle valeur, remplacez-la dans Vercel, puis redéployez. Toutes les sessions se ferment, et chaque compte avec double authentification doit être réinitialisé en base puis réactivé.
- ENCRYPTION_KEY : ne la remplacez jamais seule, les NIR et IBAN deviendraient illisibles. Coupez les saisies, sauvegardez la base, rechiffrez avec « npm run db:rotation-cle », changez la clé dans Vercel, puis redéployez.
- Gardez l'ancienne ENCRYPTION_KEY dans un coffre jusqu'à la rotation des sauvegardes chiffrées avec elle.
- Après une fuite, changez aussi le mot de passe de la base (DATABASE_URL) et les clés d'API Supabase.
- Contacts et délais vérifiés le 19/12/2026.

#### Visite guidée

1. **En cas de cyberattaque** : Qui contacter et dans quels délais : 24 h et 72 h à partir de la découverte de l'incident. Imprimez cette fiche, car le SIRH peut être indisponible pendant une crise.
2. **Les 4 étapes de la crise** : Préparer et détecter, confiner, éradiquer et reprendre, puis tirer les leçons. Plus bas : la règle de sauvegarde 3-2-1 et la rotation des secrets.

**Mots-clés :** crise, cyberattaque, incident, rançongiciel, piratage, fuite de données, ANSSI, CERT-FR, 3218, CNIL, Cybermalveillance, 17Cyber, NIS2, RGPD, 24 h, 72 h, sauvegarde, 3-2-1, confinement, retour d'expérience, rotation des secrets, SESSION_SECRET, ENCRYPTION_KEY

### Cybersécurité > Journal d'audit

- **Identifiant :** `parametrage-cybersecurite-journal`
- **Adresse :** `/parametrage?onglet=cybersecurite&sous=journal`
- **Accès :** RH / Admin

**Objectif :** Retrouver les événements de sécurité : connexions, comptes bloqués, salariés créés, embauches annulées, sorties enregistrées ou annulées, liens d'activation, comptes activés, mode proxy, données sensibles révélées, exports, effacements et purges RGPD.

#### Actions principales

- Filtrer par événement, par utilisateur ou par période.
- Exporter le résultat en CSV.

#### Étapes

1. Choisissez un ou plusieurs filtres.
2. Cliquez sur « Filtrer ».
3. Cliquez sur « Exporter en CSV » pour conserver le résultat.

#### Règles clés

- Le journal ne peut être ni modifié ni effacé.
- Chaque export est lui-même inscrit au journal.
- Une action faite en mode proxy indique le vrai compte et le compte testé.

#### Visite guidée

1. **Rechercher un événement** : Filtrez par événement, utilisateur ou période. « Exporter en CSV » reprend les filtres appliqués, et l'export est lui-même inscrit au journal.
2. **Le journal d'audit** : Connexions, comptes bloqués, mode proxy, données sensibles révélées : du plus récent au plus ancien. Personne ne peut modifier ni effacer ce journal.

**Mots-clés :** journal d'audit, événement, connexion, échec, salarié créé, embauche annulée, sortie enregistrée, sortie annulée, lien d'activation, compte activé, compte bloqué, mode proxy, export, CSV, adresse IP

### Cybersécurité > RGPD

- **Identifiant :** `parametrage-cybersecurite-rgpd`
- **Adresse :** `/parametrage?onglet=cybersecurite&sous=rgpd`
- **Accès :** RH / Admin

**Objectif :** Suivre les garde-fous RGPD et répondre aux demandes d'accès, de portabilité et d'effacement.

#### Actions principales

- Vérifier les durées de conservation, l'information des candidats et l'accès direct à la base.
- Exporter les données d'un candidat ou d'un salarié, en PDF ou en JSON.
- Effacer définitivement un candidat, ou un salarié sorti depuis plus de 3 ans.

#### Étapes

1. Vérifiez l'identité du demandeur, puis les exceptions de l'article 17 §3.
2. Choisissez « Candidat » (adresse e-mail) ou « Salarié » (matricule), puis cliquez sur « Rechercher les données ».
3. Contrôlez l'aperçu, choisissez le motif, saisissez EFFACER et votre mot de passe, puis cliquez sur « Effacer définitivement ».
4. Exportez le journal d'audit et gardez-le hors de la base.

#### Règles clés

- L'effacement est définitif : base et fichiers joints, en une seule opération. Une personne recrutée, un salarié présent ou sorti depuis moins de 3 ans ne peuvent pas être effacés.
- Exports, effacements, refus et purges sont inscrits au journal d'audit, sans nom, e-mail ni CV.
- Export et effacement sont réservés au vrai compte RH / Admin et bloqués en mode proxy. Chacun peut exporter ses propres données depuis son menu de profil.
- Le NIR et l'IBAN sont masqués dans les exports. Les appréciations internes sont à relire avant remise.
- Article 17 §3 : Liberté d'expression et d'information.
- Article 17 §3 : Obligation légale : contrat de travail en cours, registre du personnel, paie, contrôle de l'URSSAF ou du fisc.
- Article 17 §3 : Intérêt public dans le domaine de la santé, comme la médecine du travail.
- Article 17 §3 : Archives d'intérêt public, recherche ou statistiques, si l'effacement les rend impossibles.
- Article 17 §3 : Constatation, exercice ou défense de droits en justice : litige prud'homal, candidat qui conteste un refus.
- Article 17 §3 : Réponse due sous un mois, même pour refuser : indiquez le motif et le droit de réclamation auprès de la CNIL.
- Les données effacées restent dans les sauvegardes Supabase jusqu'à leur remplacement ; la durée dépend de l'offre (écran Database > Backups).
- Dites-le à la personne, et ne restaurez jamais une sauvegarde pour consulter des données effacées.
- Après chaque effacement, exportez le journal d'audit et gardez-le hors de la base : une restauration ramènerait aussi le journal à une date antérieure.
- Après une restauration, rejouez les effacements (RGPD_ERASURE) postérieurs à la sauvegarde, avec les numéros de dossiers du journal.
- Les fichiers d'import et d'export restés sur un poste ne sont pas effacés par l'application : supprimez-les après usage.

#### Visite guidée

1. **Les garde-fous RGPD** : État lu en base : durées de conservation, candidats à informer, décision humaine obligatoire et accès direct à la base. « À vérifier » signale une action à faire.
2. **Avant d'effacer** : Les cas où l'effacement se refuse, et ce qui reste dans les sauvegardes jusqu'à leur remplacement.
3. **Droit d'accès et portabilité** : Préparez la copie des données d'un candidat ou d'un salarié, en PDF ou en JSON. Relisez les appréciations internes avant de la remettre.
4. **Droit à l'effacement** : La recherche montre ce qui sera supprimé, sans rien effacer. La suppression définitive demande un motif et votre mot de passe, et reste tracée au journal.

**Mots-clés :** RGPD, effacement, droit à l'oubli, article 17, article 15, article 20, droit d'accès, portabilité, export, conservation, purge, anonymisation, exception, sauvegarde, RLS, candidat, DPO, CNIL

### Cybersécurité > Double authentification

- **Identifiant :** `parametrage-cybersecurite-double-auth`
- **Adresse :** `/parametrage?onglet=cybersecurite&sous=double-auth`
- **Accès :** RH / Admin

**Objectif :** Protéger son propre compte RH / Admin avec un code à usage unique, en plus du mot de passe.

#### Actions principales

- Activer la double authentification de son compte.
- La désactiver.

#### Étapes

1. Saisissez votre mot de passe, puis cliquez sur « Commencer l'activation ».
2. Copiez la clé de configuration dans votre application d'authentification.
3. Saisissez le code à 6 chiffres affiché par l'application, puis cliquez sur « Activer ».

#### Règles clés

- La double authentification est facultative, et chacun ne gère que son propre compte.
- La clé de configuration n'est plus montrée après l'activation.
- Il n'y a pas de code de secours : en cas de téléphone perdu, seule une personne ayant accès à la base peut la retirer.
- En mode proxy, elle n'est pas modifiable.

#### Visite guidée

1. **Protéger votre compte** : Ajoutez un code à usage unique à votre mot de passe. Attention : il n'y a pas de code de secours si vous perdez votre téléphone.

**Mots-clés :** double authentification, 2FA, OTP, code à usage unique, application d'authentification, téléphone perdu

## Historique

- **Identifiant :** `parametrage-historique`
- **Adresse :** `/parametrage?onglet=historique`
- **Accès :** RH / Admin

**Objectif :** Retrouver qui a modifié un réglage du Paramétrage, quand, et ce qui a changé.

### Actions principales

- Filtrer par section.
- Rechercher un libellé, un auteur ou une action.

### Étapes

1. Choisissez une section, ou laissez « Toutes les sections ».
2. Saisissez un mot : la liste se met à jour.
3. Parcourez les pages, de la plus récente à la plus ancienne.

### Règles clés

- Les ajouts, modifications, désactivations, réactivations et suppressions de réglages y sont inscrits automatiquement.
- Les événements de sécurité (connexions, mode proxy…) se trouvent dans « Cybersécurité > Journal d'audit ».

### Visite guidée

1. **Retrouver une modification** : Filtrez par section ou recherchez un libellé, un auteur ou une action.
2. **L'historique des réglages** : Chaque ligne indique la date, l'auteur et ce qui a changé. Les événements de sécurité sont à part, dans « Cybersécurité > Journal d'audit ».

**Mots-clés :** historique, journal, modification, auteur, date, qui a modifié
