import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { Client } from "pg";

test("production authentication lifecycle and request validation", { timeout: 90000 }, async (t) => {
  const port = 3107;
  const base = `http://localhost:${port}`;
  const email = `auth-test-${randomUUID()}@example.com`;
  const password = randomUUID();
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    env: {
      ...process.env,
      BETTER_AUTH_URL: base,
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
      NEUROCART_AUTH_INTEGRATION_TEST: "1",
    },
    stdio: "ignore",
    windowsHide: true,
  });
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null) throw new Error("Test server exited before startup");
      try { if ((await fetch(`${base}/api/auth/get-session`)).ok) { ready = true; break; } } catch {}
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    assert.ok(ready, "test server started");
    assert.equal((await fetch(`${base}/api/system/health`)).status, 200);
    const post = (path, body, cookie = "", origin = base) => fetch(`${base}/api/auth/${path}`, {
      method: "POST", headers: { "Content-Type": "application/json", Origin: origin, Cookie: cookie }, body: JSON.stringify(body),
    });
    const credentials = { name: "Auth Test", email, password };
    let cookie;
    await t.test("rejects short passwords and untrusted origins", async () => {
      assert.equal((await post("sign-up/email", { ...credentials, password: "short" })).status, 400);
      assert.equal((await post("sign-up/email", credentials, "", "https://untrusted.example")).status, 403);
    });
    await t.test("registers user and stores a password hash", async () => {
      const response = await post("sign-up/email", credentials);
      assert.equal(response.status, 200);
      cookie = response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
      assert.ok(cookie.includes("session_token="));
      assert.ok(response.headers.getSetCookie().some(value => /httponly/i.test(value)));
      const rows = await db.query(
        'SELECT a.password, u."emailVerified" FROM account a JOIN "user" u ON u.id = a."userId" WHERE u.email = $1',
        [email],
      );
      assert.equal(rows.rowCount, 1);
      assert.ok(rows.rows[0].password && rows.rows[0].password !== password);
      // Unverified password accounts must stay unverified so Google cannot silently claim them.
      assert.equal(rows.rows[0].emailVerified, false);
    });

    await t.test("serves the NEUROCART OAuth error page instead of the default auth error", async () => {
      const response = await fetch(`${base}/auth/error?error=account_not_linked`);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.match(html, /NEUROCART/);
      assert.match(html, /not linked/i);
      assert.match(html, /password/i);
    });
    await t.test("session survives a separate request", async () => {
      const response = await fetch(`${base}/api/auth/get-session`, { headers: { Cookie: cookie } });
      assert.equal((await response.json()).user.email, email);
    });
    await t.test("duplicate signup cannot create another user", async () => {
      await post("sign-up/email", credentials);
      const result = await db.query('SELECT id FROM "user" WHERE email = $1', [email]);
      assert.equal(result.rowCount, 1);
    });
    await t.test("logout revokes session", async () => {
      assert.equal((await post("sign-out", {}, cookie)).status, 200);
      const response = await fetch(`${base}/api/auth/get-session?disableCookieCache=true`, { headers: { Cookie: cookie } });
      assert.equal(await response.json(), null);
    });
    await t.test("wrong password rejected; correct password signs in", async () => {
      assert.equal((await post("sign-in/email", { email, password: "wrong-password" })).status, 401);
      const response = await post("sign-in/email", { email, password });
      assert.equal(response.status, 200);
      assert.ok(response.headers.getSetCookie().length);
    });
    await t.test("accepts sign-in from 127.0.0.1 loopback origin", async () => {
      const response = await post("sign-in/email", { email, password }, "", "http://127.0.0.1:3107");
      assert.equal(response.status, 200);
    });
    await t.test("existing account signs in with mixed-case email and sets an HttpOnly session cookie", async () => {
      const mixed = email.replace(/^./, (character) => character.toUpperCase());
      const response = await post("sign-in/email", { email: mixed, password, rememberMe: true });
      assert.equal(response.status, 200);
      const cookies = response.headers.getSetCookie();
      assert.ok(cookies.some((value) => /session_token=/.test(value) && /httponly/i.test(value)));
      const cookie = cookies.map((value) => value.split(";")[0]).join("; ");
      const session = await fetch(`${base}/api/auth/get-session`, { headers: { Cookie: cookie } });
      assert.equal((await session.json()).user.email, email);
    });
    await t.test("Google sign-in is unavailable without credentials", async () => {
      assert.ok((await post("sign-in/social", { provider: "google", callbackURL: "/" })).status >= 400);
    });
    await t.test("password reset is disabled without email delivery", async () => {
      const response = await post("request-password-reset", {
        email: "reset@example.com",
        redirectTo: `${base}/sign-in`,
      });
      assert.ok(response.status >= 400);
    });
  } finally {
    await db.query('DELETE FROM "user" WHERE email = $1', [email]);
    await db.end();
    server.kill();
  }
});
