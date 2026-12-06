#!/usr/bin/env node
/**
 * Isolated security smoke checks — never mutate production.
 * Run only against local/preview with SECURITY_TEST=1.
 */
import assert from "node:assert/strict";

if (process.env.SECURITY_TEST !== "1") {
  console.log("Skipped: set SECURITY_TEST=1 for isolated security smoke.");
  process.exit(0);
}

const base = process.env.BASE_URL || "http://127.0.0.1:3000";

const unauth = await fetch(`${base}/api/products`, { cache: "no-store" });
assert.equal(unauth.status, 401, "Products must require auth");

const csrf = await fetch(`${base}/api/products`, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    origin: "https://evil.example",
  },
  body: JSON.stringify({ name: "x" }),
});
assert.ok([401, 403].includes(csrf.status), "Cross-site writes must be blocked");

const version = await fetch(`${base}/api/rbac`, {
  headers: { "x-api-version": "v9" },
});
assert.ok([400, 401].includes(version.status), "Unsupported API version rejected");

console.log("Security smoke passed against", base);
