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

## Module GTA (absences et congés)

Code : `src/modules/gta/`, route `/gta`. Le module lit les salariés, leur manager et leurs soldes CP et RTT dans la
table centrale `public.collaborateurs`.

### Simplification assumée : congés payés décomptés en jours ouvrés

Le Code du travail (art. L3141-3) fixe l'acquisition des congés payés à **2,5 jours ouvrables par mois** de travail
effectif, soit 30 jours ouvrables par an : du lundi au samedi, hors dimanches et jours fériés.

Leonida SIRH fait un choix volontaire et assumé : tous les compteurs (CP, RTT / JDR, CET) sont **décomptés en jours
ouvrés**, c'est-à-dire du lundi au vendredi, hors week-ends et hors jours fériés français. Les ponts et fermetures
d'entreprise saisis dans l'Espace Paramétrage sont eux aussi exclus.

- Les 11 jours fériés légaux de France métropolitaine sont calculés automatiquement, y compris Pâques, l'Ascension et
  la Pentecôte (`src/modules/gta/donnees/calendrier.ts`).
- Les demi-journées comptent pour 0,5 jour.
- Les soldes `solde_cp` et `solde_rtt` de la table centrale sont lus comme des jours ouvrés, sans conversion.
  L'équivalent légal en jours ouvrés est d'environ 2,08 jours par mois, soit 25 jours par an : 5 semaines dans les deux
  modes de calcul.
- Le samedi n'est jamais décompté. La règle des jours ouvrables (un samedi compté dans une semaine de congés)
  n'est pas reproduite.
- Le solde n'est débité qu'à la validation par le manager ou par RH / Admin. Une demande en attente est seulement
  retirée du solde « disponible » affiché, pour bloquer une nouvelle demande qui dépasserait le solde.

Ce décompte en jours ouvrés est une pratique courante en entreprise. Il reste conforme au droit tant
que le salarié obtient au moins autant de jours de congé qu'avec le calcul en jours ouvrables.

### Tableau de bord Manager (Espace Expert, `/gta?onglet=expert`)

En haut de l'Espace Expert, quelle que soit la rubrique :

- **Qui est absent cette semaine ?** Absences et télétravail validés ou en attente, du lundi au vendredi, par
  demi-journée. Le week-end, l'encart montre la semaine suivante.
- **Soldes moyens CP et RTT** du périmètre, hors stagiaires et freelances. La moyenne RTT ne porte que sur les
  salariés qui ont des droits RTT / JDR.

La rubrique « Variables & soldes » affiche, pour chaque collaborateur, une colonne **Total absences (j)** sur le mois
sélectionné : jours ouvrés d'absence validés, tous motifs confondus, hors télétravail et heures supplémentaires.
Un manager ne voit que ses subordonnés directs (`id_manager`). RH_ADMIN voit toute l'entreprise.
