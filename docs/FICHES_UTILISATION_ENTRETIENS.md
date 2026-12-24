# Fiches d'utilisation du module Entretiens & Performance

Miroir lisible de `src/modules/entretiens/donnees/fichesUtilisation.ts`, qui alimente la « Visite guidée » du module.
Toute modification se fait d'abord dans ce fichier source.

## Présentation générale du module Entretiens & Performance

- **Identifiant :** `entretiens`
- **Accès :** Collaborateur, Manager ou évaluateur, RH / Admin

**Objectif :** Préparer, mener et signer les entretiens annuels, les points de mi-année et les entretiens de parcours professionnel, puis suivre les objectifs et les talents.

### Actions principales

- Consulter, compléter et signer ses propres entretiens dans « Mes entretiens ».
- Évaluer ses collaborateurs depuis « Mon équipe » (managers et évaluateurs désignés).
- Lancer et piloter les campagnes dans « Campagnes » (RH / Admin).
- Positionner les salariés selon leur performance et leur potentiel dans « 9-box & Talents » (RH / Admin).
- Régler les compétences, les échelles de notes et les seuils de la matrice dans le module Paramétrage (RH / Admin).
- Lancer la « Visite guidée » en haut de la page pour découvrir les onglets, étape par étape.

### Étapes

1. Les RH ouvrent une campagne : un dossier d'entretien est créé pour chaque salarié concerné, avec son manager comme évaluateur.
2. L'évaluateur remplit le bilan, les compétences, les objectifs et l'évaluation globale, puis soumet le dossier au collaborateur.
3. Le collaborateur reçoit une notification, complète ses réponses et clique sur « Vu et pris connaissance ».
4. L'évaluateur clique sur « Finaliser » ; cette validation et celle du collaborateur peuvent se faire dans n'importe quel ordre.
5. Une fois les deux validations posées, le dossier est signé et verrouillé, et son PDF officiel est disponible.
6. L'avancement des objectifs se suit ensuite toute l'année dans le dossier signé.

### Règles clés

- Les onglets visibles dépendent du profil : un collaborateur voit « Mes entretiens » ; un manager, un salarié encadrant ou un évaluateur désigné voit aussi « Mon équipe » ; les RH / Admin voient les quatre onglets.
- Un dossier ne s'ouvre que pour le collaborateur concerné, son évaluateur et les RH / Admin.
- Statuts d'un dossier, dans l'ordre : Brouillon, En cours, Soumis, Signé.
- Nul n'évalue son propre entretien.
- L'entretien de parcours professionnel ne porte pas sur l'évaluation du travail (Code du travail, art. L6315-1) : il ne comporte ni objectifs ni évaluation globale.

### Visite guidée

1. **Vos rubriques** : Le module est organisé en rubriques. Seules celles auxquelles votre profil donne accès sont affichées.

**Mots-clés :** entretien annuel, mi-année, parcours professionnel, évaluation, performance, campagne, rôles, droits, visite guidée

## Mes entretiens

- **Identifiant :** `entretiens-mes-entretiens`
- **Accès :** Collaborateur, Manager ou évaluateur, RH / Admin

**Objectif :** Retrouver tous ses entretiens, en cours et passés, et répondre à ceux qui attendent une action.

### Actions principales

- Voir la campagne, le type d'entretien, la date de clôture, l'évaluateur et le statut de chaque entretien.
- Repérer les entretiens « À compléter et valider ».
- Ouvrir un entretien avec le bouton « Ouvrir ».

### Étapes

1. Ouvrez l'entretien de la campagne en cours.
2. Préparez votre bilan et vos souhaits d'évolution : ils se remplissent dès l'ouverture de la campagne.
3. Quand votre évaluateur a soumis l'entretien, lisez son évaluation et ajoutez votre commentaire si vous le souhaitez.
4. Cliquez sur « Vu et pris connaissance », puis confirmez.

