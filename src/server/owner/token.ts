import "server-only";

import { createHash, randomBytes } from "node:crypto";

/** Crée le secret gardé par le téléphone : 32 octets aléatoires, lisibles dans un cookie. */
export function createOwnerToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Empreinte du secret, seule valeur enregistrée en base (comme un mot de passe). */
export function hashOwnerToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
