# Fiches d'utilisation du module Paie

Miroir lisible de `src/modules/paie/donnees/fichesUtilisation.ts`, qui alimente la « Visite guidée » du module.
Toute modification se fait d'abord dans ce fichier source.

## Présentation générale du module Paie

- **Identifiant :** `paie`
- **Accès :** Collaborateur, Manager, RH / Admin

**Objectif :** Préparer la paie du mois, consulter ses bulletins, suivre la masse salariale et produire une DSN d'essai, dans le cadre d'une simulation pédagogique.

### Actions principales

- Consulter et télécharger ses bulletins dans « Mes bulletins ».
- Préparer les variables du mois, puis valider la période dans « Préparation & Variables » (RH / Admin).
- Suivre les coûts et les exporter dans « Masse salariale » (RH / Admin).
- Générer une DSN en mode ESSAI dans « DSN » (RH / Admin).
- Lancer la « Visite guidée » en haut de la page pour découvrir ces écrans, étape par étape.

### Étapes

1. Les RH / Admin ouvrent la période du mois et complètent les variables, à la main ou depuis la GTA.
2. Ils prévisualisent les bulletins, puis valident la période.
3. Chaque salarié retrouve aussitôt son bulletin dans « Mes bulletins » et reçoit une notification.
4. La masse salariale du mois est calculée, et la DSN d'essai peut être générée.

### Règles clés

- Simulation pédagogique (IDCC 1513) : les cotisations sont forfaitaires et non conformes à la législation. Les bulletins n'ont aucune valeur légale.
- La DSN est produite en mode ESSAI : elle n'est pas transmissible à Net-Entreprises.
- Les collaborateurs et les managers n'ouvrent que « Mes bulletins » ; les RH / Admin ouvrent les 4 onglets.
- Un manager ne voit pas les bulletins de son équipe.
- Les taux, montants et paliers se règlent dans « Paramétrage > Paie » (RH / Admin).

### Visite guidée

1. **Une simulation pédagogique** (Collaborateur, Manager) : Cette paie (IDCC 1513) sert à l'apprentissage : les cotisations sont forfaitaires et non conformes à la législation. Les bulletins n'ont aucune valeur légale.
2. **Une simulation pédagogique** (RH / Admin) : Cette paie (IDCC 1513) sert à l'apprentissage : les cotisations sont forfaitaires et non conformes à la législation. La DSN reste en mode ESSAI, non transmissible à Net-Entreprises.
3. **Les 4 onglets de la paie** (RH / Admin) : Préparez et validez le mois, consultez les bulletins, suivez la masse salariale, puis générez la DSN d'essai. Les autres profils ne voient que « Mes bulletins ».

**Mots-clés :** paie, salaire, bulletin, simulation pédagogique, IDCC 1513, cotisations forfaitaires, rôles, droits, visite guidée

## Préparation & Variables

- **Identifiant :** `paie-preparation`
- **Accès :** RH / Admin

**Objectif :** Réunir les variables du mois de chaque salarié, contrôler les montants, puis valider la paie.

### Actions principales

- Ouvrir la période d'un mois avec « Ouvrir la période ».
- Reprendre les heures sup et les absences non rémunérées validées avec « Importer depuis la GTA ».
- Saisir les heures sup et leur taux, une prime ponctuelle et son libellé, les jours d'absence non rémunérée, puis « Enregistrer ».
- Rechercher un salarié par nom ou matricule, ou filtrer par service.
- Calculer les montants sans rien enregistrer avec « Prévisualiser les bulletins ».
- Clôturer le mois avec « Calculer et valider la période ».

### Étapes

1. Choisissez le mois et l'année, puis cliquez sur « Ouvrir la période ».
2. Cliquez sur « Importer depuis la GTA ».
3. Complétez les primes et corrigez les variables si besoin, puis cliquez sur « Enregistrer ».
4. Cliquez sur « Prévisualiser les bulletins » et vérifiez les montants, en particulier la colonne « À vérifier ».
5. Cliquez sur « Calculer et valider la période », puis confirmez avec « Valider définitivement ».

### Règles clés

- La validation est irréversible : les variables, les réglages et les bulletins du mois sont figés.
- Les freelances et les contrats terminés avant le mois sont exclus.
- Les heures sup sont fermées aux salariés en forfait jours et aux stagiaires.
- L'import GTA ne modifie jamais les primes et conserve une saisie manuelle différente.
- La prime d'ancienneté se calcule en % du salaire de base, selon le palier atteint.
- Un salaire manquant dans un contrat empêche la validation.
- À la validation, chaque salarié encore présent reçoit une notification verte qui ouvre son bulletin. Elle n'indique aucun montant.
- Les modifications de variables et les validations sont inscrites au journal d'audit.

