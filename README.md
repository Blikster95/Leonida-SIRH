# Leonida SIRH

Next.js (App Router, TypeScript, Tailwind CSS) et PostgreSQL sur Supabase.

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run db:check` | Teste la connexion (lecture seule) |
| `npm run db:migrate` | Applique `supabase/migrations` |
| `npm run db:import` | Importe `BDD.xlsx` sans écraser l'existant |
| `npm run db:comptes` | Crée les comptes manquants (`-- --reinitialiser` : réapplique le mot de passe commun à tous) |
| `npm run db:verify` | Compare la base au fichier Excel |
| `npm run test:securite` | Tente de contourner les droits (après `npm run build`) |

## Variables d'environnement

| Variable | Rôle | Vercel |
| --- | --- | --- |
| `DATABASE_URL` | Transaction Pooler Supabase (port 6543) | obligatoire |
| `SESSION_SECRET` | Signature des sessions, 32 caractères minimum | obligatoire |
| `MOT_DE_PASSE_COMMUN` | Lu uniquement par les scripts de comptes et de test | ne pas définir |
| `DEMO_LOGIN` | Connexion rapide sans code, ignorée sur Vercel | ne pas définir |

## Droits d'accès

La règle est appliquée dans chaque requête SQL de
`src/modules/administration-personnel/donnees/collaborateurs.ts` : RH_ADMIN voit tout,
MANAGER se voit et voit ses subordonnés directs, COLLABORATEUR ne voit que soi. Toute nouvelle
lecture ou écriture doit passer par ce fichier.
