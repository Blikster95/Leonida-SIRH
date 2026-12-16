# Module Formation – Lot 1 : Catalogue Formation

Références : `EB_Lot1_Catalogue_Formation.docx` (F1-01 à F1-15, F1-20 à F1-32, RG-01 à RG-08) et `EB_Module_Formation.docx`.
Migration : `supabase/migrations/0037_formation_catalogue.sql` (rejouable).

## Écrans (une seule route `/formation`, sous-onglets en paramètres)

| Onglet | Adresse | Profil |
| --- | --- | --- |
| Catalogue (cartes ou liste, recherche, filtres, tri) | `/formation` ; fiche : `?formation=ID` | tous les salariés présents (CDI, CDD, alternants, stagiaires, freelances) |
| Mes demandes (demandes d’inscription, souhaits) | `?onglet=demandes` | tous |
| Propositions e-learning (proposer, mes propositions, à valider) | `?onglet=propositions[&proposition=ID][&nouvelle=1]` | tous (bouton « Proposer » réservé aux experts) |
| Mon équipe (demandes des N-1) | `?onglet=equipe` | managers (profil `MANAGER` ou au moins un N-1 présent) |
| Gestion (formations, demandes transmises, suivi des propositions, listes, export) | `?onglet=gestion[&vue=…][&formation=ID]` | équipe formation (`formation_equipe`) |

## Droits (recalculés côté serveur à chaque lecture et action : `donnees/droits.ts`)

- **Équipe formation** : table `formation_equipe` (À VALIDER n° 6). `RESPONSABLE` et `GESTIONNAIRE` gèrent le catalogue,
  valident et publient ; `PARAMETRAGE` (RRH, chargé SIRH) ne gère que les listes paramétrables. Tous exportent.
  Démonstration : 1012 Maxime Durand (responsable), 1001, 1003, 1006, 1007 (gestionnaires), 1011 (paramétrage).
- **Expert** : niveau validé ≥ `palier_expert` (9) sur au moins une compétence dans `formation_niveaux`, relu à chaque
  enregistrement et à chaque envoi (RG-03). Démonstration : 1044 Pierre Blanc (Prospection 9), 1012 Maxime Durand (Droit social 9).
- **Circuit** : premier valideur = manager direct présent ; sans manager (directeur général) ou manager absent,
  l’équipe formation valide les deux étapes. Jamais d’auto-validation (RG-04). Commentaire obligatoire pour un refus,
  un complément ou une correction (RG-05).
- **Coûts** : visibles par l’équipe formation et, si `couts_visibles_managers` = true, par les managers ; jamais par les collaborateurs.

## Paramètres « À VALIDER » (`formation_parametres`, modifiables en SQL)

| Clé | Défaut | Rôle |
| --- | --- | --- |
| `palier_expert` | 9 | niveau minimal pour proposer un module |
| `max_propositions_simultanees` | 2 | propositions en cours par salarié (RG-08) |
| `delai_validation_jours` | 5 | jours ouvrés avant relance du valideur et du responsable formation (F1-26) |
| `proposition_maintenue_si_niveau_baisse` | true | une proposition renvoyée après complément reste valable si le niveau baisse |
| `couts_visibles_managers` | true | visibilité des coûts pour les managers (F1-08) |
| `controle_contenu_manager` | false | le manager est aussi informé de la livraison du contenu (F1-29) |
| `retention_historique_mois` | 60 | conservation de l’historique (DPO, non encore purgé automatiquement) |
| `pj_taille_max_ko`, `pj_formats` | 900, PDF/DOCX/PPTX/XLSX/PNG/JPG | supports (format vérifié sur le contenu réel) |

## Fondations des lots suivants

- **Lot 2** : `formation_demandes_inscription` (statut `TRANSMISE`) reçoit les demandes ; le traitement (validation,
  budget par équipe, convocation) reste à construire. Les statuts `VALIDEE_MANAGER`, `ACCEPTEE`, `REFUSEE` sont prévus.
- **Lot 3** : `formation_competences` (famille des 63 compétences de `collaborateurs.competences_cles`) et
  `formation_niveaux` (niveau 1 à 10, validé ou non, source). Les niveaux actuels sont des données de démonstration.

## Notifications (centre existant, origine `FORMATION`)

Demande d’inscription (manager), proposition à valider, validations, complément, refus, contenu livré, correction,
publication, annulation de session, relance en retard. Liens internes vers `/formation?…`.
