# Fiches d'utilisation du module GTA

Miroir lisible de `src/modules/gta/donnees/fichesUtilisation.ts`, qui alimente la « Visite guidée » de chaque onglet.
Toute modification se fait d'abord dans ce fichier source.

## Présentation générale du module GTA

- **Identifiant :** `gta`
- **Accès :** Collaborateur, Manager, RH / Admin

**Objectif :** Gérer les temps et les activités : congés, RTT et jours de repos, télétravail, heures supplémentaires, absences et compteurs.

### Actions principales

- Suivre ses compteurs et poser une demande dans l'Espace Utilisateur.
- Valider les demandes et suivre l'équipe dans l'Espace Expert (managers et RH).
- Consulter les règles du temps de travail dans Infos utiles.
- Régler les cycles, les majorations et les jours fériés dans le module Paramétrage, onglet « GTA » (RH / Admin).
- Lancer la « Visite guidée » en haut de chaque onglet pour découvrir les blocs de la page, étape par étape.

### Étapes

1. Le salarié dépose une demande : elle est « En attente » et son manager est prévenu, ou les RH / Admin s'il n'a pas de manager en poste.
2. Le manager ou les RH valident ou refusent la demande dans l'Espace Expert.
3. À la validation, le compteur concerné est débité (ou crédité pour des heures supplémentaires).
4. Le salarié reçoit la décision dans « Mes échanges ».
5. Pour revenir sur une absence validée, le salarié demande son annulation ; le compteur est recrédité si elle est acceptée.

### Règles clés

- Les onglets visibles dépendent du rôle : un collaborateur voit l'Espace Utilisateur et Infos utiles ; un manager et les RH / Admin voient aussi l'Espace Expert.
- Un manager ne voit et ne traite que ses subordonnés directs.
- Les congés sont décomptés en jours ouvrés, du lundi au vendredi, hors jours fériés, ponts et fermetures.
- L'IDCC 1513 (brochure 3247) vise les eaux embouteillées, les boissons sans alcool et la bière, pas tout l'agroalimentaire : son application à l'entreprise est à confirmer. Tous les repères sont dans Infos utiles.

**Mots-clés :** GTA, temps, activités, congés, absences, onglets, rôles, droits, visite guidée

## Espace Utilisateur

- **Identifiant :** `gta-espace-utilisateur`
- **Accès :** Collaborateur, Manager, RH / Admin

**Objectif :** Suivre ses compteurs, visualiser son planning et gérer ses propres demandes.

### Actions principales

- Lire ses compteurs : congés payés, RTT ou JDR, récupération et CET. L'icône d'information d'une carte donne le détail (validité, période, calcul des JDR).
- Transférer des jours vers son CET avec « Transférer vers mon CET ».
- Cliquer sur un jour libre de « Mon planning » pour créer une demande à cette date.
- Cliquer sur une demande en attente du planning pour la consulter ou l'annuler.
- Cliquer sur une demande validée, dans le planning ou dans « Mes demandes », pour demander son annulation, totale ou de certains jours seulement.
- Cliquer sur une demande affichant « Annulation en attente » pour voir les jours concernés et retirer la demande d'annulation.
- Afficher « Planning de mon équipe » pour voir les absences des collègues.
- Rechercher et filtrer ses demandes par statut ou par mois dans « Mes demandes ».
- Enregistrer une demande en brouillon, puis la reprendre ou la supprimer dans « Mes demandes ».
- Joindre ou remplacer un justificatif tant que la demande est en attente.
- Éditer son relevé GTA.

### Étapes

1. Cliquez sur un jour libre du planning, ou sur « Nouvelle demande », en haut de l'écran, à droite de « Mes compteurs ».
2. Choisissez le motif : la liste s'ouvre par-dessus le formulaire, se filtre avec « Rechercher un motif » (accents et majuscules sans importance) et affiche le solde disponible des motifs qui ont un compteur. L'étoile ★ garde un motif dans « Mes favoris ». Ajustez ensuite les dates et les demi-journées.
3. Joignez le justificatif si le motif l'exige (PDF, JPG ou PNG).
4. Vérifiez dans le récapitulatif le nombre de jours, le solde actuel et le solde après la demande, puis cliquez sur « Soumettre la demande », ou sur « Enregistrer en brouillon » pour la terminer plus tard.
5. Suivez le statut dans le planning ou dans « Mes demandes ».
6. Pour terminer un brouillon : cliquez sur « Reprendre » dans « Mes demandes », complétez-le, puis « Soumettre la demande ».
7. Pour annuler une demande en attente : cliquez dessus dans le planning, puis « Annuler la demande » et confirmez.
8. Pour annuler une demande validée : cliquez dessus, choisissez « Toute la demande » ou « Certains jours seulement », indiquez un motif si vous le souhaitez, puis « Demander l'annulation ». Le badge « Annulation en attente » reste affiché jusqu'à la décision.
9. Pour retirer une demande d'annulation encore en attente : cliquez sur le jour ou la demande, puis « Retirer la demande d'annulation » et confirmez.

