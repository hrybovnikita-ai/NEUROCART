import { config } from "dotenv";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import pg from "pg";

config({ path: ".env.local", quiet: true });

const source = process.env.DATABASE_URL?.trim();
if (!source) {
  console.error("DATABASE_URL required");
  process.exit(1);
}

const url = new URL(source);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
  console.error("Refusing non-local test database bootstrap");
  process.exit(1);
}

url.pathname = "/neurocart_test";
const testUrl = url.toString();

const admin = new pg.Client({ connectionString: source });
await admin.connect();
try {
  const exists = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", ["neurocart_test"]);
  if (exists.rowCount === 0) {
    await admin.query("CREATE DATABASE neurocart_test");
    console.log("created=neurocart_test");
  } else {
    console.log("exists=neurocart_test");
  }
} finally {
  await admin.end();
}

const envPath = ".env.local";
const raw = existsSync(envPath) ? readFileSync(envPath, "utf8") : "";
if (!/^TEST_DATABASE_URL=/m.test(raw)) {
  appendFileSync(
    envPath,
    `\n# Isolated local integration database (never points at production)\nTEST_DATABASE_URL="${testUrl}"\n`,
  );
  console.log("env_appended=1");
} else {
  console.log("env_exists=1");
}

const env = { ...process.env, DATABASE_URL: testUrl, CLOUD_DATABASE_URL: "" };
const migrate = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  env,
  encoding: "utf8",
  shell: true,
  cwd: process.cwd(),
});
process.stdout.write(migrate.stdout || "");
process.stderr.write(migrate.stderr || "");
if ((migrate.status ?? 1) !== 0) process.exit(migrate.status ?? 1);
console.log("migrate=ok");
