// Limites d'une photo, partagées par le téléphone (compression) et le serveur (vérification).
// Écrites à un seul endroit : une modification d'un seul côté ferait refuser des photos.

/** Côté le plus long, en pixels : assez pour Pl@ntNet, léger pour l'envoi et le stockage. */
export const MAX_PHOTO_SIDE = 1600;

/** Poids maximal d'une photo envoyée, en octets (data-model, règle 7 : 1 Mo). */
export const MAX_PHOTO_BYTES = 1_000_000;