### Règles clés

- Le salarié annule seul une demande en attente. Pour une demande validée, l'accord du manager ou des RH est nécessaire.
- Un brouillon n'est visible que de son auteur : personne n'est prévenu, il n'apparaît ni dans le planning ni dans le relevé GTA, et il ne réserve aucun jour. Le solde, les chevauchements et le justificatif obligatoire sont contrôlés à l'envoi.
- Tant que l'annulation n'est pas acceptée, l'absence reste validée et le compteur ne bouge pas. Si elle est refusée, la demande reste validée et peut être redemandée.
- Une demande d'annulation se retire tant qu'elle n'a pas été traitée : l'absence reste validée, le compteur ne bouge pas et une nouvelle annulation peut être demandée.
- Annulation de certains jours : seuls ces jours sont rendus au compteur. Si des jours sont retirés au milieu de la période, la demande est découpée en plusieurs demandes validées.
- Des RTT ou JDR recrédités après la fin de leur année de validité restent perdus.
- Une demande ne peut ni dépasser le solde disponible (demandes en attente déduites), ni chevaucher une autre demande, sauf télétravail et heures supplémentaires, ou un « Préavis en cours ».
- « Préavis en cours » : période posée par le service RH à l'enregistrement d'un départ. C'est une présence : elle ne débite aucun compteur, n'empêche aucune demande, ne s'annule pas ici et n'est pas montrée aux collègues.
- Une demande, même en brouillon, ne peut pas commencer avant la date d'embauche. Un futur salarié n'apparaît dans les plannings et les équipes qu'à partir de ce jour.
- Les RTT et les JDR non utilisés sont perdus au 31 décembre, sauf transfert vers le CET.
- JDR d'un forfait jours temps plein : jours calendaires − week-ends − jours fériés ouvrés − 25 congés payés − forfait annuel (ex. 218 j), au prorata en cas d'entrée ou de changement de cycle en cours d'année.
- Transfert vers le CET : ouvert après 1 an d'ancienneté, 10 jours au plus par an dont 5 jours de congés payés, hors stagiaires et freelances.
- Stagiaires et freelances : suivi déclaratif, sans compteur de congés payés ni de RTT.
- Dans le planning d'équipe, les absences personnelles ou médicales des autres s'affichent « Absent ».
- Le relevé GTA (PDF) indique aussi les hypothèses de simulation IDCC 1513 du mois : des volumes sans taux, qui ne modifient aucun compteur. Elles ne s'affichent pas à l'écran.

### Visite guidée

1. **Suivi déclaratif** (sans compteur) : Votre statut n'ouvre pas de compteur de congés. Vos déclarations (télétravail, absences) sont suivies dans le planning et dans « Mes demandes ».
2. **Vos jours de repos (JDR)** (forfait jours, compteur JDR) : Au forfait jours, vos JDR sont calculés chaque année civile : jours calendaires − week-ends − jours fériés ouvrés − 25 congés payés − forfait annuel (ex. 218 j). L'icône d'information de la carte montre le calcul de l'année. À utiliser avant le 31 décembre.
3. **Vos congés payés** (compteur CP) : Le chiffre est ce que vous pouvez encore poser, demandes en attente déduites. La barre du bas compare les jours déjà pris et les jours restants.
4. **Vos RTT** (compteur RTT) : Vos RTT sont acquis chaque mois et valables jusqu'au 31 décembre. L'icône d'information de la carte donne le détail et les dates de validité.
5. **Votre récupération** (compteur récupération) : Les heures supplémentaires validées alimentent ce compteur, en heures. La partie hachurée attend encore une validation.
6. **Votre compte épargne-temps** (compteur CET) : « Transférer vers mon CET » met de côté vos jours non pris, dans la limite de 10 jours par an. Le calcul exact vous est montré avant de confirmer.
7. **Votre horaire collectif** (horaire collectif) : Rappel de l'horaire de votre cycle de travail et de votre pause déjeuner. Il n'a pas d'effet sur vos compteurs.
8. **Une organisation autonome** (forfait jours) : Au forfait jours, vous n'avez pas d'horaire collectif : votre temps de travail se compte en jours sur l'année, et vous organisez vos journées.
9. **Votre planning cliquable** : Cliquez sur un jour libre pour créer une demande à cette date. Cliquez sur une demande en attente pour l'annuler, ou sur une demande validée pour demander son annulation.
10. **Mes demandes** : La liste écrite de vos demandes, avec leur statut. Recherchez par mot, filtrez par statut ou par mois, reprenez un brouillon, et joignez un justificatif tant que la demande est en attente.
11. **Nouvelle demande** : Choisissez un motif (la liste se filtre par mot et affiche son solde) et des dates, puis vérifiez le récapitulatif. Votre manager, ou les RH si vous n'en avez pas en poste, est prévenu dès l'envoi et la décision arrive dans « Mes échanges ». Vous pouvez aussi enregistrer un brouillon.

