import { isGoogleOAuthEnabled, type AuthEnv } from "@/lib/auth-capabilities";
import { resolveBetterAuthBaseURL } from "@/lib/auth-origins";

/**
 * Secure Better Auth account-linking policy:
 * - Implicit link only when Google is trusted and the local email is already verified
 *   (prevents signup-then-hijack via an unverified password account).
 * - Different emails never auto-link.
 * - Authenticated users can still explicitly link Google via linkSocial().
 */
export function getAccountLinkingOptions(env: AuthEnv = process.env) {
  const googleEnabled = isGoogleOAuthEnabled(env);
  return {
    enabled: true as const,
    trustedProviders: googleEnabled ? (["google"] as const) : ([] as const),
    allowDifferentEmails: false as const,
    // Keep the Better Auth default gate: local emailVerified must be true for implicit OAuth linking.
    requireLocalEmailVerified: true as const,
    updateUserInfoOnLink: false as const,
  };
}

export function getAuthErrorURL(env: AuthEnv = process.env): string {
  return `${resolveBetterAuthBaseURL(env)}/auth/error`;
}
