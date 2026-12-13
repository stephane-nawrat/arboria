# arboria

Les arbres de Provence : 
photographier une feuille, identifier l'espèce, la partager sur une carte commune.

Application web pensée pour le téléphone, conçue et développée par Stéphane Nawrat. 

## État

**Étape 1 · Socle** en cours : l'appli démarre, lit sa base de données (PostgreSQL + PostGIS), et chaque changement est vérifié par la CI (mise en forme, ESLint, types, tests unitaires, build, tests de bout en bout).

Prochaine étape : le parcours minimal (photo → identification → fiche → point sur la carte).

## Pile technique

| Domaine       | Outils                                                   |
| ------------- | -------------------------------------------------------- |
| Application   | Next.js 16 (App Router), React 19, TypeScript            |
| Interface     | Tailwind CSS v4, shadcn/ui (style vega), icônes Phosphor |
| Données       | PostgreSQL 18 + PostGIS 3.7 (Docker), Drizzle ORM        |
| Tests         | Vitest (unitaires), Playwright (bout en bout)            |
| Qualité       | ESLint, Prettier, GitHub Actions, Dependabot             |
| Environnement | Node.js 26 LTS (`.nvmrc`)                                |

## Lancer le projet en local

**Prérequis :** [nvm](https://github.com/nvm-sh/nvm) et Docker.

```bash
nvm install                       # installe la version de Node du .nvmrc
npm ci                            # installe les dépendances du package-lock.json
cp .env.example .env.local        # puis remplir .env.local (jamais commité)
npm run db:up                     # démarre PostgreSQL + PostGIS
npm run db:migrate                # crée les tables
npm run dev                       # http://localhost:3000
```

## Commandes utiles

| Commande                                  | Rôle                                                                |
| ----------------------------------------- | ------------------------------------------------------------------- |
| `npm run dev`                             | Lancer l'appli en développement                                     |
| `npm run lint`                            | Vérifier le code (ESLint)                                           |
| `npm run format` / `npm run format:check` | Mettre en forme / vérifier la mise en forme (Prettier)              |
| `npm run db:up` / `npm run db:down`       | Démarrer / arrêter la base (`down` garde les données)               |
| `npm run db:generate`                     | Générer une migration à partir du schéma                            |
| `npm run db:migrate`                      | Appliquer les migrations en attente                                 |
| `npm test`                                | Tests unitaires (Vitest) ; `npm test -- --run` pour un seul passage |
| `npm run test:e2e`                        | Tests de bout en bout (Playwright) ; la base doit tourner           |

## Documentation

- [Architecture](docs/Architecture.md) : les pièces de l'appli et leurs liens
- [Données](docs/Données.md) : les tables et leurs règles
- [Conventions](docs/Conventions.md) : organisation du code, nommage, tests, commits
- [AGENTS.md](AGENTS.md) : règles de travail avec un assistant IA

## Licence

À définir. En attendant, tous droits réservés.
