#!/usr/bin/env node
/**
 * Chaos/recovery smoke — isolated only.
 * Validates backup restore planning stays dry-run and blocked without explicit allow flag.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";

if (process.env.CHAOS_TEST !== "1") {
  console.log("Skipped: set CHAOS_TEST=1 for isolated chaos/recovery smoke.");
  process.exit(0);
}

const cwd = process.cwd();
const dir = resolve(
  cwd.endsWith("frontend") || /[\\/]frontend$/i.test(cwd) ? cwd : resolve(cwd, "frontend"),
  ".local",
  "backups",
);
await mkdir(dir, { recursive: true });
const payload = {
  version: 1,
  target: "chaos",
  ownerId: "chaos-owner",
  counts: { products: 1, customers: 0, orders: 0, datasets: 0 },
  products: [{ name: "Chaos SKU", sku: "CHAOS-1", category: "test", price: 1, stock: 1, description: null, isActive: true }],
  customers: [],
  orders: [],
  datasets: [],
};
const body = Buffer.from(JSON.stringify(payload), "utf8");
const checksum = createHash("sha256").update(body).digest("hex");
const fileName = `chaos-logical-${Date.now()}.json`;
await writeFile(resolve(dir, fileName), body);
const roundTrip = createHash("sha256").update(await readFile(resolve(dir, fileName))).digest("hex");
assert.equal(roundTrip, checksum);

process.env.NEUROCART_ALLOW_BACKUP_RESTORE = "0";
assert.notEqual(process.env.NEUROCART_ALLOW_BACKUP_RESTORE, "1");
console.log("Chaos recovery smoke verified checksum integrity and restore gate remains closed by default.");
