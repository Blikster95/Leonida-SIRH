# Module Recrutement – Lot 1 Cooptation : paramétrage et points « À VALIDER »

Référence : EB Lot 1 – Cooptation v0.4 (06/12/2026). Migrations : `supabase/migrations/0023_recrutement_cooptation.sql` `0024_recrutement_recette_lot1.sql` (corrections de la recette Lot 1 et prime) et `0025_recrutement_cloture_message.sql` (clôture par Retenue / Non retenue, message de décision).

Les points ouverts de l'EB sont des paramètres de la table `public.recrutement_parametres`.
Seul le profil SIRH les modifie, en SQL. L'application relit chaque valeur et revient à une valeur sûre si elle manque ou est invalide (`donnees/parametres.ts`).

```sql
-- Exemple : rendre le commentaire facultatif
update public.recrutement_parametres set valeur = 'false', updated_at = now() where cle = 'commentaire_obligatoire';
```

| N° EB | Point à valider | Clé ou table | Valeur par défaut | Pourquoi ce défaut |
| --- | --- | --- | --- | --- |
| 1 | Vision globale du responsable RH ou portefeuille du chargé de recrutement | `perimetre_charge` + table `recrutement_equipe` | `GLOBAL` | Avec 4 RH, aucun risque de cooptation non traitée. Passer à `PORTEFEUILLE` limite un chargé (`role = 'CHARGE'`) aux offres qui lui sont affectées. Le responsable RH garde toujours la vision globale. |
| 2 | Durée de conservation et information de la personne cooptée | `retention_mois`, `information_coopte` | 24 mois après le dernier contact ; mention affichée dans le formulaire | Hypothèse de l'EB, à confirmer avec le DPO. Le salarié atteste avoir informé la personne (case obligatoire). |
| 3 | Volume annuel de cooptations | — | Liste limitée à 500 lignes | À revoir si le volume dépasse cette limite (ajouter une pagination). |
| 4 | Portée du lien de partage (site carrière) | — | Lien interne `/recrutement?offre=ID` | Lien réservé aux salariés connectés tant qu'il n'existe pas de site carrière public. |
| 5 | Sens précis des statuts « Étudiée » et « Retenue » | `statuts` | Définitions affichées au salarié et au RH | Seuls les textes changent ; les codes (`RECUE`, `ETUDIEE`, `RETENUE`, `NON_RETENUE`) restent fixes. Les définitions ne sont affichées qu'au profil recrutement et au manager du poste. |
| 6 | Commentaire obligatoire ou non | `commentaire_obligatoire` | `true` | Ce que dit l'EB tant que ce n'est pas confirmé. |
| 6 | Liste des relations | `relations` | Ancien collègue, Connaissance, Relation professionnelle, Autre | Liste demandée en recette (C-18). Le choix « Autre » ouvre un champ « Précisez » obligatoire (120 caractères). |
| Évol. | Montant de la prime de cooptation | `prime_montants` | Stage, Alternance, CDD : 500 € ; CDI : 1 000 € ; poste de manager : 1 500 € ; Freelance : aucune prime | Même montant pour le salarié et pour la personne cooptée. Le montant « MANAGER » s'applique si l'offre a `poste_manager = true`. Il est figé sur la cooptation au dépôt (`prime_montant`). |
| Évol. | Mention sur la période d'essai | `prime_mention` | « La prime n'est versée qu'après la validation de la période d'essai… » | Montant rappelé à droite de l'intitulé (cartes et fiche), aux couleurs de la charte ; la mention s'affiche au survol ou au focus du « ? » entouré. |
| 6 | Format et taille du CV | `cv_formats`, `cv_taille_max_ko` | PDF, 900 Ko | Le format est vérifié sur le contenu réel du fichier. La taille est plafonnée à 950 Ko, car les envois aux actions serveur sont limités à 1 Mo. |

## Profil recrutement

Depuis la recette du Lot 2 (migration `0031_recrutement_recette_lot2.sql`), seuls les salariés présents inscrits dans
`recrutement_equipe` ont accès aux espaces Cooptation et Pilotage recrutement, et reçoivent les alertes de l'équipe RH.
Le profil `RH_ADMIN` ne donne plus cet accès à lui seul (recette P-89 : les RH_ADMIN de la DSI recevaient les alertes).

| Matricule | Nom | Rôle |
| --- | --- | --- |
| 1012 | Maxime DURAND | `RESPONSABLE` |
| 1004 | Christophe FONTAINE | `CHARGE` |

Les deux rôles ont les mêmes droits de suivi et d'édition. Seul le circuit `RESPONSABLE_RH` (paramètre
`circuit_validation`, désactivé par défaut) réserve la validation finale au responsable.

