import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return "unknown";
  }
}

async function inspect(label, connectionString) {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 15_000 });
  await client.connect();
  try {
    const users = await client.query(`
      SELECT
        count(*)::int AS users,
        count(*) FILTER (WHERE email <> lower(email))::int AS mixed_case,
        count(*) FILTER (WHERE email <> btrim(email))::int AS padded
      FROM "user"
    `);
    const accounts = await client.query(`
      SELECT
        a."providerId" AS provider,
        count(*)::int AS accounts,
        count(*) FILTER (WHERE a."accountId" <> a."userId")::int AS account_id_ne_userid,
        count(*) FILTER (WHERE a.password IS NULL)::int AS no_password,
        count(*) FILTER (WHERE a.password IS NOT NULL)::int AS has_password,
        count(*) FILTER (
          WHERE a.password LIKE 'scrypt:%'
             OR a.password LIKE '$scrypt$%'
             OR a.password LIKE '$2a$%'
             OR a.password LIKE '$2b$%'
        )::int AS known_hash
      FROM account a
      GROUP BY 1
    `);
    const orphans = await client.query(`
      SELECT count(*)::int AS users_without_credential
      FROM "user" u
      WHERE NOT EXISTS (
        SELECT 1 FROM account a
        WHERE a."userId" = u.id AND a."providerId" = 'credential'
      )
    `);
    const hashStats = await client.query(`
      SELECT
        min(length(password))::int AS min_len,
        max(length(password))::int AS max_len,
        count(*) FILTER (WHERE password LIKE '%:%')::int AS colon_format
      FROM account
      WHERE password IS NOT NULL
    `);
    return {
      label,
      host: hostOf(connectionString),
      users: users.rows[0],
      accounts: accounts.rows,
      orphans: orphans.rows[0],
      hashStats: hashStats.rows[0],
    };
  } finally {
    await client.end();
  }
}

const local = await inspect("local", process.env.DATABASE_URL);
const cloud = process.env.CLOUD_DATABASE_URL
  ? await inspect("cloud", process.env.CLOUD_DATABASE_URL)
  : { label: "cloud", skipped: true };

const googleRedirectUri = process.env.BETTER_AUTH_URL?.trim()
  ? `${new URL(process.env.BETTER_AUTH_URL).origin}/api/auth/callback/google`
  : null;

const report = {
  betterAuthUrl: process.env.BETTER_AUTH_URL,
  googleConfigured: Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()),
  googleClientIdConfigured: Boolean(process.env.GOOGLE_CLIENT_ID?.trim()),
  googleClientSecretConfigured: Boolean(process.env.GOOGLE_CLIENT_SECRET?.trim()),
  googleRedirectUri,
  expectedLocalRedirectUri: "http://localhost:3000/api/auth/callback/google",
  passwordResetDelivery: process.env.PASSWORD_RESET_DELIVERY ?? "",
  guidance: {
    existingAccountLogin: local.users.users > 0
      ? "Accounts live in local Docker PostgreSQL (DATABASE_URL). A 401 means wrong password or signing in against the empty cloud database."
      : "No local accounts found.",
    googleOAuth: "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, then register http://localhost:3000/api/auth/callback/google in Google Cloud Console (Authorized redirect URIs).",
    devPasswordReset: process.env.PASSWORD_RESET_DELIVERY === "file"
      ? "Development file mailbox enabled (.local/password-resets.log)."
      : "Set PASSWORD_RESET_DELIVERY=file in development only to capture reset links locally.",
  },
  local,
  cloud,
};

console.log(JSON.stringify(report, null, 2));
