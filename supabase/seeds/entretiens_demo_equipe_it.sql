-- Entretiens & Performance : jeu de DÉMONSTRATION de l'équipe Informatique (service `IT`), contexte agroalimentaire.
--
-- Hors migrations : `npm run db:migrate` ne l'exécute pas. À lancer à la main, sur une base de démonstration uniquement :
-- toutes les évaluations sont fictives. Prérequis : migration 0043.
--
-- Rejouable : seules les lignes absentes sont créées. Un dossier, un potentiel ou un suivi déjà en base n'est jamais
-- modifié, et aucune donnée d'un autre service n'est touchée. Seuls les salariés actifs du service reçoivent des données,
-- avec leur manager actuel (`id_manager`) comme évaluateur. Aucune notification n'est envoyée.
--
-- Pour tout retirer : supprimer les deux campagnes « démo IT » (dossiers, notes, objectifs et suivis suivent en cascade),
-- puis les potentiels dont le motif commence par « [Démo IT] ».

begin;

do $seed$
declare
  -- « comp » : notes dans l'ordre COMMUNICATION, TRAVAIL_EQUIPE, AUTONOMIE, ORGANISATION, RESOLUTION_PROBLEMES,
  --            EXPERTISE_METIER, OUTILS_NUMERIQUES, SATISFACTION_CLIENT, puis ENCADREMENT pour les encadrants.
  -- « obj »  : [intitulé, indicateur, échéance, poids, [[auteur, statut, date, commentaire], …]] ; auteur C = collaborateur,
  --            M = évaluateur. Le statut de l'objectif est celui de son dernier point de suivi.
  donnees constant jsonb := $json$
