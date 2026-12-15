import { MAX_PHOTO_BYTES, MAX_PHOTO_SIDE } from "@/lib/photo-limits";

/** Qualités JPEG essayées dans l'ordre, tant que la photo dépasse la limite (0 à 1). */
const QUALITIES = [0.85, 0.7, 0.55];

/** La photo n'a pas pu être lue ou allégée par le navigateur. */
export class PhotoCompressionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PhotoCompressionError";
  }
}

/**
 * Dimensions pour tenir dans un carré de `maxSide`, proportions gardées.
 * Une petite photo n'est jamais agrandie. Fonction pure : testée sans navigateur.
 */
export function fitWithin(
  width: number,
  height: number,
  maxSide: number = MAX_PHOTO_SIDE,
): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

// toBlob prend une fonction de rappel : on l'enveloppe dans une promesse
function toJpeg(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
}

/**
 * Allège une photo dans le navigateur : 1600 px au plus, en JPEG, 1 Mo au plus.
 * Redessiner l'image dans un canvas ne garde aucune métadonnée : les EXIF (dont le GPS)
 * ne quittent jamais le téléphone. Le serveur nettoie quand même (seconde ceinture).
 */
export async function compressPhoto(file: Blob): Promise<Blob> {
  // 1. Décoder ; « from-image » (valeur par défaut) applique la rotation des EXIF.
  // Source : MDN, Window.createImageBitmap, options.imageOrientation.
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoCompressionError("Ce fichier n'est pas une image lisible.");
  }

  try {
    // 2. Redessiner à la bonne taille
    const size = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context)
      throw new PhotoCompressionError(
        "Le navigateur ne peut pas alléger la photo.",
      );
    context.drawImage(bitmap, 0, 0, size.width, size.height);

    // 3. Encoder en JPEG, en baissant la qualité si la photo reste trop lourde
    for (const quality of QUALITIES) {
      const blob = await toJpeg(canvas, quality);
      // Format non pris en charge : toBlob rend du PNG sans prévenir (MDN, toBlob)
      if (!blob || blob.type !== "image/jpeg") {
        throw new PhotoCompressionError(
          "Le navigateur ne peut pas alléger la photo.",
        );
      }
      if (blob.size <= MAX_PHOTO_BYTES) return blob;
    }
    throw new PhotoCompressionError(
      "La photo reste trop lourde, même allégée.",
    );
  } finally {
    bitmap.close(); // libère la mémoire de l'image décodée
  }
}
