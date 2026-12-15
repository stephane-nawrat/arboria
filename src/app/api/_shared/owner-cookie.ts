import "server-only";

import type { NextRequest, NextResponse } from "next/server";

/** Nom du cookie qui porte le jeton du propriétaire. */
export const OWNER_COOKIE = "arboria_owner";

/** 400 jours : la durée maximale que les navigateurs gardent (RFC 6265bis, § 5.5). */
const FOUR_HUNDRED_DAYS = 400 * 24 * 60 * 60;

/** Lit le jeton envoyé par le téléphone ; rien s'il n'y a pas de cookie. Il reste à le valider. */
export function readOwnerToken(request: NextRequest): string | null {
  return request.cookies.get(OWNER_COOKIE)?.value ?? null;
}

/** Pose le jeton sur la réponse ; le téléphone le renverra à chaque demande. */
export function setOwnerCookie(response: NextResponse, token: string): void {
  response.cookies.set(OWNER_COOKIE, token, {
    httpOnly: true, // illisible par le JavaScript de la page : un script injecté ne peut pas le voler
    secure: true, // seulement en HTTPS (localhost est accepté par les navigateurs)
    sameSite: "lax", // un autre site ne peut pas envoyer de POST avec ce cookie
    path: "/", // valable pour toute l'appli
    maxAge: FOUR_HUNDRED_DAYS,
  });
}
