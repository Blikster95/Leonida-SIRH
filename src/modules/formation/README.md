# Module Formation – Lots 1, 2 et 3

Références : `EB_Lot1_Catalogue_Formation.docx` (F1-01 à F1-32), `EB_Lot2_Besoins_Suivi_Formation.docx` (F2-01 à F2-32),
`EB_Lot3_Referentiel_Competences.docx` (F3-01 à F3-50) et `EB_Module_Formation.docx`.
Migrations (rejouables) : `0037_formation_catalogue.sql` (Lot 1), `0049_formation_besoins_competences.sql` (Lots 2 et 3),
`0050_formation_historique_consultation.sql` (traçabilité des consultations, RGPD),
`0051_formation_recette_lot3.sql` et `0052_formation_recette_lots12.sql` (correctifs de recette : niveaux attendus, auto-évaluation,
justificatifs, alertes budget, modalités détaillées), `0053_formation_rls_niveaux_auto_eval.sql` (RLS des deux tables de `0051`),
`0058_rgpd_formation.sql` (effacement d'un salarié).

## RGPD : effacement d'un salarié (art. 17)

Refusé pendant le contrat et les 3 ans qui suivent (exception art. 17 §3 b et e) : attestations et obligations restent complètes et nominatives.
Ensuite, le déclencheur `rgpd_effacer_formation` (avant suppression dans `collaborateurs`) s'applique à l'effacement demandé et à la purge :

| Sort | Données |
| --- | --- |
| Supprimé | besoins sans autre bénéficiaire et brouillons, demandes d'inscription, souhaits, notes, auto-évaluations, attestations et autres justificatifs, formations non terminées, propositions jamais publiées, consultations de ses données |
| Conservé sans identité | formations terminées (intitulé, dates, présence, certification, coût, service), modules e-learning publiés |
| Référence vidée | auteur, valideur ou chargé d'une donnée d'autrui ; l'écran affiche « Ancien salarié » |

Nouvelle colonne qui référence un salarié : toujours une règle `on delete`. Nouveau texte libre ou nom recopié : compléter le déclencheur et l'export
(`src/core/securite/portabilite.ts`). Les coûts, les noms de tiers et les avis internes ne sont jamais dans l'export du salarié.

## Écrans (une seule route `/formation`, sous-onglets en paramètres)

| Onglet | Adresse | Profil |
| --- | --- | --- |
| Catalogue (cartes ou liste, recherche, filtres, tri) | `/formation` ; fiche : `?formation=ID` | tous les salariés présents (CDI, CDD, alternants, stagiaires, freelances) |
| Mes demandes (demandes d’inscription, souhaits) | `?onglet=demandes` | tous |
| Propositions e-learning (proposer, mes propositions, à valider) | `?onglet=propositions[&proposition=ID][&nouvelle=1]` | tous (bouton « Proposer » réservé aux experts) |
| Mon équipe (demandes des N-1) | `?onglet=equipe` | managers (profil `MANAGER` ou au moins un N-1 présent) |
| Gestion (formations, demandes transmises, suivi des propositions, listes, export, journal des consultations) | `?onglet=gestion[&vue=…][&formation=ID]` | `RESPONSABLE` et `GESTIONNAIRE` ; `PARAMETRAGE` : listes seules ; jamais le rôle `BUDGET` |
| Besoins (mes besoins, mon équipe, à valider, tous, nouveau ; fiche `&besoin=ID`) | `?onglet=besoins[&vue=…]` | onglet affiché aux managers et à l’équipe formation ; le collaborateur suit ses besoins dans « Mes formations » (fiche ouvrable par lien direct) |
| Suivi (Mes formations sans coût avec mes besoins, Mon équipe avec coûts, Pilotage) | `?onglet=suivi[&vue=mes\|equipe\|pilotage]` | tous (libellé « Mes formations » pour un collaborateur) ; pilotage = équipe formation |
| Budget (jauges par équipe, consolidation, enveloppes, exports) | `?onglet=budget[&annee=AAAA]` | managers (leurs équipes), équipe formation et services lecteurs (`COMPTA`) |
| Compétences (mes compétences, tableau, cartographie, radar, analyses, validations, référentiel) | `?onglet=competences[&vue=…]` | tous (« Mes compétences ») ; managers : leurs N-1 ; RH : toute l’entreprise |

## Droits (recalculés côté serveur à chaque lecture et action : `donnees/droits.ts`)

- **Équipe formation** : table `formation_equipe` (À VALIDER n° 6). `RESPONSABLE` et `GESTIONNAIRE` gèrent le catalogue,
  valident et publient ; `PARAMETRAGE` (RRH, chargé SIRH) ne gère que les listes paramétrables. Tous exportent.
  `BUDGET` lit le budget de toutes les équipes, sans accès à l’onglet Gestion.
  Démonstration : 1012 Maxime Durand (responsable), 1001, 1003, 1006, 1007 (gestionnaires), 1011 (paramétrage), 1002 (budget).
- **Traçabilité (RGPD)** : toute action clé est tracée dans `formation_historique` avec des libellés lisibles (thème, organisme,
  statuts) ; la consultation des formations, besoins ou notes d’un autre salarié est tracée (objet `CONSULTATION`, une ligne
  par salarié et par période de 30 minutes, `tracerConsultation`), lisible dans Gestion → « Journal des consultations ».
- **Expert** : niveau validé ≥ `palier_expert` (9) sur au moins une compétence dans `formation_niveaux`, relu à chaque
  enregistrement et à chaque envoi (RG-03). Démonstration : 1044 Pierre Blanc (Prospection 9), 1012 Maxime Durand (Droit social 9).
- **Circuit** : premier valideur = manager direct présent ; sans manager (directeur général) ou manager absent,
  l’équipe formation valide les deux étapes. Jamais d’auto-validation (RG-04). Commentaire obligatoire pour un refus,
  un complément ou une correction (RG-05).
- **Coûts** : visibles par l’équipe formation et, si `couts_visibles_managers` = true, par les managers ; jamais par les collaborateurs.

## Visite guidée (lecture seule)

- Bouton « Visite guidée » en haut de chaque écran (`composants/VisiteGuidee.tsx`, `etatVisite.ts`) ; textes et étapes dans
  `donnees/fichesUtilisation.ts` (miroir : `docs/FICHES_UTILISATION_FORMATION.md`), filtrés par les droits de `lireAcces`.
- Les écrans ouverts par la visite portent `visite=1` : relances et automatismes ne sont pas joués, la mémoire des filtres n'est ni lue ni écrite.
- Les écrans dont la consultation est tracée (`tracerConsultation`) ne sont jamais ouverts par la visite : elle montre leur bouton.
  Lancée depuis l'un d'eux, ou depuis une fiche, elle y reste. Même règle avec une saisie non enregistrée (`data-saisie-en-cours`).
- Nouvelle vue : ajouter sa fiche, son cas dans `donnees/ecran.ts` et ses repères `data-tour`.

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

## Lot 2 : besoins, suivi et budget

- **Besoins** (`formation_besoins`, `formation_besoins_beneficiaires`, référence `BES-AAAA-NNN`) : sources `MANAGER`,
  `RH`, `INSCRIPTION` (« Demander à m’inscrire » du catalogue crée le besoin et le relie par `id_besoin`).
  Double validation manager puis RH. Le manager qui déclare pour son équipe vaut première validation ; pour lui-même,
  son N+1 valide ; le directeur général passe directement aux RH. Refus et complément : commentaire obligatoire.
  Coût par participant obligatoire à l’étape RH ; case « hors enveloppe » pour une urgence financée autrement.
  Alertes de cohérence (formation déjà suivie ou planifiée, budget de l’équipe) affichées sans bloquer.
- **Réalisations** (`formation_realisations`) : une ligne par participant. États datés `A_PLANIFIER`, `PLANIFIE`,
  `EN_COURS`, `TERMINE`, `ANNULE`, `REPORTE` (motif obligatoire pour les deux derniers). Regroupement de plusieurs lignes
  sur une session ; session complète → liste d’attente visible de l’équipe formation seulement ; une annulation
  promeut automatiquement le premier en attente. Fin : présence et coût réel.
- **Automatismes** (`donnees/automatismes.ts`, déclenchés par l’ouverture de `/formation`, sans planificateur externe, une fois par jour et par
  instance) : avant l’affichage, module e-learning interne planifié → en cours à la date ; après l’envoi de la page, rappel de début au
  salarié, relance de clôture et de notes en attente, relance des propositions en retard. Une planification ou un changement de date les rejoue aussitôt.
- **Budget** (`formation_budgets`) : enveloppe par équipe et par année (défaut 100 000 €), report du solde positif,
  jauge Normal / Attention (≥ 80 %) / Dépassé (> 100 %, rouge mais non bloquant). Consommé = planifié + en cours + réalisé
  (coût réel s’il est connu). Exports Excel et CSV (formules neutralisées).
- **Propositions e-learning** des experts : affichées pour information dans le suivi d’équipe.

## Lot 3 : référentiel de compétences

- **Référentiel** : familles (`formation_familles`) et 63 compétences (`formation_competences`) : ajout, renommage propagé,
  archivage, fusion (la note la plus haute est conservée) après contrôle d’impact.
- **Échelle entière 1 à 10** : Junior 1-3, Confirmé 4-5, Senior 6-8, Expert 9-10 (icône + libellé, jamais la couleur seule).
  Aucun niveau attendu par poste.
- **Notes** (`formation_niveaux`) : tiroir latéral (curseur + clavier), source et motif obligatoires, historique
  (`formation_notes_historique`) et retour arrière. RH : application directe ; manager : proposition validée par les RH
  (`formation_notes_demandes`) ; personne ne note ses propres compétences.
- **Analyses** : tableau multi-colonnes (tri multiple par Maj+clic, filtres croisés, compteurs en direct, vue matrice),
  carte de chaleur services × familles (cellule → tableau filtré), radar comparatif (familles communes uniquement),
  forces, vigilance et dépendance. Chaque graphique a son tableau de données et un export image (PNG) ;
  toute agrégation sous `seuil_effectif_min` personnes est masquée. Exports Excel et CSV.
- **Perte du palier Expert** : les propositions e-learning en cours de l’expert sont abandonnées (statut `RETIREE`,
  notification) ; un module déjà publié reste en ligne.
- **Passerelles** : liens vers le catalogue (Lot 1) et vers le module Recrutement, sans écriture croisée.

## Paramètres « À VALIDER » des Lots 2 et 3

| Clé | Défaut | Rôle |
| --- | --- | --- |
| `budget_defaut` | 100 000 | enveloppe annuelle par équipe ; repère de cadrage : 1 % de la masse salariale ≈ 5 000 € par équipe |
| `budget_seuil_alerte` | 80 | pourcentage déclenchant l’état « Attention » |
| `budget_report_solde` | true | report du solde positif sur l’année suivante (jamais d’un dépassement) |
| `budget_services_lecture` | ["COMPTA"] | services en lecture du budget de toutes les équipes |
| `rappel_debut_jours` | 3 | jours avant le début pour le rappel au salarié |
| `seuil_effectif_min` | 5 | effectif minimal d’une analyse agrégée |
| `seuil_dependance` | 2 | dépendance : au moins 1 expert mais moins que ce seuil |
| `seuil_vigilance` | 3 | vigilance : aucun expert, ou moins de N salariés notés 6 ou plus |

Rôle `BUDGET` ajouté à `formation_equipe` (lecture du budget, démonstration : 1002).

## Limites connues

- Intégration des entretiens annuels et professionnels (sources de note) à brancher quand ces modules existeront.
- `collaborateurs.competences_cles` n’est pas synchronisé avec `formation_niveaux` (le référentiel du module fait foi).
- Données de démonstration générées (notes déterministes) ; automatismes déclenchés par l’ouverture du module, au plus une fois par jour et par instance.

## Notifications (centre existant, origine `FORMATION`)

Demande d’inscription (manager), besoin à valider ou décidé, planification, liste d’attente, rappel de début,
clôture en retard, note proposée ou décidée, perte du palier expert, proposition à valider, validations, complément, refus, contenu livré, correction,
publication, annulation de session, relance en retard. Liens internes vers `/formation?…`.
