import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  type ObservationServices,
  submitObservation,
} from "@/server/domain/observations";
import { recognizeOwner } from "@/server/domain/owners";
import { InvalidPhotoError } from "@/server/storage/photos";

import { readOwnerToken, setOwnerCookie } from "../_shared/owner-cookie";

/** 1 Mo par photo (data-model, règle 7) : le téléphone compresse avant d'envoyer. */
export const MAX_PHOTO_BYTES = 1_000_000;
/** Marge pour l'emballage du formulaire (séparateurs, champs texte). */
const MAX_BODY_BYTES = MAX_PHOTO_BYTES + 64 * 1024;

/**
 * Un nombre écrit dans un champ de formulaire. On refuse le texte vide AVANT de convertir :
 * Number("") vaut 0, et une position oubliée deviendrait 0°, 0°.
 * zod 4 refuse aussi NaN (« abc ») et Infinity (vérifié sur la version installée).
 */
const numberField = z.string().trim().min(1).pipe(z.coerce.number());

const observationForm = z.object({
  photo: z.file(), // la taille est vérifiée à part (réponse 413) ; le contenu, par sharp
  longitude: numberField.pipe(z.number().min(-180).max(180)),
  latitude: numberField.pipe(z.number().min(-90).max(90)),
  gpsAccuracy: numberField.pipe(z.number().min(0)),
});

function errorResponse(status: number, message: string): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Le moment de la photo, côté guichet : vérifier le dossier, reconnaître le propriétaire,
 * puis passer la main au domaine. Une erreur imprévue remonte : Next répond 500, sans détail.
 */
export async function handlePostObservation(
  request: NextRequest,
  services?: ObservationServices,
): Promise<NextResponse> {
  // 1. Premier barrage, avant de lire : la taille annoncée (elle peut manquer, voir l'étape 5)
  const announced = Number(request.headers.get("content-length") ?? 0);
  if (announced > MAX_BODY_BYTES) {
    return errorResponse(413, "La photo dépasse 1 Mo.");
  }

  // 2. Lire et vérifier le formulaire
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse(400, "Formulaire illisible.");
  }

  const parsed = observationForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    return errorResponse(400, "Il manque la photo ou une position GPS valide.");
  }
  const { photo, longitude, latitude, gpsAccuracy } = parsed.data;

  // Second barrage : la taille réelle du fichier
  if (photo.size > MAX_PHOTO_BYTES) {
    return errorResponse(413, "La photo dépasse 1 Mo.");
  }

  // 3. Le propriétaire : seulement pour une demande valide (pas de fiche pour du bruit)
  const { ownerId, newToken } = await recognizeOwner(readOwnerToken(request));

  let response: NextResponse;
  try {
    const observation = await submitObservation(
      {
        ownerId,
        image: new Uint8Array(await photo.arrayBuffer()),
        longitude,
        latitude,
        gpsAccuracy,
      },
      services,
    );
    response = NextResponse.json(observation, { status: 201 });
  } catch (error) {
    if (!(error instanceof InvalidPhotoError)) throw error;
    response = errorResponse(400, "Le fichier n'est pas une image lisible.");
  }

  // 4. Nouveau propriétaire : le téléphone garde son jeton pour la prochaine fois
  if (newToken) setOwnerCookie(response, newToken);
  return response;
}
