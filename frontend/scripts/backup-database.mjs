import { config } from "dotenv";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(root, ".env.local"), quiet: true });

const target = process.argv[2] ?? "cloud";
const connectionString =
  target === "local" ? process.env.DATABASE_URL : process.env.CLOUD_DATABASE_URL;

if (!connectionString?.trim()) {
  console.error(`[ERROR] Missing connection string for target "${target}".`);
  process.exit(1);
}

const client = new pg.Client({
  connectionString,
  connectionTimeoutMillis: 20_000,
  ssl: connectionString.includes("sslmode=require") ? { rejectUnauthorized: true } : undefined,
});

await client.connect();
try {
  const host = new URL(connectionString.replace(/^postgres:/, "postgresql:")).host;
  const tables = await client.query(`
    SELECT c.relname AS table_name,
           COALESCE(s.n_live_tup, 0)::bigint AS estimated_rows
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY c.relname
  `);
  const columns = await client.query(`
    SELECT table_name, column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position
  `);
  const indexes = await client.query(`
    SELECT tablename, indexname, indexdef
    FROM pg_indexes
    WHERE schemaname = 'public'
    ORDER BY tablename, indexname
  `);
  const fks = await client.query(`
    SELECT
      tc.table_name,
      kcu.column_name,
      ccu.table_name AS foreign_table_name,
      ccu.column_name AS foreign_column_name,
      tc.constraint_name
    FROM information_schema.table_constraints AS tc
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
    WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public'
    ORDER BY tc.table_name, tc.constraint_name
  `);
  const migrations = await client.query(`
    SELECT migration_name, finished_at, applied_steps_count
    FROM "_prisma_migrations"
    ORDER BY finished_at NULLS LAST, migration_name
  `).catch(() => ({ rows: [] }));

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = resolve(root, ".local", "backups");
  await mkdir(outDir, { recursive: true });
  const outPath = resolve(outDir, `${target}-schema-${stamp}.json`);
  const payload = {
    target,
    host,
    capturedAt: new Date().toISOString(),
    tables: tables.rows,
    columns: columns.rows,
    indexes: indexes.rows,
    foreignKeys: fks.rows,
    migrations: migrations.rows,
  };
  const body = `${JSON.stringify(payload, null, 2)}\n`;
  await writeFile(outPath, body, "utf8");
  const { createHash } = await import("node:crypto");
  const checksum = createHash("sha256").update(body).digest("hex");
  await client.query(
    `INSERT INTO "BackupRecord" (id, "ownerId", target, kind, status, "fileName", "byteSize", checksum, detail, "createdAt")
     VALUES ($1, NULL, $2, 'schema', 'succeeded', $3, $4, $5, $6, CURRENT_TIMESTAMP)`,
    [
      `bak_${stamp}`,
      target,
      `${target}-schema-${stamp}.json`,
      Buffer.byteLength(body),
      checksum,
      `tables=${tables.rows.length}; indexes=${indexes.rows.length}; foreignKeys=${fks.rows.length}`,
    ],
  ).catch((error) => {
    console.warn(`[WARN] BackupRecord insert skipped: ${error instanceof Error ? error.message : String(error)}`);
  });
  console.log(`[OK] Backup catalog written: ${outPath}`);
  console.log(`[OK] Tables: ${tables.rows.length}; indexes: ${indexes.rows.length}; foreign keys: ${fks.rows.length}`);
  console.log(`[OK] checksum=${checksum.slice(0, 12)}…`);
} finally {
  await client.end();
}
