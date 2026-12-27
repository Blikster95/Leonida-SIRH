# Fiches d'utilisation du module Parcours

Miroir lisible de `src/modules/parcours/donnees/fichesUtilisation.ts`, qui alimente la « Visite guidée » du module et l'assistant.
Toute modification se fait d'abord dans ce fichier source.

## Présentation générale du module Parcours

- **Identifiant :** `parcours-module`
- **Accès :** RH / Admin, service RH

**Objectif :** Préparer l'arrivée des nouveaux salariés et enregistrer leur sortie ; suivre bientôt leur intégration.

### Actions principales

- Ouvrir « Embauche », « Sortie » ou « Intégration » avec les onglets en haut de la page.
- Lancer la « Visite guidée » en haut de la page pour découvrir ces écrans, étape par étape.

### Règles clés

- Accès : le service RH et les RH / Admin.
- « Intégration » n'est pas encore disponible : son contenu sera ajouté plus tard.
- L'onglet ouvert reste dans l'adresse : il est conservé quand on recharge la page.

### Visite guidée

1. **Les 3 rubriques du parcours** : « Embauche » prépare les arrivées, « Sortie » enregistre les départs. « Intégration » viendra plus tard : d'ici là, le lien d'activation se remet depuis « Embauche ».

**Mots-clés :** parcours, embauche, sortie, intégration, onboarding, offboarding, visite guidée

## Embauche

- **Identifiant :** `parcours-embauche`
- **Accès :** RH / Admin, service RH

**Objectif :** Suivre les candidats retenus et les arrivées, remettre à chaque nouveau salarié son lien d'activation, reporter ou annuler une embauche.

### Actions principales

- Embaucher un candidat retenu avec « Préparer l'embauche », sur sa ligne.
- Créer un futur salarié sans candidature avec « Nouvelle embauche ».
- Donner l'accès avec « Créer le lien d'activation », puis « Copier le lien ».
- Changer la date d'arrivée avec « Reporter l'arrivée ».
- Renoncer à une embauche avec « Annuler l'embauche ».

### Étapes

- Pour créer un lien d'activation : cliquez sur « Créer le lien d'activation » sur la ligne de la personne, puis sur « Copier le lien », et remettez-le-lui vous-même.
- Pour remplacer un lien d'activation : cliquez sur « Remplacer le lien » et confirmez. L'ancien lien ne fonctionne plus.
- Pour bloquer un lien d'activation : cliquez sur « Annuler le lien ».
- Pour reporter une arrivée : cliquez sur « Reporter l'arrivée », choisissez la date, puis « Enregistrer les dates ».
- Pour annuler une embauche : cliquez sur « Annuler l'embauche », puis sur « Supprimer la fiche ».
- Pour rattacher une candidature à une fiche existante : cliquez sur « Rattacher à une fiche existante », choisissez la fiche, puis « Rattacher ». « Détacher la candidature » corrige une erreur.

### Règles clés

- La liste reprend les candidats au statut « Recrutement finalisé » qui n'ont pas encore de fiche salarié.
- Une candidature ne donne qu'une seule fiche salarié, même issue d'une cooptation ou d'une fusion. Si l'embauche est annulée, le candidat revient dans la liste.
- Candidature refusée ou rouverte après la création de la fiche : une alerte s'affiche ; la fiche n'est jamais supprimée automatiquement.
- Le report change ensemble la fiche, le contrat, la fin de la période d'essai et la protection sociale.
- Report et annulation : jusqu'à la veille de l'arrivée. L'annulation supprime définitivement la fiche ; elle est inscrite au journal d'audit, sans nom.
- Le salarié choisit lui-même son mot de passe sur la page « Activer mon compte », ouverte par le lien. Personne d'autre ne le connaît.
- Aucun lien n'est envoyé automatiquement. Il n'est affiché qu'une fois et fonctionne une seule fois, à partir du premier jour.
- Le lien expire 7 jours après l'embauche, ou 7 jours après sa création si elle est plus tardive.
- Seul un RH / Admin peut créer, remplacer ou annuler le lien d'un Manager ou d'un RH / Admin ; le service RH gère ceux des Collaborateurs.
- Retour d'un ancien salarié : ajoutez sa nouvelle période dans ses contrats. Son accès reste fermé jusqu'au premier jour de cette période, puis il se reconnecte avec son ancien compte.

### Visite guidée

