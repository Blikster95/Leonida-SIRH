# Fiches d'utilisation du module Formation

Miroir lisible de `src/modules/formation/donnees/fichesUtilisation.ts`, source unique de la « Visite guidée » et de la base de
connaissances du futur assistant. Toute modification se fait d'abord dans ce fichier source.

## Présentation générale du module

- **Identifiant :** `formation`
- **Onglet :** tous
- **Où le trouver :** Menu latéral > Formation
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Se former et piloter la formation : catalogue, besoins, suivi, budget, compétences et modules e-learning internes.

### Prérequis

- Être présent dans l'entreprise : CDI, CDD, alternant, stagiaire ou freelance.
- Pour gérer le catalogue ou valider côté RH : appartenir à l'équipe formation. Le profil RH / Admin seul ne suffit pas.

### Procédures

**Suivre une formation, de la demande à la clôture**

1. Le salarié demande à s'inscrire depuis la fiche d'une formation, ou son manager exprime un besoin.
2. Le manager direct valide, puis l'équipe formation valide avec le coût par participant.
3. L'équipe formation planifie la formation sur une session ou des dates.
4. La formation est suivie, puis passée à « Terminé » avec la présence et les justificatifs.

### Règles et blocages

- Les onglets affichés dépendent des droits, relus par le serveur à chaque page : un onglet non autorisé saisi dans l'adresse renvoie au catalogue.
- Personne ne valide une demande, un besoin, une note ou une proposition qui le concerne.
- Les coûts ne sont jamais montrés aux collaborateurs.
- La consultation des formations, besoins ou notes d'un autre salarié est tracée : une ligne par salarié et par période de 30 minutes.
- Aucun bouton n'enregistre automatiquement : une saisie non envoyée est perdue si vous changez d'onglet.
- Avant son embauche, un futur salarié ne figure dans aucune équipe ni aucune liste de la Formation : il ne peut pas être bénéficiaire d'un besoin.
- Les données de formation d'un salarié sont gardées pendant son contrat, puis 3 ans après sa sortie. Elles sont ensuite effacées avec son dossier : notes, besoins, demandes et attestations.

### Actions disponibles

- **Onglets du module** : Changent de rubrique. Un nombre indique les éléments qui attendent une action de votre part.
- **Visite guidée** : Présente les écrans en lecture seule. Avec une saisie en cours, ou sur un écran tracé, elle reste sur l'écran affiché.

### Questions fréquentes

**Pourquoi je ne vois pas les onglets Besoins, Budget ou Gestion ?**

Besoins est réservé aux managers et à l'équipe formation, Budget aux managers et aux services autorisés, Gestion à l'équipe formation. Vos propres besoins sont dans « Mes formations ».

**Que signifie le nombre affiché sur un onglet ?**

Le nombre d'éléments à traiter par vous : besoins, notes de compétences ou propositions à valider.

**La visite guidée modifie-t-elle quelque chose ?**

Non. Elle ne fait que montrer les écrans. Elle n'ouvre pas les écrans dont la consultation est tracée : elle montre seulement leur bouton.

**Comment obtenir une copie de mes données de formation ?**

Cliquez sur votre nom, puis « Mes données personnelles » : la copie PDF ou JSON contient vos demandes, souhaits, besoins, formations suivies, notes et propositions, sans les coûts. Vos attestations se téléchargent dans « Mes formations ».

### Source des données

- Table centrale des salariés (collaborateurs)
- Équipe formation (formation_equipe)
- Paramètres du module (formation_parametres)

### Droits d'accès

- **Collaborateur** : Catalogue, Mes demandes, Mes formations, Compétences (les siennes) et Propositions e-learning.
- **Manager, ou salarié qui encadre au moins une personne** : En plus : Besoins, Budget de ses équipes, Mon équipe, et les compétences de ses collaborateurs directs.
- **Équipe formation : responsable et gestionnaires** : En plus : validation RH, pilotage, budget de toutes les équipes, référentiel et Gestion.
- **Équipe formation : paramétrage** : Listes paramétrables, référentiel, notes de tous les salariés et enveloppes budgétaires.
- **Équipe formation : budget, et services lecteurs du budget** : Lecture et export du budget de toutes les équipes, sans accès à Gestion.

### Visite guidée

1. **Les rubriques de la Formation** : Vous voyez uniquement les onglets ouverts à votre profil. Un nombre à côté d'un onglet signale des éléments que vous devez traiter.

**Mots-clés :** formation, onglets, équipe formation, droits, circuit de validation, visite guidée, RGPD, mes données

## Catalogue

- **Identifiant :** `formation-catalogue`
- **Onglet :** Catalogue
- **Où le trouver :** Formation > Catalogue
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Trouver une formation parmi celles qui sont publiées.

### Prérequis

- Aucun : ouvert à tous les salariés présents.

### Procédures

**Trouver une formation**

1. Saisissez un titre, un thème, une compétence ou un organisme, puis cliquez sur « Rechercher ».
2. Au besoin, ouvrez « Filtres », choisissez vos critères, puis cliquez sur « Appliquer les filtres ».
3. Triez les résultats, ou passez de « Cartes » à « Liste ».
4. Cliquez sur le titre d'une formation pour ouvrir sa fiche.

**Repartir d'une liste complète**

1. Cliquez sur « Réinitialiser », affiché dès qu'une recherche ou un filtre est actif.

### Règles et blocages

- Seules les formations publiées et ouvertes à votre profil apparaissent.
- Les filtres se cumulent. Aucun résultat : élargissez la recherche ou réinitialisez.
- Vos derniers filtres sont mémorisés dans ce navigateur et repris à votre retour au catalogue.
- Une formation e-learning n'a pas de session : elle affiche « Accès libre ».

### Actions disponibles

- **Rechercher** : Cherche dans le titre, le thème, les compétences et l'organisme.
- **Appliquer les filtres** : Filtre par thème, modalité, origine, certification, durée, famille, compétence ou session ouverte.
- **Réinitialiser** : Retire tous les filtres et efface leur mémorisation.
- **Trier** : Classe par nom, durée ou prochaine session.
- **Cartes / Liste** : Change la présentation, sans changer les résultats.

### Questions fréquentes

**Pourquoi une formation n'apparaît-elle plus ?**

Elle a pu être suspendue ou archivée, ou un filtre mémorisé la masque : cliquez sur « Réinitialiser ».

**Où retrouver les formations qui m'intéressent ?**

Ajoutez-les à vos souhaits depuis leur fiche : elles sont ensuite dans « Mes demandes ».

### Source des données

- Formations et sessions (formation_formations, formation_sessions)
- Listes paramétrables (formation_listes)
- Référentiel (formation_competences)

### Droits d'accès

- **Tous les salariés** : Consultation des formations publiées, sans aucun coût pour les collaborateurs.

### Visite guidée

1. **Chercher une formation** : Tapez un titre, un thème, une compétence ou un organisme. « Filtres » affine par modalité, durée, certification ou session ouverte.
2. **Trier et changer d'affichage** : Classez par nom, durée ou prochaine session, en cartes ou en liste. Vos filtres sont repris à votre prochaine visite.
3. **Ouvrir une fiche** : Cliquez sur un titre pour lire les objectifs, voir les sessions, demander à vous inscrire ou ajouter la formation à vos souhaits.

**Mots-clés :** catalogue, recherche, filtre, tri, e-learning, certifiante, session ouverte

## Catalogue > fiche d'une formation

- **Identifiant :** `formation-fiche`
- **Onglet :** Catalogue > fiche d'une formation
- **Où le trouver :** Formation > Catalogue > titre d'une formation
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Lire le détail d'une formation et demander à s'y inscrire.

### Prérequis

- La formation doit être publiée pour accepter une demande.

### Procédures

**Demander à s'inscrire**

1. Dans « Sessions », repérez une date ouverte.
2. Au besoin, ouvrez « Ajouter un commentaire (facultatif) » et précisez votre contexte.
3. Cliquez sur « Demander à m’inscrire ».
4. Suivez la réponse dans « Mes demandes ».

**Demander une formation sans date convenable**

1. Allez au bloc « Aucune date ne vous convient ? » ou « Exprimer un besoin ».
2. Cliquez sur « Demander à m’inscrire » : la demande part sans session.

**Suivre un module interne**

1. Dans « Contenu du module », ouvrez chaque support.
2. Une fois tous les supports ouverts, un module qui vous est affecté passe à « Terminé ».

### Règles et blocages

- Une session complète, terminée, annulée ou dont les inscriptions sont closes n'accepte pas de demande.
- Une seule demande en cours par formation et par session.
- Une formation suspendue ou archivée reste lisible depuis votre historique, mais n'accepte plus de demande.
- Le lien de connexion d'une session à distance n'apparaît qu'après votre demande.
- Votre demande devient un besoin, validé par votre manager puis par l'équipe formation.

### Actions disponibles

- **Demander à m’inscrire** : Transmet la demande à votre manager et à l'équipe formation. Ne réserve pas la place.
- **Ajouter à mes souhaits** : Garde la formation dans « Mes demandes ». N'envoie rien à personne.
- **Partager le lien** : Copie l'adresse de la fiche, à coller dans un message.
- **Gérer cette formation** : Ouvre la fiche dans « Gestion ». Équipe formation seulement.

### Questions fréquentes

**Ma demande vaut-elle inscription ?**

Non. Elle doit être validée par votre manager puis par l'équipe formation, qui planifie ensuite la formation.

