# Conventions — arboria

Les règles d'écriture du code. L'architecture dit comment le projet est structuré ; les conventions disent comment on écrit dedans.
Construit section par section. Une section n'est écrite qu'une fois validée.

## 1. Langues

- **Tout est nommé en anglais, selon les conventions standard** : tables, colonnes, fonctions, variables, types, fichiers, dossiers, routes, branches.
- Interface en français : tous les textes affichés, messages d'erreur compris.
- Documentation en français : ces notes, les commentaires du code.
- Commits en anglais (format Conventional Commits).

### Glossaire

| Français                                | Code                                            |
| --------------------------------------- | ----------------------------------------------- |
| arbre                                   | `tree`                                          |
| visite                                  | `visit`                                         |
| photo                                   | `photo`                                         |
| avis, identification                    | `identification`                                |
| espèce                                  | `species`                                       |
| propriétaire                            | `owner`                                         |
| collection                              | `collection`                                    |
| organe (feuille, fleur, fruit, écorce)  | `organ` (`leaf`, `flower`, `fruit`, `bark`)     |
| décision (acceptée, corrigée, inconnue) | `decision` (`accepted`, `corrected`, `unknown`) |
| code lisible                            | `code` (`ARB-0001`)                             |
| position                                | `location`                                      |

## 2. Nommage

| Quoi                      | Style                                          | Exemple                                   |
| ------------------------- | ---------------------------------------------- | ----------------------------------------- |
| Tables                    | snake_case, au pluriel                         | `trees`, `collection_trees`               |
| Colonnes                  | snake_case                                     | `confirmed_species_gbif_id`               |
| Clés étrangères           | `<entité>_id`                                  | `tree_id`, `owner_id`                     |
| Dates                     | suffixe `_at`                                  | `created_at`, `decided_at`                |
| Booléens                  | préfixe `is_`                                  | `is_favorites`                            |
| Variables et fonctions    | camelCase ; une fonction commence par un verbe | `createVisit()`, `findNearbyTrees()`      |
| Types et composants React | PascalCase                                     | `Tree`, `TreeCard`                        |
| Constantes                | UPPER_SNAKE_CASE                               | `MAX_PHOTO_BYTES`                         |
| Fichiers et dossiers      | kebab-case                                     | `tree-card.tsx`, `find-nearby-trees.ts`   |
| Routes de l'API           | au pluriel, kebab-case                         | `/api/trees`, `/api/visits/[id]/decision` |
| Variables d'environnement | UPPER_SNAKE_CASE                               | `DATABASE_URL`, `PLANTNET_API_KEY`        |

- Drizzle fait le lien entre les deux mondes : camelCase dans le code TypeScript, snake_case dans la base (option `casing: "snake_case"`).
- Pas d'abréviations obscures : `visit`, pas `vst` ; `species`, pas `sp`.

## 3. Dossiers

Organisation hybride : **par couche au premier niveau** de `src/` (entrée, interface, partagé, back), **par sujet à l'intérieur**. Les modules du back reprennent ceux de l'architecture (voir Architecture, section 2). Next.js n'impose rien ; seuls `app/` et `proxy.ts` ont un nom et une place fixés par Next.

Légende : ✅ existe · 🔜 viendra à une étape connue · 💤 seulement si le besoin apparaît.

