export type AuthEnv = Record<string, string | undefined>;

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function originFromUrl(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

/** Canonical Better Auth site origin used for OAuth callbacks and cookies. */
export function resolveBetterAuthBaseURL(env: AuthEnv = process.env): string {
  return originFromUrl(env.BETTER_AUTH_URL) ?? "http://localhost:3000";
}

export function isLoopbackOrigin(origin: string): boolean {
  try {
    const { hostname, protocol } = new URL(origin);
    return (protocol === "http:" || protocol === "https:") && LOOPBACK_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

function loopbackOriginAliases(origin: string): string[] {
  try {
    const url = new URL(origin);
    if (!LOOPBACK_HOSTS.has(url.hostname)) return [];
    const port = url.port || (url.protocol === "https:" ? "443" : "80");
    if (url.hostname === "localhost") {
      return [`${url.protocol}//127.0.0.1:${port}`];
    }
    if (url.hostname === "127.0.0.1") {
      return [`${url.protocol}//localhost:${port}`];
    }
    return [];
  } catch {
    return [];
  }
}

export function staticTrustedOrigins(env: AuthEnv = process.env): string[] {
  const origins = new Set<string>();
  const configured = originFromUrl(env.BETTER_AUTH_URL);
  if (configured) {
    origins.add(configured);
    for (const alias of loopbackOriginAliases(configured)) origins.add(alias);
  }
  origins.add("http://localhost:3000");
  origins.add("http://127.0.0.1:3000");
  return [...origins];
}

export async function resolveTrustedOrigins(
  request?: Request,
  env: AuthEnv = process.env,
): Promise<string[]> {
  const origins = new Set(staticTrustedOrigins(env));
  const requestOrigin = request?.headers.get("origin")?.trim();
  if (
    requestOrigin &&
    isLoopbackOrigin(requestOrigin) &&
    env.NODE_ENV !== "production" &&
    env.VERCEL_ENV !== "production"
  ) {
    origins.add(requestOrigin);
  }
  return [...origins];
}