# Données — arboria

Le modèle de données : ce que la base retient et comment c'est relié.
Construit section par section. Une section n'est écrite qu'une fois validée. Noms des tables en anglais.

## 1. Entités

| Table                   | Ce qu'elle représente                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `owners`                | Le propriétaire anonyme d'un téléphone                                                                             |
| `species`               | Le référentiel des espèces (noms commun et scientifique, identifiant GBIF)                                         |
| `trees`                 | Un arbre réel, à un endroit précis, avec son code `ARB-0001` : un point sur la carte                               |
| `visits`                | Un passage devant un arbre, à une date donnée. Contient ce que l'utilisateur décide (l'espèce confirmée)           |
| `photos`                | Les photos d'une visite : une ou plusieurs (feuille, puis fleur, fruit ou écorce)                                  |
| `identifications`       | Ce que l'IA propose : un avis par ligne (Pl@ntNet aujourd'hui, l'IA ou mon modèle demain), rattaché à une visite   |
| `identification_photos` | Le lien entre avis et photos : les photos envoyées au moteur pour un avis (une photo peut servir à plusieurs avis) |
| `collections`           | Un groupe d'arbres nommé, personnel (il peut contenir les arbres des autres)                                       |
| `collection_trees`      | Le lien entre collections et arbres (un arbre peut être dans plusieurs collections)                                |

Principe : **`identifications`, c'est ce que l'IA propose ; `visits`, c'est ce que l'utilisateur décide.**

### Évolutions prévues

Chacune s'ajoute par une migration Drizzle, sans rien casser.

| Évolution                              | Ce qu'on ajoutera                                                                     |
| -------------------------------------- | ------------------------------------------------------------------------------------- |
| Carnet de santé                        | Une table `health_checks` rattachée à une visite                                      |
| Comptes par e-mail (cercle 3)          | Quelques colonnes dans `owners`                                                       |
| Mesures (circonférence, hauteur)       | Des colonnes dans `visits`                                                            |
| Favoris                                | Un champ `is_favorites` dans `collections` : une collection spéciale par propriétaire |
| Comparaison Pl@ntNet / IA (objectif 4) | Rien : `identifications` accueille déjà plusieurs avis par visite                     |

## 2. Champs

### `trees` — un arbre réel

| Champ             | Type                                 | Rôle                                                                       |
| ----------------- | ------------------------------------ | -------------------------------------------------------------------------- |
| `id`              | uuid                                 | Identifiant technique, automatique                                         |
| `number`          | entier, unique, attribué par la base | Le numéro d'ordre (`identity`) : jamais réutilisé ; sert au tri et au code |
| `code`            | texte, unique, calculé par la base   | Le code lisible, tiré de `number` : `ARB-0001`                             |
| `owner_id`        | uuid → `owners`                      | Qui a créé l'arbre                                                         |
| `species_gbif_id` | entier → `species`, facultatif       | L'espèce retenue aujourd'hui ; vide si encore inconnue                     |
| `location`        | point géographique (PostGIS)         | La position de l'arbre                                                     |
| `created_at`      | date et heure                        | Date de création                                                           |
| `updated_at`      | date et heure                        | Dernière modification                                                      |

`location` est un point PostGIS plutôt que deux colonnes latitude et longitude : la base peut répondre directement à « quels arbres sont à moins de 15 m ? ».

### `visits` — un passage devant un arbre

| Champ                       | Type                           | Rôle                                                                                                                                           |
| --------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                        | uuid                           | Identifiant technique                                                                                                                          |
| `tree_id`                   | uuid → `trees`, facultatif     | L'arbre visité ; vide tant que l'utilisateur n'a pas décidé                                                                                    |
| `owner_id`                  | uuid → `owners`                | Qui a fait la visite                                                                                                                           |
| `location`                  | point géographique             | Où la photo a été prise                                                                                                                        |
| `gps_accuracy`              | nombre (mètres)                | La précision du GPS à ce moment-là                                                                                                             |
| `decision`                  | texte, facultatif              | `accepted` (proposition acceptée), `corrected` (espèce corrigée), `unknown` (« je ne sais pas ») ; vide tant que l'utilisateur n'a pas répondu |
| `confirmed_species_gbif_id` | entier → `species`, facultatif | L'espèce confirmée par l'utilisateur                                                                                                           |
| `created_at`                | date et heure                  | Moment de la photo                                                                                                                             |
| `decided_at`                | date et heure, facultatif      | Moment de la décision                                                                                                                          |

- `tree_id` est vide au début : la visite est enregistrée dès l'envoi de la photo, avant de savoir s'il s'agit d'un nouvel arbre ou d'un arbre connu.
- `decision` distingue `accepted` et `corrected` : on saura combien de fois Pl@ntNet avait raison du premier coup (objectif 4).

### `identifications` — un avis sur une visite