```text
arboria/
├── src/
│   ├── app/                    ✅ ENTRÉE — pages et routes de l'API (Next.js)
│   │   ├── identify/           ✅ onglet Identifier : photo, résultat, fiche créée
│   │   │   ├── _components/    ✅ les écrans (flux, résultat, fiche créée)
│   │   │   └── _lib/           ✅ sans interface : compression, GPS, envois à l'API
│   │   ├── map/                ✅ onglet Carte (Leaflet, OpenStreetMap)
│   │   │   ├── _components/    ✅ la carte (navigateur seulement) et son chargeur
│   │   │   └── _lib/           ✅ sans interface : vue initiale, texte des bulles
│   │   ├── history/            🔜 onglet Historique
│   │   ├── collections/        🔜 onglet Collections
│   │   ├── settings/           🔜 paramètres
│   │   ├── trees/[code]/       ✅ fiche d'un arbre (/trees/ARB-0001), et « Arbre introuvable »
│   │   └── api/                ✅ routes de l'API : valident (zod), puis appellent server/
│   │       ├── _shared/        ✅ outils des routes (cookie du propriétaire) ; « _ » = pas une adresse
│   │       ├── observations/   ✅ POST : la photo et la position
│   │       └── visits/[id]/decision/ ✅ POST : la réponse à l'écran « résultat »
│   ├── components/             ✅ INTERFACE — serveur ou client, réutilisable
│   │   ├── ui/                 ✅ composants shadcn/ui (générés, peu modifiés)
│   │   └── trees/ …            🔜 composants d'arboria, par sujet (tree-card.tsx…)
│   ├── hooks/                  💤 hooks React (forcément côté client)
│   ├── lib/                    ✅ PARTAGÉ — outils sans secret (cn, formats, limites des photos, schémas zod partagés)
│   ├── server/                 ✅ BACK — jamais envoyé au navigateur
│   │   ├── env.ts              ✅ variables d'environnement, vérifiées au démarrage
│   │   ├── domain/             ✅ règles métier : fiche, code ARB-, même arbre, quotas
│   │   ├── identification/     ✅ identify() : un fichier par moteur (plantnet.ts…), un format de réponse commun
│   │   ├── repository/         ✅ seul accès à la base (Data Access Layer) : schéma Drizzle, requêtes
│   │   ├── storage/            ✅ seul accès aux photos
│   │   └── owner/              ✅ propriétaire anonyme du téléphone
│   └── proxy.ts                💤 code exécuté avant chaque requête (ex-middleware, Next 16)
├── public/                     🔜 fichiers servis tels quels (icônes, manifeste PWA)
├── drizzle/                    ✅ migrations SQL générées par Drizzle
├── tests/e2e/                  ✅ tests de bout en bout (Playwright)
├── docs/                       ✅ architecture, données, conventions
├── .github/                    ✅ CI et Dependabot
└── docker-compose.yml          ✅ PostgreSQL + PostGIS
```

**Ranger un fichier : quatre questions, dans l'ordre.**

