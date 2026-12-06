/**
 * Creates an isolated local Postgres database neurocart_test on the existing neurocart-db
 * instance without resetting or touching the primary neurocart database.
 */
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });

const source = process.env.DATABASE_URL?.trim();
if (!source) {
  console.error("DATABASE_URL is required to derive the isolated test database URL.");
  process.exit(1);
}

const url = new URL(source);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
  console.error("Refusing to create a test database on a non-local host.");
  process.exit(1);
}

const dbName = "neurocart_test";
url.pathname = `/${dbName}`;
const testUrl = url.toString();

const admin = new pg.Client({ connectionString: source });
await admin.connect();
try {
  const exists = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (exists.rowCount === 0) {
    await admin.query(`CREATE DATABASE ${dbName}`);
    console.log(JSON.stringify({ created: true, database: dbName, host: url.hostname, port: url.port }));
  } else {
    console.log(JSON.stringify({ created: false, database: dbName, host: url.hostname, port: url.port }));
  }
} finally {
  await admin.end();
}

console.log(`TEST_DATABASE_URL=${testUrl.replace(/:[^:@/]+@/, ":***@")}`);
process.stdout.write(`\nEXPORT=${testUrl}\n`);