[
  {"id": 1013, "an": 2026, "note": 3, "comp": [3, 4, 3, 3, 3, 4, 3, 3],
   "expertise": "Maîtrise les serveurs de l'ERP et les terminaux d'atelier ; supervision à renforcer.",
   "manager": "Année régulière. Les serveurs de l'ERP et les terminaux d'atelier sont restés disponibles pendant les pics de production. La supervision des sites reste trop réactive : les alertes sont traitées, rarement anticipées.",
   "collaborateur": "J'ai stabilisé les sauvegardes de l'ERP et accompagné deux démarrages de ligne. Je veux passer plus de temps sur la supervision et moins sur les urgences.",
   "formation": "Supervision d'infrastructures et automatisation de scripts",
   "obj": [
     ["Superviser les serveurs de traçabilité des lots", "100 % des serveurs ERP et traçabilité supervisés, avec alerte en moins de 5 min", "2027-06-30", 40, [["C", "EN_COURS", "2026-12-15", "Inventaire des serveurs terminé, outil de supervision choisi."]]],
     ["Tester le plan de reprise de l'ERP", "2 exercices de restauration réussis en moins de 4 h", "2027-09-30", 35, []],
     ["Renouveler les terminaux d'atelier", "40 terminaux remplacés sans arrêt de ligne", "2027-11-30", 25, []]
   ]},
  {"id": 1014, "an": 2026, "note": 5, "comp": [5, 4, 5, 5, 5, 4, 5, 4, 5],
   "expertise": "Vision complète du système d'information, de l'atelier aux enseignes.",
   "manager": "Année exceptionnelle. Le schéma directeur relie enfin l'ERP, la traçabilité des lots et les flux des enseignes. L'audit IFS s'est déroulé sans écart majeur sur le système d'information.",
   "collaborateur": "L'alignement avec la qualité et la production a été décisif. Je souhaite maintenant préparer la suite à l'échelle du groupe.",
   "evolution": "Prendre en charge la transformation numérique de plusieurs sites",
   "obj": [
     ["Déployer la traçabilité des lots dans l'ERP sur tous les sites", "Un lot retracé de la matière première au client en moins de 2 h", "2027-10-31", 40, [["M", "EN_COURS", "2026-12-16", "Site pilote retenu, comité de lancement fixé à janvier."]]],
     ["Tenir la feuille de route cybersécurité des usines", "90 % des actions prioritaires du plan OT réalisées", "2027-12-15", 35, []],
     ["Maîtriser le budget informatique", "Écart inférieur à 3 % sur le budget annuel", "2027-12-31", 25, []]
   ]},
  {"id": 1015, "an": 2026, "note": 3, "comp": [4, 3, 4, 3, 4, 3, 4, 3, 3],
   "expertise": "Très bonne lecture des enjeux ; connaissance des ateliers encore en construction.",
   "manager": "Première année complète convaincante. La prise de recul est remarquable et les arbitrages sont clairs. Il reste à mieux connaître les contraintes des ateliers pour sécuriser les plannings de projet.",
   "collaborateur": "J'ai découvert l'agroalimentaire et ses contraintes de fraîcheur. Les visites d'usine m'ont aidé à revoir mes priorités.",
   "evolution": "Piloter un programme qui couvre plusieurs usines",
   "obj": [
     ["Cadrer la refonte des échanges EDI avec la grande distribution", "Cahier des charges validé par le commerce et la logistique", "2027-04-30", 40, [["C", "EN_COURS", "2026-12-17", "Entretiens menés avec le commerce, la logistique reste à voir."]]],
     ["Structurer le portefeuille de projets informatiques", "100 % des projets suivis avec charge, budget et risques", "2027-06-30", 30, []],
     ["S'immerger dans les ateliers", "6 journées passées en production et en conditionnement", "2027-09-30", 30, []]
   ]},
  {"id": 1016, "an": 2026, "note": 5, "comp": [4, 4, 5, 4, 5, 5, 5, 4],
   "expertise": "Référence interne sur la sécurité des automates et des réseaux d'usine.",
   "manager": "Expertise exceptionnelle. Les réseaux bureautique et industriel sont désormais séparés sur les deux usines, sans arrêt de production. L'exercice de crise a été mené avec beaucoup de sang-froid.",
   "collaborateur": "La segmentation des réseaux d'usine est ma plus grande satisfaction. Je souhaite continuer à approfondir la sécurité industrielle, sans prendre d'équipe.",
   "formation": "Certification en cybersécurité industrielle (IEC 62443)",
   "obj": [
     ["Sécuriser les accès à distance des fournisseurs d'automates", "100 % des accès tracés et limités dans le temps", "2027-05-31", 35, [["C", "EN_COURS", "2026-12-14", "Recensement terminé : 14 fournisseurs concernés."], ["M", "EN_COURS", "2026-12-18", "Priorité donnée aux automates de pasteurisation."]]],
     ["Détecter les anomalies sur le réseau industriel", "Sonde active sur les 2 usines, alertes qualifiées en moins de 30 min", "2027-09-30", 35, []],
     ["Former les équipes de maintenance aux gestes de sécurité", "80 % des techniciens formés", "2027-11-30", 30, []]
   ]},
  {"id": 1018, "an": 2026, "note": 2, "comp": [4, 4, 2, 2, 3, 2, 4, 3],
   "expertise": "Bases solides en analyse ; les données de production restent à apprivoiser.",
   "manager": "Les livrables ont souvent pris du retard, faute de cadrage. La curiosité et la vitesse d'apprentissage sont pourtant évidentes : le prototype sur les pertes matière a beaucoup intéressé la production.",
   "collaborateur": "J'ai eu du mal à prioriser entre les cours et les demandes des ateliers. Le prototype sur les pertes matière m'a donné envie de continuer.",
   "formation": "Gestion de projet et modélisation de données",
   "obj": [
     ["Livrer le tableau de bord des pertes matière", "Tableau de bord utilisé chaque semaine par 2 ateliers", "2027-04-30", 40, [["C", "EN_COURS", "2026-12-16", "Première version présentée à l'atelier de conditionnement."]]],
     ["Fiabiliser les données des capteurs de température", "Moins de 2 % de relevés manquants sur la chaîne du froid", "2027-07-31", 35, []],
     ["Respecter les délais annoncés", "80 % des livrables remis à la date convenue", "2027-12-15", 25, []]
   ]},
  {"id": 1020, "an": 2026, "note": 4, "comp": [4, 5, 4, 4, 5, 4, 5, 4],
   "expertise": "Développe vite et bien les connecteurs entre l'ERP et les outils d'atelier.",
   "manager": "Très belle année. Le portail de rappel de lots a divisé par trois le temps de recherche lors de l'exercice de retrait-rappel. Aide naturellement ses collègues et prend de la hauteur sur l'architecture.",
   "collaborateur": "Le portail de rappel de lots a été très formateur. J'aimerais encadrer des développements plus larges.",
   "evolution": "Responsable technique des applications métier",
   "obj": [
     ["Relier les balances d'atelier à l'ERP", "Pesées intégrées sans ressaisie sur 3 lignes", "2027-05-31", 30, [["C", "EN_COURS", "2026-12-15", "Connecteur testé sur une balance de la ligne 2."]]],
     ["Moderniser le portail de traçabilité", "Recherche d'un lot en moins de 10 secondes", "2027-08-31", 30, []],
     ["Automatiser les tests des applications métier", "70 % des parcours critiques couverts", "2027-10-31", 20, []],
     ["Transmettre ses pratiques", "4 ateliers techniques animés pour l'équipe", "2027-12-15", 20, []]
   ]},
  {"id": 1021, "an": 2026, "note": 3, "comp": [3, 4, 4, 3, 4, 3, 4, 3],
   "expertise": "Comprend vite les architectures industrielles ; l'expérience du terrain viendra.",
   "manager": "Objectifs atteints pour une personne en alternance. Les schémas du réseau industriel sont clairs et repris par la maintenance. Très bon potentiel pour un futur rôle d'architecte.",
   "collaborateur": "J'ai beaucoup appris sur les automates et leurs contraintes de disponibilité. Je souhaite poursuivre dans l'entreprise après mon diplôme.",
   "evolution": "Architecte cybersécurité en contrat à durée indéterminée",
   "obj": [
     ["Cartographier les équipements industriels connectés", "100 % des automates et capteurs recensés sur les 2 usines", "2027-04-30", 40, [["C", "EN_COURS", "2026-12-17", "Usine principale : 60 % des équipements recensés."]]],
     ["Proposer une architecture cible pour les capteurs IoT", "Dossier validé par la production et la cybersécurité", "2027-07-31", 35, []],
     ["Préparer le volet informatique de l'audit IFS", "Aucun écart majeur sur la protection des données", "2027-10-31", 25, []]
   ]},
  {"id": 1022, "an": 2026, "note": 3, "comp": [4, 4, 3, 3, 3, 4, 3, 4],
   "expertise": "Connaît parfaitement les postes d'atelier et leurs utilisateurs.",
   "manager": "Contribution fiable et appréciée des équipes de nuit. Les incidents d'impression d'étiquettes sont résolus rapidement. La documentation des solutions reste à compléter.",
   "collaborateur": "J'aime le contact avec les ateliers et je souhaite rester sur ce périmètre. Je dois mieux documenter mes interventions.",
   "obj": [
     ["Garantir l'impression des étiquettes de lots", "Moins de 30 min d'arrêt par mois sur les lignes", "2027-12-15", 40, [["M", "EN_COURS", "2026-12-15", "Stock d'imprimantes de secours constitué."]]],
     ["Documenter les pannes récurrentes d'atelier", "25 fiches publiées dans la base de connaissances", "2027-06-30", 35, []],
     ["Former les chefs d'équipe au premier niveau de dépannage", "12 chefs d'équipe formés", "2027-09-30", 25, []]
   ]},
  {"id": 1023, "an": 2026, "note": 3, "comp": [3, 4, 3, 4, 3, 4, 4, 3],
   "expertise": "Bonne maîtrise des données de production et de la qualité.",
   "manager": "Travail solide et régulier. Les indicateurs de rendement sont fiables et attendus chaque lundi par les usines. Peut aller plus loin dans la recommandation, au-delà du constat.",
   "collaborateur": "Les tableaux de bord sont maintenant bien utilisés. Je souhaite travailler davantage sur la prévision.",
   "formation": "Prévision de la demande sur produits frais",
   "obj": [
     ["Prévoir les volumes de produits frais", "Erreur de prévision inférieure à 12 % à une semaine", "2027-06-30", 40, []],
     ["Suivre les indicateurs de conformité IFS et BRC", "Tableau de bord qualité actualisé chaque jour", "2027-04-30", 35, [["C", "EN_COURS", "2026-12-16", "Liste des indicateurs validée avec la qualité."]]],
     ["Formuler des recommandations aux usines", "1 recommandation chiffrée par mois et par usine", "2027-12-15", 25, []]
   ]},
  {"id": 1024, "an": 2026, "note": 4, "comp": [4, 5, 4, 4, 4, 5, 4, 4, 4],
   "expertise": "Connaissance très fine du système d'information et des usines.",
   "manager": "Une équipe engagée et des projets tenus malgré deux audits clients. Le taux de service des flux EDI est au plus haut. La préparation de la relève sur les sujets critiques doit être accélérée.",
   "collaborateur": "Je remercie l'équipe pour la tenue des audits. Je veux consacrer plus de temps au développement de chacun.",
   "formation": "Conduite du changement en environnement industriel",
   "obj": [
     ["Assurer la disponibilité des systèmes d'usine", "99,8 % de disponibilité sur l'ERP et la traçabilité", "2027-12-31", 35, []],
     ["Fiabiliser les flux EDI de la grande distribution", "Moins de 0,5 % de messages rejetés par les enseignes", "2027-09-30", 35, [["C", "EN_COURS", "2026-12-18", "Analyse des rejets lancée avec les deux premières enseignes."]]],
     ["Préparer la relève sur les compétences critiques", "1 binôme désigné pour chaque application critique", "2027-06-30", 30, []]
   ]},
  {"id": 1025, "an": 2026, "note": 5, "comp": [4, 4, 5, 5, 5, 5, 5, 4],
   "expertise": "Industrialise les déploiements avec une rigueur exemplaire.",
   "manager": "Résultats remarquables. Les mises en production de l'ERP se font désormais sans arrêt des lignes, et la plateforme des capteurs de froid tient la charge. Toujours disponible pour les usines.",
   "collaborateur": "Les déploiements sans interruption ont changé notre quotidien. Je souhaite étendre la plateforme à de nouveaux usages.",
   "obj": [
     ["Étendre la plateforme IoT de la chaîne du froid", "200 capteurs raccordés, alerte en moins de 2 min", "2027-06-30", 40, [["C", "EN_COURS", "2026-12-14", "Chambres froides du site principal raccordées."], ["C", "EN_COURS", "2026-12-18", "52 capteurs en service, aucun relevé perdu."]]],
     ["Réduire le délai de mise en production", "Déploiement d'un correctif en moins de 1 h", "2027-08-31", 30, []],
     ["Chiffrer et tester les sauvegardes d'usine", "100 % des sauvegardes chiffrées, 1 test par trimestre", "2027-12-15", 30, []]
   ]},
  {"id": 1028, "an": 2026, "note": 2, "comp": [3, 3, 2, 2, 2, 3, 3, 2],
   "expertise": "Bonnes bases, à remettre à niveau sur les nouveaux terminaux d'atelier.",
   "manager": "Année en retrait. Les délais de traitement des demandes se sont allongés et plusieurs incidents d'atelier ont été clos trop vite. Les capacités sont là : un suivi rapproché doit permettre de retrouver le niveau de 2025.",
   "collaborateur": "Le changement de terminaux m'a mis en difficulté et j'ai manqué de temps pour me former. Je souhaite un accompagnement.",
   "formation": "Prise en main des nouveaux terminaux d'atelier",
   "obj": [
     ["Rétablir les délais de traitement des demandes", "85 % des demandes d'atelier traitées en moins de 4 h", "2027-06-30", 40, [["M", "EN_COURS", "2026-12-15", "Point hebdomadaire mis en place."]]],
     ["Maîtriser les nouveaux terminaux d'atelier", "Parcours de formation validé", "2027-03-31", 30, []],
     ["Améliorer la qualité de résolution", "Moins de 8 % de demandes rouvertes", "2027-12-15", 30, []]
   ]},
  {"id": 1029, "an": 2026, "note": 1, "comp": [2, 2, 1, 1, 2, 2, 2, 2],
   "expertise": "Procédures de support à reprendre depuis les bases.",
   "manager": "Les attendus du poste ne sont pas atteints : demandes sans réponse, procédures d'astreinte non suivies. Un plan d'accompagnement est engagé, avec un point toutes les deux semaines.",
   "collaborateur": "L'année a été difficile et j'ai perdu mes repères avec la nouvelle organisation du support. Je veux reprendre les bases.",
   "mobilite": "Ouverture à un poste administratif proche de la logistique",
   "formation": "Remise à niveau sur l'outil de suivi des demandes",
   "obj": [
     ["Suivre le plan d'accompagnement", "100 % des points de suivi tenus", "2027-06-30", 40, [["M", "EN_COURS", "2026-12-16", "Premier point tenu, priorités clarifiées."]]],
     ["Appliquer la procédure d'astreinte des usines", "Aucun appel d'astreinte sans réponse", "2027-06-30", 35, []],
     ["Tenir à jour les demandes de support", "95 % des demandes renseignées le jour même", "2027-09-30", 25, []]
   ]},
  {"id": 1030, "an": 2026, "note": 3, "comp": [3, 3, 4, 3, 3, 4, 4, 3],
   "expertise": "Solide sur les systèmes, au service des sites de production.",
   "manager": "Mission tenue avec sérieux. Les serveurs des entrepôts frigorifiques ont été migrés dans les temps. Intervention bien cadrée, sans vocation à s'étendre.",
   "collaborateur": "La migration des entrepôts s'est bien passée. Le périmètre actuel me convient.",
   "obj": [
     ["Finir la migration des serveurs d'entrepôt", "Tous les serveurs migrés, sans rupture de la chaîne du froid", "2027-05-31", 45, [["C", "EN_COURS", "2026-12-17", "Deux entrepôts sur trois migrés."]]],
     ["Appliquer les correctifs de sécurité", "95 % des correctifs critiques installés sous 15 jours", "2027-12-15", 30, []],
     ["Transmettre la documentation d'exploitation", "Dossier complet remis à l'équipe", "2027-06-30", 25, []]
   ]},

  {"id": 1013, "an": 2025, "note": 3, "comp": [3, 3, 3, 4, 3, 3, 3, 3],
   "expertise": "Bonne prise en main de l'infrastructure de l'ERP.",
   "manager": "Année conforme aux attentes. Les environnements de l'ERP sont bien tenus.",
   "collaborateur": "J'ai pris en charge les sauvegardes et les terminaux d'atelier.",
   "obj": [
     ["Fiabiliser les sauvegardes de l'ERP", "100 % des sauvegardes quotidiennes réussies", "2026-06-30", 40, [["C", "EN_COURS", "2026-03-12", "Nouveau plan de sauvegarde en place."], ["M", "ATTEINT", "2026-07-02", "Trois mois sans échec."]]],
     ["Accompagner deux démarrages de ligne", "Terminaux opérationnels le jour du démarrage", "2026-10-31", 35, [["C", "ATTEINT", "2026-10-08", "Lignes 2 et 5 démarrées à la date prévue."]]],
     ["Superviser les serveurs d'usine", "Alerte en moins de 5 min sur tous les serveurs", "2026-11-30", 25, [["C", "EN_COURS", "2026-09-15", "Étude des outils en cours."], ["M", "NON_ATTEINT", "2026-11-30", "Reporté à 2027, faute de temps."]]]
   ]},
  {"id": 1016, "an": 2025, "note": 4, "comp": [3, 4, 4, 4, 4, 5, 4, 4],
   "expertise": "Très bon niveau en sécurité, montée en compétence sur les automates.",
   "manager": "Très bonne année. Le diagnostic de sécurité des usines est complet et partagé avec la production.",
   "collaborateur": "Le travail avec la maintenance a fait avancer la sécurité industrielle.",
   "obj": [
     ["Séparer les réseaux bureautique et industriel", "2 usines segmentées sans arrêt de production", "2026-09-30", 40, [["C", "EN_COURS", "2026-04-20", "Première usine segmentée."], ["C", "ATTEINT", "2026-09-18", "Seconde usine segmentée pendant l'arrêt technique."]]],
     ["Organiser un exercice de crise cyber", "1 exercice mené avec la direction et la production", "2026-06-30", 30, [["M", "ATTEINT", "2026-06-11", "Exercice réussi, plan d'action partagé."]]],
     ["Mettre à jour les automates critiques", "90 % des automates à jour", "2026-11-30", 30, [["C", "ATTEINT", "2026-11-24", "93 % des automates à jour."]]]
   ]},
  {"id": 1028, "an": 2025, "note": 3, "comp": [3, 4, 3, 3, 3, 3, 3, 3],
   "expertise": "Bonne connaissance du parc et des logiciels de bureau.",
   "manager": "Année satisfaisante. Les demandes sont traitées dans les délais.",
   "collaborateur": "Je suis à l'aise avec le support des bureaux et je découvre celui des ateliers.",
   "obj": [
     ["Tenir les délais du support", "85 % des demandes traitées en moins de 4 h", "2026-12-01", 40, [["M", "EN_COURS", "2026-05-19", "Délais tenus au premier trimestre."], ["M", "NON_ATTEINT", "2026-12-01", "71 % sur l'année."]]],
     ["Équiper la salle de pause et les vestiaires en bornes RH", "4 bornes en service", "2026-06-30", 30, [["C", "ATTEINT", "2026-06-25", "Les 4 bornes sont en service."]]],
     ["Se former aux terminaux d'atelier", "Formation suivie et mise en pratique", "2026-10-31", 30, [["C", "NON_ATTEINT", "2026-11-03", "Session reportée deux fois."]]]
   ]}
]
$json$;

  -- Potentiel de 1 (faible) à 3 (élevé) et motif RH : avec la note 2026, les 9 cases de la matrice sont occupées.
  potentiels constant jsonb := $json$