### Règles clés

- Les campagnes ouvertes s'affichent en premier.
- L'onglet ne montre que ses propres entretiens, même pour un RH / Admin : il reste vide si aucune campagne ne le compte dans sa population.
- L'évaluation du manager reste masquée tant qu'il ne l'a pas soumise.
- Après « Vu et pris connaissance », le collaborateur ne peut plus modifier ses réponses.

### Visite guidée

1. **Mes entretiens** : Vos entretiens s'affichent ici dès qu'une campagne vous concerne, avec leur évaluateur, leur date de clôture et leur statut.
2. **Ouvrir un entretien** : Le dossier tient sur une seule page. Vous y complétez votre bilan et vos souhaits, puis vous validez l'évaluation soumise. Une fois signé, vous y exportez le PDF et, sauf pour un parcours professionnel, vous y suivez vos objectifs.

**Mots-clés :** mes entretiens, à compléter, valider, prise de connaissance, évaluateur, historique

## Mon équipe

- **Identifiant :** `entretiens-mon-equipe`
- **Accès :** Manager ou évaluateur, RH / Admin

**Objectif :** Mener les entretiens de ses collaborateurs directs et des salariés dont on est l'évaluateur désigné.

### Actions principales

- Voir les entretiens de l'équipe, regroupés par campagne, avec leur statut.
- Repérer les entretiens « En retard », non signés après la date de clôture.
- Cliquer sur une ligne pour ouvrir le dossier et l'évaluer.

### Étapes

1. Cliquez sur le salarié à évaluer.
2. Remplissez le bilan du manager et les notes de compétences, puis, sauf pour un parcours professionnel, les objectifs et l'évaluation globale.
3. Enregistrez autant de fois que nécessaire, puis cliquez sur « Soumettre au collaborateur ».
4. Cliquez sur « Finaliser » une fois l'échange terminé.

### Règles clés

- L'onglet s'affiche pour un manager, pour tout salarié qui encadre au moins une personne et pour un évaluateur désigné.
- L'évaluateur d'un dossier reste le même si le salarié change de manager : le nouveau manager voit la ligne sans pouvoir l'ouvrir.
- Seuls les salariés encore présents sont listés.
- Un profil RH / Admin n'élargit pas cette liste : les entretiens de toute l'entreprise se suivent dans « Campagnes ».

### Visite guidée

1. **Mon équipe** : Les entretiens de vos collaborateurs directs et ceux que vous devez évaluer, regroupés par campagne, avec leur statut.
2. **Mener un entretien** : Cliquez sur une ligne pour ouvrir le dossier : bilan, compétences et, sauf pour un parcours professionnel, 3 à 5 objectifs totalisant 100 % et évaluation globale. Soumettez-le au collaborateur, puis finalisez-le.

**Mots-clés :** équipe, manager, évaluateur, évaluer, retard, subordonnés

## Campagnes

- **Identifiant :** `entretiens-campagnes`
- **Accès :** RH / Admin

**Objectif :** Créer les campagnes d'entretiens, suivre leur avancement et relancer les évaluateurs.

### Actions principales

- Créer une campagne avec « Nouvelle campagne » : nom, type, dates et population concernée (tous, un service ou un type de contrat).
- Choisir une campagne pour afficher son avancement et le nombre de dossiers par statut.
- Relancer un évaluateur : il reçoit une notification qui liste ses entretiens non signés.
- Filtrer les entretiens restants (statut, à assigner, parcours professionnel dû) et déplier un évaluateur pour voir ses dossiers.
- Assigner un évaluateur à un dossier qui n'en a pas, ou dont l'évaluateur a quitté l'entreprise.
- Ouvrir n'importe quel dossier en cliquant sur le nom du salarié.
- Clôturer une campagne ouverte.

### Étapes

