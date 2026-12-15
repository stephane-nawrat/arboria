import "server-only";

import { readFile, rm } from "node:fs/promises";
import path from "node:path";

import { env } from "@/server/env";
import { identifyWithPlantnet } from "@/server/identification/plantnet-client";
import {
  type Candidate,
  IdentificationError,
  type IdentificationErrorKind,
  type IdentificationResult,
} from "@/server/identification/types";
import { db } from "@/server/repository/db";
import {
  addIdentification,
  type NewIdentification,
} from "@/server/repository/identifications";
import { addPhoto } from "@/server/repository/photos";
import { ensureSpecies } from "@/server/repository/species";
import { createVisit } from "@/server/repository/visits";
import { savePhoto } from "@/server/storage/photos";

/** Ce que le téléphone envoie avec la photo. */
export type NewObservation = {
  ownerId: string;
  image: Uint8Array; // la photo telle que reçue, avec ses EXIF
  longitude: number;
  latitude: number;
  gpsAccuracy: number; // en mètres
};

/** Ce que l'écran « résultat » affichera : les propositions, ou le type de panne. */
export type Opinion =
  | { status: "success"; candidates: Candidate[] }
  | { status: "error"; kind: IdentificationErrorKind };

export type Observation = {
  visitId: string;
  opinion: Opinion;
};

/**
 * Les outils de l'archiviste. Par défaut, les vrais ; les tests passent des doublures
 * (injection de dépendance : la fonction reçoit ses outils au lieu d'aller les chercher).
 */
export type ObservationServices = {
  identify: (photo: Blob) => Promise<IdentificationResult>;
  photosDir: string;
};

function defaultServices(): ObservationServices {
  return {
    // La clé est lue ici, côté serveur : elle ne part jamais vers le téléphone
    identify: (photo) =>
      identifyWithPlantnet(photo, env.plantnetApiKey, env.plantnetUrl),
    photosDir: env.photosDir,
  };
}

/**
 * Le moment de la photo : ranger la photo, ouvrir la visite, demander l'avis de Pl@ntNet.
 * Une panne de Pl@ntNet n'est pas un échec : l'avis « error » est enregistré, la visite reste.
 */
export async function submitObservation(
  observation: NewObservation,
  services: ObservationServices = defaultServices(),
): Promise<Observation> {
  // 1. Nettoyer et ranger la photo (EXIF retirés). Fichier : hors transaction.
  const stored = await savePhoto(observation.image, services.photosDir);
  const filePath = path.join(services.photosDir, stored.storagePath);

  // 2. Transaction A : la visite et la fiche de la photo, tout ou rien
  let visitId: string;
  let photoId: string;
  try {
    ({ visitId, photoId } = await db.transaction(async (tx) => {
      const visitId = await createVisit(
        {
          ownerId: observation.ownerId,
          longitude: observation.longitude,
          latitude: observation.latitude,
          gpsAccuracy: observation.gpsAccuracy,
        },
        tx,
      );
      const photoId = await addPhoto(
        { visitId, organ: "leaf", ...stored }, // V1 : toujours une feuille
        tx,
      );
      return { visitId, photoId };
    }));
  } catch (error) {
    // La base a tout annulé, mais elle ne sait pas effacer un fichier : on le fait
    await rm(filePath, { force: true });
    throw error;
  }

  // 3. L'avis de Pl@ntNet, hors transaction (jusqu'à 15 s de réseau).
  // On envoie la photo nettoyée relue sur le disque, pas l'originale : pas de GPS chez Pl@ntNet.
  const cleaned = await readFile(filePath);
  const photo = new Blob([new Uint8Array(cleaned)], { type: "image/jpeg" });

  const started = performance.now();
  let result: IdentificationResult | IdentificationError;
  try {
    result = await services.identify(photo);
  } catch (error) {
    // Une panne connue devient un avis « error » ; une autre erreur est un bug : on la laisse passer
    if (!(error instanceof IdentificationError)) throw error;
    result = error;
  }
  const durationMs = Math.round(performance.now() - started);

  // 4. Transaction B : inscrire la meilleure espèce, puis enregistrer l'avis
  const base = {
    visitId,
    source: "plantnet" as const,
    photoIds: [photoId],
    durationMs,
  };
  const entry: NewIdentification =
    result instanceof IdentificationError
      ? {
          ...base,
          status: "error",
          // Le type en tête (facile à compter), puis le détail (pour comprendre la panne).
          // Le détail est toujours un texte écrit par nous : aucun secret ne peut s'y glisser.
          errorMessage: `${result.kind}: ${result.message}`,
        }
      : {
          ...base,
          status: "success",
          modelVersion: result.modelVersion,
          candidates: result.candidates.map(toStoredCandidate),
          rawResponse: result.raw,
        };

  await db.transaction(async (tx) => {
    const top = entry.status === "success" ? entry.candidates[0] : undefined;
    if (top) {
      await ensureSpecies(top, tx); // avant l'avis : la base exige l'espèce au catalogue
    }
    await addIdentification(entry, tx);
  });

  return {
    visitId,
    opinion:
      result instanceof IdentificationError
        ? { status: "error", kind: result.kind }
        : { status: "success", candidates: result.candidates },
  };
}

/** Recopie une proposition champ par champ : le format commun ne fuit pas dans la base. */
function toStoredCandidate(candidate: Candidate) {
  return {
    gbifId: candidate.gbifId,
    scientificName: candidate.scientificName,
    commonName: candidate.commonName,
    genus: candidate.genus,
    family: candidate.family,
    score: candidate.score,
  };
}
