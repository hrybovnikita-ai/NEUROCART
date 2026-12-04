export type AuthEnv = Record<string, string | undefined>;

export function isGoogleOAuthEnabled(env: AuthEnv = process.env): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
}

/** Password reset requires an explicit outbound email provider (no silent no-op). */
export function isPasswordResetEnabled(env: AuthEnv = process.env): boolean {
  const resend = Boolean(env.RESEND_API_KEY?.trim() && env.RESEND_FROM?.trim());
  const smtp = Boolean(
    env.SMTP_HOST?.trim() &&
      env.SMTP_USER?.trim() &&
      env.SMTP_PASSWORD?.trim() &&
      env.SMTP_FROM?.trim()
  );
  return resend || smtp;
}