| Champ                 | Type                           | Rôle                                                                                                           |
| --------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `id`                  | uuid                           | Identifiant technique                                                                                          |
| `visit_id`            | uuid → `visits`                | La visite concernée                                                                                            |
| `source`              | texte                          | Qui donne l'avis : `plantnet` aujourd'hui ; `ai` ou `own_model` demain                                         |
| `model_version`       | texte, facultatif              | La version du moteur ; vide s'il a échoué (elle est alors inconnue)                                            |
| `top_species_gbif_id` | entier → `species`, facultatif | La meilleure proposition                                                                                       |
| `top_score`           | nombre (0 à 1)                 | Son score                                                                                                      |
| `candidates`          | JSON                           | Les 3 à 5 premières propositions, avec leurs scores, au même format pour tous les moteurs                      |
| `raw_response`        | JSON                           | La réponse complète du moteur, telle quelle                                                                    |
| `duration_ms`         | entier                         | Le temps de réponse, en millisecondes                                                                          |
| `status`              | texte                          | `success` ou `error`                                                                                           |
| `error_message`       | texte, facultatif              | Si le moteur a échoué : le type de panne, puis son détail, sans secret (`unavailable: Pl@ntNet a répondu 401`) |
| `created_at`          | date et heure                  | Moment de l'avis                                                                                               |

- Une visite peut avoir plusieurs avis : un par moteur, et un nouveau après une photo de plus. `identification_photos` dit sur quelles photos porte chacun.
- `top_species_gbif_id` et `top_score` répètent la première proposition de `candidates`, volontairement : les statistiques se calculent sans fouiller dans du JSON.
- `model_version`, `duration_ms`, `status` : critères de comparaison des moteurs (objectif 4). Une panne est aussi une donnée.

### `identification_photos` — une photo envoyée pour un avis

| Champ               | Type                     | Rôle                                      |
| ------------------- | ------------------------ | ----------------------------------------- |
| `identification_id` | uuid → `identifications` | L'avis                                    |
| `photo_id`          | uuid → `photos`          | Une photo envoyée au moteur pour cet avis |

- La paire (`identification_id`, `photo_id`) est la clé : une photo ne compte qu'une fois dans un avis.
- Table de liaison plutôt qu'une liste d'uuid dans `identifications` : la base vérifie que chaque photo existe, et les requêtes de l'objectif 4 (« sur quelles photos le moteur s'est-il trompé ? ») sont de simples jointures.
- Supprimer une photo supprime ses liens (`cascade`) : l'avis perd la trace de cette photo. Respecter la suppression passe avant conserver l'historique.
- Que la photo et l'avis viennent de la même visite est vérifié par `repository/` (et un test), pas par la base.

### `photos` — une photo d'une visite

| Champ             | Type            | Rôle                                                             |
| ----------------- | --------------- | ---------------------------------------------------------------- |
| `id`              | uuid            | Identifiant technique                                            |
| `visit_id`        | uuid → `visits` | La visite concernée                                              |
| `organ`           | texte           | `leaf`, `flower`, `fruit` ou `bark` (envoyé à Pl@ntNet)          |
| `storage_path`    | texte           | L'emplacement du fichier dans le stockage                        |
| `width`, `height` | entiers         | Dimensions en pixels, après compression                          |
| `size_bytes`      | entier          | Poids du fichier                                                 |
| `sha256`          | texte           | Empreinte du fichier : repère les doublons et les envois abusifs |
| `created_at`      | date et heure   | Moment de l'envoi                                                |

### `species` — le référentiel des espèces

| Champ             | Type              | Rôle                                      |
| ----------------- | ----------------- | ----------------------------------------- |
| `gbif_id`         | entier, clé       | Identifiant GBIF de l'espèce              |
| `scientific_name` | texte             | Nom scientifique : _Platanus × hispanica_ |
| `common_name`     | texte, facultatif | Nom commun en français : Platane commun   |
| `genus`           | texte             | Genre : _Platanus_                        |
| `family`          | texte             | Famille : Platanaceae                     |
| `created_at`      | date et heure     | Date d'ajout au référentiel               |

Le genre et la famille servent aux filtres de la carte et aux statistiques du jeu de données.

### `owners` — le propriétaire anonyme d'un téléphone

| Champ          | Type          | Rôle                                              |
| -------------- | ------------- | ------------------------------------------------- |
| `id`           | uuid          | Identifiant technique, jamais envoyé au téléphone |
| `token_hash`   | texte, unique | Empreinte du secret gardé par le téléphone        |
| `created_at`   | date et heure | Premier lancement                                 |
| `last_seen_at` | date et heure | Dernière activité                                 |

Sécurité : le téléphone garde un **secret aléatoire**, et la base n'en stocke que l'empreinte (comme un mot de passe). Connaître un `owner_id` ne suffit donc pas à se faire passer pour quelqu'un.

### `collections` — un groupe d'arbres

