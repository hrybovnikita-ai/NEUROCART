/**
 * Full PostgreSQL backup via pg_dump when available.
 * Falls back to schema catalog JSON (existing backup-database.mjs behavior) if pg_dump is missing.
 * Never resets or restores automatically.
 */
import { config } from "dotenv";
import { createHash } from "node:crypto";
import { mkdir, writeFile, access } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import pg from "pg";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(root, ".env.local"), quiet: true });

const target = process.argv[2] ?? "local";
const connectionString =
  target === "local" ? process.env.DATABASE_URL : process.env.CLOUD_DATABASE_URL;

if (!connectionString?.trim()) {
  console.error(`[ERROR] Missing connection string for target "${target}".`);
  process.exit(1);
}

async function whichPgDump() {
  const candidates = ["pg_dump", "pg_dump.exe"];
  for (const bin of candidates) {
    const ok = await new Promise((resolvePromise) => {
      const child = spawn(bin, ["--version"], { stdio: ["ignore", "pipe", "ignore"] });
      child.on("error", () => resolvePromise(false));
      child.on("exit", (code) => resolvePromise(code === 0));
    });
    if (ok) return bin;
  }
  return null;
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const outDir = resolve(root, ".local", "backups");
await mkdir(outDir, { recursive: true });

const pgDump = await whichPgDump();
if (!pgDump) {
  console.warn("[WARN] pg_dump not found on PATH. Writing schema catalog instead.");
  const child = spawn(process.execPath, [resolve(root, "scripts/backup-database.mjs"), target], {
    stdio: "inherit",
    env: process.env,
  });
  child.on("exit", (code) => process.exit(code ?? 1));
} else {
  const dumpPath = resolve(outDir, `${target}-pgdump-${stamp}.dump`);
  console.log(`[INFO] Running ${pgDump} for ${target}…`);
  const code = await new Promise((resolvePromise) => {
    const child = spawn(
      pgDump,
      [
        "--format=custom",
        "--no-owner",
        "--no-acl",
        `--file=${dumpPath}`,
        connectionString,
      ],
      { stdio: ["ignore", "inherit", "inherit"] },
    );
    child.on("exit", (exitCode) => resolvePromise(exitCode ?? 1));
  });
  if (code !== 0) {
    console.error(`[ERROR] pg_dump failed with code ${code}`);
    process.exit(code);
  }
  const { readFile, stat } = await import("node:fs/promises");
  const body = await readFile(dumpPath);
  const checksum = createHash("sha256").update(body).digest("hex");
  const size = (await stat(dumpPath)).size;

  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 20_000,
    ssl: connectionString.includes("sslmode=require") ? { rejectUnauthorized: true } : undefined,
  });
  await client.connect();
  try {
    await client.query(
      `INSERT INTO "BackupRecord" (id, "ownerId", target, kind, status, "fileName", "byteSize", checksum, detail, "createdAt")
       VALUES ($1, NULL, $2, 'pg_dump', 'succeeded', $3, $4, $5, $6, CURRENT_TIMESTAMP)`,
      [
        `pgd_${stamp}`,
        target,
        `${target}-pgdump-${stamp}.dump`,
        size,
        checksum,
        "format=custom; tool=pg_dump",
      ],
    ).catch((error) => {
      console.warn(`[WARN] BackupRecord insert skipped: ${error instanceof Error ? error.message : String(error)}`);
    });
  } finally {
    await client.end();
  }

  const verifyPath = resolve(outDir, `${target}-pgdump-${stamp}.list.txt`);
  await new Promise((resolvePromise) => {
    const child = spawn("pg_restore", ["--list", dumpPath], {
      stdio: ["ignore", "pipe", "inherit"],
    });
    const chunks = [];
    child.stdout?.on("data", (chunk) => chunks.push(chunk));
    child.on("exit", async () => {
      await writeFile(verifyPath, Buffer.concat(chunks));
      resolvePromise();
    });
    child.on("error", async () => {
      await writeFile(verifyPath, "pg_restore not available for list verification\n");
      resolvePromise();
    });
  });

  await access(dumpPath);
  console.log(`[OK] pg_dump written: ${dumpPath}`);
  console.log(`[OK] checksum=${checksum.slice(0, 12)}… size=${size}`);
  console.log(`[OK] recovery verification list: ${verifyPath}`);
  console.log("[OK] Restore is manual: pg_restore --clean --if-exists -d <DATABASE_URL> <dumpfile>");
}