1. **Les candidats à embaucher** : Les candidatures au statut « Recrutement finalisé » arrivent ici. « Préparer l'embauche » ouvre un formulaire prérempli ; « Rattacher à une fiche existante » sert si la personne a déjà une fiche.
2. **Les arrivées à venir** : Chaque futur salarié, avec sa date d'arrivée. Jusqu'à la veille, vous pouvez la reporter ou annuler l'embauche, ce qui supprime sa fiche.
3. **Le lien d'activation** : Il permet au salarié de choisir son mot de passe. Rien n'est envoyé automatiquement : copiez le lien, affiché une seule fois, et remettez-le-lui. Il fonctionne à partir du premier jour.
4. **Les arrivées récentes** : Les personnes arrivées depuis 30 jours au plus, et celles qui n'ont pas encore de compte de connexion.
5. **Embaucher sans candidature** : Ce bouton ouvre le même formulaire, vide, pour une personne qui n'est pas passée par le Recrutement.

**Mots-clés :** candidat retenu, recrutement finalisé, arrivée, reporter l'arrivée, annuler l'embauche, lien d'activation, activer un compte, premier accès, premier mot de passe, rattacher une candidature, ancien salarié

## Embauche > Nouvelle embauche

- **Identifiant :** `parcours-nouvelle-embauche`
- **Accès :** RH / Admin, service RH

**Objectif :** Créer ensemble la fiche d'un futur salarié, son premier contrat et sa protection sociale, à partir d'une candidature ou d'un formulaire vide.

### Actions principales

- Remplir l'identité, le contrat et le poste.
- Enregistrer avec « Créer l'embauche ».

### Étapes

1. Ouvrez « Préparer l'embauche » sur la ligne d'un candidat, ou « Nouvelle embauche ».
2. Traitez les points signalés en haut du formulaire, puis complétez les champs obligatoires.
3. Vérifiez les valeurs proposées par défaut : catégorie, classification, statut, cycle et temps de travail.
4. Cliquez sur « Créer l'embauche ».
5. Créez le lien d'activation, ou faites-le plus tard depuis la liste.

### Règles clés

- Le formulaire reprend le nom, l'e-mail personnel, le téléphone, la date de prise de poste, le poste, le service, le lieu, le contrat et le manager. Ce qui n'existe pas dans le Paramétrage est signalé et reste à choisir.
- Un poste proche de celui de l'offre est suggéré, jamais choisi à votre place. Un lieu est repris d'après la ville du site, s'il n'y a qu'un seul site actif dans cette ville : vérifiez-le.
- Hors CDI, une date de fin vide correspond à un contrat sans terme précis : un avertissement s'affiche, sans bloquer.
- En cas d'erreur, rien n'est enregistré. La protection sociale est créée en mutuelle et prévoyance Standard.
- Le matricule est attribué automatiquement, à la suite du plus élevé, et n'est jamais réutilisé.
- L'e-mail professionnel est proposé sous la forme prenom.nom, avec un numéro en cas d'homonyme. Il reste modifiable avant la création.
- Même nom et même date de naissance qu'une fiche existante : une alerte demande de confirmer, ou d'ajouter une période sur l'ancienne fiche.
- Seul un RH / Admin peut donner le profil Manager ou RH / Admin à la création ; le service RH crée des profils Collaborateur.

### Visite guidée

1. **L'identité** : L'e-mail professionnel, qui sert d'identifiant, est proposé d'après le nom. L'e-mail et le téléphone personnels rejoignent le dossier personnel.
2. **L'arrivée et le contrat** : La date d'arrivée ouvre l'accès au SIRH. Hors CDI, saisissez la date de fin. Le cycle et le temps de travail sont proposés par défaut : vérifiez-les.
3. **Le poste et le rattachement** : Le service, le poste et le lieu viennent des listes du Paramétrage. Un intitulé d'offre absent de ces listes est signalé en haut du formulaire.
4. **Créer l'embauche** : La fiche, le premier contrat et la protection sociale sont créés ensemble, ou pas du tout. Vous pourrez ensuite créer le lien d'activation.

**Mots-clés :** nouvelle embauche, nouveau salarié, créer un salarié, préparer l'embauche, matricule, e-mail professionnel, homonyme

## Sortie > Fin de contrat

- **Identifiant :** `parcours-sortie`
- **Accès :** RH / Admin, service RH

**Objectif :** Enregistrer la fin de contrat d'un salarié : le motif, la date et ses effets dans le contrat et la GTA.

### Actions principales

- Enregistrer un départ avec « Effectuer une fin de contrat ».

### Étapes

1. Cliquez sur « Effectuer une fin de contrat ».
2. Commencez à taper le nom, le prénom ou le matricule du salarié, puis cliquez sur sa ligne. La liste reste vide tant que rien n'est saisi.
3. Choisissez le motif de sortie et la date de fin de contrat, qui est le dernier jour.
4. Cliquez sur « Enregistrer la sortie ».

### Règles clés