**Pourquoi le bouton de demande est-il absent ?**

La session est complète, close ou annulée, la formation n'est plus publiée, ou vous avez déjà une demande en cours.

**Où voir le coût ?**

Il n'est affiché qu'à l'équipe formation, aux services lecteurs du budget et, selon le réglage, aux managers.

### Source des données

- Formations, sessions et supports (formation_formations, formation_sessions, formation_supports)
- Demandes et souhaits du salarié (formation_demandes_inscription, formation_souhaits)

### Droits d'accès

- **Tous les salariés** : Lecture de la fiche, demande d'inscription et souhait pour soi-même.
- **Équipe formation** : En plus : coût par participant et lien vers la gestion de la formation.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **L'essentiel de la formation** : Durée, langue, organisme et modalité. « Ajouter à mes souhaits » la met de côté ; « Partager le lien » copie son adresse.
2. **Objectifs et compétences** : Description, public, prérequis et compétences visées. Les supports d'un module interne s'ouvrent ici.
3. **Demander à s'inscrire** : Choisissez une session ouverte, ou envoyez une demande sans date. Votre manager puis l'équipe formation la valident.

**Mots-clés :** fiche formation, inscription, session, places restantes, souhait, supports, partager

## Mes demandes

- **Identifiant :** `formation-demandes`
- **Onglet :** Mes demandes
- **Où le trouver :** Formation > Mes demandes
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Suivre ses demandes d'inscription et retrouver ses souhaits.

### Prérequis

- Avoir envoyé une demande ou ajouté un souhait depuis la fiche d'une formation.

### Procédures

**Annuler une demande**

1. Repérez la demande au statut « Transmise ».
2. Cliquez sur « Annuler la demande », puis confirmez.

### Règles et blocages

- Une demande ne peut être annulée que tant qu'elle est « Transmise ».
- Un souhait n'est pas une demande : personne n'en est averti.

### Actions disponibles

- **Annuler la demande** : Retire la demande après confirmation. Absent dès qu'elle a été traitée.
- **Titre d'une formation** : Ouvre sa fiche.

### Questions fréquentes

**Comment retirer un souhait ?**

Ouvrez la fiche de la formation et cliquez sur « Dans mes souhaits ».

**Qui traite ma demande ?**

Votre manager direct, puis l'équipe formation. Sans manager direct, l'équipe formation la traite seule.

### Source des données

- Demandes d'inscription (formation_demandes_inscription)
- Souhaits (formation_souhaits)

### Droits d'accès

- **Tous les salariés** : Ses propres demandes et souhaits uniquement.

### Visite guidée

1. **Vos demandes d'inscription** : Chaque demande affiche son statut. Vous pouvez l'annuler tant qu'elle est « Transmise ».
2. **Vos souhaits** : Les formations mises de côté depuis leur fiche. Un souhait n'est transmis à personne.

**Mots-clés :** mes demandes, inscription, souhaits, annuler, transmise

## Besoins > Nouveau besoin

- **Identifiant :** `formation-besoins-nouveau`
- **Onglet :** Besoins > Nouveau besoin
- **Où le trouver :** Formation > Besoins > Nouveau besoin
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** encadrer au moins un salarié, ou équipe formation (responsable ou gestionnaire)

**Objectif :** Exprimer un besoin de formation pour un ou plusieurs salariés.

### Prérequis

- Encadrer au moins un salarié, ou appartenir à l'équipe formation (responsable ou gestionnaire).

### Procédures

**Exprimer un besoin**

1. Cochez les bénéficiaires.
2. Choisissez une formation du catalogue, et une session si elle convient, ou saisissez un intitulé libre.
3. Précisez la compétence visée, le motif, la priorité et la période souhaitée.
4. Rédigez la justification.
5. Cliquez sur « Soumettre », ou sur « Enregistrer en brouillon » pour terminer plus tard.

### Règles et blocages

- Au moins un bénéficiaire, et une formation du catalogue ou un intitulé.
- Justification d'au moins 10 caractères pour soumettre.
- Tous les bénéficiaires d'un même besoin doivent avoir le même manager direct : sinon, créez un besoin par équipe.
- Un manager qui déclare un besoin pour ses collaborateurs directs vaut première validation. Pour lui-même, c'est son propre manager qui valide.
- Quitter l'écran sans enregistrer efface la saisie.

### Actions disponibles

- **Soumettre** : Envoie le besoin dans le circuit de validation et prévient le valideur.
- **Enregistrer en brouillon** : Garde le besoin sans l'envoyer. Il reste modifiable par son auteur.

### Questions fréquentes

**Le coût est-il obligatoire ?**

Pas à la saisie. L'équipe formation doit le renseigner pour sa validation.

**Puis-je demander une formation absente du catalogue ?**

Oui : laissez la formation du catalogue vide et saisissez un intitulé libre.

### Source des données

- Besoins et bénéficiaires (formation_besoins, formation_besoins_beneficiaires)
- Catalogue et référentiel de compétences
- Table centrale des salariés (collaborateurs)

### Droits d'accès

- **Manager** : Saisie pour lui-même et ses collaborateurs directs.
- **Équipe formation (responsable, gestionnaire)** : Saisie pour tous les salariés.
- **Collaborateur** : Aucun accès : il passe par « Demander à m’inscrire » sur une fiche du catalogue.

### Visite guidée

1. **Les besoins de formation** : Un besoin est validé par le manager direct, puis par l'équipe formation. Ces rubriques les répartissent selon votre rôle.
2. **Exprimer un besoin** : Choisissez les bénéficiaires et la formation, puis justifiez la demande. « Enregistrer en brouillon » garde la saisie sans l'envoyer.

**Mots-clés :** besoin, nouveau besoin, bénéficiaires, justification, brouillon, soumettre

## Besoins > Mes besoins

- **Identifiant :** `formation-besoins-mes`
- **Onglet :** Besoins > Mes besoins
- **Où le trouver :** Formation > Besoins > Mes besoins ; pour un collaborateur, la même liste est dans « Mes formations »
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Suivre les besoins de formation qui vous concernent.

### Prérequis

- Avoir demandé une inscription, ou être bénéficiaire d'un besoin.

### Procédures

**Suivre un besoin**

1. Filtrez par statut si la liste est longue.
2. Cliquez sur l'intitulé pour lire le circuit, les commentaires et l'historique.

### Règles et blocages

- Aucun coût n'est affiché dans cette liste.
- Seul l'auteur modifie un besoin, et seulement au statut « Brouillon » ou « À compléter ».

### Actions disponibles

- **Excel, CSV** : Téléchargent la liste avec le filtre affiché. L'export est tracé.
- **Filtres par statut** : Limitent la liste au statut choisi.

### Questions fréquentes

**Pourquoi un besoin que je n'ai pas saisi apparaît-il ?**

Votre manager ou l'équipe formation l'a exprimé pour vous.

### Source des données

- Besoins et bénéficiaires (formation_besoins, formation_besoins_beneficiaires)

### Droits d'accès

- **Tous les salariés** : Les besoins qui les concernent.

### Visite guidée

Écran jamais ouvert par la visite. Elle présente son bouton :

- **Mes besoins** : Les besoins dont vous êtes bénéficiaire ou auteur, avec leur statut. Pour le détail, ouvrez cet écran puis relancez la visite.

Lancée depuis cet écran, elle montre :

1. **Les besoins de formation** : Un besoin est validé par le manager direct, puis par l'équipe formation. Ces rubriques les répartissent selon votre rôle.
2. **Filtrer par statut** : Affichez par exemple les seuls besoins à compléter ou acceptés.
3. **Vos besoins** : Cliquez sur un intitulé pour lire les décisions, les commentaires et l'historique.

**Mots-clés :** mes besoins, statut, à compléter, export

## Besoins > Mon équipe

- **Identifiant :** `formation-besoins-equipe`
- **Onglet :** Besoins > Mon équipe
- **Où le trouver :** Formation > Besoins > Mon équipe
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** encadrer au moins un salarié

**Objectif :** Suivre les besoins de formation de vos collaborateurs directs.

### Prérequis

- Encadrer au moins un salarié présent.

### Procédures

**Retrouver un besoin de l'équipe**

1. Choisissez un statut.
2. Au besoin, réglez service, priorité, source, compétence ou dates, puis cliquez sur « Filtrer ».
3. Cliquez sur l'intitulé pour ouvrir la fiche.

### Règles et blocages

- Seuls vos collaborateurs directs apparaissent, pas ceux de vos managers.
- L'ouverture de cette liste est tracée au journal des consultations.
- Les coûts dépendent du réglage du module pour les managers.

### Actions disponibles

- **Filtrer** : Applique les critères choisis.
- **Réinitialiser** : Retire les filtres.
- **Excel, CSV** : Téléchargent la vue filtrée. L'export est tracé.

### Questions fréquentes

**Où valider les besoins de mon équipe ?**

Dans « À valider », ou depuis la fiche du besoin.

### Source des données

- Besoins et bénéficiaires (formation_besoins, formation_besoins_beneficiaires)
- Table centrale des salariés (collaborateurs)

### Droits d'accès

- **Manager** : Besoins de ses collaborateurs directs.

### Visite guidée

Écran jamais ouvert par la visite. Elle présente son bouton :

- **Besoins de mon équipe** : Les besoins de vos collaborateurs directs, avec filtres et exports. Pour le détail, ouvrez cet écran puis relancez la visite.

