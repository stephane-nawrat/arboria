import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

/** Côté le plus long, en pixels : assez pour Pl@ntNet, léger pour le stockage. */
const MAX_SIDE = 1600;
/** Qualité JPEG (sur 100) : bon compromis entre netteté et poids. */
const JPEG_QUALITY = 80;

/** La fiche d'une photo rangée : exactement les champs de la table `photos`. */
export type StoredPhoto = {
  storagePath: string; // nom du fichier dans le dossier des photos
  width: number;
  height: number;
  sizeBytes: number;
  sha256: string; // empreinte du fichier : repère les doublons
};

/** Le fichier reçu n'est pas une image lisible. */
export class InvalidPhotoError extends Error {
  constructor() {
    super("Photo illisible");
    this.name = "InvalidPhotoError";
  }
}

/**
 * Redresse, nettoie, allège et range une photo.
 * Le dossier est passé en paramètre : le test peut écrire dans un dossier jetable.
 */
export async function savePhoto(
  image: Uint8Array,
  photosDir: string,
): Promise<StoredPhoto> {
  // 1 et 2. Redresser, puis alléger. sharp retire toutes les métadonnées (EXIF, GPS)
  // par défaut, tant qu'on n'appelle pas withMetadata() ou keepMetadata().
  // Source : node_modules/sharp/lib/index.d.ts (sharp 0.35.6), withMetadata.
  const output = await sharp(image)
    .autoOrient() // applique la rotation notée dans les EXIF, avant de les perdre
    .resize({
      width: MAX_SIDE,
      height: MAX_SIDE,
      fit: "inside", // garde les proportions, tient dans un carré de 1600
      withoutEnlargement: true, // n'agrandit jamais une petite photo
    })
    .jpeg({ quality: JPEG_QUALITY })
    .toBuffer({ resolveWithObject: true })
    .catch(() => {
      // sharp n'a pas su lire le fichier : ce n'est pas une image
      throw new InvalidPhotoError();
    });

  // 3. Ranger, sous un nom tiré au hasard : il ne révèle rien et ne peut pas se deviner.
  const fileName = `${randomUUID()}.jpg`;
  await mkdir(photosDir, { recursive: true }); // crée le dossier s'il n'existe pas
  // "wx" : refuse d'écraser un fichier existant (ceinture et bretelles)
  await writeFile(path.join(photosDir, fileName), output.data, { flag: "wx" });

  return {
    storagePath: fileName,
    width: output.info.width,
    height: output.info.height,
    sizeBytes: output.info.size,
    sha256: createHash("sha256").update(output.data).digest("hex"),
  };
}
