import type { AppRole } from "@/lib/admin";

export type Permission =
  | "products:read"
  | "products:write"
  | "orders:read"
  | "orders:write"
  | "customers:read"
  | "customers:write"
  | "analytics:read"
  | "ai:run"
  | "settings:write"
  | "webhooks:manage"
  | "backups:manage"
  | "team:manage"
  | "flags:manage"
  | "admin:access";

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  VIEWER: [
    "products:read",
    "orders:read",
    "customers:read",
    "analytics:read",
  ],
  USER: [
    "products:read",
    "products:write",
    "orders:read",
    "orders:write",
    "customers:read",
    "customers:write",
    "analytics:read",
    "ai:run",
    "settings:write",
    "webhooks:manage",
    "team:manage",
    "flags:manage",
  ],
  EDITOR: [
    "products:read",
    "products:write",
    "orders:read",
    "orders:write",
    "customers:read",
    "customers:write",
    "analytics:read",
    "ai:run",
    "settings:write",
    "webhooks:manage",
    "flags:manage",
  ],
  ADMIN: [
    "products:read",
    "products:write",
    "orders:read",
    "orders:write",
    "customers:read",
    "customers:write",
    "analytics:read",
    "ai:run",
    "settings:write",
    "webhooks:manage",
    "backups:manage",
    "team:manage",
    "flags:manage",
    "admin:access",
  ],
};

export function normalizeRole(role?: string | null): AppRole | "VIEWER" | "EDITOR" {
  if (role === "ADMIN" || role === "EDITOR" || role === "VIEWER" || role === "USER") return role;
  return "USER";
}

export function permissionsForRole(role?: string | null): Permission[] {
  return ROLE_PERMISSIONS[normalizeRole(role)] ?? ROLE_PERMISSIONS.USER;
}

export function hasPermission(role: string | null | undefined, permission: Permission) {
  return permissionsForRole(role).includes(permission);
}

export function assertPermission(role: string | null | undefined, permission: Permission) {
  if (!hasPermission(role, permission)) {
    const error = new Error(`Missing permission: ${permission}`);
    (error as Error & { status: number; code: string }).status = 403;
    (error as Error & { status: number; code: string }).code = "forbidden";
    throw error;
  }
}
