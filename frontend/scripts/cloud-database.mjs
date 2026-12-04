import { config } from "dotenv";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import pg from "pg";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(root, ".env.local"), quiet: true });

const mode = process.argv[2] ?? "check";

function requireCloudUrl() {
  const url = process.env.CLOUD_DATABASE_URL?.trim();
  if (!url) {
    console.error("[ERROR] CLOUD_DATABASE_URL is missing from .env.local");
    process.exit(1);
  }
  return url;
}

async function checkConnectivity(cloudUrl) {
  const client = new pg.Client({
    connectionString: cloudUrl,
    connectionTimeoutMillis: 15_000,
    ssl: cloudUrl.includes("sslmode=require") ? { rejectUnauthorized: true } : undefined,
  });
  try {
    await client.connect();
    await client.query("SELECT 1 AS ok");
    const tables = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
      LIMIT 20
    `);
    console.log("[OK] Prisma Postgres cloud database is reachable (db.prisma.io).");
    console.log(`[OK] Public tables visible: ${tables.rows.length}`);
    if (tables.rows.length > 0) {
      console.log(`[INFO] Tables: ${tables.rows.map((row) => row.table_name).join(", ")}`);
    }
    return true;
  } finally {
    await client.end().catch(() => undefined);
  }
}

function runMigrations(cloudUrl) {
  console.log("[INFO] Applying prisma/migrations to CLOUD target only (local DATABASE_URL unchanged).");
  const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: cloudUrl },
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    console.error("[ERROR] Cloud migration deploy failed.");
    process.exit(result.status ?? 1);
  }
  console.log("[OK] Cloud migrations applied (migrate deploy).");
}

const cloudUrl = requireCloudUrl();

if (mode === "check") {
  await checkConnectivity(cloudUrl);
} else if (mode === "migrate") {
  await checkConnectivity(cloudUrl);
  runMigrations(cloudUrl);
} else {
  console.error("Usage: node scripts/cloud-database.mjs [check|migrate]");
  process.exit(1);
}