# Workflows

Flux transverses explicites entre deux modules. Un workflow importe les modules uniquement par
leur `index.ts`.

- `briques-adp.ts` : sections de l'Administration du personnel (suivi des tickets et des documents, import en masse)
  affichées par les modules Communication et Vue globale ; les données et les contrôles restent dans l'ADP.
- `jours-ouvres.ts` : calendrier de la GTA, pour reporter une fin de période d'essai au jour ouvré suivant (ADP).
- `integration.ts` : période d'essai (ADP) et jours ouvrés (GTA) lus par le suivi d'intégration du module Parcours.
- `documents-contractuels.ts` : modèle Word actif (Paramétrage) fusionné et converti en PDF pour les contrats, avenants et certificats de travail de l'ADP.
- `certificat-travail.ts` : certificat de travail rangé dans les documents du salarié (ADP) à sa sortie ou avant le terme de son contrat (Parcours).
- `suivi-signature.ts` : génération et suivi de signature des contrats et avenants (ADP), affichés par le module Parcours.
- `mon-espace.ts` : checklist d'intégration du salarié connecté (Parcours), affichée dans « Mon dossier » (ADP).
- `rendez-vous-planning.ts` : entretiens de période d'essai et journée d'intégration (Parcours), affichés dans « Mon planning » (GTA).
- `variables-mensuelles.ts` : récapitulatif mensuel des variables, calculé par la GTA (tables et droits compris), affiché et exporté par la
  Vue globale (toute l'entreprise pour les RH, équipe directe pour un manager).
- `indicateurs-globaux.ts` : totaux de toute l'entreprise, sans nom, fournis par la GTA, le Recrutement, la Formation et les Entretiens au
  tableau de bord de la Vue globale ; chaque module garde ses calculs et revérifie le droit au tableau de bord.
- `droits-recherche.ts` : droits que la Formation et le Recrutement calculent en base, lus par la recherche globale (Ctrl + K)
  à son ouverture (`GET /api/recherche/droits`).
- `assistant.ts` : réponses de l'assistant (`POST /api/assistant`), avec les droits du compte effectif relus en base par chaque module.
- `assistant-fiches.ts` : base de connaissances de l'assistant, réunie depuis les fiches d'utilisation du socle et des modules.
