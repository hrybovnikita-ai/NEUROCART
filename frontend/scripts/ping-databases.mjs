import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });

async function ping(label, connectionString) {
  if (!connectionString?.trim()) {
    console.log(JSON.stringify({ label, status: "missing" }));
    return;
  }
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 15_000,
    ssl: connectionString.includes("sslmode=require") ? { rejectUnauthorized: true } : undefined,
  });
  try {
    await client.connect();
    const result = await client.query(`
      SELECT current_database() AS db,
             pg_size_pretty(pg_database_size(current_database())) AS size,
             (
               SELECT COUNT(*)::int
               FROM information_schema.tables
               WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
             ) AS tables
    `);
    console.log(JSON.stringify({ label, status: "online", ...result.rows[0] }));
  } catch (error) {
    console.log(JSON.stringify({ label, status: "error", message: error instanceof Error ? error.message : String(error) }));
  } finally {
    await client.end().catch(() => undefined);
  }
}

await ping("local", process.env.DATABASE_URL);
await ping("cloud", process.env.CLOUD_DATABASE_URL);
await ping("neon", process.env.NEON_DATABASE_URL);
