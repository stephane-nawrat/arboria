import "server-only";

import { db, type Executor } from "./db";
import { photos } from "./schema";

/** Ce qui est photographié ; envoyé tel quel à Pl@ntNet. En V1 : toujours "leaf". */
export type Organ = "leaf" | "flower" | "fruit" | "bark";

/**
 * La fiche d'une photo à enregistrer.
 * Type propre à repository/ : il ne connaît pas storage/ (D08, sens des appels).
 * domain/ passe la fiche de savePhoto telle quelle : les champs portent les mêmes noms.
 */
export type NewPhoto = {
  visitId: string;
  organ: Organ;
  storagePath: string;
  width: number;
  height: number;
  sizeBytes: number;
  sha256: string;
};

/** Enregistre la fiche d'une photo, rattachée à sa visite. */
export async function addPhoto(
  photo: NewPhoto,
  executor: Executor = db,
): Promise<string> {
  const [created] = await executor
    .insert(photos)
    .values(photo)
    .returning({ id: photos.id });

  return created.id;
}
