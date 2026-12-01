# Règle impérative

> Architecture modulaire stricte : Chaque onglet/module est isolé dans `src/modules/<nom-du-module>/`. À chaque nouveau prompt, interviens UNIQUEMENT dans le ou les dossiers de modules explicitement mentionnés par l'utilisateur. Ne modifie jamais les autres dossiers de modules existants, sauf pour enregistrer l'entrée du menu ou un workflow explicite. Ne fais JAMAIS de git push automatique : attends toujours la validation locale de l'utilisateur.

## Structure

- `src/core/` : socle commun uniquement (`db`, `auth`, `navigation`, `home`). Ne dépend d'aucun module.
- `src/modules/<nom>/` : un module hermétique par onglet. Il n'importe que lui-même, `src/core/` et `src/workflows/`.
  Son `index.ts` est sa seule porte d'entrée.
- `src/workflows/` : flux explicites reliant deux modules, via leurs `index.ts`.
- `src/app/` : routes imposées par Next.js, réduites à des réexports. Aucune logique ici.

`npm run lint` échoue si un import viole ces règles (`eslint-cloisonnement.mjs`).

## Ajouter un module

1. Créer `src/modules/<nom>/` avec son `index.ts`.
2. Créer la route dans `src/app/(app)/<route>/`, qui réexporte depuis `@/modules/<nom>`.
3. Ajouter l'entrée du menu dans `src/core/navigation/menu.ts`.
4. Vérifier l'identité et le rôle (`@/core/auth/session`) dans chaque lecture et écriture du module.

@AGENTS.md