### Visite guidée

1. **Choisir ou ouvrir un mois** : Chaque mois de paie est une période. Un cadenas signale une période validée, en lecture seule. Pour commencer un mois, choisissez-le puis cliquez sur « Ouvrir la période ».
2. **Importer depuis la GTA** : Tant que la période est en cours, « Importer depuis la GTA » reprend ici les heures sup et les absences non rémunérées déjà validées. Vos primes ne sont jamais modifiées.
3. **Les variables du mois** : Une ligne par salarié à payer : heures sup, prime ponctuelle et absences non rémunérées. Les heures sup sont fermées au forfait jours ; les freelances n'apparaissent pas.
4. **Prévisualiser, puis valider** : « Prévisualiser les bulletins » n'enregistre rien. « Calculer et valider la période » est irréversible : tout est figé, et chaque salarié est prévenu que son bulletin est disponible.

**Mots-clés :** période, variables, heures supplémentaires, prime, absence non rémunérée, import GTA, prévisualisation, validation, irréversible, ancienneté, forfait jours

## Mes bulletins

- **Identifiant :** `paie-bulletins`
- **Accès :** Collaborateur, Manager, RH / Admin

**Objectif :** Retrouver ses bulletins de paie, mois par mois, les consulter et les télécharger.

### Actions principales

- Voir le net à payer et le brut de chaque mois validé.
- Ouvrir le détail d'un bulletin avec « Voir ».
- Télécharger un bulletin avec « PDF ».
- RH / Admin : afficher les bulletins d'un salarié ou de tous, pour une période ou pour toutes.

### Étapes

1. Repérez le mois voulu dans la liste.
2. Cliquez sur « Voir » pour lire le détail du calcul, ou sur « PDF » pour garder le document.

### Règles clés

- Un bulletin n'apparaît qu'une fois la période validée par les ressources humaines.
- Une notification, sans aucun montant, vous prévient dès que votre bulletin est disponible. Elle reste lisible dans « Mes échanges », onglet « Notification ».
- Chacun ne voit que ses propres bulletins ; seuls les RH / Admin voient ceux des autres.
- Chaque bulletin porte la mention de simulation pédagogique et n'a aucune valeur légale.

### Visite guidée

1. **Les bulletins de tous les salariés** (RH / Admin) : Vos bulletins s'affichent par défaut. Votre profil permet aussi de choisir un autre salarié, ou tous, et une période validée. Les autres profils ne voient que les leurs.
2. **Vos bulletins, mois par mois** : Chaque bulletin arrive ici dès que la paie du mois est validée, avec le net à payer et le brut. Une notification vous prévient. Seuls vous et les RH / Admin pouvez le voir.
3. **Consulter ou télécharger** : « Voir » ouvre le détail du calcul et « PDF » télécharge le document. Les deux rappellent qu'il s'agit d'une simulation pédagogique, sans valeur légale.

**Mots-clés :** bulletin, fiche de paie, net à payer, brut, PDF, télécharger, notification, confidentialité

## Masse salariale

- **Identifiant :** `paie-masse-salariale`
- **Accès :** RH / Admin

**Objectif :** Suivre le coût de la paie validée, par mois ou par année, par service et par type de contrat.

### Actions principales

- Choisir un mois validé, ou le cumul d'une année.
- Filtrer par service et par type de contrat, puis « Afficher ».
- Lire les 7 indicateurs : effectif payé, brut, cotisations salariales, cotisations patronales, net à payer, coût employeur et brut moyen.
- Comparer les services, les types de contrat et les mois.
- Télécharger les données avec « Exporter la masse salariale (CSV) ».

### Étapes

1. Choisissez la période validée et, si besoin, un service ou un type de contrat, puis cliquez sur « Afficher ».
2. Lisez les indicateurs et les répartitions.
3. Cliquez sur « Exporter la masse salariale (CSV) » : le fichier reprend les filtres affichés.

### Règles clés

- Seules les périodes validées sont prises en compte.
- Coût employeur : brut, cotisations patronales, part employeur des titres restaurant et indemnité de transport.
- Sur une année, un salarié qui a changé de service ou de contrat compte dans chacun, mais une seule fois dans le total.
- Le CSV est encodé en UTF-8, avec le point-virgule comme séparateur.

### Visite guidée

