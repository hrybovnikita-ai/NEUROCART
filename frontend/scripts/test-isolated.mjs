import { config } from "dotenv";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
config({ path: ".env.local", quiet: true });

const target = process.env.TEST_DATABASE_URL?.trim();
if (!target) {
  console.error("Set TEST_DATABASE_URL to a dedicated local database or an isolated Neon branch. No database was modified.");
  process.exit(1);
}
const url = new URL(target);
if (!["postgres:", "postgresql:"].includes(url.protocol)) throw new Error("Expected a PostgreSQL test connection.");
for (const existing of [process.env.DATABASE_URL, process.env.CLOUD_DATABASE_URL].filter(Boolean)) {
  const current = new URL(existing);
  const host = value => value.replace("-pooler.", ".").replace(/^localhost$/, "127.0.0.1");
  if (host(current.hostname) === host(url.hostname) && current.port === url.port && current.pathname === url.pathname) {
    throw new Error("Test database must be distinct from existing application databases.");
  }
}
const env = { ...process.env, DATABASE_URL: target, CLOUD_DATABASE_URL: "", REDIS_URL: "", VALKEY_URL: "", BETTER_AUTH_SECRET: randomBytes(48).toString("base64url") };
function run(file, args) {
  const result = spawnSync(process.execPath, [resolve(file), ...args], { env, stdio: "inherit", windowsHide: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
if (process.argv.includes("--migrate")) {
  if (url.hostname.includes("-pooler.")) throw new Error("Use a direct test-branch URL for migrations.");
  run("node_modules/prisma/build/index.js", ["migrate", "deploy"]);
}
run("node_modules/prisma/build/index.js", ["generate"]);
run("node_modules/next/dist/bin/next", ["build"]);
run("node_modules/playwright/cli.js", ["test"]);
