import { isGoogleOAuthEnabled, type AuthEnv } from "@/lib/auth-capabilities";
import { resolveBetterAuthBaseURL } from "@/lib/auth-origins";

export const GOOGLE_OAUTH_CALLBACK_PATH = "/api/auth/callback/google";

export function getGoogleOAuthRedirectUri(env: AuthEnv = process.env): string | null {
  if (!isGoogleOAuthEnabled(env)) return null;
  return `${resolveBetterAuthBaseURL(env)}${GOOGLE_OAUTH_CALLBACK_PATH}`;
}

export function getGoogleOAuthSetup(env: AuthEnv = process.env) {
  const redirectUri = getGoogleOAuthRedirectUri(env);
  return {
    enabled: isGoogleOAuthEnabled(env),
    redirectUri,
    expectedLocalRedirectUri: `http://localhost:3000${GOOGLE_OAUTH_CALLBACK_PATH}`,
    betterAuthUrl: resolveBetterAuthBaseURL(env),
    clientIdConfigured: Boolean(env.GOOGLE_CLIENT_ID?.trim()),
    clientSecretConfigured: Boolean(env.GOOGLE_CLIENT_SECRET?.trim()),
    requiredEnv: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "BETTER_AUTH_URL"] as const,
  };
}