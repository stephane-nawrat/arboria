/** La position du téléphone, telle que l'API l'attend. */
export type PhonePosition = {
  longitude: number;
  latitude: number;
  accuracy: number; // en mètres (MDN, GeolocationCoordinates.accuracy)
};

/** Le GPS n'a pas donné de position : le message est prêt à afficher. */
export class LocationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LocationError";
  }
}

/** Délai maximal pour obtenir une position, en millisecondes (par défaut : infini). */
const LOCATE_TIMEOUT_MS = 20_000;

/**
 * Message en français pour chaque panne du GPS.
 * Codes : MDN, GeolocationPositionError.code (1, 2, 3).
 */
export function geolocationMessage(code: number): string {
  switch (code) {
    case 1: // PERMISSION_DENIED
      return "Autorise la localisation pour placer l'arbre sur la carte.";
    case 2: // POSITION_UNAVAILABLE
      return "Position introuvable : essaie à découvert.";
    case 3: // TIMEOUT
      return "La position tarde : réessaie.";
    default:
      return "Position introuvable : réessaie.";
  }
}

/** Lit la position actuelle (jamais une position en cache : l'arbre est ici, maintenant). */
export function readPosition(): Promise<PhonePosition> {
  return new Promise((resolve, reject) => {
    // Le GPS n'existe que dans un contexte sécurisé (HTTPS ou localhost)
    if (!("geolocation" in navigator)) {
      reject(new LocationError("Ce navigateur ne donne pas de position."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          longitude: coords.longitude,
          latitude: coords.latitude,
          accuracy: coords.accuracy,
        }),
      (error) => reject(new LocationError(geolocationMessage(error.code))),
      { enableHighAccuracy: true, timeout: LOCATE_TIMEOUT_MS, maximumAge: 0 },
    );
  });
}