| Champ         | Type              | Rôle                           |
| ------------- | ----------------- | ------------------------------ |
| `id`          | uuid              | Identifiant technique          |
| `owner_id`    | uuid → `owners`   | Qui a créé la collection       |
| `name`        | texte             | Le nom : « Parc de la mairie » |
| `description` | texte, facultatif | Une phrase pour la présenter   |
| `created_at`  | date et heure     | Date de création               |
| `updated_at`  | date et heure     | Dernière modification          |

### `collection_trees` — un arbre dans une collection

| Champ           | Type                 | Rôle                  |
| --------------- | -------------------- | --------------------- |
| `collection_id` | uuid → `collections` | La collection         |
| `tree_id`       | uuid → `trees`       | L'arbre               |
| `added_at`      | date et heure        | Quand il a été ajouté |

La paire (`collection_id`, `tree_id`) est unique : un arbre n'apparaît qu'une fois dans une même collection.

## 3. Liens

```mermaid
erDiagram
  owners ||--o{ trees : "crée"
  owners ||--o{ visits : "fait"
  owners ||--o{ collections : "crée"
  species |o--o{ trees : "espèce retenue"
  species |o--o{ visits : "espèce confirmée"
  species |o--o{ identifications : "meilleure proposition"
  trees |o--o{ visits : "reçoit"
  visits ||--|{ photos : "contient"
  visits ||--o{ identifications : "reçoit des avis"
  identifications ||--|{ identification_photos : "porte sur"
  photos ||--o{ identification_photos : "envoyée pour"
  trees ||--o{ collection_trees : "rangé dans"
  collections ||--o{ collection_trees : "contient"

  owners {
    uuid id PK
  }
  species {
    int gbif_id PK
  }
  trees {
    uuid id PK
    text code UK
    uuid owner_id FK
    int species_gbif_id FK
  }
  visits {
    uuid id PK
    uuid tree_id FK
    uuid owner_id FK
    int confirmed_species_gbif_id FK
  }
  photos {
    uuid id PK
    uuid visit_id FK
  }
  identifications {
    uuid id PK
    uuid visit_id FK
    int top_species_gbif_id FK
  }
  identification_photos {
    uuid identification_id FK
    uuid photo_id FK
  }
  collections {
    uuid id PK
    uuid owner_id FK
  }
  collection_trees {
    uuid collection_id FK
    uuid tree_id FK
  }
```

En mots :

- **Un arbre** reçoit plusieurs **visites** ; une visite concerne un seul arbre (ou aucun, tant que l'utilisateur n'a pas décidé).
- **Une visite** contient au moins une **photo** et reçoit zéro, un ou plusieurs **avis** (`identifications`).
- **Un avis** porte sur une ou plusieurs photos, et **une photo** peut servir à plusieurs avis (un par moteur) : d'où la table de liaison `identification_photos`.
- **Une espèce** peut être l'espèce retenue de plusieurs arbres, l'espèce confirmée de plusieurs visites, et la meilleure proposition de plusieurs avis.
- **Un arbre** peut être dans plusieurs **collections**, y compris celles d'autres personnes, et une collection contient plusieurs arbres : d'où la table de liaison `collection_trees`.
- **Un propriétaire** crée des arbres, des visites et des collections.

## 4. Règles

### Partage

- **Les arbres et leurs visites sont communs** : tout le monde les voit sur la carte commune.
- **Chacun voit aussi sa propre carte** : une bascule « Tous les arbres » / « Mes arbres » (les arbres créés par mon téléphone). (Pas à l'étape 2 : la carte montre tous les arbres.)
- **Les collections sont personnelles** : seul leur propriétaire les voit et les modifie. Elles peuvent contenir n'importe quel arbre de la carte commune, y compris ceux des autres.
- Si l'auteur d'un arbre le supprime, il disparaît aussi des collections qui le contenaient.

### Règles techniques

1. **Code `ARB-`** : attribué dans l'ordre, jamais réutilisé, même après une suppression. Un code cité désigne toujours le même arbre.
2. **Espèce retenue d'un arbre** : celle de sa dernière visite confirmée. Une réponse « je ne sais pas » ne la change pas.
3. **Même arbre** : recherche dans un rayon de 15 m, élargi si le GPS est imprécis (hypothèse à tester sur le terrain).
4. **Propriété** : on ne modifie ou ne supprime que ce qu'on a créé.
5. **Suppression** : supprimer un arbre supprime ses visites, leurs photos (fichiers compris) et leurs avis.
6. **Espèces** : la meilleure proposition de Pl@ntNet, si elle est absente du référentiel, y est ajoutée automatiquement (les autres propositions restent dans `candidates`). La première version d'une espèce est gardée : une identification suivante n'écrase pas ses noms. Une espèce sans identifiant GBIF est refusée (cas rare, à surveiller).
7. **Seuils** (hypothèses à ajuster) : Pl@ntNet hésite sous 50 % ; 1 Mo maximum par photo ; 30 visites par téléphone et par jour ; 400 identifications par jour pour toute l'appli (sous la limite gratuite de 500 de Pl@ntNet).