Lancée depuis cet écran, elle montre :

1. **Filtrer par statut** : Affichez par exemple les seuls besoins soumis ou acceptés de votre équipe.
2. **Exporter la liste** : Le fichier reprend les filtres affichés. Chaque export est tracé.
3. **Les besoins de votre équipe** : Cliquez sur un intitulé pour lire le détail du besoin et, s'il vous attend, le valider.

**Mots-clés :** besoins équipe, manager, filtres, export

## Besoins > À valider

- **Identifiant :** `formation-besoins-avalider`
- **Onglet :** Besoins > À valider
- **Où le trouver :** Formation > Besoins > À valider
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** encadrer au moins un salarié, ou équipe formation (responsable ou gestionnaire)

**Objectif :** Traiter les besoins qui attendent votre validation.

### Prérequis

- Être le manager direct des bénéficiaires, ou membre de l'équipe formation (responsable ou gestionnaire).

### Procédures

**Valider en tant que manager**

1. Cliquez sur l'intitulé du besoin.
2. Lisez la justification.
3. Cliquez sur « Valider », « Demander un complément » ou « Refuser ».

**Valider côté RH**

1. Ouvrez le besoin validé par le manager.
2. Saisissez le coût par participant (0 pour un module interne).
3. Si l'enveloppe dépasse 100 %, cochez la dérogation et motivez-la, ou cochez « Hors enveloppe ».
4. Cliquez sur « Valider (RH) et planifier ».

### Règles et blocages

- Commentaire d'au moins 5 caractères pour refuser ou demander un complément.
- Un besoin qui vous concerne n'est jamais validable par vous.
- Validation RH impossible sans coût par participant.
- Au-delà de 100 % de l'enveloppe, une dérogation motivée ou « Hors enveloppe » est exigée, selon le réglage.

### Actions disponibles

- **Valider** : Étape manager : transmet le besoin à l'équipe formation.
- **Valider (RH) et planifier** : Accepte le besoin et crée une ligne « À planifier » par bénéficiaire dans « Suivi ».
- **Demander un complément** : Renvoie le besoin à son auteur, qui peut le modifier.
- **Refuser** : Clôt le besoin et informe son auteur.

### Questions fréquentes

**Pourquoi l'onglet Besoins s'ouvre-t-il ici ?**

Parce qu'au moins un besoin attend votre validation. Sinon, il s'ouvre sur « Mes besoins ».

**Que se passe-t-il si le salarié n'a pas de manager direct ?**

L'équipe formation valide seule.

### Source des données

- Besoins (formation_besoins)
- Enveloppes budgétaires (formation_budgets)

### Droits d'accès

- **Manager** : Première validation des besoins de ses collaborateurs directs.
- **Équipe formation (responsable, gestionnaire)** : Validation RH, après celle du manager.

### Visite guidée

Écran jamais ouvert par la visite. Elle présente son bouton :

- **À valider** : Les besoins qui attendent votre décision ; leur nombre est affiché sur le bouton. Pour le détail, ouvrez cet écran puis relancez la visite.

Lancée depuis cet écran, elle montre :

1. **Les besoins de formation** : Un besoin est validé par le manager direct, puis par l'équipe formation. Ces rubriques les répartissent selon votre rôle.
2. **Ce qui attend votre validation** : Ouvrez un besoin pour le valider, demander un complément ou le refuser. Un commentaire est exigé dans ces deux derniers cas.

**Mots-clés :** à valider, validation, refus, complément, dérogation, hors enveloppe

## Besoins > Tous les besoins

- **Identifiant :** `formation-besoins-tous`
- **Onglet :** Besoins > Tous les besoins
- **Où le trouver :** Formation > Besoins > Tous les besoins
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe formation (responsable ou gestionnaire)

**Objectif :** Suivre et exporter les besoins de formation de toute l'entreprise.

### Prérequis

- Appartenir à l'équipe formation (responsable ou gestionnaire).

### Procédures

**Exporter une sélection de besoins**

1. Choisissez un statut et réglez les filtres.
2. Cliquez sur « Filtrer » et vérifiez la liste.
3. Cliquez sur « Excel » ou « CSV ».

### Règles et blocages

- L'ouverture de cette liste est tracée au journal des consultations.
- L'export reprend exactement les filtres affichés.

### Actions disponibles

- **Filtrer** : Combine service, manager, priorité, source, compétence et dates de soumission.
- **Excel, CSV** : Téléchargent la vue filtrée. L'export est tracé.

### Questions fréquentes

**Comment voir les seules demandes d'inscription ?**

Filtrez par source : une demande du catalogue a sa propre source.

### Source des données

- Besoins et bénéficiaires (formation_besoins, formation_besoins_beneficiaires)
- Table centrale des salariés (collaborateurs)

### Droits d'accès

- **Équipe formation (responsable, gestionnaire)** : Tous les besoins, avec les coûts.

### Visite guidée

Écran jamais ouvert par la visite. Elle présente son bouton :

- **Tous les besoins** : Les besoins de toute l'entreprise, avec filtres et exports. Pour le détail, ouvrez cet écran puis relancez la visite.

Lancée depuis cet écran, elle montre :

1. **Filtrer par statut** : Un clic limite la liste au statut choisi. Les autres filtres sont conservés.
2. **Exporter la liste** : Le fichier reprend les filtres affichés. Chaque export est tracé.
3. **Tous les besoins** : Service, manager, priorité, source, compétence et dates se combinent. Cliquez sur un intitulé pour ouvrir le besoin.

**Mots-clés :** tous les besoins, filtres, manager, service, export

## Besoins > fiche d'un besoin

- **Identifiant :** `formation-besoin`
- **Onglet :** Besoins > fiche d'un besoin
- **Où le trouver :** Formation > Besoins > intitulé d'un besoin
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Lire un besoin, le compléter ou décider de sa suite.

### Prérequis

- Être bénéficiaire, auteur, valideur ou membre de l'équipe formation.

### Procédures

**Répondre à une demande de complément**

1. Lisez le commentaire du manager ou des RH.
2. Cliquez sur « Modifier / compléter ».
3. Corrigez la saisie, puis cliquez sur « Soumettre ».

**Annuler un besoin**

1. Cliquez sur « Annuler le besoin », puis confirmez.

### Règles et blocages

- Modifiable par son auteur seul, au statut « Brouillon » ou « À compléter ».
- Un besoin né d'une demande d'inscription ne se modifie pas.
- Un besoin accepté ou refusé ne peut plus être annulé ici.
- La fiche d'un besoin hors de votre périmètre affiche « Besoin introuvable ou hors de votre périmètre ».

### Actions disponibles

- **Modifier / compléter** : Ouvre le formulaire du besoin. Rien n'est enregistré avant « Soumettre » ou « Enregistrer en brouillon ».
- **Annuler le besoin** : Annule le besoin, après confirmation. Auteur seulement.
- **Voir la planification** : Ouvre « Suivi », une fois le besoin accepté.

### Questions fréquentes

**Qui doit valider mon besoin ?**

La ligne « Circuit de validation » nomme le manager, suivi des RH.

### Source des données

- Besoin et bénéficiaires (formation_besoins, formation_besoins_beneficiaires)
- Historique (formation_historique)

### Droits d'accès

- **Collaborateur** : Besoins qui le concernent, sans coût.
- **Manager** : Besoins de ses collaborateurs directs, et validation.
- **Équipe formation** : Tous les besoins, et validation RH.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **Le détail du besoin** : Bénéficiaires, circuit de validation, justification et commentaires. Son auteur peut le compléter ou l'annuler selon son statut.
2. **Votre décision** : Validez, demandez un complément ou refusez. Un commentaire est exigé dans ces deux derniers cas.
3. **L'historique** : Chaque action est datée et signée, avec l'ancienne et la nouvelle valeur.

**Mots-clés :** fiche besoin, circuit de validation, complément, annuler, historique

## Suivi > Mes formations

- **Identifiant :** `formation-suivi-mes`
- **Onglet :** Suivi > Mes formations
- **Où le trouver :** Formation > Suivi > Mes formations ; onglet nommé « Mes formations » pour un collaborateur
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Suivre ses besoins, ses formations à venir et son historique.

### Prérequis

- Avoir un besoin accepté pour voir une formation planifiée.

### Procédures

**Terminer un module e-learning interne**

1. Dans « En cours et à venir », ouvrez le module et ses supports.
2. Cliquez sur « J’ai terminé ce module ».

**Récupérer une attestation**

1. Dans « Historique », repérez la formation.
2. Cliquez sur le nom du justificatif.

### Règles et blocages

- Seul un module interne planifié ou en cours peut être terminé par le salarié. Les autres formations sont clôturées par l'équipe formation.
- Une formation terminée ne change jamais vos notes de compétences.
- Aucun coût n'est affiché.

### Actions disponibles

- **J’ai terminé ce module** : Passe le module à « Terminé ». Enregistré aussitôt.
- **Nom d'un justificatif** : Ouvre le PDF ou l'image, ou télécharge le fichier.

### Questions fréquentes

**Ma demande est acceptée mais les dates sont « À définir » : pourquoi ?**

L'équipe formation doit encore la planifier sur une session ou des dates.

**Qui ajoute mon attestation ?**

L'équipe formation, depuis « Pilotage ».

### Source des données

- Réalisations (formation_realisations)
- Besoins (formation_besoins)
- Justificatifs (formation_justificatifs)

### Droits d'accès

