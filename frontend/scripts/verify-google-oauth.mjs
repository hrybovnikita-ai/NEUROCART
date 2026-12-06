/**
 * Non-interactive Google OAuth verification.
 * Does not complete the Google consent screen (no browser/secrets dump).
 * Checks: env readiness, Better Auth social endpoint redirect, and DB account shape.
 */
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });

const base = (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
const enabled = Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
const callback = `${base}/api/auth/callback/google`;

const report = {
  googleConfigured: enabled,
  betterAuthUrl: base,
  callbackUri: callback,
  linkingPolicy: {
    requireLocalEmailVerified: true,
    allowDifferentEmails: false,
    trustedProviders: enabled ? ["google"] : [],
    explicitLinkPath: "/dashboard?page=Settings&section=security",
  },
  socialEndpoint: null,
  databaseProviders: null,
  verifiedUsers: null,
  notes: [],
  ok: false,
};

if (!enabled) {
  report.notes.push("GOOGLE_CLIENT_ID/SECRET missing — OAuth stays disabled.");
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

let socialOk = false;
try {
  const response = await fetch(`${base}/api/auth/sign-in/social`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: base,
    },
    body: JSON.stringify({
      provider: "google",
      callbackURL: `${base}/dashboard`,
      errorCallbackURL: `${base}/auth/error`,
      requestSignUp: true,
    }),
    redirect: "manual",
  });
  const location = response.headers.get("location");
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const redirectUrl = location || body?.url || null;
  const pointsToGoogle = Boolean(redirectUrl && /accounts\.google\.com/i.test(redirectUrl));
  const hasState = Boolean(redirectUrl && /[?&]state=/i.test(redirectUrl));
  report.socialEndpoint = {
    status: response.status,
    redirectHost: redirectUrl ? new URL(redirectUrl, base).host : null,
    pointsToGoogle,
    hasState,
  };
  socialOk = pointsToGoogle && hasState && response.status >= 200 && response.status < 400;
  if (!socialOk) {
    report.notes.push(
      "sign-in/social did not return a Google authorize URL with state. Start the app on BETTER_AUTH_URL and ensure Google credentials + redirect URI are valid.",
    );
  }
} catch (error) {
  report.socialEndpoint = {
    status: 0,
    error: error instanceof Error ? error.message : String(error),
  };
  report.notes.push("Could not reach the Next.js auth endpoint — start the app locally to verify live redirects.");
}

if (!process.env.DATABASE_URL?.trim()) {
  report.notes.push("DATABASE_URL missing — skipped provider inventory.");
} else {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const providers = await client.query(`
      SELECT "providerId" AS provider, count(*)::int AS accounts
      FROM account
      GROUP BY 1
      ORDER BY 1
    `);
    const verified = await client.query(`
      SELECT
        count(*) FILTER (WHERE "emailVerified")::int AS verified,
        count(*) FILTER (WHERE NOT "emailVerified")::int AS unverified
      FROM "user"
    `);
    report.databaseProviders = providers.rows;
    report.verifiedUsers = verified.rows[0];
    report.notes.push(
      "Implicit Google sign-in only auto-links when local emailVerified=true. Unverified password users must use Settings → Security → Connect Google (same email).",
    );
  } finally {
    await client.end();
  }
}

report.ok = socialOk;
console.log(JSON.stringify(report, null, 2));
process.exit(socialOk ? 0 : 1);
