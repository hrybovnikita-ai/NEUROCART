import { config } from "dotenv";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import pg from "pg";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(root, ".env.local"), quiet: true });

const mode = process.argv[2] ?? "check";

function isPooled(url) {
  try {
    const parsed = new URL(url.replace(/^postgres:/i, "postgresql:"));
    return parsed.hostname.includes("-pooler.") || parsed.searchParams.get("pgbouncer") === "true";
  } catch {
    return false;
  }
}

function requireCloudUrl() {
  const url = process.env.CLOUD_DATABASE_URL?.trim();
  if (!url) {
    console.error("[ERROR] CLOUD_DATABASE_URL is missing from .env.local");
    process.exit(1);
  }
  return url;
}

/** Migrations must use a direct (non-pooler) connection. */
function resolveMigrateUrl() {
  const candidates = [
    process.env.DIRECT_DATABASE_URL,
    process.env.DATABASE_URL_UNPOOLED,
    process.env.CLOUD_DATABASE_URL,
  ];
  for (const candidate of candidates) {
    const value = candidate?.trim();
    if (!value) continue;
    if (isPooled(value)) {
      console.warn(`[WARN] Skipping pooled migrate candidate host for safe deploy.`);
      continue;
    }
    return value;
  }
  const fallback = requireCloudUrl();
  if (isPooled(fallback)) {
    console.error("[ERROR] Refusing to run migrate deploy against a pooled connection. Set DIRECT_DATABASE_URL.");
    process.exit(1);
  }
  return fallback;
}

async function checkConnectivity(cloudUrl, label = "cloud") {
  const client = new pg.Client({
    connectionString: cloudUrl,
    connectionTimeoutMillis: 15_000,
    ssl: cloudUrl.includes("sslmode=require") || cloudUrl.includes("sslmode=verify")
      ? { rejectUnauthorized: true }
      : undefined,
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
    const host = new URL(cloudUrl.replace(/^postgres:/i, "postgresql:")).host;
    console.log(`[OK] ${label} PostgreSQL is reachable (${host}).`);
    console.log(`[OK] Public tables visible: ${tables.rows.length}`);
    if (tables.rows.length > 0) {
      console.log(`[INFO] Tables: ${tables.rows.map((row) => row.table_name).join(", ")}`);
    }
    return true;
  } finally {
    await client.end().catch(() => undefined);
  }
}

function runMigrations(migrateUrl) {
  console.log("[INFO] Applying prisma/migrations with DIRECT/non-pooler URL (local DATABASE_URL unchanged).");
  console.log("[INFO] This never resets or drops data — migrate deploy only.");
  const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: migrateUrl },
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
  const migrateUrl = resolveMigrateUrl();
  await checkConnectivity(migrateUrl, "migrate-target");
  runMigrations(migrateUrl);
} else {
  console.error("Usage: node scripts/cloud-database.mjs [check|migrate]");
  process.exit(1);
}