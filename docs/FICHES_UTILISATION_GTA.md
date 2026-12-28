# Fiches d'utilisation du module GTA

Miroir lisible de `src/modules/gta/donnees/fichesUtilisation.ts`, qui alimente la « Visite guidée » de chaque onglet.
Toute modification se fait d'abord dans ce fichier source.

## Présentation générale du module GTA

- **Identifiant :** `gta`
- **Accès :** Collaborateur, Manager, RH / Admin

**Objectif :** Gérer les temps et les activités : congés, RTT et jours de repos, télétravail, heures supplémentaires, absences et compteurs.

### Actions principales

- Suivre ses compteurs et poser une demande dans l'Espace Utilisateur.
- Valider les demandes et suivre son équipe directe dans l'Espace Manager (managers et RH / Admin).
- Traiter en renfort les demandes du reste de l'entreprise dans l'Espace Expert (RH / Admin).
- Consulter les règles du temps de travail dans Infos utiles.
- Régler les cycles, les majorations et les jours fériés dans le module Paramétrage, onglet « GTA » (RH / Admin).
- Lancer la « Visite guidée » en haut de chaque onglet pour découvrir les blocs de la page, étape par étape.

### Étapes

1. Le salarié dépose une demande : elle est « En attente » et son manager est prévenu, ou les RH / Admin s'il n'a pas de manager en poste.
2. La demande est validée ou refusée par le manager dans l'Espace Manager, ou par les RH / Admin.
3. À la validation, le compteur concerné est débité (ou crédité pour des heures supplémentaires).
4. Le salarié reçoit la décision dans « Mes échanges ».
5. Pour revenir sur une absence validée, le salarié demande son annulation ; le compteur est recrédité si elle est acceptée.

### Règles clés

- Les onglets visibles dépendent du rôle : un collaborateur voit l'Espace Utilisateur et Infos utiles ; un manager voit aussi l'Espace Manager ; les RH / Admin voient en plus l'Espace Expert.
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
- Rendez-vous de « Mon planning » : la journée d'intégration, et les entretiens de période d'essai une fois validés par le manager. Ils ne débitent aucun compteur, n'empêchent aucune demande et ne sont pas montrés aux collègues. Un clic ouvre le détail.
- Les RTT et les JDR non utilisés sont perdus au 31 décembre, sauf transfert vers le CET.
- JDR d'un forfait jours temps plein : jours calendaires − week-ends − jours fériés ouvrés − 25 congés payés − forfait annuel (ex. 218 j), au prorata en cas d'entrée ou de changement de cycle en cours d'année.
- Transfert vers le CET : ouvert après 1 an d'ancienneté, 10 jours au plus par an dont 5 jours de congés payés, hors stagiaires et freelances.
- Stagiaires et freelances : suivi déclaratif, sans compteur de congés payés ni de RTT.
- Dans le planning d'équipe, les absences personnelles ou médicales des autres s'affichent « Absent ».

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

## Espace Manager

- **Identifiant :** `gta-espace-manager`
- **Accès :** Manager, RH / Admin

**Objectif :** Traiter les demandes de son équipe directe, suivre ses absences et tenir ses soldes à jour.

### Actions principales

- Voir qui est absent cette semaine et les soldes moyens de l'équipe.
- Cliquer sur une demande en attente, dans « Qui est absent cette semaine ? » ou dans le planning, pour la valider ou la refuser sans descendre jusqu'à la liste.
- Valider ou refuser les demandes une à une dans la liste complète de « Validations ».
- Accepter ou refuser les demandes d'annulation, signalées par le badge « Demande d'annulation » et par une case cerclée d'orange.
- Consulter le planning de l'équipe, par mois et par service.
- Régulariser un solde de congés payés, de RTT / JDR ou de récupération, avec un motif, et consulter les dernières régularisations dans « Soldes & régularisations ».
- Ouvrir les variables du mois de l'équipe et leurs exports avec « Récapitulatif mensuel ».

### Étapes

1. Repérez les demandes à traiter en haut de l'écran : case hachurée et bouton « Traiter ».
2. Cliquez dessus et vérifiez la période, le commentaire et le justificatif éventuel.
3. Cliquez sur « Valider », ou sur « Refuser », puis indiquez le motif et confirmez.
4. Pour une demande d'annulation : « Accepter l'annulation » annule l'absence et recrédite le compteur ; « Refuser l'annulation » laisse la demande validée. Une annulation partielle indique les jours concernés : seuls ces jours sont retirés et recrédités.
5. Contrôlez les absences simultanées dans le planning de l'équipe.
6. Traitez les demandes restantes dans la liste de « Validations ».
7. En fin de mois, corrigez un solde si nécessaire dans « Soldes & régularisations ».
8. Pour valider un entretien de période d'essai : ouvrez l'alerte orange, ou le rendez-vous en pointillés de « Mon planning ». Gardez la date et la demi-journée proposées, ou changez-les, puis cliquez sur « Valider ».

### Règles clés

