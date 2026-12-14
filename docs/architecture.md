# Architecture — arboria

Le plan de l'appli : de quoi elle est faite et comment les morceaux se parlent.
Construit section par section. Une section n'est écrite qu'une fois validée.

## 1. Blocs

| Bloc                        | Rôle                                                    | Où il tourne                                                    |
| --------------------------- | ------------------------------------------------------- | --------------------------------------------------------------- |
| Téléphone (PWA)             | Prendre la photo, lire le GPS, afficher les écrans      | Navigateur Safari, installé sur l'écran d'accueil               |
| Serveur Next.js             | Les écrans et l'API ; le seul à parler aux autres blocs | Mon Mac, puis mon VPS (conteneur Docker)                        |
| Base PostgreSQL + PostGIS   | Arbres, visites, espèces, collections                   | Conteneur Docker, sur mon Mac puis sur mon VPS                  |
| Stockage des photos         | Les fichiers des photos                                 | Un dossier sur mon Mac, puis un volume sur mon VPS (sauvegardé) |
| Pl@ntNet                    | Proposer une espèce à partir d'une photo                | Service externe (Montpellier)                                   |
| _Plus tard_ : IA générative | Comparaison avec Pl@ntNet (objectif 4)                  | Service externe                                                 |
| _Plus tard_ : modèle maison | Mon propre modèle, en Python                            | Service séparé sur mon VPS                                      |

Règle : **le téléphone ne parle qu'au serveur Next.js.** Lui seul a les clés et parle aux autres blocs.

## 2. Modules du serveur

Monolithe modulaire : un seul serveur, découpé en modules qui ont chacun un seul rôle. Le code est en anglais. Les modules du serveur sont rangés dans `src/server/` (voir Conventions, section 3).

| Module                                   | Rôle                                                                                                                    |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Pages                                    | Afficher ; aucune règle métier                                                                                          |
| API routes                               | Recevoir une demande, la valider (zod), vérifier le propriétaire, appeler le domaine                                    |
| `domain`                                 | Les règles d'arboria : créer une fiche (son code `ARB-` vient de la base), détecter le même arbre, appliquer les quotas |
| `identification` (fonction `identify()`) | Proposer une espèce. Pl@ntNet aujourd'hui, l'IA ou mon modèle demain, toujours avec la même réponse                     |
| `repository`                             | Le seul accès à la base (Drizzle, PostGIS)                                                                              |
| `storage`                                | Le seul accès aux photos : ranger, lire, supprimer                                                                      |
| `owner`                                  | Reconnaître le propriétaire anonyme de chaque téléphone (colonne `owner_id`)                                            |

**Sens des appels :** pages et API routes → `domain` → `identification`, `repository`, `storage`.
Ces trois derniers ne s'appellent jamais entre eux : on peut remplacer l'un sans toucher aux autres.

## 3. Trajets

Seul le trajet d'une identification est décrit : c'est le seul vraiment complexe. Les autres (consulter la carte, ranger un arbre dans une collection) sont de simples allers-retours.

Le schéma de ce trajet (dessin Excalidraw) est dans le coffre du projet.

Métaphore des archives : le visiteur (téléphone), l'accueil (route API), l'archiviste (`domain`), le botaniste consulté (Pl@ntNet), les archives (base + photos).

1. **Le visiteur** photographie une feuille ; la position GPS est lue.
2. **L'accueil** vérifie la photo (zod), reconnaît le visiteur (`owner`) et compte ses passages du jour (quota).
3. **L'archiviste** range la photo (`storage`), consulte le botaniste (`identification`) et cherche un arbre connu à moins de 15 m (`repository`, PostGIS).
   - _Le botaniste hésite ?_ (seuil : 50 %, hypothèse) → une photo de plus, on recommence à 2.
4. **Le visiteur** confirme l'espèce, la corrige, ou répond « je ne sais pas ».
   - _Un arbre tout près ?_ → « Est-ce le même arbre ? » ; si oui, la visite s'ajoute à sa fiche.
5. **L'archiviste** crée la fiche avec son code `ARB-0001` et la range aux archives.
6. **Le visiteur** voit la fiche ; l'arbre apparaît sur la carte.

Si le botaniste ne répond pas : la photo est déjà aux archives, l'espèce est saisie à la main. (À l'étape 2, seul « je ne sais pas » est possible ; la saisie à la main arrive avec « corriger ».)

### Transactions

L'archiviste travaille en **deux moments**, chacun « tout ou rien » :

| Moment              | Fonction            | Ce qui est écrit                                                                                               |
| ------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------- |
| L'envoi de la photo | `submitObservation` | La photo (fichier), puis la visite et sa photo (transaction A) ; l'avis et la meilleure espèce (transaction B) |
| La réponse          | `decide`            | L'arbre et la décision, dans une seule transaction                                                             |

- **Jamais de transaction ouverte pendant un appel réseau** (Pl@ntNet, jusqu'à 15 s) **ni en attendant l'utilisateur** : elle bloquerait la base.
- **C'est l'archiviste qui ouvre la transaction et la transmet** : chaque fonction de `repository` reçoit en dernier paramètre un `executor` (`db` par défaut, ou la transaction `tx`). Une écriture faite avec `db` pendant une transaction lui échappe.
- **Un fichier n'est pas couvert par une transaction** : si la transaction A échoue, l'archiviste efface la photo qu'il vient de ranger.
- **Le téléphone ne dit que ses choix** : l'espèce confirmée est relue dans l'avis enregistré, et l'archiviste vérifie que la visite appartient à celui qui décide.

## 4. Environnements

|                     | Développement                                                      | Production                                                           |
| ------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------- |
| **Où**              | Mon Mac                                                            | Mon VPS (vps-lab)                                                    |
| **Serveur Next.js** | `npm run dev`, hors Docker (rechargement instantané)               | Conteneur Docker, déployé selon la procédure d'exposition du vps-lab |
| **Base**            | PostgreSQL + PostGIS dans Docker (image `postgis/postgis`)         | Même image, même version                                             |
| **Photos**          | Un dossier local, ignoré par Git                                   | Un volume Docker, inclus dans la sauvegarde Restic                   |
| **HTTPS**           | `tailscale serve`, pour tester sur mon téléphone sans rien exposer | Traefik + Let's Encrypt, sous `arboria.lab.stephane-nawrat.com`      |
| **Configuration**   | `.env.local`                                                       | Variables du conteneur (secrets jamais dans le dépôt)                |

Pas de Supabase ni de Vercel : un seul environnement cible, le mien, et aucune migration à faire.

Le code est le même partout : seules les variables d'environnement changent (`DATABASE_URL`, clés, adresse du stockage).
