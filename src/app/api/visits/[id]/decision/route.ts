import type { NextRequest } from "next/server";

import { handlePostDecision } from "./post-decision";

// Le moment de la réponse ; toute la logique est dans post-decision.ts.
// RouteContext est généré par Next (next dev, next build, ou next typegen dans la CI).
export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/visits/[id]/decision">,
) {
  const { id } = await params; // Next 16 : params est une promesse
  return handlePostDecision(request, id);
}
