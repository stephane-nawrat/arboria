import "server-only";

import { sql } from "drizzle-orm";

import { db } from "./db";

/**
 * Vide toutes les tables d'arboria : chaque test part d'une base propre.
 * Réservé aux tests : refuse de tourner sur une base dont le nom ne finit pas par _test.
 */
export async function resetDatabase(): Promise<void> {
  // Deuxième garde-fou, au plus près du geste dangereux (le premier est dans vitest.setup.ts)
  const [{ name }] = (
    await db.execute<{ name: string }>(sql`select current_database() as name`)
  ).rows;
  if (!name.endsWith("_test")) {
    throw new Error(`resetDatabase refusé sur la base « ${name} »`);
  }

  // Les tables d'arboria, lues dans la base : une table ajoutée plus tard est vidée aussi.
  // spatial_ref_sys appartient à PostGIS : on n'y touche pas.
  const { rows } = await db.execute<{ tablename: string }>(sql`
    select tablename from pg_tables
    where schemaname = 'public' and tablename <> 'spatial_ref_sys'
  `);
  // Base sans tables : les migrations n'ont pas été appliquées (message clair plutôt que SQL cassé)
  if (rows.length === 0) {
    throw new Error(
      `Aucune table dans « ${name} » : lance npm run db:migrate:test`,
    );
  }
  const tables = rows.map((row) => `"${row.tablename}"`).join(", ");

  // CASCADE : vide aussi les tables liées, sans se soucier de l'ordre
  await db.execute(sql.raw(`truncate table ${tables} cascade`));
}
