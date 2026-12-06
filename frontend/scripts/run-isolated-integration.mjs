/**
 * Isolated integration: migrate (optional) + backend vitest + auth + schema checks
 * against TEST_DATABASE_URL only. Does not touch primary/cloud DBs.
 */
import { config } from "dotenv";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";

config({ path: ".env.local", quiet: true });

const target = process.env.TEST_DATABASE_URL?.trim();
if (!target) {
  console.error("TEST_DATABASE_URL required");
  process.exit(1);
}
const url = new URL(target);
for (const existing of [process.env.DATABASE_URL, process.env.CLOUD_DATABASE_URL].filter(Boolean)) {
  const current = new URL(existing);
  const host = (value) => value.replace("-pooler.", ".").replace(/^localhost$/, "127.0.0.1");
  if (host(current.hostname) === host(url.hostname) && current.port === url.port && current.pathname === url.pathname) {
    throw new Error("Test database must be distinct from application databases.");
  }
}

const env = {
  ...process.env,
  DATABASE_URL: target,
  CLOUD_DATABASE_URL: "",
  // Keep Redis for worker-facing checks, but allow tests to use memory cache deterministically.
  REDIS_URL: process.env.REDIS_URL || "",
  VALKEY_URL: process.env.VALKEY_URL || "",
  BETTER_AUTH_SECRET: randomBytes(48).toString("base64url"),
  NEUROCART_AUTH_INTEGRATION_TEST: "1",
};

function run(cmd, args) {
  console.log(`> ${cmd} ${args.join(" ")}`);
  const result = spawnSync(cmd, args, { env, stdio: "inherit", shell: true, cwd: resolve(".") });
  if ((result.status ?? 1) !== 0) process.exit(result.status ?? 1);
}

if (process.argv.includes("--migrate")) {
  run("npx", ["prisma", "migrate", "deploy"]);
}
run("npx", ["prisma", "generate"]);
run("npx", ["vitest", "run"]);
run("node", ["--env-file=.env.local", "--test", "tests/auth.test.mjs"]);
console.log(JSON.stringify({ ok: true, database: url.pathname.replace(/^\//, ""), host: url.host }, null, 2));
