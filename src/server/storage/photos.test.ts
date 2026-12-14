import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { InvalidPhotoError, savePhoto } from "./photos";

// Fabrique une « photo de téléphone » : 3000 × 2000, couchée (orientation 6 = à tourner
// de 90°), avec un modèle de téléphone et une position GPS dans les EXIF.
async function phonePhoto(): Promise<Buffer> {
  return sharp({
    create: {
      width: 3000,
      height: 2000,
      channels: 3,
      background: { r: 60, g: 140, b: 60 },
    },
  })
    .withExif({
      IFD0: { Make: "TelephoneDeTest" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "43/1 26/1 0/1" },
    })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
}

describe("savePhoto", () => {
  let photosDir: string;
  let input: Buffer;

  beforeAll(async () => {
    // Un dossier jetable, effacé à la fin : on ne touche jamais data/photos
    photosDir = await mkdtemp(path.join(tmpdir(), "arboria-photos-"));
    input = await phonePhoto();
  });

  afterAll(async () => {
    await rm(photosDir, { recursive: true, force: true });
  });

  it("la photo d'essai contient bien des EXIF et une orientation (sinon le test ne prouve rien)", async () => {
    const meta = await sharp(input).metadata();
    expect(meta.exif).toBeDefined();
    expect(meta.orientation).toBe(6);
  });

  it("retire les EXIF, donc le GPS", async () => {
    const saved = await savePhoto(input, photosDir);
    const file = await readFile(path.join(photosDir, saved.storagePath));

    const meta = await sharp(file).metadata();
    expect(meta.exif).toBeUndefined();
    expect(file.includes("TelephoneDeTest")).toBe(false);
  });

  it("redresse la photo, puis la ramène à 1600 px au plus", async () => {
    const saved = await savePhoto(input, photosDir);

    // 3000 × 2000 couchée → 2000 × 3000 debout → 1067 × 1600
    expect(saved.height).toBe(1600);
    expect(saved.width).toBe(1067);
  });

  it("rend une fiche fidèle au fichier rangé", async () => {
    const saved = await savePhoto(input, photosDir);
    const file = await readFile(path.join(photosDir, saved.storagePath));

    expect(saved.storagePath).toMatch(/^[0-9a-f-]{36}\.jpg$/);
    expect(saved.sizeBytes).toBe(file.length);
    expect(saved.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("n'agrandit pas une petite photo", async () => {
    const small = await sharp({
      create: { width: 800, height: 600, channels: 3, background: "#3c8c3c" },
    })
      .jpeg()
      .toBuffer();

    const saved = await savePhoto(small, photosDir);

    expect([saved.width, saved.height]).toEqual([800, 600]);
  });

  it("refuse un fichier qui n'est pas une image", async () => {
    const notAnImage = Buffer.from("ceci n'est pas une photo");

    await expect(savePhoto(notAnImage, photosDir)).rejects.toThrow(
      InvalidPhotoError,
    );
  });
});