- Motifs : licenciement, rupture conventionnelle, fin de période d'essai, démission, rupture anticipée, départ à la retraite, mise à la retraite et décès. « Rupture anticipée » n'est proposée que si le contrat a déjà une date de fin prévue.
- Ne sont pas proposés : les salariés déjà sortis, ceux qui ont déjà une date de sortie, ceux qui ne sont pas encore arrivés et ceux sans contrat enregistré, comme les freelances.
- CDD et alternance (apprentissage, professionnalisation) : ils restent proposés malgré leur date de fin, pour une rupture anticipée. La nouvelle date doit être plus tôt.
- La date est écrite ensemble dans le contrat et dans la fiche du salarié. En cas d'erreur, rien n'est enregistré. L'accès se ferme le lendemain du dernier jour.
- Licenciement, rupture conventionnelle et démission : « Préavis en cours » est posé dans la GTA, du jour de la saisie à la date de fin incluse. Le salarié et son manager le voient ; ses collègues, non.
- Une date déjà passée rend la sortie effective aussitôt : aucun préavis n'est posé, et elle ne s'annule plus ici.
- L'enregistrement est inscrit au journal d'audit, sans nom ni motif.

### Visite guidée

1. **Enregistrer un départ** : Ce bouton ouvre le formulaire : le salarié, le motif et le dernier jour. La date est écrite dans son contrat, et le préavis dans la GTA si le motif en ouvre un.

**Mots-clés :** départ, offboarding, sortie d'un salarié, fin de contrat, licenciement, rupture conventionnelle, démission, rupture anticipée, retraite, décès, période d'essai, préavis

## Sortie > Sortie en cours

- **Identifiant :** `parcours-sorties-en-cours`
- **Accès :** RH / Admin, service RH

**Objectif :** Suivre les départs enregistrés, par mois ou par année, et annuler une sortie avant le dernier jour.

### Actions principales

- Filtrer par année, puis par mois ou « Toute l'année ».
- Revenir sur un départ avec « Annuler la sortie ».

### Étapes

- Pour annuler la sortie d'un salarié : cliquez sur « Annuler la sortie » sur sa ligne, puis confirmez.
- Pour voir les départs d'un mois : choisissez l'année, puis le mois. Le nombre de sorties est indiqué entre parenthèses.

### Règles clés

- Statuts : « En cours » jusqu'au dernier jour inclus, puis « Effective » : le salarié passe alors dans « Salarié sortie ». « Annulée » après une annulation.
- Une sortie effective ne s'annule plus : le serveur refuse la demande.
- L'annulation retire la date de fin du contrat et de la fiche, ou rétablit la date d'origine d'un CDD ou d'une alternance. Elle supprime aussi le « Préavis en cours » de la GTA et s'inscrit au journal d'audit.
- La date affichée est celle du contrat : si elle y a été modifiée depuis, la date saisie ici est rappelée en dessous.
- Si un nouveau contrat a été ajouté après la sortie, corrigez les dates dans les contrats.

### Visite guidée

1. **Choisir la période** : Une année, puis un mois ou « Toute l'année ». Le nombre de sorties est indiqué à côté de chaque choix.
2. **Les sorties en cours** : Le motif, la date de saisie, la date de fin et le statut de chaque départ. « Annuler la sortie » reste possible jusqu'au dernier jour.

**Mots-clés :** sortie en cours, annuler la sortie, départs du mois, sorties prévues, sortie effective

## Sortie > Salarié sortie

- **Identifiant :** `parcours-salaries-sortis`
- **Accès :** RH / Admin, service RH

**Objectif :** Consulter les salariés déjà sortis, par mois ou par année de départ.

### Actions principales

- Filtrer par année, puis par mois ou « Toute l'année ».

### Étapes

- Pour retrouver les salariés sortis un mois donné : choisissez l'année, puis le mois. Le nombre de sorties est indiqué entre parenthèses.

### Règles clés

- La liste ne contient que les salariés dont la date de fin de contrat est dépassée, sans bouton d'annulation.
- « Non renseigné » : le départ a été saisi directement dans le contrat, sans passer par « Effectuer une fin de contrat ».
- Un salarié sorti depuis plus de 3 ans n'apparaît plus : son dossier est supprimé automatiquement.

### Visite guidée

1. **Les salariés déjà sortis** : Même tableau et même filtre, pour les départs dont la date est dépassée. Une sortie effective ne peut plus être annulée.

**Mots-clés :** salarié sortie, salariés sortis, anciens salariés, sortie effective, départs passés

## Intégration

- **Identifiant :** `parcours-integration`
- **Accès :** RH / Admin, service RH

**Objectif :** Suivre l'accueil d'un nouveau salarié. Rubrique pas encore disponible.

### Actions principales

- Revenir aux embauches avec « Voir les embauches ».

### Règles clés

- D'ici là, le lien d'activation du nouveau salarié se remet depuis « Embauche ».

**Mots-clés :** accueil d'un salarié, onboarding
