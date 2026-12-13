import "server-only";

import { drizzle } from "drizzle-orm/node-postgres";

import { env } from "@/server/env";

// Un seul point d'accès à la base pour toute l'appli
export const db = drizzle(env.databaseUrl, { casing: "snake_case" });