1. Est-ce une adresse (page, route d'API) ? → `app/`
   Une route : `route.ts` tient en une ligne ; sa logique va dans un fichier voisin `post-….ts`. Un dossier qui commence par `_` n'est pas une adresse (dossier privé de Next.js).
2. Est-ce de l'interface (ce qu'on voit, ce qu'on clique) ? → `components/`, ou `app/…/_components/` si une seule page l'utilise
   Le code sans interface mais propre à une seule page (compression, GPS, envois) va dans `app/…/_lib/` ; s'il sert aux deux côtés, dans `lib/` (question 4).
3. Touche-t-il la base, les photos, Pl@ntNet, un secret, ou applique-t-il une règle d'arboria ? → `server/`, dans le module qui correspond
4. Est-ce un petit outil sans secret, utile aux deux côtés ? → `lib/`

Si aucune réponse ne colle, il manque peut-être un rôle : on en parle avant de créer un dossier.

- Une page ne contient pas de règle métier : elle appelle `server/domain/`.
- `components/` n'importe jamais `server/` : un composant reçoit ses données d'une page ou d'une route.
- Chaque fichier de `server/` commence par `import "server-only"` (géré par Next, sans installation) : le build échoue s'il est importé côté client.
- Seul `server/` lit `process.env` (les secrets), à travers `server/env.ts`.
- `identification/`, `repository/` et `storage/` ne s'importent jamais entre eux.
- Pas de dossier `client/` : dans Next.js, l'interface est rendue côté serveur ou côté client ; `components/` couvre les deux. Pas de dossier `data/` : trop vague, `repository/` dit ce qui est permis.
- Peu de profondeur : trois ou quatre niveaux au maximum.
- **Découper à l'intérieur d'un module quand il grossit** (surtout `domain/`) : un fichier par notion métier (`domain/trees.ts`, `domain/visits.ts`, `domain/collections.ts`), puis un sous-dossier par notion si un fichier devient trop long. Les noms suivent le tableau des termes ci-dessus.
- **Pas de module ni de fichier pour un besoin hypothétique** (YAGNI) : un module s'ajoute le jour où un vrai besoin apparaît (par exemple `billing/` pour un abonnement).
- Les fichiers secrets (`.env.local`) restent à la racine et ne sont jamais commités.

## 4. Git

- **Commits en anglais**, au format Conventional Commits avec un périmètre : `type(périmètre): verbe à l'impératif`, court.
  - Types (liste de `@commitlint/config-conventional`) : `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`.
  - Périmètre (facultatif) : le module touché (`domain`, `repository`, `storage`, `identification`, `owner`, `schema`, `ui`, `deps`) ou la notion (`trees`, `visits`, `species`, `identifications`, `collections`, `map`).
  - Exemples : `feat(map): add scope switch`, `build(deps): pin typescript to 6.0.3`, `ci: add lint and test workflow`.
  - Sources : https://www.conventionalcommits.org/fr/v1.0.0/ et `@commitlint/config-conventional`.
- **Un commit = une modification cohérente.** On committe souvent.
- **Aucune mention d'outil d'IA dans les commits ni dans les Pull Requests** (pas de « Co-Authored-By », pas de « Generated with… »). Je suis l'auteur du projet.
- **Une branche par bloc de travail** (une étape du planning en compte plusieurs), en anglais, préfixée par le type de travail (comme les commits) : `feat/owner-identification`, `feat/api`, `docs/close-foundation`… Une branche courte donne une Pull Request courte, facile à relire.
- **Pas de push direct sur `main`** : tout passe par une Pull Request, avec la CI verte (imposé par le ruleset GitHub `Protect main`).
- **Je garde le contrôle** : je décide moi-même de chaque commit, push, Pull Request et fusion.
- **Un tag annoté par étape terminée** : `v0.<étape>.0`, posé sur le commit de fusion qui clôt l'étape, puis poussé (`git tag -a v0.2.0 <commit> -m "Step 2: minimal flow"`, puis `git push origin v0.2.0`). On revient à une étape avec `git switch --detach v0.<étape>.0`.

### Rythme d'un bloc

1. Créer la branche depuis `main` à jour.
2. Coder avec les tests.
3. Lancer tous les tests, puis ouvrir la Pull Request.
4. La CI repasse les tests ; je relis.
5. Fusionner, puis vérifier sur `main`.

## 5. Tests

| Moment                    | Ce qui se passe                                                                 | Qui le lance     |
| ------------------------- | ------------------------------------------------------------------------------- | ---------------- |
| 1. Pendant que je code    | Le test s'écrit avec la fonction ; Vitest relance les tests à chaque sauvegarde | Moi, sur mon Mac |
| 2. Avant la Pull Request  | Tous les tests, en une commande                                                 | Moi, sur mon Mac |
| 3. À chaque Pull Request  | GitHub Actions relance tous les tests ; si un test échoue, on ne fusionne pas   | Automatique (CI) |
| 4. Après la mise en ligne | Test rapide du parcours en ligne, puis essai sur mon téléphone                  | Moi              |

- **Tests unitaires** (Vitest) : à côté du fichier testé, avec le suffixe `.test.ts` (`find-nearby-trees.test.ts`).
- **Tests de bout en bout** (Playwright) : dans `tests/e2e/`, un fichier par parcours (`identify-flow.spec.ts`).
- Les tests ne parlent jamais au vrai Pl@ntNet : on utilise une réponse enregistrée, pour des tests rapides, gratuits et stables.
- Les tests ne touchent jamais la base de développement : ceux qui écrivent en base utilisent `arboria_test` (variable `TEST_DATABASE_URL`, son nom doit finir par `_test`). (Une séquence consommée par un test ne revient pas en arrière, même après un `rollback`.)
- Un test qui écrit en base commence par `resetDatabase()` : chaque test part d'une base vide. Les fichiers de test passent l'un après l'autre (`fileParallelism: false`), car ils partagent cette base.
- Les doublures passent par un paramètre, pas par une astuce : `services` pour l'archiviste (Pl@ntNet, dossier des photos), `executor` pour les fonctions de `repository`. Les photos des tests vont dans un dossier temporaire, jamais dans `data/photos`.
- Les routes de l'API se testent en appelant directement leur fonction (`handlePost…`) avec un vrai `NextRequest`, sans lancer de serveur.
- Le code du navigateur se teste en sortant la logique de l'interface : fonctions pures (`fitWithin`, `formatScore`) ou qui reçoivent leur `fetch` (`sendObservation`). Node n'a ni `canvas` ni GPS : les écrans se vérifient à la main, puis avec Playwright.
- Chaque outil ne lance que ses fichiers : Vitest `src/**/*.test.ts`, Playwright `tests/e2e/*.spec.ts`.

Les tests de bout en bout tournent dans un monde isolé, que `playwright.config.ts` démarre et arrête lui-même :

- **L'appli de production** sur le port 3100 (sur le Mac : `next build` puis `next start` ; en CI : `next start`, le build est déjà fait). Le serveur de développement (port 3000) n'est pas touché.
- **Un faux Pl@ntNet** (`tests/e2e/fake-plantnet.mts`) sur le port 3101, seulement sur `127.0.0.1` : il renvoie la réponse enregistrée, et refuse une requête sans clé, sans `lang=fr` ou sans photo.
- **Ses propres variables**, qui passent avant `.env.local` : `DATABASE_URL` = la base `arboria_test`, `PLANTNET_URL` = le faux Pl@ntNet (seule une adresse vers `localhost` est acceptée), une fausse clé, un dossier photos temporaire. Sans `TEST_DATABASE_URL`, la config s'arrête.
- **La base n'est pas vidée** : un test suit ses propres données (le code `ARB-` qu'il vient de créer), jamais « le premier élément venu ». Ne pas lancer Vitest en même temps : il vide `arboria_test`.
- **La photo est fabriquée en mémoire** (`sharp`) : pas de fichier binaire dans le dépôt.
- **Un seul crochet de test dans l'appli** : l'attribut `data-code` sur chaque point de la carte (les dessins de Leaflet n'ont pas de nom).

## 6. Qualité

| Outil                   | Rôle                                            |
| ----------------------- | ----------------------------------------------- |
| TypeScript, mode strict | Repère les erreurs de types avant l'exécution   |
| ESLint                  | Repère les erreurs et les mauvaises pratiques   |
| Prettier                | Met en forme le code, toujours de la même façon |
| zod                     | Valide toute donnée reçue par l'API             |

- La CI vérifie, à chaque Pull Request : la mise en forme, ESLint, les types, puis les tests. Une seule erreur bloque la fusion.
- Pas de `any` en TypeScript sans un commentaire qui explique pourquoi.
- Pas de code commenté laissé dans le dépôt : Git garde l'historique.

## 7. Documentation

**Le dépôt dit ce qui est, le coffre dit pourquoi et comment** (décision D16).

| Où                                                                | Quoi                                                                                  | Quand                                      |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------ |
| Dépôt : `README`                                                  | Ce qu'est arboria, comment le lancer                                                  | Quand ça change                            |
| Dépôt : `docs/`                                                   | Architecture, modèle de données, conventions                                          | Dans la Pull Request qui change le code    |
| Dépôt : `docs/audits/`                                            | Audits de sécurité datés (`AAAA-MM-JJ.md`) : chaque faille, sa gravité, sa correction | Fin de l'étape 4 et avant la mise en ligne |
| Coffre : `03-Étapes/`                                             | Le journal de l'étape : le brouillon de tout                                          | Pendant l'étape                            |
| Coffre : `02-Décisions/`, `04-Exploitation/`, `05-Apprentissage/` | Décisions, procédures, notions (avec les gabarits)                                    | Au dispatch, en fin d'étape                |

- **Un fait, une seule place.** Les versions sont dans `package.json`, le schéma dans le code Drizzle et `docs/data-model.md`, l'avancement dans `AGENTS.md` §5. Ailleurs, on renvoie vers cette place, on ne recopie pas.
- **Jamais deviné.** Une version, une option ou un comportement se vérifient dans la documentation officielle ou par une mesure, et la source est notée.