[
  [1013, 2, "Progression régulière. Peut évoluer vers la supervision de l'ensemble des sites."],
  [1014, 3, "Vision stratégique et leadership reconnus. Vivier de succession pour une fonction de groupe."],
  [1015, 3, "Apprend très vite et prend de la hauteur. Capable de piloter un programme sur plusieurs usines."],
  [1016, 1, "Expertise rare en sécurité industrielle. Souhaite rester dans cette filière, sans encadrement : à fidéliser."],
  [1018, 3, "Forte curiosité et prototypes prometteurs. Un cadrage plus serré doit révéler ce potentiel."],
  [1020, 3, "Leadership technique naturel. Peut prendre un rôle de responsable technique d'ici 12 à 18 mois."],
  [1021, 3, "Profil d'architecte en devenir. Embauche à étudier à la fin de l'alternance."],
  [1022, 1, "Pilier du support d'usine. S'épanouit dans son poste, sans souhait d'évolution."],
  [1023, 2, "Bases solides. Peut élargir son rôle à la prévision et au conseil aux usines."],
  [1024, 2, "Encadrement solide et apprécié. Peut élargir son périmètre à un second site."],
  [1025, 2, "Excellence technique. Évolution possible vers la responsabilité de la plateforme IoT."],
  [1028, 2, "Capacités démontrées en 2025. Baisse jugée passagère, liée au changement d'outils."],
  [1029, 1, "Difficultés durables sur le poste. Plan d'accompagnement et mobilité à étudier ensemble."],
  [1030, 1, "Mission bien tenue sur un périmètre défini. Prestation sans perspective d'évolution interne."]
]
$json$;

  codes constant text[] := array['COMMUNICATION', 'TRAVAIL_EQUIPE', 'AUTONOMIE', 'ORGANISATION', 'RESOLUTION_PROBLEMES',
                                 'EXPERTISE_METIER', 'OUTILS_NUMERIQUES', 'SATISFACTION_CLIENT', 'ENCADREMENT'];
  d record;
  o record;
  dossier integer;
  objectif integer;
  crees integer := 0;
