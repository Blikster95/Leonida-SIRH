# Workflows

Flux transverses explicites entre deux modules. Un workflow importe les modules uniquement par
leur `index.ts`.

- `briques-adp.ts` : sections de l'Administration du personnel (suivi des tickets et des documents, import en masse)
  affichées par les modules Communication et Vue globale ; les données et les contrôles restent dans l'ADP.
- `variables-mensuelles.ts` : récapitulatif mensuel des variables, calculé par la GTA (tables et droits compris), affiché et exporté par la
  Vue globale.
- `droits-recherche.ts` : droits que la Formation et le Recrutement calculent en base, lus par la recherche globale (Ctrl + K)
  à son ouverture (`GET /api/recherche/droits`).
- `assistant.ts` : réponses de l'assistant (`POST /api/assistant`), avec les droits du compte effectif relus en base par chaque module.
- `assistant-fiches.ts` : base de connaissances de l'assistant, réunie depuis les fiches d'utilisation du socle et des modules.
