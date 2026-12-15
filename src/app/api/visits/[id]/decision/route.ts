import type { NextRequest } from "next/server";

import { handlePostDecision } from "./post-decision";

// Type écrit à la main : RouteContext n'existe qu'après next dev / next build (la CI lance tsc avant)
type Context = { params: Promise<{ id: string }> };

// Le moment de la réponse ; toute la logique est dans post-decision.ts
export async function POST(request: NextRequest, { params }: Context) {
  const { id } = await params; // Next 16 : params est une promesse
  return handlePostDecision(request, id);
}