```sql
insert into public.recrutement_equipe (id_collaborateur, role) values (1011, 'CHARGE');
delete from public.recrutement_equipe where id_collaborateur = 1011;
```

## Statuts et archives (recette C-09, C-10, C-35 à C-38)

- **Une seule liste de statuts** : Reçue, Étudiée, Retenue, Non retenue. Retenue ou Non retenue clôture le recrutement (« Recrutement clôturé » n'est plus un statut RH). « Non retenue » exige un motif ; « Retenue » accepte une date de prise de poste. Un retour en arrière, ou une sortie des archives, exige un commentaire.
- **Un seul bouton « Enregistrer »** côté RH : statut et évaluation confidentielle sont enregistrés ensemble.
- **Message de décision** : à la clôture, le RH rédige un message obligatoire pour le salarié à l'origine. Il part dans « Mes échanges » (notification « Recrutement clôturé », signée du RH) et reste visible sur la fiche (`message_coopteur`, `message_envoye_le`, `message_envoye_par`).
- **Archives** : Retenue et Non retenue sont des statuts finaux. La cooptation quitte la liste « En cours » (écran production, « Mes cooptations », « Suivi de mon équipe ») et passe dans « Archives » (`?archive=1`). L'export reprend en cours et archives.
- **Visibilité du statut** : seuls le profil recrutement et le manager du poste (`recrutement_offres.id_manager`, onglet « Suivi de mon équipe ») voient le statut. Le salarié à l'origine voit seulement « En cours de traitement » ou « Recrutement clôturé », et reçoit le message de décision du RH quand la cooptation part en archive.
- **Manager du poste** : renseigné par défaut avec le manager du service (migration 0024), modifiable par le responsable RH dans l'onglet Offres.
- **Rafraîchissement** : les écrans salarié se relisent toutes les 60 secondes et au retour sur l'onglet ou la fenêtre ; aucune relecture tant que l'onglet est masqué.

## Règles appliquées

- **Retrait automatique (L1-G04).** Le déclencheur `recrutement_offres_retrait_auto` retire de la cooptation toute offre qui passe en `SUSPENDUE` ou `CLOTUREE`, quel que soit l'écran à l'origine du changement (y compris le futur Lot 2). Le retrait est tracé comme action « Système ».
- **Visibilité côté salarié.** Une offre apparaît dans l'écran salarié si elle remplit les trois conditions :
  - `ouverte_cooptation` ;
  - statut `PUBLIEE` ;
  - date du jour comprise dans la période d'ouverture (heure de Paris).
- **Doublons (L1-G08).** Ils sont calculés sur la même offre, à partir du même e-mail ou des mêmes prénom et nom (sans accents ni casse). Ils sont signalés à l'équipe RH par une alerte rouge et dans la liste des cooptations. Le salarié n'est jamais prévenu, pour ne rien révéler sur la personne.
- **Confidentialité.** Le statut, l'évaluation et le motif de refus ne sont jamais lus par l'écran salarié. Les requêtes de « Mes cooptations » ne sélectionnent pas ces colonnes.
- **Traçabilité.** La table `recrutement_historique` enregistre l'auteur, la date, l'ancienne et la nouvelle valeur, et le commentaire. Elle couvre :
  - le dépôt, les changements de statut et la transformation ;
  - les changements de chargé, de manager du poste et de poste de manager ;
  - l'ouverture et le retrait des offres ;
  - les exports ;
  - les consultations de fiche et de CV.

  Le contenu d'une évaluation n'est jamais copié dans l'historique.
- **RGPD.** La fonction `recrutement_anonymiser_cooptations()` anonymise les cooptations sans contact depuis `retention_mois` et supprime leur CV. Elle est déclenchée par l'ouverture de l'écran production, après l'envoi de la page, une fois par jour et par instance du serveur, et peut aussi être planifiée avec pg_cron. Une cooptation échue est exclue de toutes les listes et fiches dès son échéance, avant même son anonymisation.
  Depuis la migration `0048_rgpd.sql` : origine et information du candidat, échéance affichée, et décision finale validée par une personne (art. 22).

## Liens avec le Lot 2

- **Tables partagées.** Les tables `recrutement_offres` et `recrutement_candidatures` sont un socle minimal. Le Lot 2 les enrichit sans les remplacer.
- **Champs de prime.** Le montant affiché vient de `prime_montants` ; `prime_eligible`, `prime_montant_prevu` et `prime_note` restent des champs d'information hérités. Aucun versement n'est déclenché par l'application.
- **Lien vers le salarié à l'origine.** Une candidature issue d'une cooptation garde `id_cooptation` et `id_coopteur`.
- **Indicateurs.** Le tableau de bord du Lot 2 (`donnees/tableauBord.ts`) compte les cooptations et les recrutements issus de la cooptation (L2-T01).
- **Hors périmètre.** La conversion d'un candidat recruté en salarié de `public.collaborateurs` relève d'un futur workflow dans `src/workflows/`.

# Lot 2 – Pilotage du recrutement (EB v0.4) : paramétrage et points « À VALIDER »

Migration `supabase/migrations/0026_recrutement_pilotage.sql` (rejouable). Les paramètres sont dans
`public.recrutement_parametres` et se modifient en SQL ; une valeur absente ou mal formée retombe sur la valeur
par défaut sûre de `donnees/parametresPilotage.ts`.

| Clé | Défaut | À VALIDER | Effet |
| --- | --- | --- | --- |
| `circuit_validation` | `"RH"` | n° 1 (circuit, cas du DG) | `RH` : tout membre de l'équipe recrutement valide. `RESPONSABLE_RH` : le chargé propose (« En attente de validation »), seul le responsable RH valide. Personne ne décide de sa propre demande (cas du directeur général : sa demande est traitée par l'équipe RH comme les autres). |
| `perimetre_charge` (Lot 1) | `"GLOBAL"` | n° 2 (vision globale ou portefeuille) | `PORTEFEUILLE` : un chargé voit les demandes, offres et candidatures qui lui sont affectées ou non affectées ; tableau de bord forcé sur son portefeuille. |
| `acces_manager_candidatures` | `"LIMITE"` | n° 7 (accès du manager, nombre de clics) | `LIMITE` : identité, coordonnées, CV et lettre des candidatures de son périmètre, sans commentaire interne, évaluation ni motif de refus. `AUCUN` : état du recrutement seulement. |
| `avis_manager_entretien` | `false` | n° 3 (rôle du manager dans les entretiens, L2-M05) | `true` : le manager intervenant saisit son avis et son évaluation dans l'outil. |
| `seuil_demande_jours` | `5` | L2-D05 | Demande envoyée non décidée depuis N jours : « En retard ». |
| `seuil_processus_jours` | `10` | L2-D05 | Processus ou candidature sans action depuis N jours : « Bloqué ». |
| `pj_taille_max_ko` | `900` | Recette Lot 2 | Taille cumulée des pièces jointes envoyées en une fois (plafond technique 950 Ko, limite d'envoi des actions serveur à 1 Mo). |
| `pj_max_par_objet` | `10` | Recette Lot 2 | Nombre maximal de pièces jointes par demande, offre ou candidature. |
| `pj_formats` | PDF, DOCX, XLSX, PNG, JPG | Recette Lot 2 | Formats acceptés, vérifiés sur le contenu réel du fichier. |
| `retention_candidatures_mois` | `24` | n° 5 (RGPD) | Candidatures sans contact depuis N mois, quel que soit leur statut : anonymisées, documents et commentaires supprimés (`recrutement_anonymiser_candidatures()`, déclenchée une fois par jour après l'ouverture de l'écran production, planifiable avec pg_cron ; exclues des listes et fiches dès l'échéance). |
| `information_candidat` | texte | n° 5 | Mention d'information, à attester à la saisie manuelle d'une candidature. |
| `motifs_refus_candidature` | 8 motifs | L2-C06 | Liste normalisée des motifs de refus ; « Autre » exige une précision. |

## Règles appliquées

- **Périmètre manager.** Le manager et tous les salariés rattachés directement ou non via `collaborateurs.id_manager`, calculé en base à chaque requête (`donnees/perimetre.ts`). Est manager toute personne ayant un collaborateur présent rattaché ou le profil `MANAGER`. Brouillons visibles de leur seul auteur.
- **Statuts des demandes.** Brouillon → Soumise → (En cours d'analyse RH) → (En attente de validation) → Validée ou Refusée ; « En attente de complément » et « Refusée » reviennent au manager, qui répond (obligatoire) et renvoie. Refus et complément exigent un commentaire visible du manager.
- **Offres.** Brouillon → Publiée ⇄ Suspendue → Clôturée (un brouillon peut être clôturé pour abandon). Création préremplie depuis une demande validée ; sans demande, exception ouverte à toute l'équipe recrutement, motivée et tracée. Les offres antérieures au Lot 2 sont marquées « exception de reprise ». Suspendre ou clôturer retire automatiquement l'offre de la cooptation (déclencheur du Lot 1).
- **Candidatures.** Étapes : Candidature reçue → Présélection RH → Entretien RH → Entretien manager → Entretien complémentaire (facultatif) → Décision finale → Proposition d'embauche → Recrutement finalisé ou Candidature refusée. Tout changement est historisé ; un retour en arrière exige un commentaire. Les anciens codes du Lot 1 ont été repris (Nouvelle → Reçue, En cours → Présélection, Recrutée → Finalisée ; Directe → Site carrière, Jobboard → Plateforme, Autre → Saisie manuelle).
- **Doublons.** Même e-mail ou mêmes prénom et nom : alerte non bloquante à la création, repérage dans la liste, fusion qui transfère documents, commentaires, entretiens et lien de cooptation sans rien supprimer.
- **Notifications** (`donnees/notificationsPilotage.ts`, via `creerAlerte`) : accusé de réception et nouvelle demande, décision et complément, affectation, proposition au responsable, offre publiée ou recrutement clôturé (manager du poste), nouvelle candidature ou doublon (chargé, sinon équipe RH), étape qui attend le manager, entretien programmé (intervenants). Jamais de donnée personnelle de candidat dans une alerte manager.
- **Traçabilité.** `recrutement_historique` (objets DEMANDE, OFFRE, CANDIDATURE, EXPORT) : auteur, date, ancienne et nouvelle valeur, commentaire ; consultations de fiche (demande, candidature, y compris par un manager) et de document tracées ; contenu des commentaires internes et évaluations jamais recopié.

## Points d'extension

- **Lot 3.** L'analyse de compatibilité interne n'est plus lancée depuis le traitement d'une demande (recette Lot 2) : elle sera un outil à part. La table `recrutement_analyses_compatibilite` est conservée (historique), plus rien ne l'alimente.
- **Site carrière et plateformes.** Aucun connecteur : l'offre porte l'intention de diffusion (`diffusion_site_carriere`, `diffusion_plateformes`) et les candidatures leur origine (`source`, `plateforme`). Un futur connecteur insérera des candidatures `SITE_CARRIERE` ou `PLATEFORME`.
- **Recherche globale.** `rechercherRecrutement` (exporté par `index.ts`) renvoie demandes, offres et candidatures selon les droits ; en attendant une recherche globale du socle, le module affiche sa propre zone de recherche.
- **Hors périmètre.** Gestion financière de la prime, contrats, paie, intégration du salarié recruté.

# Recette du Lot 2 : corrections et évolutions

Migration `supabase/migrations/0031_recrutement_recette_lot2.sql` (rejouable).

## Navigation de l'équipe recrutement

Plus de bascule « Écran salarié / Écran production ». Une seule page, deux onglets principaux :

| Onglet | Sous-onglets |
| --- | --- |
| Cooptation | Cooptations reçues · Offres à coopter · Mes cooptations (· Suivi de mon équipe si manager de poste) |
| Pilotage recrutement | Vue d'ensemble (actions rapides, 5 KPI, demandes à traiter, processus en retard) · Demandes · Offres · Candidatures · Indicateurs (· Mon équipe si manager) |

Les adresses existantes (`?vue=production&onglet=…`, `?onglet=…`) restent valables : liens des alertes et favoris
ouvrent le bon onglet (`lireVue` dans `composants/EspaceRecruteur.tsx`). Managers et collaborateurs gardent leur écran.

## Pièces jointes

| Objet | Ajout | Consultation | Suppression |
| --- | --- | --- | --- |
| Demande | Équipe recrutement ; auteur de la demande tant qu'elle est modifiable (brouillon, complément, refusée) | Manager du périmètre et équipe recrutement | Équipe recrutement ; auteur du fichier tant que la demande est modifiable |
| Offre | Équipe recrutement | Équipe recrutement | Équipe recrutement |
| Candidature | Équipe recrutement | Équipe recrutement ; manager du périmètre (CV et lettre seulement) | Équipe recrutement |

Fichiers stockés en base (`recrutement_pieces_jointes`, `recrutement_documents` pour les candidatures), jamais exposés
par une adresse publique ; droits recalculés à chaque appel ; ajouts, suppressions et consultations tracés.

# Visite guidée (lecture seule)

- Bouton « Visite guidée » en haut de chaque écran (`composants/VisiteGuidee.tsx`, `etatVisite.ts`) ; textes et étapes dans
  `donnees/fichesUtilisation.ts` (miroir : `docs/FICHES_UTILISATION_RECRUTEMENT.md`), filtrés par les droits de `lireAcces`.
- Les écrans ouverts par la visite portent `visite=1` : la purge RGPD de l'écran de pilotage n'est pas jouée.
- Les fiches dont la consultation est tracée (`tracerConsultation`) ne sont jamais ouvertes par la visite. Lancée depuis l'une d'elles,
  ou depuis un écran propre à un élément, elle y reste. Même règle avec une saisie non enregistrée (`data-saisie-en-cours`).
