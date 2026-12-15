# Architecture — arboria

Le plan de l'appli : de quoi elle est faite et comment les morceaux se parlent.
Construit section par section. Une section n'est écrite qu'une fois validée.

## 1. Blocs

| Bloc                        | Rôle                                                                       | Où il tourne                                                    |
| --------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Téléphone (PWA)             | Prendre la photo et l'alléger, lire le GPS, afficher les écrans            | Navigateur Safari, installé sur l'écran d'accueil               |
| Serveur Next.js             | Les écrans et l'API ; le seul à parler à la base, aux photos et à Pl@ntNet | Mon Mac, puis mon VPS (conteneur Docker)                        |
| Base PostgreSQL + PostGIS   | Arbres, visites, espèces, collections                                      | Conteneur Docker, sur mon Mac puis sur mon VPS                  |
| Stockage des photos         | Les fichiers des photos                                                    | Un dossier sur mon Mac, puis un volume sur mon VPS (sauvegardé) |
| Pl@ntNet                    | Proposer une espèce à partir d'une photo                                   | Service externe (Montpellier)                                   |
| OpenStreetMap (tuiles)      | Les images du fond de carte                                                | Service externe, appelé directement par le navigateur           |
| _Plus tard_ : IA générative | Comparaison avec Pl@ntNet (objectif 4)                                     | Service externe                                                 |
| _Plus tard_ : modèle maison | Mon propre modèle, en Python                                               | Service séparé sur mon VPS                                      |

Règle : **tout ce qui touche à nos données ou à une clé passe par le serveur Next.js.** Lui seul a les clés et parle à la base, aux photos et à Pl@ntNet. Seule exception : les tuiles de la carte, des images publiques sans clé ni donnée d'arboria, que le navigateur demande directement à OpenStreetMap (voir « Tuiles OpenStreetMap »).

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
| `owner`                                  | Fabriquer le jeton anonyme de chaque téléphone et son empreinte ; `domain` s'en sert pour reconnaître le propriétaire   |

**Sens des appels :** pages et API routes → `domain` → `identification`, `repository`, `storage`, `owner`.
Ces quatre derniers ne s'appellent jamais entre eux : on peut remplacer l'un sans toucher aux autres.

## 3. Trajets

Seul le trajet d'une identification est décrit : c'est le seul vraiment complexe. Les autres (consulter la carte, ranger un arbre dans une collection) sont de simples allers-retours.

Le schéma de ce trajet (dessin Excalidraw) est dans le coffre du projet.

Métaphore des archives : le visiteur (téléphone), l'accueil (route API), l'archiviste (`domain`), le botaniste consulté (Pl@ntNet), les archives (base + photos).

1. **Le visiteur** photographie une feuille. Sur le téléphone, en même temps : la photo est allégée (1600 px, 1 Mo au plus, sans EXIF) et la position GPS est lue.
2. **L'accueil** vérifie la photo (zod), reconnaît le visiteur (`owner`) et compte ses passages du jour (quota). (Le quota arrive à l'étape 4.)
3. **L'archiviste** range la photo (`storage`), consulte le botaniste (`identification`) et cherche un arbre connu à moins de 15 m (`repository`, PostGIS). (Cette recherche n'est pas faite à l'étape 2.)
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

### Routes de l'API

Chaque route vit dans `src/app/api/…/route.ts` (une ligne) ; sa logique est dans un fichier voisin `post-….ts`.

| Route                            | Reçoit                                                                                  | Rend en cas de succès                                                   | Erreurs                                                                                      |
| -------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `POST /api/observations`         | Formulaire `multipart` : `photo` (1 Mo au plus), `longitude`, `latitude`, `gpsAccuracy` | `201 { visitId, opinion }` (`opinion` : propositions, ou type de panne) | `400` formulaire invalide ou pas une image ; `413` trop volumineux                           |
| `POST /api/visits/[id]/decision` | JSON `{ answer: "accepted" \| "unknown" }` ; `id` : UUID de la visite                   | `201 { id, code }` (code `ARB-…` de la fiche créée)                     | `400` demande mal formée ; `404` visite introuvable ; `409` déjà décidée ou rien à confirmer |

Une erreur rend `{ error: "message en français" }`.

**Le cookie du propriétaire** (`arboria_owner`) porte le jeton du téléphone ; seule son empreinte est en base. Posé à la première demande, il est renvoyé par le téléphone à chaque demande suivante.

