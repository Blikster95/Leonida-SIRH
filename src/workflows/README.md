# Workflows

Flux transverses explicites entre deux modules. Un workflow importe les modules uniquement par
leur `index.ts`.

- `briques-adp.ts` : sections de l'Administration du personnel (suivi des tickets et des documents, import en masse)
  affichées par les modules Communication et Vue globale ; les données et les contrôles restent dans l'ADP.
- `droits-recherche.ts` : droits que la Formation et le Recrutement calculent en base, lus par la recherche globale (Ctrl + K)
  à son ouverture (`GET /api/recherche/droits`).
