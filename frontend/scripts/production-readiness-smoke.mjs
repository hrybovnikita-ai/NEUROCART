/**
 * Non-destructive readiness checks for cloud Postgres, Redis, FastAPI, workers, file durability.
 * Never prints secrets. Never resets or deletes user data (creates/removes only its own audit rows).
 */
import { config } from "dotenv";
import { createHash, randomBytes } from "node:crypto";
import { createClient } from "redis";
import pg from "pg";

config({ path: ".env.local", quiet: true });

const report = {
  cloudPostgres: null,
  redis: null,
  fastapi: null,
  workerQueue: null,
  filePersistence: null,
  ok: false,
  blockers: [],
};

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

async function checkCloud() {
  const url = process.env.CLOUD_DATABASE_URL || process.env.DIRECT_DATABASE_URL;
  if (!url) {
    report.cloudPostgres = { ok: false, reason: "CLOUD_DATABASE_URL unset" };
    report.blockers.push("cloud_postgres_unconfigured");
    return;
  }
  const client = new pg.Client({
    connectionString: url,
    ssl: /sslmode=require/i.test(url) ? { rejectUnauthorized: true } : undefined,
  });
  await client.connect();
  try {
    const tables = await client.query(`
      SELECT count(*)::int AS n
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    `);
    const bytes = await client.query(`
      SELECT count(*)::int AS n
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'FileAsset' AND column_name = 'contentBytes'
    `);
    const revisions = await client.query(`
      SELECT count(*)::int AS n
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'RecordRevision'
    `);
    report.cloudPostgres = {
      ok: true,
      host: hostOf(url),
      tables: tables.rows[0].n,
      fileBytesColumn: bytes.rows[0].n === 1,
      recordRevisionTable: revisions.rows[0].n === 1,
    };
  } finally {
    await client.end();
  }
}

async function checkRedis() {
  const url = process.env.REDIS_URL || process.env.VALKEY_URL;
  if (!url) {
    report.redis = { ok: false, reason: "REDIS_URL/VALKEY_URL unset" };
    report.blockers.push("redis_unconfigured");
    return;
  }
  const client = createClient({ url });
  client.on("error", () => undefined);
  await client.connect();
  try {
    const pong = await client.ping();
    const key = `neurocart:audit:readiness:${randomBytes(6).toString("hex")}`;
    await client.set(key, "1", { EX: 30 });
    const value = await client.get(key);
    await client.del(key);
    report.redis = { ok: pong === "PONG" && value === "1", host: hostOf(url) };
    if (!report.redis.ok) report.blockers.push("redis_ping_failed");
  } finally {
    await client.quit().catch(() => undefined);
  }
}

async function checkFastapi() {
  const base = (process.env.AI_ENGINE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
  try {
    const response = await fetch(`${base}/health`, { cache: "no-store" });
    const body = await response.json().catch(() => ({}));
    report.fastapi = {
      ok: response.ok,
      status: response.status,
      url: base,
      ready: Boolean(body?.status === "ok" || body?.ok || body?.device),
    };
    if (!report.fastapi.ok) report.blockers.push("fastapi_unreachable");
  } catch (error) {
    report.fastapi = {
      ok: false,
      url: base,
      error: error instanceof Error ? error.message : String(error),
    };
    report.blockers.push("fastapi_unreachable");
  }
}

async function checkWorkerQueue() {
  const url = process.env.REDIS_URL || process.env.VALKEY_URL;
  if (!url) {
    report.workerQueue = { ok: false, reason: "redis_missing" };
    return;
  }
  const client = createClient({ url });
  client.on("error", () => undefined);
  await client.connect();
  try {
    const keys = await client.keys("bull:*");
    report.workerQueue = {
      ok: true,
      bullKeys: keys.length,
      note: keys.length === 0 ? "No queued BullMQ keys yet (idle is healthy)." : "BullMQ keys present.",
    };
  } finally {
    await client.quit().catch(() => undefined);
  }
}

async function checkFilePersistence() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    report.filePersistence = { ok: false, reason: "DATABASE_URL unset" };
    report.blockers.push("local_db_unconfigured");
    return;
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const owner = await client.query(`SELECT id FROM "user" LIMIT 1`);
    if (!owner.rowCount) {
      report.filePersistence = { ok: false, reason: "no_user_for_smoke" };
      report.blockers.push("file_persistence_needs_user");
      return;
    }
    const ownerId = owner.rows[0].id;
    const marker = `ready-${Date.now()}`;
    const payload = Buffer.from(`a,b\n${marker},1\n`);
    const checksum = createHash("sha256").update(payload).digest("hex");
    const inserted = await client.query(
      `INSERT INTO "FileAsset"
        ("id","ownerId","name","mimeType","sizeBytes","checksum","category","storagePath","contentBytes","metadata","createdAt","updatedAt")
       VALUES ($1,$2,$3,'text/csv',$4,$5,'audit',$6,$7,$8::jsonb,NOW(),NOW())
       RETURNING id`,
      [
        `cmx${randomBytes(12).toString("hex")}`,
        ownerId,
        `${marker}.csv`,
        payload.length,
        checksum,
        `db://${marker}`,
        payload,
        JSON.stringify({ durable: "postgres", audit: true }),
      ],
    );
    const id = inserted.rows[0].id;
    const roundTrip = await client.query(`SELECT "contentBytes", checksum FROM "FileAsset" WHERE id = $1`, [id]);
    const bytes = roundTrip.rows[0].contentBytes;
    const ok =
      Buffer.isBuffer(bytes) &&
      createHash("sha256").update(bytes).digest("hex") === checksum;
    await client.query(`DELETE FROM "FileAsset" WHERE id = $1`, [id]);
    report.filePersistence = { ok, source: "postgres-contentBytes", bytes: payload.length };
    if (!ok) report.blockers.push("file_persistence_failed");
  } finally {
    await client.end();
  }
}

await checkCloud();
await checkRedis();
await checkFastapi();
await checkWorkerQueue();
await checkFilePersistence();
report.ok = report.blockers.length === 0;
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
