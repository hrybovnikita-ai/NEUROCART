/**
 * Non-destructive recovery verification for the latest pg_dump backup.
 * Uses `pg_restore --list` only — never applies --clean or writes to the database.
 */
import { config } from "dotenv";
import { readdir, readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(root, ".env.local"), quiet: true });

const target = process.argv[2] ?? "local";
const outDir = resolve(root, ".local", "backups");
const files = (await readdir(outDir).catch(() => [])).filter(
  (name) => name.startsWith(`${target}-pgdump-`) && name.endsWith(".dump"),
);
if (files.length === 0) {
  console.error(`[ERROR] No pg_dump files found for target "${target}" in ${outDir}`);
  process.exit(1);
}
files.sort();
const latest = files[files.length - 1];
const dumpPath = resolve(outDir, latest);
const body = await readFile(dumpPath);
const checksum = createHash("sha256").update(body).digest("hex");
const size = (await stat(dumpPath)).size;

const list = await new Promise((resolvePromise) => {
  const child = spawn("pg_restore", ["--list", dumpPath], { stdio: ["ignore", "pipe", "pipe"] });
  const out = [];
  const err = [];
  child.stdout?.on("data", (chunk) => out.push(chunk));
  child.stderr?.on("data", (chunk) => err.push(chunk));
  child.on("error", () =>
    resolvePromise({ ok: false, detail: "pg_restore not available on PATH" }),
  );
  child.on("exit", (code) => {
    resolvePromise({
      ok: code === 0,
      detail: Buffer.concat(out).toString("utf8").slice(0, 4_000),
      error: Buffer.concat(err).toString("utf8").slice(0, 1_000),
    });
  });
});

console.log(
  JSON.stringify(
    {
      fileName: latest,
      byteSize: size,
      checksum,
      listOk: list.ok,
      tocPreview: list.detail?.split("\n").slice(0, 20) ?? [],
      error: list.error || null,
      note: "Verification only. No database restore was performed.",
    },
    null,
    2,
  ),
);
process.exit(list.ok ? 0 : 2);
