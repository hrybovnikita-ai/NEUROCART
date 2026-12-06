import type { AuthEnv } from "@/lib/auth-capabilities";

export type AppRole = "USER" | "VIEWER" | "EDITOR" | "ADMIN";

export function parseAdminEmails(env: AuthEnv = process.env): Set<string> {
  return new Set(
    (env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAdminAccount(
  user: { role?: string | null; email?: string | null } | null | undefined,
  env: AuthEnv = process.env,
): boolean {
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  const email = user.email?.trim().toLowerCase();
  return Boolean(email && parseAdminEmails(env).has(email));
}