1. Cliquez sur « Nouvelle campagne » et renseignez le formulaire : les dossiers sont générés aussitôt.
2. Assignez un évaluateur aux dossiers « Sans évaluateur ».
3. Suivez la part de dossiers signés et les entretiens restants, regroupés par évaluateur.
4. Relancez les évaluateurs en retard.
5. Cliquez sur « Clôturer la campagne » et confirmez.

### Règles clés

- Une campagne clôturée ne peut pas être rouverte, et ses dossiers non signés ne peuvent plus être modifiés ni signés.
- L'évaluateur ne peut plus changer si le dossier est signé ou déjà finalisé, ou si la campagne est clôturée.
- Un évaluateur assigné doit être un salarié actif, différent du collaborateur évalué. Il n'est pas prévenu automatiquement : utilisez « Relancer ».
- Pour une campagne « Parcours professionnel », un badge signale les entretiens dus selon les délais réglés dans le Paramétrage.
- Une campagne « Parcours professionnel » génère des dossiers sans objectifs ni évaluation globale : elle n'alimente pas la matrice 9-box.

### Visite guidée

1. **Créer une campagne** : Choisissez le type, les dates et la population : un dossier est généré pour chaque salarié concerné, avec son manager comme évaluateur.
2. **Vos campagnes** : Chaque carte montre la part de dossiers signés. Cliquez sur une campagne pour afficher son suivi détaillé.
3. **Suivre l'avancement** : Le nombre de dossiers par statut. Une campagne ouverte se clôture ici ; c'est définitif : ses dossiers non signés sont alors figés.
4. **Relancer et assigner** : Les entretiens à signer, une ligne par évaluateur : dépliez-la pour voir ses dossiers. Relancez un évaluateur en un clic, ou assignez-en un aux dossiers qui n'en ont plus.

**Mots-clés :** campagne, créer, population, avancement, relance, retardataires, sans évaluateur, assigner, clôturer, parcours professionnel

## 9-box & Talents

- **Identifiant :** `entretiens-9box-talents`
- **Accès :** RH / Admin

**Objectif :** Situer les salariés selon leur performance et leur potentiel, pour préparer la gestion des talents.

### Actions principales

- Filtrer la matrice par service et par campagne, ou garder la dernière note signée de chacun.
- Lire le nombre de salariés et leurs noms dans chacune des 9 cases.
- Cliquer sur un salarié pour définir ou modifier son potentiel et le motif.
- Compléter les salariés de la liste « À positionner ».

### Étapes

1. Choisissez le service et l'évaluation à retenir.
2. Cliquez sur un salarié, dans une case ou dans « À positionner ».
3. Choisissez son potentiel, de 1 à 3, et précisez le motif.
4. Enregistrez : la matrice se met à jour aussitôt.

### Règles clés

- La performance (Faible, Moyen, Élevé) est calculée à partir de l'évaluation globale signée, selon les seuils du Paramétrage.
- Le potentiel est saisi par les RH / Admin ; il n'apparaît pas dans le dossier d'entretien et seuls les RH / Admin le voient.
- Un salarié sans note signée ou sans potentiel n'est pas dans la grille : il figure dans « À positionner ».
- « À positionner » sépare les salariés notés dont le potentiel reste à définir et ceux qui n'ont pas encore de note signée.
- Avec un filtre de campagne, seuls les salariés qui ont un dossier dans cette campagne sont affichés.
- Les campagnes « Parcours professionnel » ne sont ni proposées dans le filtre ni prises en compte dans la performance : cet entretien n'évalue pas le travail.

### Visite guidée

1. **Filtrer la matrice** : Affichez un service ou une campagne précise. Par défaut, la matrice retient la dernière note signée de chaque salarié.
2. **La matrice 9-box** : La performance vient de l'évaluation globale signée, le potentiel est saisi par les RH. Cliquez sur un salarié pour modifier son potentiel.
3. **À positionner** : Les salariés à qui il manque une note signée ou un potentiel. Cliquez sur un nom pour définir son potentiel.