- **Tous les salariés** : Ses propres formations, sans aucun coût.

### Visite guidée

1. **Vos besoins et demandes** : Où en est chaque demande : à valider, à compléter, acceptée ou refusée.
2. **En cours et à venir** : Vos formations acceptées, avec leurs dates. Un module interne se termine ici, d'un clic sur « J’ai terminé ce module ».
3. **Votre historique** : Vos formations passées et leurs justificatifs. Elles ne modifient pas vos notes de compétences.

**Mots-clés :** mes formations, à venir, historique, attestation, terminer un module

## Suivi > Mon équipe

- **Identifiant :** `formation-suivi-equipe`
- **Onglet :** Suivi > Mon équipe
- **Où le trouver :** Formation > Suivi > Mon équipe
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** encadrer au moins un salarié

**Objectif :** Suivre les formations de vos collaborateurs directs et leur budget.

### Prérequis

- Encadrer au moins un salarié présent.

### Procédures

**Suivre un collaborateur**

1. Dans les filtres, choisissez « Salarié », et un état si besoin.
2. Cliquez sur « Filtrer ».
3. Exportez la vue avec « Excel » ou « CSV » si nécessaire.

### Règles et blocages

- L'ouverture de cet écran est tracée au journal des consultations.
- Les indicateurs portent sur l'année entière, sans tenir compte des filtres.
- Le manager consulte : la planification et la clôture relèvent de l'équipe formation.

### Actions disponibles

- **Filtrer** : Limite la liste par état, salarié ou dates de début.
- **Excel, CSV** : Téléchargent la vue filtrée. L'export est tracé.

### Questions fréquentes

**Pourquoi la jauge de budget est-elle absente ?**

La visibilité des coûts pour les managers a été désactivée dans les paramètres du module.

### Source des données

- Réalisations (formation_realisations)
- Enveloppes (formation_budgets)
- Table centrale des salariés (collaborateurs)

### Droits d'accès

- **Manager** : Formations de ses collaborateurs directs ; coûts selon le réglage du module.

### Visite guidée

Écran jamais ouvert par la visite. Elle présente son bouton :

- **Suivi de mon équipe** : Indicateurs, budget et formations de vos collaborateurs directs. Pour le détail, ouvrez cet écran puis relancez la visite.

Lancée depuis cet écran, elle montre :

1. **Les indicateurs de votre équipe** : Besoins, formations à planifier, en cours et terminées, taux de réalisation et heures, sur l'année.
2. **Le budget de votre équipe** : La jauge compare le consommé à l'enveloppe annuelle et signale l'approche du seuil d'alerte.
3. **Les formations de votre équipe** : État, dates et détail de chaque formation. Les filtres et les exports se trouvent juste au-dessus.

**Mots-clés :** suivi équipe, indicateurs, taux de réalisation, jauge, export

## Suivi > Pilotage

- **Identifiant :** `formation-suivi-pilotage`
- **Onglet :** Suivi > Pilotage
- **Où le trouver :** Formation > Suivi > Pilotage
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe formation (responsable ou gestionnaire)

**Objectif :** Planifier, suivre et clôturer les formations de toute l'entreprise.

### Prérequis

- Appartenir à l'équipe formation (responsable ou gestionnaire).
- Avoir des besoins acceptés, qui créent les lignes « À planifier ».

### Procédures

**Regrouper et planifier**

1. Dans le tableau, cochez les lignes « À planifier » ou « Reporté ».
2. Choisissez une session de la même formation, ou saisissez des dates libres.
3. Vérifiez le coût et le chargé de formation.
4. Cliquez sur « Planifier la sélection ».

**Clôturer une formation**

1. Sur la ligne, ouvrez « Mettre à jour ».
2. Choisissez « Terminé », la présence et, si connu, le coût réel.
3. Cliquez sur « Enregistrer ».
4. Ouvrez « Joindre un justificatif » pour ajouter l'attestation.

### Règles et blocages

- Le coût, et une session ou une date de début, sont obligatoires pour planifier.
- Annuler ou reporter exige un motif d'au moins 3 caractères.
- Session complète : refus ou liste d'attente, selon le réglage du module.
- 10 justificatifs au plus par formation.
- Une ligne « Terminé » ou « Annulé » ne change plus d'état.
- Changer de filtre ou d'onglet efface les cases cochées.

### Actions disponibles

- **Planifier la sélection** : Affecte la session ou les dates aux lignes cochées et prévient les salariés.
- **Mettre à jour** : Ouvre le changement d'état d'une ligne. Rien n'est enregistré avant « Enregistrer ».
- **Joindre un justificatif** : Ajoute une attestation, un émargement ou un certificat, visible par le salarié.
- **Liste d’attente** : Affiche les salariés en attente d'une place.
- **Excel, CSV** : Téléchargent la vue filtrée. L'export est tracé.

### Questions fréquentes

**Pourquoi une ligne n'a-t-elle pas de case à cocher ?**

Seules les lignes « À planifier », « Reporté » et « Planifié » peuvent être sélectionnées.

**Un module interne passe-t-il seul « En cours » ?**

Oui, à sa date de début.

**Pourquoi une ligne affiche-t-elle « Ancien salarié » ?**

Les données de ce salarié ont été effacées (RGPD). Sa formation terminée reste, sans nom ni attestation, pour que les bilans et le budget de l'année restent exacts.

### Source des données

- Réalisations (formation_realisations)
- Sessions (formation_sessions)
- Justificatifs (formation_justificatifs)

### Droits d'accès

- **Équipe formation (responsable, gestionnaire)** : Toutes les formations, avec les coûts, en lecture et en modification.

### Visite guidée

Écran jamais ouvert par la visite. Elle présente son bouton :

- **Pilotage** : Planification, suivi et clôture des formations de toute l'entreprise. Pour le détail, ouvrez cet écran puis relancez la visite.

Lancée depuis cet écran, elle montre :

1. **Le tableau de bord** : Besoins, formations à planifier, taux de réalisation, heures et montant engagé sur l'année affichée.
2. **Regrouper et planifier** : Cochez les lignes dans le tableau, choisissez une session ou des dates, puis « Planifier la sélection ».
3. **Suivre et clôturer** : « Mettre à jour » change l'état d'une formation ; « Joindre un justificatif » ajoute l'attestation. Filtres et exports sont en haut du tableau.

**Mots-clés :** pilotage, planifier, clôturer, reporter, liste d'attente, justificatif, présence

## Budget

- **Identifiant :** `formation-budget`
- **Onglet :** Budget
- **Où le trouver :** Formation > Budget
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** encadrer au moins un salarié, ou équipe formation (tous rôles) ou service autorisé à lire le budget

**Objectif :** Suivre la consommation des enveloppes annuelles de formation par équipe.

### Prérequis

- Encadrer une équipe, appartenir à l'équipe formation ou à un service autorisé à lire le budget.

### Procédures

**Contrôler le budget d'une année**

1. Choisissez l'année en haut de l'écran.
2. Lisez l'état de chaque jauge : Normal, Attention ou Dépassé.
3. Exportez avec « Budget Excel » ou « Budget CSV ».

**Modifier une enveloppe**

1. Dans « Détail par équipe », saisissez le montant dans la colonne « Modifier ».
2. Cliquez sur « OK » : le montant est enregistré aussitôt.

### Règles et blocages

- Année civile. Consommé = planifié + en cours + réalisé, au coût réel s'il est connu.
- Alerte à partir du seuil réglé, 80 % par défaut.
- Au-delà de 100 %, une nouvelle acceptation demande une dérogation RH, selon le réglage.
- Le solde positif de l'année précédente est reporté, selon le réglage.
- Seuls le responsable et le paramétrage de l'équipe formation modifient une enveloppe.

### Actions disponibles

- **Budget Excel, Budget CSV** : Téléchargent les enveloppes de l'année affichée.
- **Détail Excel, Détail CSV** : Téléchargent les formations imputées, avec les filtres affichés. Lecteurs du budget complet seulement.
- **OK (colonne Modifier)** : Enregistre le nouveau montant de l'enveloppe et trace la modification.

### Questions fréquentes

**Pourquoi une formation non commencée est-elle déjà comptée ?**

Le coût est engagé dès la planification.

**Une enveloppe dépassée bloque-t-elle tout ?**

Non, la jauge n'empêche rien d'elle-même. La validation RH d'un nouveau besoin exige alors une dérogation motivée ou « Hors enveloppe ».

### Source des données

- Enveloppes par service et par année (formation_budgets)
- Réalisations (formation_realisations)

### Droits d'accès

- **Manager** : Enveloppes de ses équipes, en lecture.
- **Équipe formation (tous rôles) et services lecteurs** : Toutes les équipes, consolidation et exports détaillés.
- **Responsable et paramétrage** : En plus : modification des enveloppes.

### Visite guidée

1. **L'année et les exports** : Choisissez l'année à afficher. Les exports téléchargent les données de cette année.
2. **La synthèse** : Enveloppes, consommé, solde et hors enveloppe. Le consommé compte les formations planifiées, en cours et réalisées.
3. **Une jauge par équipe** : Elle passe de Normal à Attention, puis à Dépassé. Au-delà de 100 %, une dérogation RH peut être exigée.
4. **Le détail par équipe** : Enveloppe, report, planifié, en cours, réalisé et solde de chaque équipe.
5. **La consolidation** : Le consommé par équipe, thème, origine et mois, selon les filtres choisis en haut. (équipe formation (tous rôles) ou service autorisé à lire le budget)

