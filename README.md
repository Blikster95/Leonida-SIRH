# Leonida SIRH

Next.js (App Router, TypeScript, Tailwind CSS) et PostgreSQL sur Supabase.

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run db:check` | Teste la connexion (lecture seule) |
| `npm run db:migrate` | Applique `supabase/migrations` |
| `npm run db:import` | Importe `BDD.xlsx` sans écraser l'existant |
| `npm run db:verify` | Compare la base au fichier Excel |

Les variables d'environnement sont dans `.env.local` (jamais versionné).

**Tant que l'authentification n'existe pas, ne pas déployer publiquement** : toute personne
ayant l'URL verrait les dossiers et les salaires. Sur Vercel, `DATABASE_URL` devra utiliser le
pooler Supabase (la connexion directe est en IPv6, non prise en charge par Vercel).
