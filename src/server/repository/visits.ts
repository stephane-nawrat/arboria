import "server-only";

import { db } from "./db";
import { visits } from "./schema";

/** Ce qu'on sait d'une visite au moment de l'envoi de la photo. */
export type NewVisit = {
  ownerId: string;
  // Paramètres nommés : impossible d'inverser longitude et latitude par erreur
  longitude: number; // x : est-ouest (Gardanne ≈ 5,47)
  latitude: number; // y : nord-sud (Gardanne ≈ 43,45)
  gpsAccuracy: number; // précision du GPS, en mètres
};

/**
 * Enregistre une visite dès l'envoi de la photo.
 * L'arbre, la décision et l'espèce restent vides : ils viendront quand l'utilisateur décidera.
 * Les valeurs sont validées avant (API, zod) ; la base garde ses propres règles.
 */
export async function createVisit(visit: NewVisit): Promise<string> {
  const [created] = await db
    .insert(visits)
    .values({
      ownerId: visit.ownerId,
      // x = longitude, y = latitude ; PostGIS lui donne le SRID 4326 de la colonne
      location: { x: visit.longitude, y: visit.latitude },
      gpsAccuracy: visit.gpsAccuracy,
    })
    .returning({ id: visits.id });

  return created.id;
}
