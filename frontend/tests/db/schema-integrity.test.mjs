import { test } from "node:test";
import assert from "node:assert/strict";
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });

const requiredTables = [
  "user",
  "session",
  "account",
  "verification",
  "Product",
  "Customer",
  "Order",
  "OrderItem",
  "Dataset",
  "UserProfile",
  "UserSettings",
  "Notification",
  "AiPrediction",
  "AiModelMetadata",
  "AiTrainingDataset",
  "AiExecutionHistory",
  "BackgroundJob",
  "AuditLog",
  "BackupRecord",
  "ProductEmbedding",
  "WebhookEndpoint",
  "WebhookDelivery",
  "ReportDefinition",
  "ReportRun",
  "TrainingExperiment",
];

async function inspect(label, connectionString) {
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
    `);
    const names = new Set(tables.rows.map((row) => row.table_name));
    for (const table of requiredTables) {
      assert.ok(names.has(table), `${label} missing table ${table}`);
    }

    const indexes = await client.query(`
      SELECT indexname FROM pg_indexes
      WHERE schemaname = 'public'
        AND indexname IN (
          'Product_ownerId_stock_idx',
          'Notification_ownerId_createdAt_idx',
          'AiPrediction_ownerId_kind_createdAt_idx',
          'AiModelMetadata_ownerId_key_key',
          'BackgroundJob_ownerId_status_createdAt_idx',
          'ProductEmbedding_ownerId_productId_model_key',
          'AuditLog_ownerId_createdAt_idx',
          'user_role_idx'
        )
    `);
    assert.equal(indexes.rowCount, 8, `${label} missing workspace/AI/database platform indexes`);

    const fks = await client.query(`
      SELECT con.conname
      FROM pg_constraint con
      JOIN pg_namespace n ON n.oid = con.connamespace
      WHERE n.nspname = 'public' AND con.contype = 'f'
    `);
    const fkNames = new Set(fks.rows.map((row) => row.conname));
    for (const name of [
      "UserProfile_userId_fkey",
      "UserSettings_userId_fkey",
      "Notification_ownerId_fkey",
      "AiPrediction_ownerId_fkey",
      "AiModelMetadata_ownerId_fkey",
      "BackgroundJob_ownerId_fkey",
      "Product_ownerId_fkey",
      "Order_ownerId_fkey",
    ]) {
      assert.ok(fkNames.has(name), `${label} missing foreign key ${name}`);
    }
    assert.ok(fkNames.size >= 17, `${label} expected at least 17 foreign keys`);

    const migrations = await client.query(`
      SELECT COUNT(*)::int AS count
      FROM "_prisma_migrations"
      WHERE migration_name IN (
        '20261205193000_workspace_extensions',
        '20261205201500_ai_platform_extensions',
        '20261205210000_database_platform'
      )
    `);
    assert.equal(migrations.rows[0].count, 3, `${label} missing database platform migrations`);

    return { label, tables: names.size, foreignKeys: fks.rows.length };
  } finally {
    await client.end();
  }
}

test("local and cloud PostgreSQL schemas include workspace extensions", { timeout: 60_000 }, async () => {
  const local = await inspect("local", process.env.DATABASE_URL);
  const cloud = await inspect("cloud", process.env.CLOUD_DATABASE_URL);
  assert.equal(local.tables, cloud.tables);
  assert.equal(local.foreignKeys, cloud.foreignKeys);
});
