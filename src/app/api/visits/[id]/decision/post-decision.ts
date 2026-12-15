import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  decide,
  NothingToConfirmError,
  VisitNotFoundError,
} from "@/server/domain/decisions";
import { recognizeOwner } from "@/server/domain/owners";
import { VisitNotAwaitingDecisionError } from "@/server/repository/visits";

import { readOwnerToken, setOwnerCookie } from "../../../_shared/owner-cookie";

/** Le corps attendu tient en quelques octets : au-delà, ce n'est pas une décision. */
const MAX_BODY_BYTES = 1024;

/** Sans ce contrôle, Postgres refuserait le format (22P02) et l'appli répondrait 500. */
const visitIdSchema = z.uuid();

/** Une liste fermée : rien d'autre que ces deux réponses n'entre. */
const decisionBody = z.object({ answer: z.enum(["accepted", "unknown"]) });

function errorResponse(status: number, message: string): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

/** Traduit une erreur du domaine en code HTTP ; une erreur imprévue remonte (500). */
function domainErrorResponse(error: unknown): NextResponse {
  // 404 aussi pour la visite d'un autre : un 403 révélerait qu'elle existe
  if (error instanceof VisitNotFoundError) {
    return errorResponse(404, "Visite introuvable.");
  }
  // 409 : la demande est valide, mais l'état de la visite ne la permet pas
  if (error instanceof VisitNotAwaitingDecisionError) {
    return errorResponse(409, "Cette visite a déjà reçu une réponse.");
  }
  if (error instanceof NothingToConfirmError) {
    return errorResponse(409, "Aucune espèce à confirmer pour cette visite.");
  }
  throw error;
}

/**
 * Le moment de la réponse, côté guichet : vérifier, reconnaître le propriétaire,
 * puis laisser le domaine créer la fiche et noter la décision.
 */
export async function handlePostDecision(
  request: NextRequest,
  visitId: string,
): Promise<NextResponse> {
  const announced = Number(request.headers.get("content-length") ?? 0);
  if (announced > MAX_BODY_BYTES) {
    return errorResponse(413, "Demande trop volumineuse.");
  }

  if (!visitIdSchema.safeParse(visitId).success) {
    return errorResponse(400, "Identifiant de visite invalide.");
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return errorResponse(400, "Demande illisible.");
  }
  const parsed = decisionBody.safeParse(json);
  if (!parsed.success) {
    return errorResponse(
      400,
      "Réponse attendue : « accepted » ou « unknown ».",
    );
  }

  const { ownerId, newToken } = await recognizeOwner(readOwnerToken(request));

  let response: NextResponse;
  try {
    const tree = await decide({ ownerId, visitId, answer: parsed.data.answer });
    response = NextResponse.json(tree, { status: 201 });
  } catch (error) {
    response = domainErrorResponse(error);
  }

  if (newToken) setOwnerCookie(response, newToken);
  return response;
}