**Mots-clés :** compteurs, solde, CP, RTT, JDR, CET, transfert, planning, poser un congé, brouillon, annuler, demande d'annulation, justificatif, horaire collectif, relevé

## Espace Expert

- **Identifiant :** `gta-espace-expert`
- **Accès :** Manager, RH / Admin

**Objectif :** Traiter les demandes, suivre les absences de l'équipe et préparer les variables du mois.

### Actions principales

- Voir qui est absent cette semaine et les soldes moyens de l'équipe.
- Valider ou refuser les demandes de la file de validation.
- Accepter ou refuser les demandes d'annulation, signalées par le badge « Demande d'annulation ».
- Consulter le planning de l'équipe, avec les filtres disponibles.
- Contrôler les variables et les soldes du mois par collaborateur.
- Régulariser un solde de congés payés, de RTT / JDR ou de récupération, avec un motif.
- Exporter les données en CSV ou en PDF.
- Dans « Variables », contrôler les « Hypothèses de simulation IDCC 1513 » du mois, reprises dans les exports CSV et PDF pour la simulation Paie.

### Étapes

1. Ouvrez la file de validation et vérifiez la période, le solde et le justificatif éventuel.
2. Validez la demande, ou refusez-la en indiquant le motif.
3. Pour une demande d'annulation : « Accepter l'annulation » annule l'absence et recrédite le compteur ; « Refuser l'annulation » laisse la demande validée. Une annulation partielle indique les jours concernés : seuls ces jours sont retirés et recrédités.
4. Contrôlez les absences simultanées dans le planning de l'équipe.
5. En fin de mois, vérifiez les variables et corrigez un solde par une régularisation si nécessaire.
6. Exportez le récapitulatif en CSV ou en PDF.

### Règles clés

- Un manager ne voit que ses subordonnés directs ; les RH / Admin voient toute l'entreprise.
- Le solde n'est débité qu'à la validation, jamais au dépôt de la demande.
- La demande d'un salarié sans manager, ou dont le manager a quitté l'entreprise au moment du dépôt, est signalée aux RH / Admin présents, qui la traitent.
- Une demande d'annulation retirée par le salarié disparaît de la file de validation.
- Chaque décision et chaque régularisation est notifiée au salarié dans « Mes échanges ».
- « Préavis en cours » : posé par le service RH, jusqu'au dernier jour du salarié. Il s'affiche au planning, sous les congés et le télétravail, et n'entre ni dans les absences ni dans les variables.
- Une régularisation garde une trace : ancienne valeur, nouvelle valeur, motif et auteur.
- Hypothèses IDCC 1513 : volumes sans taux, hors totaux et hors compteurs. Les heures sup déclarées sur plusieurs jours dont un dimanche ou un férié sont signalées « à vérifier » ; les heures de nuit restent à saisir en Paie.
- Loi > CCN : les congés acquis pendant un arrêt maladie s'ajoutent par une régularisation du solde.

### Visite guidée

1. **Espace Expert : la file de validation** : Les demandes de votre périmètre à valider ou à refuser. Les demandes d'annulation portent un badge distinct : les accepter recrédite le compteur du salarié.
2. **Espace Expert : le planning d'équipe** : Les absences et le télétravail du mois, par salarié. Les cases hachurées attendent une validation : repérez les absences simultanées avant de décider.
3. **Espace Expert : les exports** : Exportez en PDF ou en CSV les variables du mois affiché. Le tableau et les régularisations de solde se trouvent juste en dessous.
4. **Espace Expert : les hypothèses IDCC 1513** : Les volumes du mois à reprendre dans la simulation Paie, sans taux ni montant. Les heures de nuit, non suivies dans la GTA, sont à saisir en Paie.