| Option     | Valeur    | Raison                                                                    |
| ---------- | --------- | ------------------------------------------------------------------------- |
| `httpOnly` | oui       | Illisible par le JavaScript de la page : un script injecté ne le vole pas |
| `secure`   | oui       | Seulement en HTTPS (`localhost` est accepté par les navigateurs)          |
| `sameSite` | `lax`     | Un autre site ne peut pas envoyer de `POST` avec ce cookie                |
| `path`     | `/`       | Valable pour toute l'appli                                                |
| `maxAge`   | 400 jours | La durée maximale gardée par les navigateurs (RFC 6265bis)                |

- **Toute donnée reçue est validée (zod)**, même le cookie : un jeton absent ou abîmé reçoit un nouveau jeton, sans erreur.
- **Le propriétaire n'est reconnu qu'après les vérifications** : une demande invalide ne crée rien en base.
- **`404` aussi pour la visite d'un autre** : un `403` révélerait qu'elle existe.
- **Une erreur imprévue remonte** : Next répond `500`, sans détail sur le serveur.
- **Une panne de Pl@ntNet n'est pas une erreur** : `201`, avec un avis `error` ; la visite reste.
- **Taille des demandes** : deux barrages dans l'appli (la taille annoncée avant de lire, puis la taille réelle du fichier). La taille annoncée peut manquer : le vrai plafond se pose devant l'appli, sur Traefik (étape 5).

### Écrans

L'onglet Identifier (`/identify`) enchaîne, sur une seule page :

| Étape                   | Ce qui se passe                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------- |
| Photo                   | L'appareil photo arrière s'ouvre (`capture="environment"`), pas la galerie            |
| Préparation et position | La photo est allégée et le GPS lu, en même temps                                      |
| Analyse                 | Envoi à `POST /api/observations` ; Pl@ntNet répond                                    |
| Résultat                | La meilleure proposition, les autres pistes ; « Confirmer : … » ou « Je ne sais pas » |
| Fiche créée             | Le code `ARB-` ; photographier un autre arbre                                         |

- **La photo est prise sur place** : la position envoyée est celle du téléphone au moment de l'envoi ; une photo de galerie placerait l'arbre au mauvais endroit.
- **On ne confirme que la meilleure proposition**, et le bouton la nomme : le serveur relit l'espèce dans l'avis. Choisir une autre piste, c'est « corriger » (étape 3).
- **Une seule réponse par visite** : un verrou empêche le double clic d'en envoyer deux (le serveur refuse aussi, `409`).
- **Chaque panne a son message en français** : GPS refusé, indisponible ou trop long ; Pl@ntNet sans plante, à sa limite du jour, muet ou illisible.
- **Les limites d'une photo s'écrivent à un seul endroit** (`lib/photo-limits.ts`) : le téléphone allège et le serveur vérifie avec les mêmes valeurs.

La carte (`/map`) montre tous les arbres de la carte commune ; un point ouvre une bulle avec le nom de l'espèce et le lien vers la fiche.

- **Tous les arbres d'un coup**, lus par la page serveur (pas de route d'API) : environ 100 octets par arbre. Au-delà de quelques milliers d'arbres, ne charger que la zone visible.
- **Quatre champs par point** (code, longitude, latitude, nom) : tout ce que la page serveur passe à un composant client est public. Jamais le propriétaire.
- **Leaflet ne se charge que dans le navigateur** (`next/dynamic`, `ssr: false`) : il lit `window` dès son import.
- **Les bulles sont construites avec `textContent`**, jamais avec du HTML en texte : un nom piégé reste du texte.

La fiche (`/trees/ARB-0001`) montre le code, l'espèce (ou « Espèce inconnue »), la position et la date.

- **Le code est validé avant toute requête** (`ARB-` et au moins 4 chiffres) ; un code mal formé ou inconnu donne « Arbre introuvable », code HTTP 404.
- **Jamais le propriétaire** ; les dates sont au fuseau de Paris (le serveur peut être en UTC).
- **La photo arrive à l'étape 3** : servir les fichiers demande une route protégée contre la traversée de chemin.

### Tuiles OpenStreetMap

Règles d'usage : operations.osmfoundation.org/policies/tiles (lues le 2026-12-15).

- **L'adresse exacte, en HTTPS** : `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, écrite à un seul endroit.
- **L'attribution est obligatoire et visible** : « © OpenStreetMap contributors », lien vers leur page de copyright.
- **Ni préchargement, ni hors-ligne, ni téléchargement en masse.** Le navigateur gère le cache, l'identité et le `Referer` : ne pas l'en empêcher.
- **Ce que voit OpenStreetMap** : l'adresse IP du visiteur et la zone regardée (à mentionner dans une future page de confidentialité).
- **L'accès peut être coupé sans préavis** : si la fréquentation grandit, relayer les tuiles par le serveur, héberger les nôtres ou changer de fournisseur (étape 5 ou plus tard).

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