**Mots-clés :** 9-box, matrice, talents, performance, potentiel, à positionner, motif, seuils

## Dossier d'entretien

- **Identifiant :** `entretiens-dossier`
- **Accès :** Collaborateur, Manager ou évaluateur, RH / Admin

**Objectif :** Mener un entretien de bout en bout sur une seule page : saisie, validation par les deux parties, suivi des objectifs et historique.

### Actions principales

- Section 1 « Bilan de l'année » : bilan du manager et bilan du collaborateur, chacun remplissant le sien.
- Section 2 « Compétences » : notes de 1 à 5 et commentaires, saisis par l'évaluateur.
- Section 3 « Objectifs N+1 » : 3 à 5 objectifs avec indicateur, échéance et poids, saisis par l'évaluateur. Absente d'un parcours professionnel.
- Section 4 « Souhaits d'évolution » : mobilité interne, formation souhaitée et évolution de poste, remplis par le collaborateur.
- Section 5 « Évaluation globale » : note de 1 à 5, attribuée par l'évaluateur. Absente d'un parcours professionnel.
- Dossier signé : « Ajouter un point d'avancement » sous chaque objectif, avec un statut (Non démarré, En cours, Atteint, Non atteint) et un commentaire.
- « Évolution & historique » : courbe de l'évaluation globale, notes par compétence avec leur tendance, et objectifs du précédent entretien signé.
- Dossier signé : exporter le PDF officiel, avec les sections de l'entretien et les deux validations horodatées.

### Étapes

1. L'évaluateur remplit son bilan, les compétences, les objectifs et l'évaluation globale (bilan et compétences seulement pour un parcours professionnel). La première sauvegarde passe le dossier de « Brouillon » à « En cours ».
2. L'évaluateur clique sur « Soumettre au collaborateur » : ses réponses sont figées et le collaborateur est notifié.
3. Le collaborateur complète son bilan, ses souhaits d'évolution et son commentaire, puis clique sur « Vu et pris connaissance ».
4. L'évaluateur clique sur « Finaliser », avant ou après la validation du collaborateur.
5. La seconde validation signe le dossier : il est verrouillé et les deux parties sont notifiées.
6. Pendant l'année, ajoutez des points d'avancement sur les objectifs.

### Règles clés

- Pour soumettre un entretien annuel ou un point de mi-année : bilan du manager rempli, 3 à 5 objectifs complets dont les poids totalisent exactement 100 %, et évaluation globale attribuée.
- Parcours professionnel : 3 sections (bilan, compétences, souhaits d'évolution), sans objectifs ni évaluation globale. Pour le soumettre, seul le bilan du manager est obligatoire.
- Le collaborateur ne peut modifier ni les notes, ni les objectifs, ni le bilan du manager, ni l'évaluation globale.
- Les RH / Admin consultent tous les dossiers, sans modifier un entretien dont ils ne sont ni le collaborateur ni l'évaluateur.
- Un dossier signé n'est plus modifiable. Seul l'avancement des objectifs reste ouvert au collaborateur, à l'évaluateur et aux RH / Admin, même après la clôture de la campagne.
- Un point d'avancement doit changer le statut ou contenir un commentaire ; il ne se modifie pas et ne se supprime pas.
- L'historique compare les entretiens signés jusqu'à la campagne du dossier ouvert, 6 au plus.
- L'historique ne mélange pas les parcours professionnels et les évaluations : un parcours professionnel n'est comparé qu'aux précédents parcours professionnels.
- Tendance d'une compétence : écart entre ses deux dernières notes (↗ en hausse, → stable, ↘ en baisse).

**Mots-clés :** dossier, formulaire, bilan, compétences, objectifs, poids, 100 %, souhaits, note globale, soumettre, vu et pris connaissance, finaliser, signature, verrouillé, point d'avancement, évolution, tendance, PDF