**Mots-clés :** budget, enveloppe, jauge, consommé, solde, report, dépassement

## Compétences > Mes compétences

- **Identifiant :** `formation-competences-mes`
- **Onglet :** Compétences > Mes compétences
- **Où le trouver :** Formation > Compétences > Mes compétences
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Consulter ses notes de compétences et préparer son entretien.

### Prérequis

- Avoir au moins une note validée pour voir son profil.

### Procédures

**S'auto-évaluer avant l'entretien**

1. Dans « Mon auto-évaluation », choisissez une compétence.
2. Saisissez votre niveau de 1 à 10 et, si besoin, un commentaire.
3. Cliquez sur « Enregistrer mon auto-évaluation ».

### Règles et blocages

- Échelle de 1 à 10, en 4 paliers : Junior, Confirmé, Senior et Expert.
- La note officielle vient de votre manager, validée par les RH. Votre auto-évaluation ne la remplace jamais.
- La moyenne de votre service est masquée si trop peu de personnes sont notées.
- Le radar demande au moins 3 familles de compétences notées.

### Actions disponibles

- **Enregistrer mon auto-évaluation** : Transmet votre niveau estimé à votre manager.
- **Se former** : Ouvre le catalogue filtré sur la compétence.
- **Transmettre** : Ouvre la proposition d'un module e-learning. Visible au palier Expert.

### Questions fréquentes

**Une formation terminée augmente-t-elle ma note ?**

Non. Seule une évaluation validée la modifie.

**À quoi sert le niveau attendu ?**

C'est un repère indicatif pour votre service, sans obligation.

### Source des données

- Notes (formation_niveaux)
- Auto-évaluations (formation_auto_evaluations)
- Niveaux attendus par service (formation_niveaux_attendus)
- Référentiel (formation_competences)

### Droits d'accès

- **Tous les salariés** : Ses propres notes, et la moyenne anonyme de son service.

### Visite guidée

1. **Les rubriques des compétences** : Tout le monde voit ses compétences et le radar. Les managers et l'équipe formation disposent aussi d'écrans d'analyse.
2. **Vos notes** : Votre niveau validé, de 1 à 10, par famille. « Se former » ouvre les formations liées à la compétence.
3. **Votre auto-évaluation** : Elle aide à préparer l'entretien avec votre manager. Elle ne remplace jamais la note officielle.
4. **Votre profil** : Le radar compare vos moyennes par famille à celles de votre service, si assez de personnes y sont notées.

**Mots-clés :** mes compétences, note, palier, auto-évaluation, radar, niveau attendu

## Compétences > Tableau

- **Identifiant :** `formation-competences-tableau`
- **Onglet :** Compétences > Tableau
- **Où le trouver :** Formation > Compétences > Tableau
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** encadrer au moins un salarié, ou équipe formation (responsable ou gestionnaire), ou équipe formation (responsable, gestionnaire ou paramétrage)

**Objectif :** Consulter, filtrer et mettre à jour les notes de compétences de son périmètre.

### Prérequis

- Encadrer au moins un salarié, ou appartenir à l'équipe formation (responsable, gestionnaire ou paramétrage).

### Procédures

**Proposer ou appliquer une note**

1. Cliquez sur « Ajouter une note », ou sur l'action d'une ligne.
2. Choisissez le salarié et la compétence si le panneau les demande.
3. Réglez la note, la source et le motif.
4. Cliquez sur « Proposer (validation RH) » ou, côté RH, sur « Appliquer la note ».

**Revenir à une note précédente (RH)**

1. Ouvrez la note du salarié.
2. Dans « Historique de la note », saisissez le motif du retour.
3. Cliquez sur « Revenir à … ».

### Règles et blocages

- Personne ne modifie ses propres notes.
- Motif d'au moins 3 caractères et source obligatoires.
- Une seule proposition en cours par salarié et par compétence.
- La note proposée par un manager n'est officielle qu'après validation RH.
- L'ouverture de cet écran est tracée au journal des consultations.
- Vos filtres sont mémorisés dans ce navigateur, sauf le salarié choisi.

### Actions disponibles

- **Ajouter une note** : Ouvre un panneau de saisie. Rien n'est enregistré avant sa validation.
- **Vue matrice (salariés × compétences)** : Affiche une colonne par compétence.
- **Réinitialiser** : Retire tous les filtres et tris, et efface leur mémorisation.
- **Excel (vue filtrée), CSV** : Téléchargent les lignes filtrées. L'export est tracé.

### Questions fréquentes

**Comment trier sur plusieurs colonnes ?**

Cliquez sur un premier en-tête, puis sur le suivant en maintenant la touche Maj.

**Comment voir l'évolution d'un salarié ?**

Cliquez sur son nom : sa fiche affiche les notes et leurs courbes.

### Source des données

- Notes et propositions de notes (formation_niveaux, formation_notes_demandes)
- Table centrale des salariés (collaborateurs)

### Droits d'accès

- **Manager** : Ses collaborateurs directs ; les notes sont proposées aux RH.
- **Équipe formation (responsable, gestionnaire, paramétrage)** : Toute l'entreprise.

### Visite guidée

Écran jamais ouvert par la visite. Elle présente son bouton :

- **Tableau des compétences** : Les notes de votre périmètre, à filtrer, exporter et mettre à jour. Pour le détail, ouvrez cet écran puis relancez la visite.

Lancée depuis cet écran, elle montre :

1. **Les rubriques des compétences** : Tableau, cartographie, radar et analyses présentent les mêmes notes validées sous des angles différents.
2. **Filtrer les notes** : Service, manager, famille, palier ou statut se combinent. Vos filtres sont repris à votre retour.
3. **Compter, exporter, noter** : Les compteurs suivent les filtres. « Ajouter une note » exige une source et un motif ; la note d'un manager passe par une validation RH.
4. **Les notes** : Cliquez sur un en-tête pour trier, ou sur un nom pour ouvrir la fiche du salarié et l'évolution de ses notes.

**Mots-clés :** tableau, note, matrice, filtres, proposer une note, historique de la note

## Compétences > Fiche salarié

- **Identifiant :** `formation-competences-fiche`
- **Onglet :** Compétences > Fiche salarié
- **Où le trouver :** Formation > Compétences > Tableau > nom d'un salarié
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** encadrer au moins un salarié, ou équipe formation (responsable ou gestionnaire), ou équipe formation (responsable, gestionnaire ou paramétrage)

**Objectif :** Voir toutes les compétences d'un salarié et leur évolution.

### Prérequis

- Le salarié doit être dans votre périmètre et avoir au moins une note ou une proposition.

### Procédures

**Préparer un entretien**

1. Dans « Tableau », cliquez sur le nom du salarié.
2. Comparez la note, l'écart à l'attendu et l'auto-évaluation.
3. Consultez les courbes d'évolution.

### Règles et blocages

- L'ouverture de la fiche est tracée au journal des consultations.
- Écran en lecture seule : les notes se modifient depuis le tableau.

### Actions disponibles

- **Retour au tableau** : Revient au tableau des notes.

### Questions fréquentes

**Pourquoi la fiche est-elle introuvable ?**

Le salarié n'a aucune note, ou il est hors de votre périmètre.

### Source des données

- Notes et historique (formation_niveaux, formation_notes_historique)
- Table centrale des salariés (collaborateurs)

### Droits d'accès

- **Manager** : Ses collaborateurs directs.
- **Équipe formation (responsable, gestionnaire, paramétrage)** : Tous les salariés.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **Les compétences du salarié** : Note, date, source, statut, écart au niveau attendu et auto-évaluation, compétence par compétence.
2. **L'évolution des notes** : Une courbe par compétence dont la note a changé.

**Mots-clés :** fiche salarié, évolution, courbe, écart à l'attendu

## Compétences > Cartographie

- **Identifiant :** `formation-competences-carte`
- **Onglet :** Compétences > Cartographie
- **Où le trouver :** Formation > Compétences > Cartographie
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** encadrer au moins un salarié, ou équipe formation (responsable ou gestionnaire), ou équipe formation (responsable, gestionnaire ou paramétrage)

**Objectif :** Repérer d'un coup d'œil les services forts ou fragiles par famille de compétences.

### Prérequis

- Des notes validées dans votre périmètre.

### Procédures

**Explorer la carte**

1. Choisissez la mesure : note moyenne, nombre d'experts ou écart moyen au niveau attendu.
2. Cliquez sur « Afficher ».
3. Cliquez sur une famille pour voir ses compétences, ou sur une case pour son détail.

### Règles et blocages

- Une case est masquée si trop peu de personnes y sont notées.
- Sur téléphone, une liste par famille remplace la carte.

### Actions disponibles

- **Afficher** : Applique la mesure choisie.
- **Excel, CSV** : Téléchargent la carte affichée. L'export est tracé.
- **Ouvrir dans le tableau** : Depuis le détail d'une case, ouvre les notes correspondantes.

### Questions fréquentes

**Pourquoi une case est-elle masquée ?**

Pour protéger les personnes : l'effectif noté est inférieur au minimum réglé, 5 par défaut.

### Source des données

- Notes validées (formation_niveaux)
- Niveaux attendus par service (formation_niveaux_attendus)

### Droits d'accès

- **Manager** : Ses collaborateurs directs.
- **Équipe formation (responsable, gestionnaire, paramétrage)** : Toute l'entreprise.

