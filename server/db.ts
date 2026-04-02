import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "@shared/schema";

let db: ReturnType<typeof drizzle> | null = null;

if (process.env.DATABASE_URL) {
  try {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    db = drizzle(pool, { schema });
  } catch (err) {
    console.warn("⚠️  Failed to create database pool — running without database:", (err as Error).message);
  }
} else {
  console.warn("⚠️  DATABASE_URL not set — running without database (projects won't persist).");
}

export { db };
