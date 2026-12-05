import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(root, ".env.local"), quiet: true });

async function catalog(label, connectionString) {
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 20_000,
    ssl: connectionString.includes("sslmode=require") ? { rejectUnauthorized: true } : undefined,
  });
  await client.connect();
  try {
    const tables = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);
    const indexes = await client.query(`
      SELECT tablename || ':' || indexname AS key
      FROM pg_indexes
      WHERE schemaname = 'public'
      ORDER BY 1
    `);
    const fks = await client.query(`
      SELECT tc.table_name || '>' || ccu.table_name || ':' || tc.constraint_name AS key
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
      WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public'
      ORDER BY 1
    `);
    const migrations = await client.query(`
      SELECT migration_name FROM "_prisma_migrations" ORDER BY migration_name
    `);
    return {
      label,
      host: new URL(connectionString.replace(/^postgres:/, "postgresql:")).host,
      tables: tables.rows.map((row) => row.table_name),
      indexes: indexes.rows.map((row) => row.key),
      foreignKeys: fks.rows.map((row) => row.key),
      migrations: migrations.rows.map((row) => row.migration_name),
    };
  } finally {
    await client.end();
  }
}

function diff(a, b) {
  const left = new Set(a);
  const right = new Set(b);
  return {
    onlyLocal: [...left].filter((value) => !right.has(value)),
    onlyCloud: [...right].filter((value) => !left.has(value)),
  };
}

const local = await catalog("local", process.env.DATABASE_URL);
const cloud = await catalog("cloud", process.env.CLOUD_DATABASE_URL);
const neonUrl = process.env.NEON_DATABASE_URL?.trim();
const neon = neonUrl ? await catalog("neon", neonUrl) : null;

const localCloudInSync =
  diff(local.tables, cloud.tables).onlyLocal.length === 0 &&
  diff(local.tables, cloud.tables).onlyCloud.length === 0 &&
  diff(local.indexes, cloud.indexes).onlyLocal.length === 0 &&
  diff(local.indexes, cloud.indexes).onlyCloud.length === 0 &&
  diff(local.foreignKeys, cloud.foreignKeys).onlyLocal.length === 0 &&
  diff(local.foreignKeys, cloud.foreignKeys).onlyCloud.length === 0 &&
  diff(local.migrations, cloud.migrations).onlyLocal.length === 0 &&
  diff(local.migrations, cloud.migrations).onlyCloud.length === 0;

const report = {
  localHost: local.host,
  cloudHost: cloud.host,
  neonHost: neon?.host ?? null,
  tables: diff(local.tables, cloud.tables),
  indexes: diff(local.indexes, cloud.indexes),
  foreignKeys: diff(local.foreignKeys, cloud.foreignKeys),
  migrations: diff(local.migrations, cloud.migrations),
  neonVsLocal: neon
    ? {
        tables: diff(local.tables, neon.tables),
        migrations: diff(local.migrations, neon.migrations),
      }
    : null,
  inSync: localCloudInSync,
};

console.log(JSON.stringify(report, null, 2));
process.exit(report.inSync ? 0 : 2);
