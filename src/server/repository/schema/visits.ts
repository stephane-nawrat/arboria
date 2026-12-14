import { sql } from "drizzle-orm";
import {
  check,
  geometry,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { owners } from "./owners";
import { species } from "./species";
import { trees } from "./trees";

// Dans les CHECK, les colonnes sont écrites avec leur nom en base (snake_case).

/**
 * Un passage devant un arbre, à une date donnée.
 * Contient ce que l'utilisateur décide (l'espèce confirmée).
 */
export const visits = pgTable(
  "visits",
  {
    id: uuid().primaryKey().defaultRandom(),
    // Vide tant que l'utilisateur n'a pas décidé (nouvel arbre ou arbre connu)
    treeId: uuid().references(() => trees.id, { onDelete: "cascade" }),
    ownerId: uuid()
      .notNull()
      .references(() => owners.id, { onDelete: "restrict" }),
    // Où la photo a été prise ; x = longitude, y = latitude
    // Drizzle 0.45 n'écrit pas le SRID : corriger la migration en geometry(point, 4326)
    location: geometry({ type: "point", mode: "xy", srid: 4326 }).notNull(),
    // Précision du GPS en mètres (Darwin Core : coordinateUncertaintyInMeters)
    gpsAccuracy: real().notNull(),
    // Vide tant que l'utilisateur n'a pas répondu
    decision: text(),
    confirmedSpeciesGbifId: integer().references(() => species.gbifId, {
      onDelete: "restrict",
    }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index("visits_tree_id_idx").on(t.treeId),
    index("visits_owner_id_idx").on(t.ownerId),
    check("visits_gps_accuracy_check", sql`gps_accuracy >= 0`),
    check(
      "visits_decision_check",
      sql`decision in ('accepted', 'corrected', 'unknown')`,
    ),
  ],
);

/** Une photo d'une visite (feuille, puis fleur, fruit ou écorce). */
export const photos = pgTable(
  "photos",
  {
    id: uuid().primaryKey().defaultRandom(),
    visitId: uuid()
      .notNull()
      .references(() => visits.id, { onDelete: "cascade" }),
    // Envoyé tel quel à Pl@ntNet
    organ: text().notNull(),
    // Emplacement du fichier dans le stockage ; le fichier est effacé par storage/
    storagePath: text().notNull().unique(),
    width: integer().notNull(),
    height: integer().notNull(),
    sizeBytes: integer().notNull(),
    // Empreinte du fichier : repère les doublons et les envois abusifs
    sha256: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("photos_visit_id_idx").on(t.visitId),
    check(
      "photos_organ_check",
      sql`organ in ('leaf', 'flower', 'fruit', 'bark')`,
    ),
    check(
      "photos_dimensions_check",
      sql`width > 0 and height > 0 and size_bytes > 0`,
    ),
  ],
);

/**
 * Ce que l'IA propose : un avis par ligne, rattaché à une visite.
 * L'avis (ici) est séparé de la décision (dans visits) : D13.
 */
export const identifications = pgTable(
  "identifications",
  {
    id: uuid().primaryKey().defaultRandom(),
    visitId: uuid()
      .notNull()
      .references(() => visits.id, { onDelete: "cascade" }),
    // Qui donne l'avis ; ajouter 'ai' et 'own_model' le moment venu (objectif 4)
    source: text().notNull(),
    // Vide si le moteur a échoué : sa version est alors inconnue
    modelVersion: text(),
    // Répète la première proposition de candidates : statistiques sans fouiller le JSON
    topSpeciesGbifId: integer().references(() => species.gbifId, {
      onDelete: "restrict",
    }),
    topScore: real(),
    // Les 3 à 5 premières propositions, au même format pour tous les moteurs
    candidates: jsonb(),
    // La réponse complète du moteur, telle quelle
    rawResponse: jsonb(),
    durationMs: integer().notNull(),
    status: text().notNull(),
    errorMessage: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("identifications_visit_id_idx").on(t.visitId),
    check("identifications_source_check", sql`source in ('plantnet')`),
    check("identifications_status_check", sql`status in ('success', 'error')`),
    check("identifications_top_score_check", sql`top_score between 0 and 1`),
    check("identifications_duration_ms_check", sql`duration_ms >= 0`),
  ],
);

/**
 * Les photos envoyées au moteur pour un avis.
 * Table de liaison : la base vérifie que chaque photo existe.
 * « Même visite que l'avis » est vérifié par repository/, pas par la base.
 */
export const identificationPhotos = pgTable(
  "identification_photos",
  {
    identificationId: uuid()
      .notNull()
      .references(() => identifications.id, { onDelete: "cascade" }),
    // Supprimer une photo efface ses liens : respecter la suppression d'abord
    photoId: uuid()
      .notNull()
      .references(() => photos.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.identificationId, t.photoId] }),
    index("identification_photos_photo_id_idx").on(t.photoId),
  ],
);
