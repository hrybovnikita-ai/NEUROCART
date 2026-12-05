export type AuthEnv = Record<string, string | undefined>;
export type PasswordResetMode = "off" | "file" | "email";

export function isProductionEnv(env: AuthEnv = process.env): boolean {
  return env.NODE_ENV === "production" || env.VERCEL_ENV === "production";
}

export function isGoogleOAuthEnabled(env: AuthEnv = process.env): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
}

export function getPasswordResetMode(env: AuthEnv = process.env): PasswordResetMode {
  if (env.PASSWORD_RESET_DELIVERY?.trim() === "file") {
    return isProductionEnv(env) ? "off" : "file";
  }
  const resend = Boolean(env.RESEND_API_KEY?.trim() && env.RESEND_FROM?.trim());
  const smtp = Boolean(
    env.SMTP_HOST?.trim() &&
      env.SMTP_USER?.trim() &&
      env.SMTP_PASSWORD?.trim() &&
      env.SMTP_FROM?.trim(),
  );
  return resend || smtp ? "email" : "off";
}

/** Password reset requires an explicit delivery mode. `file` is development-only. */
export function isPasswordResetEnabled(env: AuthEnv = process.env): boolean {
  return getPasswordResetMode(env) !== "off";
}