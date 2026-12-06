import { describe, expect, it } from "vitest";
import { hasPermission, permissionsForRole, normalizeRole } from "@/lib/rbac";
import { createRequestId, gatewayHeaders, validateApiVersion } from "@/lib/api-gateway";
import { ApiError } from "@/lib/api/http";

describe("advanced RBAC", () => {
  it("maps granular permissions by role", () => {
    expect(normalizeRole("EDITOR")).toBe("EDITOR");
    expect(permissionsForRole("VIEWER")).toContain("analytics:read");
    expect(permissionsForRole("VIEWER")).not.toContain("products:write");
    expect(hasPermission("ADMIN", "backups:manage")).toBe(true);
    expect(hasPermission("USER", "admin:access")).toBe(false);
  });
});

describe("API gateway helpers", () => {
  it("creates request ids and gateway headers", () => {
    const request = new Request("http://localhost/api/flags", {
      headers: { "x-request-id": "req-test-1" },
    });
    expect(createRequestId(request)).toBe("req-test-1");
    const headers = gatewayHeaders({
      requestId: "req-test-1",
      route: "/api/flags",
      method: "GET",
      ownerId: "user-1",
    });
    expect(headers["x-request-id"]).toBe("req-test-1");
    expect(headers["x-neurocart-gateway"]).toBe("v1");
  });

  it("rejects unsupported API versions", () => {
    const request = new Request("http://localhost/api/flags", {
      headers: { "x-api-version": "v9" },
    });
    expect(() => validateApiVersion(request)).toThrow(ApiError);
  });
});
