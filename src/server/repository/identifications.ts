import "server-only";

import { and, desc, eq, inArray } from "drizzle-orm";

import { db, type Executor } from "./db";
import { identificationPhotos, identifications, photos } from "./schema";

/**
 * Une proposition du moteur, telle qu'on la range dans candidates (JSON).
 * Type propre à repository/ : mêmes champs que le Candidate de l'interprète.
 */
export type StoredCandidate = {
  gbifId: number;
  scientificName: string;
  commonName: string | null;
  genus: string;
  family: string;
  score: number;
};

/** Ce qui est commun à tous les avis. */
type IdentificationBase = {
  visitId: string;
  source: "plantnet";
  photoIds: string[]; // les photos envoyées au moteur
  durationMs: number;
};

/**
 * Un avis à enregistrer : réussi (avec ses propositions) ou en panne (avec son message).
 * Le champ status distingue les deux formes : TypeScript sait alors quels champs existent.
 */
export type NewIdentification =
  | (IdentificationBase & {
      status: "success";
      modelVersion: string;
      candidates: StoredCandidate[]; // triées, la meilleure en premier
      rawResponse: unknown;
    })
  | (IdentificationBase & {
      status: "error";
      errorMessage: string;
    });

/** Les photos demandées ne conviennent pas : aucune, ou pas toutes de la visite de l'avis. */
export class InvalidIdentificationPhotosError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidIdentificationPhotosError";
  }
}

/**
 * Enregistre un avis et le lie à ses photos, tout ou rien (transaction).
 * La meilleure espèce et son score sont tirés de la première proposition :
 * ils ne peuvent pas contredire candidates.
 * L'espèce doit déjà être au catalogue (ensureSpecies), sinon la base refuse.
 */
export async function addIdentification(
  entry: NewIdentification,
  executor: Executor = db,
): Promise<string> {
  // Une même photo ne compte qu'une fois (la paire avis-photo est la clé)
  const photoIds = [...new Set(entry.photoIds)];
  if (photoIds.length === 0) {
    throw new InvalidIdentificationPhotosError(
      "Un avis porte sur au moins une photo",
    );
  }

  const top = entry.status === "success" ? entry.candidates[0] : undefined;

  // Si executor est déjà une transaction (l'archiviste), Drizzle ouvre une sous-transaction
  // (SAVEPOINT) : un échec ici annule l'avis, et la transaction englobante décide du reste
  return executor.transaction(async (tx) => {
    // 1. L'avis
    const [created] = await tx
      .insert(identifications)
      .values({
        visitId: entry.visitId,
        source: entry.source,
        status: entry.status,
        durationMs: entry.durationMs,
        modelVersion: entry.status === "success" ? entry.modelVersion : null,
        topSpeciesGbifId: top?.gbifId ?? null,
        topScore: top?.score ?? null,
        candidates: entry.status === "success" ? entry.candidates : null,
        rawResponse: entry.status === "success" ? entry.rawResponse : null,
        errorMessage: entry.status === "error" ? entry.errorMessage : null,
      })
      .returning({ id: identifications.id });

    // 2. Les liens vers ses photos (la base vérifie que chaque photo existe)
    await tx
      .insert(identificationPhotos)
      .values(
        photoIds.map((photoId) => ({ identificationId: created.id, photoId })),
      );

    // 3. La règle que la base ne vérifie pas : toutes les photos sont de la même visite
    const sameVisit = await tx.$count(
      photos,
      and(inArray(photos.id, photoIds), eq(photos.visitId, entry.visitId)),
    );
    if (sameVisit !== photoIds.length) {
      // Lever une erreur dans la transaction annule les étapes 1 et 2
      throw new InvalidIdentificationPhotosError(
        "Toutes les photos d'un avis doivent venir de sa visite",
      );
    }

    return created.id;
  });
}

/**
 * L'espèce qu'on peut confirmer pour une visite : la meilleure du dernier avis réussi.
 * null si aucun avis n'a réussi (Pl@ntNet en panne) ou si le dernier n'a rien proposé.
 */
export async function findConfirmableSpecies(
  visitId: string,
  executor: Executor = db,
): Promise<number | null> {
  const [latest] = await executor
    .select({ topSpeciesGbifId: identifications.topSpeciesGbifId })
    .from(identifications)
    .where(
      and(
        eq(identifications.visitId, visitId),
        eq(identifications.status, "success"),
      ),
    )
    .orderBy(desc(identifications.createdAt))
    .limit(1);

  return latest?.topSpeciesGbifId ?? null;
}
