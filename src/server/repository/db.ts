import "server-only";

import { drizzle } from "drizzle-orm/node-postgres";

import { env } from "@/server/env";

// Un seul point d'accès à la base pour toute l'appli
export const db = drizzle(env.databaseUrl, { casing: "snake_case" });

/** Une transaction ouverte par db.transaction(async (tx) => …). */
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Ce avec quoi un rayonnage écrit : la connexion générale (db) ou une transaction (tx).
 * Chaque rayonnage le reçoit en dernier paramètre, db par défaut :
 * l'archiviste y passe sa transaction pour que tout soit annulé d'un coup en cas d'échec.
 */
export type Executor = typeof db | Transaction;