- Seuls les subordonnés directs sont affichés, y compris quand le compte est RH / Admin.
- Le motif est obligatoire pour refuser une demande ; il est facultatif pour refuser une annulation.
- Le solde n'est débité qu'à la validation, jamais au dépôt de la demande. Les compteurs, le planning et la liste se mettent à jour dès la décision.
- Les heures supplémentaires n'apparaissent ni dans la semaine ni dans le planning : elles se traitent dans la liste de « Validations ».
- Une demande d'annulation retirée par le salarié disparaît de la file de validation.
- Chaque décision et chaque régularisation est notifiée au salarié dans « Mes échanges ».
- Entretiens de période d'essai : leurs dates sont proposées automatiquement pour vos subordonnés directs. Une fois validés, ils entrent dans le planning du salarié et le service RH est prévenu. Aucun entretien pour un CDD.
- « Préavis en cours » : posé par le service RH, jusqu'au dernier jour du salarié. Il s'affiche au planning, sous les congés et le télétravail, et n'entre ni dans les absences ni dans les variables.
- Une régularisation garde une trace : ancienne valeur, nouvelle valeur, motif et auteur.
- Les variables du mois et leurs exports Excel, CSV et PDF sont dans « Vue globale », onglet « Récapitulatif mensuel », limités à votre équipe directe ; un bouton y mène depuis « Soldes & régularisations ».
- Loi > CCN : les congés acquis pendant un arrêt maladie s'ajoutent par une régularisation du solde.

### Visite guidée

1. **Espace Manager : la semaine de l'équipe** : Les absences et le télétravail de votre équipe directe. Cliquez sur une demande hachurée, ou sur « Traiter », pour la valider ou la refuser sur place.
2. **Espace Manager : la file de validation** : Toutes les demandes de votre équipe à traiter. Les demandes d'annulation portent un badge distinct : les accepter recrédite le compteur du salarié.
3. **Espace Manager : le planning d'équipe** : Les absences et le télétravail du mois, par salarié. Cliquez sur une case hachurée pour traiter la demande, après avoir repéré les absences simultanées.
4. **Espace Manager : les soldes** : Corrigez un solde avec un motif et retrouvez les dernières régularisations. Les variables du mois et leurs exports s'ouvrent avec « Récapitulatif mensuel », plus haut.

**Mots-clés :** validation, valider, refus, motif, équipe, manager, planning d'équipe, absents de la semaine, soldes, régularisation, demande d'annulation

## Espace Expert

- **Identifiant :** `gta-espace-expert`
- **Accès :** RH / Admin

**Objectif :** Servir de renfort RH (« Backup RH ») : voir et traiter les demandes du reste de l'entreprise, en plus de sa propre équipe.

### Actions principales

- Choisir le périmètre affiché : « Hors mon équipe » (par défaut) ou « Toute l'entreprise ».
- Traiter les demandes des salariés sans manager, ou à la place d'un manager absent.
- Cliquer sur une demande à traiter, dans la semaine ou dans le planning, pour décider sur place.
- Régulariser un solde et consulter les dernières régularisations dans « Soldes & régularisations ».

### Étapes

1. Gardez « Hors mon équipe » pour traiter les demandes des autres équipes : celles de votre équipe directe sont dans l'Espace Manager.
2. Cliquez sur une demande de la semaine ou du planning, ou descendez jusqu'à la liste de « Validations ».
3. Validez, ou refusez en indiquant le motif.
4. Pour corriger un solde : ouvrez « Soldes & régularisations », choisissez le salarié et le compteur, puis indiquez la nouvelle valeur et le motif.

### Règles clés

- Espace réservé aux RH / Admin : un manager qui ouvre cette adresse arrive sur son Espace Manager.
- « Hors mon équipe » comprend les salariés sans manager. Un message rappelle les demandes en attente de votre équipe directe.
- La demande d'un salarié sans manager, ou dont le manager a quitté l'entreprise au moment du dépôt, est signalée aux RH / Admin présents, qui la traitent.
- Les variables du mois de toute l'entreprise et leurs exports sont dans « Vue globale », onglet « Récapitulatif mensuel » ; un bouton y mène depuis « Soldes & régularisations ».
- Les validations, le planning et les règles de décision sont les mêmes que dans l'Espace Manager.

### Visite guidée

1. **Espace Expert : le périmètre** : Par défaut, le reste de l'entreprise, sans votre équipe directe. « Toute l'entreprise » réunit tout le monde.
2. **Espace Expert : la semaine** : Les absents du périmètre choisi. Les demandes à traiter se cliquent ici aussi, pour remplacer un manager absent.
3. **Espace Expert : la file de validation** : Les demandes des autres équipes et des salariés sans manager, les plus anciennes d'abord.
4. **Espace Expert : le récapitulatif mensuel** : Les soldes se régularisent ici. Les variables du mois de toute l'entreprise s'exportent depuis la Vue globale, avec ce bouton.

**Mots-clés :** backup RH, renfort, hors mon équipe, toute l'entreprise, périmètre, sans manager, remplacer un manager, régularisation, soldes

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