**Mots-clés :** validation, refus, équipe, manager, planning d'équipe, variables, régularisation, demande d'annulation, export, CSV, PDF, paie, IDCC 1513, hypothèses

## Infos utiles

- **Identifiant :** `gta-infos-utiles`
- **Accès :** Collaborateur, Manager, RH / Admin

**Objectif :** Retrouver les règles RH du temps de travail, des repos, des absences et du circuit de validation.

### Actions principales

- Rechercher une règle par mot-clé.
- Déplier une rubrique, ou toutes avec « Tout déplier ».
- Ouvrir l'article de loi correspondant sur Légifrance, dans un nouvel onglet.
- Vérifier le justificatif attendu et la durée de référence de chaque absence.
- Voir le rappel de son horaire collectif ou de son forfait annuel.
- Consulter les repères IDCC 1513 (brochure 3247, code NAF 1089Z, production et transport externalisé), les pauses en horaire ininterrompu et les congés acquis pendant un arrêt maladie (« Loi > CCN »).

### Étapes

1. Saisissez un mot-clé (ex. repos, forfait, CET), ou choisissez une rubrique du sommaire.
2. Lisez la règle et son chiffre clé.
3. Cliquez sur le lien Légifrance pour consulter le texte officiel.

### Règles clés

- La recherche ignore les majuscules et les accents ; tous les mots saisis doivent être présents.
- Ce guide résume les règles : le texte officiel et les accords de l'entreprise font foi.
- Pour une question personnelle, écrivez aux RH dans « Mes échanges ».

### Visite guidée

1. **Rechercher une règle** : Saisissez un mot-clé (repos, forfait, CET…) : seules les rubriques qui en parlent restent affichées.
2. **Le sommaire** : Cliquez sur une rubrique pour l'ouvrir directement.
3. **Les règles et la loi** : Chaque rubrique se déplie. Les liens Légifrance ouvrent l'article officiel dans un nouvel onglet.

**Mots-clés :** guide, règles, loi, Code du travail, Légifrance, durée du travail, repos, absences, justificatifs, pause, IDCC 1513, convention collective

## Paramétrage > GTA

- **Identifiant :** `gta-espace-parametrage`
- **Accès :** RH / Admin

**Objectif :** Régler les règles de la GTA. Ces réglages ne sont plus dans le module GTA : ils se trouvent dans le module Paramétrage, onglet « GTA », réservé aux RH / Admin.

### Actions principales

- « Cycles & Horaires collectifs » : créer ou modifier un cycle (heures, RTT, activation), son horaire collectif, sa pause déjeuner et sa plage fixe facultative.
- « Cycles & Horaires collectifs » : modifier le forfait annuel d'un forfait jours et lire le détail du calcul des JDR.
- « Majorations heures sup » : gérer les tranches de majoration des heures supplémentaires.
- « Jours fériés & ponts » : ajouter ou supprimer un pont, une fermeture ou un jour férié local.

### Étapes

1. Ouvrez Paramétrage, puis « GTA », et choisissez un des 3 sous-onglets.
2. Pour un cycle, cliquez sur le crayon de sa carte.
3. Renseignez l'horaire, ou le forfait annuel pour un forfait jours, puis enregistrez.
4. Contrôlez la durée hebdomadaire ou le nombre de JDR affiché sur la carte.
5. Complétez le calendrier des jours fériés et des ponts de l'année.

### Règles clés

- Les JDR d'un forfait jours ne se saisissent pas : ils sont calculés d'après le forfait annuel et les jours fériés.
- Chaque modification est inscrite dans l'onglet « Historique » du module Paramétrage.
- Changer le forfait annuel ou ajouter un jour férié recalcule les JDR de l'année en cours des salariés concernés.
- Les ponts et les fermetures ne réduisent pas les JDR : seuls les jours fériés comptent dans la formule.
- L'horaire collectif est un rappel affiché aux salariés : il ne modifie ni les compteurs ni les demandes.
- Les jours fériés légaux ne se suppriment pas.

**Mots-clés :** paramétrage, horaire collectif, pause, plage fixe, forfait annuel, 218 jours, majoration, jours fériés, ponts, fermeture
