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

Ont accès à l'écran production et à la bascule :

- les salariés au profil `RH_ADMIN` ;
- les salariés inscrits dans `recrutement_equipe`.

Un `RH_ADMIN` absent de `recrutement_equipe` est traité comme `RESPONSABLE`.

```sql
insert into public.recrutement_equipe (id_collaborateur, role) values (1011, 'CHARGE');
```

## Statuts et archives (recette C-09, C-10, C-35 à C-38)

- **Une seule liste de statuts** : Reçue, Étudiée, Retenue, Non retenue. Retenue ou Non retenue clôture le recrutement (« Recrutement clôturé » n'est plus un statut RH). « Non retenue » exige un motif ; « Retenue » accepte une date de prise de poste. Un retour en arrière, ou une sortie des archives, exige un commentaire.
- **Un seul bouton « Enregistrer »** côté RH : statut et évaluation confidentielle sont enregistrés ensemble.
- **Message de décision** : à la clôture, le RH rédige un message obligatoire pour le salarié à l'origine. Il part dans « Mes échanges » (notification « Recrutement clôturé », signée du RH) et reste visible sur la fiche (`message_coopteur`, `message_envoye_le`, `message_envoye_par`).
- **Archives** : Retenue et Non retenue sont des statuts finaux. La cooptation quitte la liste « En cours » (écran production, « Mes cooptations », « Suivi de mon équipe ») et passe dans « Archives » (`?archive=1`). L'export reprend en cours et archives.
- **Visibilité du statut** : seuls le profil recrutement et le manager du poste (`recrutement_offres.id_manager`, onglet « Suivi de mon équipe ») voient le statut. Le salarié à l'origine voit seulement « En cours de traitement » ou « Recrutement clôturé », et reçoit le message de décision du RH quand la cooptation part en archive.
- **Manager du poste** : renseigné par défaut avec le manager du service (migration 0024), modifiable par le responsable RH dans l'onglet Offres.
- **Rafraîchissement** : les écrans salarié se relisent toutes les 15 secondes et au retour sur l'onglet ou la fenêtre.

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
- **RGPD.** La fonction `recrutement_anonymiser_cooptations()` anonymise les cooptations sans contact depuis `retention_mois` et supprime leur CV. Elle est appelée à chaque ouverture de l'écran production et peut aussi être planifiée avec pg_cron.

## Liens avec le Lot 2

- **Tables partagées.** Les tables `recrutement_offres` et `recrutement_candidatures` sont un socle minimal. Le Lot 2 les enrichit sans les remplacer.
- **Champs de prime.** Le montant affiché vient de `prime_montants` ; `prime_eligible`, `prime_montant_prevu` et `prime_note` restent des champs d'information hérités. Aucun versement n'est déclenché par l'application.
- **Lien vers le salarié à l'origine.** Une candidature issue d'une cooptation garde `id_cooptation` et `id_coopteur`.
- **Indicateurs.** `lireIndicateurs` (`donnees/cooptations.ts`) fournit les indicateurs repris par le tableau de bord du Lot 2 (L2-T01).
- **Hors périmètre.** La conversion d'un candidat recruté en salarié de `public.collaborateurs` relève d'un futur workflow dans `src/workflows/`.