### Visite guidée

1. **La cartographie** : Chaque case croise un service et une famille : note moyenne, nombre d'experts ou écart à l'attendu. Les petits effectifs sont masqués.

**Mots-clés :** cartographie, carte de chaleur, service, famille, experts, écart

## Compétences > Radar comparatif

- **Identifiant :** `formation-competences-radar`
- **Onglet :** Compétences > Radar comparatif
- **Où le trouver :** Formation > Compétences > Radar comparatif
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Comparer jusqu'à 3 profils de compétences.

### Prérequis

- Des notes validées dans les profils comparés.

### Procédures

**Comparer des profils**

1. Choisissez jusqu'à 3 profils.
2. Choisissez les axes : par famille, ou les compétences d'une famille.
3. Cliquez sur « Comparer ».

### Règles et blocages

- Seuls les axes notés dans tous les profils sont comparés, 8 au plus par famille détaillée.
- Un service ou une équipe avec trop peu de personnes notées est masqué.
- Comparer un salarié nommé est tracé au journal des consultations.

### Actions disponibles

- **Comparer** : Affiche les profils choisis. N'enregistre aucune donnée métier.

### Questions fréquentes

**Pourquoi une famille n'apparaît-elle pas ?**

Elle n'est pas notée dans tous les profils choisis : elle est listée sous le radar.

### Source des données

- Notes validées (formation_niveaux)
- Niveaux attendus par service (formation_niveaux_attendus)

### Droits d'accès

- **Collaborateur** : Son profil, l'entreprise et les services, en moyennes.
- **Manager** : En plus : ses collaborateurs directs et son équipe.
- **Équipe formation (responsable, gestionnaire, paramétrage)** : Tous les salariés, équipes et services.

### Visite guidée

1. **Choisir les profils** : Comparez jusqu'à 3 profils proposés dans ces listes, par famille ou par compétence.
2. **Lire le radar** : Seuls les axes notés dans tous les profils sont comparés. Les autres sont listés dessous.

**Mots-clés :** radar, comparer, profil, moyenne, axes

## Compétences > Analyses

- **Identifiant :** `formation-competences-analyses`
- **Onglet :** Compétences > Analyses
- **Où le trouver :** Formation > Compétences > Analyses
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** encadrer au moins un salarié, ou équipe formation (responsable ou gestionnaire), ou équipe formation (responsable, gestionnaire ou paramétrage)

**Objectif :** Repérer les forces, les compétences fragiles et les écarts aux niveaux attendus.

### Prérequis

- Des notes validées ; des niveaux attendus définis pour le calcul des écarts.

### Procédures

**Traiter une compétence fragile**

1. Repérez-la dans « Dépendances, compétences peu couvertes et écarts ».
2. Choisissez une action : « Formations », « Exprimer un besoin », « Recrutement » ou « Solliciter l’expert ».

### Règles et blocages

- Dépendance : trop peu d'experts sur la compétence. Vigilance : aucun expert, ou trop peu de salariés à 6 ou plus.
- Les seuils sont réglés dans les paramètres du module.
- Les moyennes sur de petits effectifs ne sont pas affichées.

### Actions disponibles

- **Exprimer un besoin** : Ouvre un nouveau besoin déjà prérempli. Rien n'est envoyé.
- **Solliciter l’expert** : Envoie une notification aux experts de la compétence, après confirmation.
- **Formations** : Ouvre le catalogue filtré sur la compétence.

### Questions fréquentes

**Pourquoi le bloc Besoins est-il vide ?**

Aucun niveau attendu n'est défini : ils se règlent dans « Référentiel ».

### Source des données

- Notes validées (formation_niveaux)
- Niveaux attendus par service (formation_niveaux_attendus)

### Droits d'accès

- **Manager** : Ses collaborateurs directs.
- **Équipe formation (responsable, gestionnaire, paramétrage)** : Toute l'entreprise.

### Visite guidée

1. **La couverture des compétences** : « Dépendance » signale trop peu d'experts ; « Vigilance », une compétence peu couverte ; « Sous l’attendu », des écarts au niveau visé.
2. **Agir sur une fragilité** : Pour chaque compétence fragile : trouver une formation, exprimer un besoin, recruter ou solliciter un expert.

**Mots-clés :** analyses, dépendance, vigilance, forces, écarts, solliciter un expert

## Compétences > Validations

- **Identifiant :** `formation-competences-validations`
- **Onglet :** Compétences > Validations
- **Où le trouver :** Formation > Compétences > Validations
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** encadrer au moins un salarié, ou équipe formation (responsable ou gestionnaire), ou équipe formation (responsable, gestionnaire ou paramétrage)

**Objectif :** Traiter les propositions de notes et suivre celles qu'on a émises.

### Prérequis

- Avoir une proposition à valider, ou en avoir émis une.

### Procédures

**Valider une note**

1. Lisez l'ancienne et la nouvelle note, la source et le motif.
2. Cliquez sur « Valider », « Compléter » ou « Refuser ».

**Compléter sa proposition**

1. Dans « Mes propositions récentes », lisez le commentaire.
2. Saisissez la note et le motif, puis cliquez sur « Renvoyer ».

### Règles et blocages

- Commentaire d'au moins 5 caractères pour refuser ou demander un complément.
- Personne ne valide une note qui le concerne.
- Une proposition en attente depuis plus de 5 jours, par défaut, déclenche un rappel.

### Actions disponibles

- **Valider** : Fait avancer la proposition ; la validation RH rend la note officielle.
- **Compléter** : Renvoie la proposition à son auteur.
- **Refuser** : Clôt la proposition. La note en vigueur ne change pas.
- **Annuler** : Retire votre propre proposition tant qu'elle n'est pas traitée.

### Questions fréquentes

**Quand la note devient-elle officielle ?**

À la validation RH. En attendant, l'ancienne note reste en vigueur.

### Source des données

- Propositions de notes (formation_notes_demandes)
- Notes (formation_niveaux)

### Droits d'accès

- **Manager** : Les propositions qui attendent sa validation et celles qu'il a émises.
- **Équipe formation (responsable, gestionnaire, paramétrage)** : Validation RH des propositions.

### Visite guidée

1. **Les notes à valider** : Ancienne note, nouvelle note, source et motif. Un commentaire est exigé pour refuser ou demander un complément.
2. **Vos propositions** : Suivez ici les notes que vous avez proposées. Vous pouvez les compléter ou les annuler tant qu'elles sont en cours.

**Mots-clés :** validations, proposition de note, refuser, compléter, renvoyer

## Compétences > Référentiel

- **Identifiant :** `formation-competences-referentiel`
- **Onglet :** Compétences > Référentiel
- **Où le trouver :** Formation > Compétences > Référentiel
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe formation (responsable, gestionnaire ou paramétrage)

**Objectif :** Administrer l'échelle, les familles, les compétences et les niveaux attendus.

### Prérequis

- Appartenir à l'équipe formation (responsable, gestionnaire ou paramétrage).

### Procédures

**Ajouter une compétence**

1. Dans « Ajouter une compétence », saisissez son libellé et sa famille.
2. Cliquez sur « Enregistrer ».

**Fusionner deux compétences**

1. Choisissez la compétence source, qui sera archivée, puis la cible.
2. Lisez l'impact affiché.
3. Cliquez sur « Fusionner », puis confirmez.

**Définir un niveau attendu**

1. Choisissez le service et la compétence.
2. Saisissez le niveau de 1 à 10, puis cliquez sur « Enregistrer ».

### Règles et blocages

- Échelle modifiable par le responsable et les gestionnaires seulement ; les seuils doivent se suivre : Confirmé, puis Senior, puis Expert.
- Une fusion garde la meilleure note de chaque salarié sur la cible. Elle ne s'annule pas d'un clic.
- Une compétence déjà utilisée s'archive ; elle ne se supprime pas.
- Une famille ne s'archive que si elle n'a plus de compétence active.
- Les niveaux attendus sont indicatifs : ils ne bloquent rien.

### Actions disponibles

- **Enregistrer l’échelle** : Recalcule les paliers et les droits d'expert, après confirmation.
- **Fusionner** : Rattache notes, formations, besoins et propositions à la cible, et archive la source.
- **Archiver, Réactiver** : Retire une compétence ou une famille des choix, ou l'y remet. L'historique est conservé.
- **Supprimer** : Supprime définitivement une compétence jamais utilisée, après confirmation.

### Questions fréquentes

**Que devient un expert si je relève le palier Expert ?**

Il peut perdre le droit de proposer un module. Les modules déjà publiés restent au catalogue.

### Source des données

- Référentiel (formation_competences, formation_familles)
- Niveaux attendus par service (formation_niveaux_attendus)
- Paramètres (formation_parametres)

### Droits d'accès

- **Équipe formation (responsable, gestionnaire)** : Modification complète, échelle comprise.
- **Équipe formation (paramétrage)** : Modification, sauf l'échelle.

### Visite guidée

1. **L'échelle et les paliers** : Les seuils de Junior à Expert. Le palier Expert ouvre la proposition de modules e-learning.
2. **Les familles** : Elles regroupent les compétences. Vous pouvez les renommer, les fusionner ou les archiver.
3. **Les niveaux attendus** : Un repère par service, qui sert à calculer les écarts. Il n'oblige à rien.
4. **Les compétences** : Modifiez ou archivez une compétence ici. Seule une compétence jamais utilisée peut être supprimée.

