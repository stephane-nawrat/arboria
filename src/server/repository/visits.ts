import "server-only";

import { and, eq, isNull, sql } from "drizzle-orm";

import { db, type Executor } from "./db";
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
export async function createVisit(
  visit: NewVisit,
  executor: Executor = db,
): Promise<string> {
  const [created] = await executor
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

/**
 * Ce que l'utilisateur décide pour une visite.
 * Le champ decision distingue les formes : une espèce est obligatoire si on l'accepte
 * ou la corrige, absente si on ne sait pas.
 */
export type VisitDecision =
  | {
      decision: "accepted" | "corrected";
      confirmedSpeciesGbifId: number;
      treeId: string;
    }
  | {
      decision: "unknown";
      treeId: string;
    };

/** La visite n'attend pas de décision : elle n'existe pas, ou elle a déjà été décidée. */
export class VisitNotAwaitingDecisionError extends Error {
  constructor() {
    super("Cette visite n'attend pas de décision");
    this.name = "VisitNotAwaitingDecisionError";
  }
}

/**
 * Enregistre la décision de l'utilisateur et rattache la visite à son arbre.
 * On ne décide qu'une fois : seules les visites sans décision sont mises à jour,
 * pour qu'un double envoi ne réécrive pas l'historique.
 * L'espèce doit déjà être au catalogue (ensureSpecies).
 */
export async function recordDecision(
  visitId: string,
  choice: VisitDecision,
  executor: Executor = db,
): Promise<void> {
  const updated = await executor
    .update(visits)
    .set({
      decision: choice.decision,
      confirmedSpeciesGbifId:
        choice.decision === "unknown" ? null : choice.confirmedSpeciesGbifId,
      treeId: choice.treeId,
      decidedAt: sql`now()`, // l'heure de la base, comme created_at
    })
    .where(and(eq(visits.id, visitId), isNull(visits.decision)))
    .returning({ id: visits.id });

  // Aucune ligne touchée : visite inconnue, ou déjà décidée
  if (updated.length === 0) {
    throw new VisitNotAwaitingDecisionError();
  }
}

/** Ce que l'archiviste relit d'une visite avant de décider. */
export type VisitSummary = {
  id: string;
  ownerId: string;
  longitude: number;
  latitude: number;
  decision: string | null;
};

/** Relit une visite ; null si elle n'existe pas. */
export async function findVisit(
  visitId: string,
  executor: Executor = db,
): Promise<VisitSummary | null> {
  const [visit] = await executor
    .select({
      id: visits.id,
      ownerId: visits.ownerId,
      location: visits.location,
      decision: visits.decision,
    })
    .from(visits)
    .where(eq(visits.id, visitId));

  if (!visit) return null;
  return {
    id: visit.id,
    ownerId: visit.ownerId,
    longitude: visit.location.x, // x = longitude
    latitude: visit.location.y, // y = latitude
    decision: visit.decision,
  };
}