1. **Masse salariale** : Les indicateurs, les répartitions et l'export CSV s'afficheront ici dès qu'une première période sera validée.
2. **Choisir ce que vous analysez** : Sélectionnez un mois validé ou le cumul d'une année, puis un service ou un type de contrat, et cliquez sur « Afficher ».
3. **Exporter en CSV** : Le fichier reprend les filtres affichés. Il s'ouvre directement dans un tableur.
4. **Les 7 indicateurs** : De l'effectif payé au coût employeur, tous les montants viennent des bulletins validés. Le brut moyen est comparé à la période précédente, si elle existe.
5. **La répartition des coûts** : Le coût employeur de chaque service et sa part du total. Plus bas, vous retrouvez la répartition par type de contrat et l'évolution mois par mois.

**Mots-clés :** masse salariale, coût employeur, effectif, cotisations patronales, répartition, service, contrat, évolution, export, CSV

## DSN

- **Identifiant :** `paie-dsn`
- **Accès :** RH / Admin

**Objectif :** Contrôler les données d'une période validée et générer un fichier DSN simplifié, en mode ESSAI.

### Actions principales

- Choisir une période validée et lire l'effectif, le total brut, le total des cotisations et l'échéance théorique.
- Choisir le type de déclaration : Normale, ou Annule et remplace.
- Lire les contrôles de cohérence.
- Créer le fichier avec « Générer la DSN (ESSAI) ».
- Télécharger un fichier déjà généré depuis l'historique, avec « Télécharger » ou « Télécharger en .txt ».

### Étapes

1. Choisissez la période validée, puis cliquez sur « Afficher ».
2. Vérifiez le type de déclaration proposé et corrigez les contrôles en erreur.
3. Cliquez sur « Générer la DSN (ESSAI) ».
4. Téléchargez le fichier depuis « Historique des exports DSN ».

### Règles clés

- Mode ESSAI : simulation pédagogique, le fichier n'est pas transmissible à Net-Entreprises.
- Un contrôle en erreur bloque la création du fichier ; la tentative est inscrite à l'historique au statut Erreur.
- « Annule et remplace » est proposé dès qu'une DSN a déjà été générée pour la période ; sinon, c'est « Normale ».
- Le fichier .dsn est un texte brut, à ouvrir avec un éditeur de texte. La version .txt a le même contenu et s'ouvre d'un double-clic sous Windows.
- Le matricule remplace le numéro de sécurité sociale, qui n'est jamais repris dans le fichier. Un numéro absent du dossier donne une alerte, sans bloquer.
- Si les données d'un salarié ont changé depuis un export, son fichier n'est plus délivré : il faut générer une nouvelle DSN.
- Le contact déclarant et les codes se règlent dans « Paramétrage > Paie ».
- Chaque génération et chaque téléchargement sont inscrits au journal d'audit.

### Visite guidée

1. **DSN en mode ESSAI** : La DSN d'essai se construit à partir des bulletins définitifs : elle sera disponible dès qu'une première période sera validée. Elle n'est pas transmissible à Net-Entreprises.
2. **La période à déclarer** : Choisissez une période validée. Son effectif, ses totaux et l'échéance théorique s'affichent à côté.
3. **Générer en mode ESSAI** : Choisissez « Normale », ou « Annule et remplace » pour corriger une déclaration déjà générée, puis générez le fichier. C'est une simulation pédagogique, non transmissible à Net-Entreprises.
4. **Les contrôles de cohérence** : Chaque point est noté OK, ALERTE ou ERREUR. Une seule erreur suffit à bloquer la création du fichier.
5. **L'historique des exports** : Retrouvez ici chaque génération, ses contrôles et son fichier texte, en .dsn ou en .txt. Ces opérations sont inscrites au journal d'audit.

**Mots-clés :** DSN, déclaration sociale nominative, mode ESSAI, Net-Entreprises, contrôles, normale, annule et remplace, historique, échéance, fichier texte, txt

## Détail d'un bulletin

- **Identifiant :** `paie-bulletin-detail`
- **Accès :** Collaborateur, Manager, RH / Admin

**Objectif :** Lire le détail du calcul d'un bulletin validé, de la rémunération brute au net à payer et au coût employeur.

### Actions principales

- Lire chaque ligne avec son calcul et son montant.
- Télécharger le document avec « Télécharger le PDF ».
- Revenir à la liste avec « Mes bulletins ».

### Règles clés

- La page ne s'ouvre que pour le salarié concerné et les RH / Admin.
- Un bulletin validé n'est plus modifiable.
- Simulation pédagogique (IDCC 1513) : document sans valeur légale.

**Mots-clés :** détail, calcul, cotisations, mutuelle, prévoyance, titres restaurant, transport, net à payer, PDF