begin
  -- Une exécution à la fois, sans bloquer la lecture.
  lock table public.entretiens_campagnes in share row exclusive mode;

  insert into public.entretiens_campagnes (nom, type_campagne, date_debut, date_cloture, population_type, population_valeur, statut)
  select v.nom, 'ANNUEL', v.debut, v.cloture, 'SERVICE', 'IT', 'CLOTUREE'
    from (values ('Entretien annuel 2025 — démo IT', date '2025-11-03', date '2025-12-12'),
                 ('Entretien annuel 2026 — démo IT', date '2026-11-02', date '2026-12-11')) as v (nom, debut, cloture)
   where not exists (select 1 from public.entretiens_campagnes k where k.nom = v.nom);

  for d in
    select e.j, k.id as campagne, k.date_cloture as cloture, c.id_collaborateur as salarie, c.id_manager as manager
      from jsonb_array_elements(donnees) as e (j)
      join public.entretiens_campagnes k on k.nom = 'Entretien annuel ' || (e.j ->> 'an') || ' — démo IT'
      join public.collaborateurs c on c.id_collaborateur = (e.j ->> 'id')::int
     where c.code_service = 'IT' and c.id_manager is not null and c.date_embauche <= k.date_debut
       and (c.date_fin_contrat is null or c.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)
     order by k.date_cloture, c.id_collaborateur
  loop
    -- Prise de connaissance, puis finalisation le lendemain, dans la dernière semaine de la campagne.
    insert into public.entretiens_dossiers (id_campagne, id_collaborateur, id_manager_evaluateur, statut, bilan_manager,
        bilan_collaborateur, souhaits_mobilite, souhaits_formation, souhaits_evolution, note_globale,
        vu_collaborateur_le, finalise_manager_le, updated_at)
    select d.campagne, d.salarie, d.manager, 'SIGNE', d.j ->> 'manager', d.j ->> 'collaborateur', d.j ->> 'mobilite',
           d.j ->> 'formation', d.j ->> 'evolution', (d.j ->> 'note')::smallint, s.le - interval '1 day', s.le, s.le
      from (select (d.cloture - 1 - d.salarie % 3 + time '10:00' + d.salarie % 7 * interval '23 minutes')
                     at time zone 'Europe/Paris' as le) s
    on conflict (id_campagne, id_collaborateur) do nothing
    returning id into dossier;
    continue when dossier is null; -- Dossier déjà en base : laissé tel quel.
    crees := crees + 1;

    -- `note_sur_10` est calculée par la base : note × 10 / 5, soit note × 2.
    insert into public.entretiens_notes_competences (id_entretien, id_competence, note_brute, echelle_ref, commentaire)
    select dossier, r.id, n.note::smallint, 5, case when r.code = 'EXPERTISE_METIER' then d.j ->> 'expertise' end
      from jsonb_array_elements_text(d.j -> 'comp') with ordinality as n (note, rang)
      join public.entretiens_competences_ref r on r.code = codes[n.rang];

    for o in select x.v from jsonb_array_elements(d.j -> 'obj') with ordinality as x (v, rang) order by x.rang loop
      insert into public.entretiens_objectifs (id_entretien, intitule, indicateur, echeance, poids_pct, statut)
      values (dossier, o.v ->> 0, o.v ->> 1, (o.v ->> 2)::date, (o.v ->> 3)::numeric, coalesce(o.v -> 4 -> -1 ->> 1, 'NON_DEMARRE'))
      returning id into objectif;

      insert into public.entretiens_objectifs_suivi (id_objectif, id_auteur, statut, commentaire, created_at)
      select objectif, case p.v ->> 0 when 'M' then d.manager else d.salarie end, p.v ->> 1, p.v ->> 3,
             ((p.v ->> 2)::date + time '14:30') at time zone 'Europe/Paris'
        from jsonb_array_elements(o.v -> 4) with ordinality as p (v, rang)
       order by p.rang;
    end loop;

    if (select count(*) not between 3 and 5 or sum(poids_pct) <> 100 from public.entretiens_objectifs where id_entretien = dossier) then
      raise exception 'Matricule % (%) : 3 à 5 objectifs totalisant 100 %% attendus.', d.salarie, d.j ->> 'an';
    end if;
  end loop;

  -- `id_rh` reste vide : aucune appréciation fictive n'est attribuée à une personne des RH.
  insert into public.entretiens_potentiels (id_collaborateur, potentiel, motif)
  select c.id_collaborateur, (p.v ->> 1)::smallint, '[Démo IT] ' || (p.v ->> 2)
    from jsonb_array_elements(potentiels) as p (v)
    join public.collaborateurs c on c.id_collaborateur = (p.v ->> 0)::int
   where c.code_service = 'IT'
     and (c.date_fin_contrat is null or c.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)
  on conflict (id_collaborateur) do nothing;

  raise notice 'Démo IT : % dossier(s) créé(s).', crees;
end $seed$;

commit;