**Mots-clés :** référentiel, échelle, palier, famille, fusion, archiver, niveaux attendus

## Propositions e-learning

- **Identifiant :** `formation-propositions`
- **Onglet :** Propositions e-learning
- **Où le trouver :** Formation > Propositions e-learning
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Proposer un module e-learning interne et suivre sa validation.

### Prérequis

- Pour proposer : avoir au moins une compétence validée au palier Expert, 9/10 par défaut.

### Procédures

**Du projet à la publication**

1. L'expert clique sur « Proposer un module e-learning », remplit la proposition et l'envoie.
2. Son manager valide, puis l'équipe formation.
3. L'expert dépose les supports, puis livre le contenu.
4. L'équipe formation contrôle, puis publie le module au catalogue.

### Règles et blocages

- 2 propositions en cours au plus par salarié, par défaut.
- Le niveau d'expert est revérifié à chaque enregistrement et à chaque envoi.
- Une proposition en attente depuis 5 jours ouvrés, par défaut, déclenche une relance.

### Actions disponibles

- **Proposer un module e-learning** : Ouvre le formulaire de proposition. Visible des experts seulement.
- **Titre d'une proposition** : Ouvre son détail, avec les actions possibles.

### Questions fréquentes

**Pourquoi n'ai-je pas le bouton « Proposer » ?**

Aucune de vos compétences n'est validée au palier Expert.

### Source des données

- Propositions (formation_propositions)
- Notes validées (formation_niveaux)

### Droits d'accès

- **Salarié expert** : Création et suivi de ses propositions.
- **Manager** : Première validation des propositions de ses collaborateurs directs.
- **Équipe formation (responsable, gestionnaire)** : Seconde validation, contrôle et publication.
- **Autres salariés** : Écran visible, sans possibilité de proposer.

### Visite guidée

1. **Partager votre expertise** : Un salarié expert peut proposer un module e-learning. Il est validé par son manager, puis par l'équipe formation.
2. **À valider** : Les propositions qui attendent votre décision. Ouvrez-en une pour la valider, la faire compléter ou la refuser.
3. **Vos propositions** : Retrouvez leur statut, les commentaires reçus et la suite à donner.

**Mots-clés :** proposition, e-learning, expert, module interne, publication

## Propositions e-learning > Proposer un module e-learning

- **Identifiant :** `formation-proposition-nouvelle`
- **Onglet :** Propositions e-learning > Proposer un module e-learning
- **Où le trouver :** Formation > Propositions e-learning > Proposer un module e-learning
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** expertise validée sur au moins une compétence

**Objectif :** Décrire un module e-learning et l'envoyer en validation.

### Prérequis

- Avoir une compétence validée au palier Expert.

### Procédures

**Envoyer une proposition**

1. Choisissez la compétence d'expertise et le titre.
2. Décrivez les objectifs, le public cible et le plan.
3. Indiquez la durée, le format et le temps de préparation estimé.
4. Cliquez sur « Envoyer la proposition », ou sur « Enregistrer le brouillon ».

### Règles et blocages

- Obligatoires à l'envoi : compétence, titre, objectifs, public cible, durée, format, plan et temps estimé.
- Au maximum de propositions en cours, un brouillon reste possible mais l'envoi est refusé.
- Quitter l'écran sans enregistrer efface la saisie.

### Actions disponibles

- **Envoyer la proposition** : Lance la validation et prévient le premier valideur.
- **Enregistrer le brouillon** : Garde la saisie sans prévenir personne.

### Questions fréquentes

**Faut-il joindre les supports dès maintenant ?**

Non. Ils se déposent après les deux validations.

### Source des données

- Propositions (formation_propositions)

### Droits d'accès

- **Salarié expert** : Ses propres propositions.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **Décrire votre module** : Compétence, objectifs, public, durée et plan sont exigés à l'envoi. Un brouillon peut rester incomplet.

**Mots-clés :** nouvelle proposition, objectifs, plan, brouillon

## Propositions e-learning > détail d'une proposition

- **Identifiant :** `formation-proposition`
- **Onglet :** Propositions e-learning > détail d'une proposition
- **Où le trouver :** Formation > Propositions e-learning > titre d'une proposition
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin

**Objectif :** Suivre une proposition, la valider ou en livrer le contenu.

### Prérequis

- Être l'auteur, son valideur ou membre de l'équipe formation.

### Procédures

**Livrer le contenu**

1. Déposez vos supports avec « Ajouter ».
2. Renseignez le temps consommé et la date cible, puis « Enregistrer le suivi ».
3. Cliquez sur « Livrer le contenu », puis confirmez.

**Contrôler et publier (équipe formation)**

1. Ouvrez chaque support.
2. Cliquez sur « Publier au catalogue », ou sur « Demander une correction » avec un commentaire.

### Règles et blocages

- Formats acceptés : PDF, DOCX, PPTX, XLSX, PNG et JPG. 900 Ko par envoi par défaut, 5 fichiers par envoi, 20 supports au plus.
- Pour une vidéo, déposez un document qui contient son lien.
- Au moins un support pour livrer.
- Commentaire obligatoire pour un refus, un complément ou une correction.
- Le retrait d'une proposition est définitif.

### Actions disponibles

- **Livrer le contenu** : Transmet les supports à l'équipe formation pour contrôle, après confirmation.
- **Publier au catalogue** : Crée le module dans le catalogue, au nom de son auteur.
- **Retirer la proposition** : Abandonne définitivement la proposition, après confirmation. Auteur seulement.

### Questions fréquentes

**Où en est ma proposition ?**

L'étape en gras, sous le titre, est l'étape en cours.

### Source des données

- Propositions, supports et historique (formation_propositions, formation_supports, formation_historique)

### Droits d'accès

- **Auteur** : Lecture, modification en brouillon ou à compléter, dépôt des supports, retrait.
- **Manager** : Première validation.
- **Équipe formation (responsable, gestionnaire)** : Seconde validation, contrôle et publication.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **L'avancement** : Le statut et les 5 étapes du circuit, de la validation du manager à la publication.
2. **Votre décision** : Un commentaire est exigé pour un refus, un complément ou une correction.
3. **Le contenu proposé** : Compétence, objectifs, public, durée et plan. L'auteur peut les modifier en brouillon ou si un complément est demandé.
4. **Les supports** : Pendant la réalisation, l'auteur dépose ici ses fichiers, puis livre le contenu pour contrôle.

**Mots-clés :** détail proposition, supports, livrer, publier, retirer, correction

## Mon équipe

- **Identifiant :** `formation-equipe`
- **Onglet :** Mon équipe
- **Où le trouver :** Formation > Mon équipe
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** encadrer au moins un salarié

**Objectif :** Voir les demandes d'inscription de vos collaborateurs directs.

### Prérequis

- Encadrer au moins un salarié présent.

### Procédures

**Donner suite à une demande**

1. Repérez la demande et son statut.
2. Ouvrez « Besoins », puis « À valider » pour la traiter.

### Règles et blocages

- Écran de consultation : la validation se fait dans « Besoins ».
- L'ouverture de cet écran est tracée au journal des consultations.

### Actions disponibles

- **Titre d'une formation** : Ouvre sa fiche au catalogue.

### Questions fréquentes

**Quelle différence avec « Suivi > Mon équipe » ?**

Ici, les demandes d'inscription. Dans « Suivi », les formations acceptées, leurs dates et leur coût.

### Source des données

- Demandes d'inscription (formation_demandes_inscription)
- Table centrale des salariés (collaborateurs)

### Droits d'accès

- **Manager** : Demandes de ses collaborateurs directs, en lecture.

### Visite guidée

Écran jamais ouvert par la visite. Elle présente son bouton :

- **Mon équipe** : Les demandes d'inscription de vos collaborateurs directs. Pour le détail, ouvrez cet écran puis relancez la visite.

Lancée depuis cet écran, elle montre :

1. **Les demandes de votre équipe** : Les demandes d'inscription de vos collaborateurs directs, avec leur statut. Elles se valident dans « Besoins », rubrique « À valider ».

**Mots-clés :** mon équipe, demandes, inscription, manager

## Gestion > Formations

- **Identifiant :** `formation-gestion-formations`
- **Onglet :** Gestion > Formations
- **Où le trouver :** Formation > Gestion > Formations
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe formation (responsable ou gestionnaire)

**Objectif :** Gérer toutes les formations, quel que soit leur statut.

### Prérequis

- Appartenir à l'équipe formation (responsable ou gestionnaire).

### Procédures

**Créer une formation**

1. Cliquez sur « Nouvelle formation ».
2. Remplissez la fiche et enregistrez : elle est créée en brouillon.
3. Ajoutez ses sessions.
4. Cliquez sur « Publier ».

### Règles et blocages

- Une formation n'apparaît au catalogue qu'au statut « Publiée ».
- L'export contient tout le catalogue, sans tenir compte du filtre de statut.

### Actions disponibles

- **Nouvelle formation** : Ouvre une fiche vide. Rien n'est créé avant l'enregistrement.
- **Exporter (Excel), Exporter (CSV)** : Téléchargent le catalogue.
- **Filtres par statut** : Limitent la liste au statut choisi.

### Questions fréquentes

**Comment modifier une formation publiée ?**

Cliquez sur son titre dans cette liste : la fiche s'ouvre en modification.

### Source des données

- Formations et sessions (formation_formations, formation_sessions)

### Droits d'accès

- **Équipe formation (responsable, gestionnaire)** : Lecture et modification de toutes les formations.

