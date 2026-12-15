import type { NextRequest } from "next/server";

import { handlePostObservation } from "./post-observation";

// Le moment de la photo ; toute la logique est dans post-observation.ts
export function POST(request: NextRequest) {
  return handlePostObservation(request);
}