### Visite guidée

1. **Les écrans de gestion** : Formations, demandes transmises, propositions, listes et journal des consultations : réservés à l'équipe formation.
2. **Créer et exporter** : « Nouvelle formation » ouvre une fiche vide, créée en brouillon à l'enregistrement. L'export télécharge le catalogue.
3. **Filtrer par statut** : Brouillon, Publiée, Suspendue ou Archivée. Seules les formations publiées sont visibles au catalogue.
4. **Modifier une formation** : Cliquez sur un titre pour modifier la fiche, gérer ses sessions ou changer son statut.

**Mots-clés :** gestion, formations, nouvelle formation, brouillon, publiée, export catalogue

## Gestion > Formations > fiche ou nouvelle formation

- **Identifiant :** `formation-gestion-edition`
- **Onglet :** Gestion > Formations > fiche ou nouvelle formation
- **Où le trouver :** Formation > Gestion > Formations > titre d'une formation, ou « Nouvelle formation »
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe formation (responsable ou gestionnaire)

**Objectif :** Renseigner une formation, ses sessions et son statut.

### Prérequis

- Les thèmes, organismes et langues utiles doivent exister dans « Listes paramétrables ».

### Procédures

**Publier une formation**

1. Complétez les champs signalés comme manquants et enregistrez.
2. En haut de la fiche, cliquez sur « Publier ».

**Ajouter une session**

1. Ouvrez « Ajouter une session ».
2. Saisissez le début, les places et un lieu ou un lien de connexion.
3. Cliquez sur « Ajouter la session ».

**Annuler une session**

1. Ouvrez « Modifier ou annuler » sur la session.
2. Choisissez le motif, cliquez sur « Annuler la session », puis confirmez.

### Règles et blocages

- Pour publier : thème, durée, description, public cible, et organisme (externe) ou formateur (interne).
- Une formation certifiante exige l'intitulé de la certification et l'organisme certificateur.
- Motif obligatoire pour suspendre ou archiver.
- Session : lieu ou lien commençant par https://, et 1 à 500 places.
- Une formation archivée ne se modifie plus : remettez-la d'abord en brouillon.

### Actions disponibles

- **Publier, Suspendre, Archiver, Remettre en brouillon** : Changent le statut aussitôt, et la visibilité au catalogue.
- **Enregistrer la session** : Modifie la session et prévient les personnes positionnées.
- **Annuler la session** : Annule la session et prévient les personnes positionnées, après confirmation.
- **Voir la fiche comme un salarié** : Ouvre la fiche publiée au catalogue.

### Questions fréquentes

**Pourquoi la publication est-elle refusée ?**

Un champ obligatoire manque : le message s'affiche sous chaque champ concerné.

### Source des données

- Formations, sessions et historique (formation_formations, formation_sessions, formation_historique)
- Listes paramétrables (formation_listes)

### Droits d'accès

- **Équipe formation (responsable, gestionnaire)** : Lecture et modification.

### Visite guidée

Écran présenté seulement quand la visite est lancée depuis lui :

1. **Le statut** : Publiez, suspendez ou archivez la formation. Un motif est exigé pour suspendre ou archiver.
2. **La fiche** : Les champs marqués d'un astérisque sont nécessaires à la publication. Un brouillon peut rester incomplet.
3. **Les sessions** : Dates, places, lieu ou lien. Modifier ou annuler une session prévient les personnes positionnées.

**Mots-clés :** publier, suspendre, archiver, session, places, certification, annuler une session

## Gestion > Demandes transmises

- **Identifiant :** `formation-gestion-demandes`
- **Onglet :** Gestion > Demandes transmises
- **Où le trouver :** Formation > Gestion > Demandes transmises
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe formation (responsable ou gestionnaire)

**Objectif :** Voir les demandes d'inscription en cours dans toute l'entreprise.

### Prérequis

- Appartenir à l'équipe formation (responsable ou gestionnaire).

### Procédures

**Traiter une demande**

1. Repérez la demande.
2. Ouvrez « Besoins » puis « À valider » : elle y figure une fois validée par le manager.

### Règles et blocages

- Écran de consultation : chaque demande est traitée comme un besoin.

### Actions disponibles

- **Titre d'une formation** : Ouvre sa fiche au catalogue.

### Questions fréquentes

**Pourquoi n'y a-t-il pas de bouton de validation ici ?**

La demande a créé un besoin, qui se valide dans « Besoins ».

### Source des données

- Demandes d'inscription (formation_demandes_inscription)

### Droits d'accès

- **Équipe formation (responsable, gestionnaire)** : Toutes les demandes transmises, en lecture.

### Visite guidée

1. **Les demandes transmises** : Toutes les demandes d'inscription en cours. Elles se valident dans l'onglet « Besoins ».

**Mots-clés :** demandes transmises, inscriptions, équipe formation

## Gestion > Propositions e-learning

- **Identifiant :** `formation-gestion-propositions`
- **Onglet :** Gestion > Propositions e-learning
- **Où le trouver :** Formation > Gestion > Propositions e-learning
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe formation (responsable ou gestionnaire)

**Objectif :** Suivre toutes les propositions de modules e-learning.

### Prérequis

- Appartenir à l'équipe formation (responsable ou gestionnaire).

### Procédures

**Retrouver une proposition**

1. Filtrez par statut.
2. Cliquez sur la proposition pour l'ouvrir.

### Règles et blocages

- Un badge signale les propositions en retard.
- Les brouillons des salariés n'apparaissent pas.

### Actions disponibles

- **Filtres par statut** : Limitent la liste au statut choisi.

### Questions fréquentes

**Où décider d'une proposition ?**

Sur son détail, en cliquant sur elle.

### Source des données

- Propositions (formation_propositions)

### Droits d'accès

- **Équipe formation (responsable, gestionnaire)** : Toutes les propositions.

### Visite guidée

1. **Le suivi des propositions** : Toutes les propositions, filtrables par statut. Les retards de validation sont signalés.

**Mots-clés :** suivi des propositions, retard, statut

## Gestion > Listes paramétrables

- **Identifiant :** `formation-gestion-listes`
- **Onglet :** Gestion > Listes paramétrables
- **Où le trouver :** Formation > Gestion > Listes paramétrables
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe formation (responsable ou gestionnaire), ou équipe formation (responsable, gestionnaire ou paramétrage)

**Objectif :** Régler les valeurs proposées à la saisie d'une formation.

### Prérequis

- Appartenir à l'équipe formation (responsable, gestionnaire ou paramétrage).

### Procédures

**Ajouter ou désactiver une valeur**

1. Pour ajouter : saisissez la valeur au bas de la liste, puis cliquez sur « Ajouter ».
2. Pour désactiver : choisissez « Inactive » sur la ligne, puis cliquez sur « Enregistrer ».

### Règles et blocages

- Une valeur se désactive ; elle ne se supprime pas.
- Les formations qui utilisent une valeur désactivée la conservent.
- Les modalités (présentiel, à distance, e-learning, mixte) sont fixes.

### Actions disponibles

- **Ajouter** : Crée la valeur, aussitôt proposée à la saisie.
- **Enregistrer** : Renomme, active ou désactive la valeur de la ligne.

### Questions fréquentes

**Où régler les services et les postes ?**

Pas ici : dans le module « Paramétrage ».

### Source des données

- Listes paramétrables (formation_listes)

### Droits d'accès

- **Équipe formation (responsable, gestionnaire, paramétrage)** : Lecture et modification.

### Visite guidée

1. **Les listes paramétrables** : Les valeurs proposées à la saisie d'une formation. Une valeur désactivée n'est plus proposée, mais les formations existantes la gardent.

**Mots-clés :** listes, thème, organisme, langue, motif d'annulation, désactiver

## Gestion > Journal des consultations

- **Identifiant :** `formation-gestion-journal`
- **Onglet :** Gestion > Journal des consultations
- **Où le trouver :** Formation > Gestion > Journal des consultations
- **Rôles autorisés :** Collaborateur, Manager, RH / Admin, selon le droit exigé
- **Droit exigé :** équipe formation (responsable ou gestionnaire)

**Objectif :** Contrôler qui a consulté ou exporté les données de formation d'autres salariés.

### Prérequis

- Appartenir à l'équipe formation (responsable ou gestionnaire).

### Procédures

**Vérifier un accès**

1. Parcourez le journal, du plus récent au plus ancien.
2. Lisez l'auteur, l'action, le salarié consulté et le détail.

### Règles et blocages

- Les 200 dernières lignes sont affichées.
- Une seule ligne par salarié consulté et par période de 30 minutes.
- Journal en lecture seule.

### Questions fréquentes

**La visite guidée laisse-t-elle une trace ici ?**

Non : elle n'ouvre aucun écran dont la consultation est tracée.

**Pourquoi une ligne affiche-t-elle « Ancien salarié » ?**

L'auteur a quitté l'entreprise et ses données ont été effacées (RGPD). L'action et sa date restent. Les consultations des données d'un salarié effacé sont supprimées avec lui.

### Source des données

- Historique (formation_historique)

### Droits d'accès

- **Équipe formation (responsable, gestionnaire)** : Lecture.

### Visite guidée

1. **Le journal des consultations** : Qui a consulté ou exporté les formations, besoins ou notes d'un autre salarié. La visite guidée n'y ajoute aucune ligne.

**Mots-clés :** journal, consultations, RGPD, exports, traçabilité
